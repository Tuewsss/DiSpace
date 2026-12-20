//! Parallel directory walker. Produces a temporary tree of [`Entry`] that the finalize phase
//! turns into the node arena.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::time::UNIX_EPOCH;

use rayon::prelude::*;

use super::progress::Progress;
use crate::platform;
use crate::tree::{SkipReason, pack_time};

/// `modified` is packed like in the arena (see [`pack_time`]), to keep this temporary tree
/// small while the scan runs.
pub(crate) enum Entry {
    File {
        name: Box<str>,
        size: u64,
        /// Size on disk; 0 when the scan does not measure it.
        allocated: u64,
        modified: u32,
        /// See [`platform::DirItem::file_id`].
        id: u64,
    },
    Dir {
        name: Box<str>,
        modified: u32,
        children: Vec<Entry>,
    },
    Skipped {
        name: Box<str>,
        reason: SkipReason,
        modified: u32,
    },
}

pub(crate) struct Walker<'a> {
    pub cancel: &'a AtomicBool,
    pub progress: &'a Progress,
    /// Cluster size of the volume when "size on disk" is measured (one extra call per file).
    pub cluster: Option<u64>,
}

impl Walker<'_> {
    /// Lists `path` and, in parallel, every folder below it.
    ///
    /// Returns an error only if `path` itself cannot be listed; failures below it become
    /// [`Entry::Skipped`]. When cancelled, returns early with partial (meaningless) data:
    /// the caller must check the cancel flag.
    pub fn read_dir(&self, path: &Path) -> io::Result<Vec<Entry>> {
        if self.cancel.load(Relaxed) {
            return Ok(Vec::new());
        }
        if self.progress.wants_path() {
            self.progress.set_path(path);
        }

        let mut entries = Vec::new();
        let mut subdirs: Vec<(Box<str>, u32, PathBuf)> = Vec::new();
        let (mut files, mut bytes, mut skipped) = (0u64, 0u64, 0u64);

        platform::list_dir(path, |item| {
            let platform::DirItem {
                name,
                is_dir,
                is_link,
                size,
                modified,
                file_id,
            } = item;
            let modified = pack_time(modified);
            // Junctions, symbolic links and mount points (Windows "name surrogate" reparse
            // points) are never followed, so they cannot loop. Other reparse points (e.g.
            // OneDrive placeholders) are regular files/folders.
            if is_link {
                skipped += 1;
                entries.push(Entry::Skipped {
                    name,
                    reason: SkipReason::ReparsePoint,
                    modified,
                });
            } else if is_dir {
                let child = path.join(&*name);
                subdirs.push((name, modified, child));
            } else {
                let allocated = self.cluster.map_or(0, |cluster| {
                    platform::allocated_size(&path.join(&*name), cluster).unwrap_or(size)
                });
                files += 1;
                bytes += size;
                entries.push(Entry::File {
                    name,
                    size,
                    allocated,
                    modified,
                    id: file_id,
                });
            }
        })?;

        let progress = self.progress;
        progress.dirs.fetch_add(1, Relaxed);
        progress.files.fetch_add(files, Relaxed);
        progress.bytes_seen.fetch_add(bytes, Relaxed);
        progress.skipped.fetch_add(skipped, Relaxed);

        let dirs: Vec<Entry> = subdirs
            .into_par_iter()
            .map(
                |(name, modified, child_path)| match self.read_dir(&child_path) {
                    Ok(children) => Entry::Dir {
                        name,
                        modified,
                        children,
                    },
                    Err(err) => {
                        progress.skipped.fetch_add(1, Relaxed);
                        Entry::Skipped {
                            name,
                            reason: skip_reason(&err),
                            modified,
                        }
                    }
                },
            )
            .collect();
        entries.extend(dirs);
        Ok(entries)
    }
}

fn skip_reason(err: &io::Error) -> SkipReason {
    match err.kind() {
        io::ErrorKind::PermissionDenied => SkipReason::AccessDenied,
        _ => SkipReason::Error,
    }
}

/// Last write time as unix seconds (negative before 1970).
pub(crate) fn modified_secs(metadata: &fs::Metadata) -> Option<i64> {
    let time = metadata.modified().ok()?;
    match time.duration_since(UNIX_EPOCH) {
        Ok(after) => i64::try_from(after.as_secs()).ok(),
        Err(before) => i64::try_from(before.duration().as_secs()).ok().map(|s| -s),
    }
}
