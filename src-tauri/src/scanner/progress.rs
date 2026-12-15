//! Shared progress counters and the reporter thread that turns them into events (~10x per second).

use std::fmt::Write as _;
use std::path::Path;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};
use std::sync::mpsc::{Receiver, RecvTimeoutError};
use std::time::Duration;

use super::ScanEvent;

/// How often a progress event is sent to the UI. Never per file.
const INTERVAL: Duration = Duration::from_millis(100);

/// Counters updated by the walker threads and read by the reporter. All atomics are `Relaxed`:
/// they are independent statistics, and an event that is a few files behind is fine.
#[derive(Default)]
pub(crate) struct Progress {
    pub bytes_seen: AtomicU64,
    pub files: AtomicU64,
    pub dirs: AtomicU64,
    pub skipped: AtomicU64,
    finalizing: AtomicBool,
    pub finalize_done: AtomicU64,
    finalize_total: AtomicU64,
    /// Set by the reporter on each tick; the next walker to see it publishes its current folder.
    /// This avoids formatting a path string for every folder.
    want_path: AtomicBool,
    current_path: Mutex<String>,
}

impl Progress {
    /// Returns `true` (once per tick) when the reporter wants a fresh current path.
    pub fn wants_path(&self) -> bool {
        self.want_path.load(Relaxed) && self.want_path.swap(false, Relaxed)
    }

    pub fn set_path(&self, path: &Path) {
        // `try_lock`: if the reporter is reading it right now, skip this update.
        if let Ok(mut current) = self.current_path.try_lock() {
            current.clear();
            let _ = write!(current, "{}", path.display());
        }
    }

    pub fn start_finalizing(&self) {
        self.finalize_total.store(self.dirs.load(Relaxed), Relaxed);
        self.finalizing.store(true, Relaxed);
    }

    fn snapshot(&self, bytes_total: Option<u64>) -> ScanEvent {
        if self.finalizing.load(Relaxed) {
            return ScanEvent::Finalizing {
                done: self.finalize_done.load(Relaxed),
                total: self.finalize_total.load(Relaxed),
            };
        }
        let current_path = match self.current_path.lock() {
            Ok(path) => path.clone(),
            Err(poisoned) => poisoned.into_inner().clone(),
        };
        ScanEvent::Scanning {
            bytes_seen: self.bytes_seen.load(Relaxed),
            bytes_total,
            files: self.files.load(Relaxed),
            dirs: self.dirs.load(Relaxed),
            skipped: self.skipped.load(Relaxed),
            current_path,
        }
    }
}

/// Emits a snapshot every [`INTERVAL`] until `stop` is dropped, then one last snapshot.
pub(crate) fn report<F>(progress: &Progress, bytes_total: Option<u64>, stop: Receiver<()>, emit: &F)
where
    F: Fn(ScanEvent),
{
    loop {
        progress.want_path.store(true, Relaxed);
        let stopped = !matches!(stop.recv_timeout(INTERVAL), Err(RecvTimeoutError::Timeout));
        emit(progress.snapshot(bytes_total));
        if stopped {
            break;
        }
    }
}
