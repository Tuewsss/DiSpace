//! Follows an uninstaller after it was opened. It runs on its own and tells nothing, so the
//! progress is read from the disk: how much of the program's folder is still there, and
//! whether Windows still lists the program as installed.

use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;

/// Shortest wait between two looks at the folder.
const POLL: Duration = Duration::from_secs(1);

/// Equal looks in a row before what is left counts as leftovers: some uninstallers leave the
/// list of programs first and only then delete the files.
const STABLE_POLLS: u32 = 4;

/// Mirrored by `UninstallEvent` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "phase",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum UninstallEvent {
    /// `removed_bytes` stays 0 while the uninstaller is still asking its questions.
    Removing {
        removed_bytes: u64,
        total_bytes: u64,
        files_left: u32,
    },
    Done {
        freed_bytes: u64,
        left_bytes: u64,
        /// The folder no longer exists (and left the tree).
        gone: bool,
    },
    Cancelled,
}

/// What a folder holds on disk now.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Usage {
    pub bytes: u64,
    pub files: u32,
}

/// How the uninstall ended.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Outcome {
    /// The folder is gone.
    Gone { freed: u64 },
    /// The program is gone but the folder stayed, maybe with files.
    Leftovers { freed: u64, left: u64 },
}

/// Decides, look after look, whether the uninstaller has finished.
struct Watcher {
    start: Usage,
    /// Windows listed the program at the start; otherwise its absence tells nothing.
    was_registered: bool,
    last: Usage,
    stable: u32,
}

impl Watcher {
    fn new(start: Usage, was_registered: bool) -> Self {
        Self {
            start,
            was_registered,
            last: start,
            stable: 0,
        }
    }

    /// `now` is `None` once the folder no longer exists.
    fn step(&mut self, now: Option<Usage>, registered: bool) -> Option<Outcome> {
        let Some(now) = now else {
            return Some(Outcome::Gone {
                freed: self.start.bytes,
            });
        };
        self.stable = if now == self.last { self.stable + 1 } else { 0 };
        self.last = now;
        let emptied = now.files == 0 && self.start.files > 0;
        let unlisted = self.was_registered && !registered;
        ((emptied || unlisted) && self.stable >= STABLE_POLLS).then(|| Outcome::Leftovers {
            freed: self.start.bytes.saturating_sub(now.bytes),
            left: now.bytes,
        })
    }
}

/// Adds up the files below `path`, without following links; `None` when it does not exist.
pub fn measure(path: &Path, cancel: &AtomicBool) -> Option<Usage> {
    let mut usage = Usage::default();
    match path.symlink_metadata() {
        Err(err) if err.kind() == ErrorKind::NotFound => return None,
        Ok(meta) if meta.is_file() => {
            return Some(Usage {
                bytes: meta.len(),
                files: 1,
            });
        }
        _ => {}
    }
    let mut pending: Vec<PathBuf> = vec![path.to_path_buf()];
    while let Some(dir) = pending.pop() {
        if cancel.load(Relaxed) {
            break;
        }
        // Entries may vanish while this reads them: that is the point.
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            if kind.is_dir() {
                pending.push(entry.path());
            } else if kind.is_file()
                && let Ok(meta) = entry.metadata()
            {
                usage.bytes += meta.len();
                usage.files = usage.files.saturating_add(1);
            }
        }
    }
    Some(usage)
}

/// Looks at `path` until the uninstall ends; `None` when cancelled. `root` is the scanned
/// folder: while it cannot be read (an unplugged drive), a missing `path` means nothing.
pub fn follow(
    path: &Path,
    root: &Path,
    start: Usage,
    registered: Option<&dyn Fn() -> bool>,
    cancel: &AtomicBool,
    emit: &dyn Fn(UninstallEvent),
) -> Option<Outcome> {
    let mut watcher = Watcher::new(start, registered.is_some());
    // A folder with many files takes a while to read: the disk rests longer after it.
    let mut pause = POLL;
    loop {
        wait(pause, cancel);
        let looked = Instant::now();
        let now = measure(path, cancel);
        if cancel.load(Relaxed) {
            return None;
        }
        pause = POLL.max(looked.elapsed() * 4);
        if now.is_none() && !root.is_dir() {
            continue;
        }
        if let Some(outcome) = watcher.step(now, registered.is_none_or(|check| check())) {
            return Some(outcome);
        }
        let now = now.unwrap_or_default();
        emit(UninstallEvent::Removing {
            removed_bytes: start.bytes.saturating_sub(now.bytes),
            total_bytes: start.bytes,
            files_left: now.files,
        });
    }
}

/// Sleeps in short steps, so a cancel is noticed right away.
fn wait(total: Duration, cancel: &AtomicBool) {
    let until = Instant::now() + total;
    while Instant::now() < until && !cancel.load(Relaxed) {
        thread::sleep(Duration::from_millis(100));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_support::write_file;

    const START: Usage = Usage {
        bytes: 1_000,
        files: 10,
    };
    const LEFT: Usage = Usage {
        bytes: 40,
        files: 2,
    };

    #[test]
    fn a_missing_folder_ends_the_uninstall() {
        let mut watcher = Watcher::new(START, true);
        assert_eq!(watcher.step(Some(START), true), None);
        assert_eq!(
            watcher.step(None, true),
            Some(Outcome::Gone { freed: 1_000 })
        );
    }

    #[test]
    fn leftovers_count_only_after_the_folder_settles() {
        let mut watcher = Watcher::new(START, true);
        // Unlisted first, files deleted after: still running.
        for _ in 0..STABLE_POLLS - 1 {
            assert_eq!(watcher.step(Some(START), false), None);
        }
        for _ in 0..STABLE_POLLS {
            assert_eq!(watcher.step(Some(LEFT), false), None);
        }
        assert_eq!(
            watcher.step(Some(LEFT), false),
            Some(Outcome::Leftovers {
                freed: 960,
                left: 40
            })
        );
    }

    #[test]
    fn an_idle_uninstaller_is_waited_for() {
        // Still listed, or never listed: no sign that it finished.
        for (was_registered, registered) in [(true, true), (false, false)] {
            let mut watcher = Watcher::new(START, was_registered);
            for _ in 0..50 {
                assert_eq!(watcher.step(Some(START), registered), None);
            }
        }
    }

    #[test]
    fn an_emptied_folder_ends_without_the_list_of_programs() {
        let mut watcher = Watcher::new(START, false);
        let empty = Some(Usage::default());
        for _ in 0..STABLE_POLLS {
            assert_eq!(watcher.step(empty, false), None);
        }
        assert_eq!(
            watcher.step(empty, false),
            Some(Outcome::Leftovers {
                freed: 1_000,
                left: 0
            })
        );
    }

    #[test]
    fn measures_a_folder_and_notices_it_is_gone() {
        let dir = tempfile::tempdir().expect("tempdir");
        let app = dir.path().join("app");
        write_file(&app.join("a.bin"), 300);
        write_file(&app.join("sub/b.bin"), 200);
        let cancel = AtomicBool::new(false);
        assert_eq!(
            measure(&app, &cancel),
            Some(Usage {
                bytes: 500,
                files: 2
            })
        );
        fs::remove_dir_all(&app).expect("remove");
        assert_eq!(measure(&app, &cancel), None);
    }

    #[test]
    fn events_match_the_front_end() {
        let json = serde_json::to_string(&UninstallEvent::Removing {
            removed_bytes: 1,
            total_bytes: 2,
            files_left: 3,
        })
        .expect("json");
        assert_eq!(
            json,
            r#"{"phase":"removing","removedBytes":1,"totalBytes":2,"filesLeft":3}"#
        );
    }
}
