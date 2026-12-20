//! "Duplicados": files with the same content below a folder.
//!
//! 1. From the tree, no disk access: files of at least [`MIN_SIZE`] with the same size, leaving
//!    out the files of programs and caches (deleting a copy there breaks the program or is
//!    pointless).
//! 2. The first [`HEAD`] bytes of each candidate are hashed; hard links (same data under two
//!    names) are dropped here, since deleting one frees nothing.
//! 3. Only the files whose beginning is still equal are read whole.
//!
//! Runs on its own thread with progress and cancellation; reads use a few threads at most, so
//! a spinning disk is not made to jump between many files.

use std::collections::HashMap;
use std::fs::File;
use std::io::Read;
use std::path::PathBuf;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};
use std::time::{Duration, Instant};

use rayon::prelude::*;
use serde::Serialize;
use xxhash_rust::xxh3::{Xxh3, xxh3_128};

use crate::error::AppResult;
use crate::platform;
use crate::reports::{FileEntry, program_paths};
use crate::tree::{NodeId, ScanTree};

/// Smaller files are left out: many copies of them still free little space.
pub const MIN_SIZE: u64 = 1024 * 1024;
/// Bytes compared before reading a whole file.
const HEAD: usize = 64 * 1024;
/// Buffer of the whole-file read.
const CHUNK: usize = 1024 * 1024;
/// Most groups sent to the UI (the largest waste first).
const MAX_GROUPS: usize = 500;
/// Files read at the same time.
const READ_THREADS: usize = 4;
/// Folders that programming tools manage; see [`ScanTree::in_project_folder`].
const PROJECT_FOLDERS: &[&str] = &[
    "node_modules",
    ".git",
    ".venv",
    "venv",
    "site-packages",
    ".gradle",
    ".m2",
    ".cargo",
    ".rustup",
    ".nuget",
];
/// Least time between two progress events.
const PROGRESS_EVERY: Duration = Duration::from_millis(100);

/// A file that may have copies.
#[derive(Debug, Clone)]
pub struct Candidate {
    pub id: NodeId,
    pub size: u64,
    pub path: PathBuf,
}

/// Files with the same content. Mirrored by `DuplicateGroup` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DuplicateGroup {
    /// Size of each copy.
    pub size: u64,
    /// Oldest first: usually the original.
    pub files: Vec<FileEntry>,
}

/// Mirrored by `DuplicateEvent` in `src/lib/api.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(
    tag = "phase",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum DuplicateEvent {
    /// Comparing the beginning of the files of equal size.
    Comparing {
        done: u64,
        total: u64,
    },
    /// Reading whole the files whose beginning is equal.
    Checking {
        done_bytes: u64,
        total_bytes: u64,
    },
    Done {
        groups: Vec<DuplicateGroup>,
        /// Space the extra copies take, in every group (also those not sent).
        wasted: u64,
        /// Groups found, also those not sent.
        group_count: u64,
    },
    Error {
        message: String,
    },
    Cancelled,
}

impl ScanTree {
    /// The files below `id` that share their size with another one, grouped by size.
    pub fn duplicate_candidates(&self, id: NodeId) -> AppResult<Vec<Vec<Candidate>>> {
        self.require_alive(id)?;
        let mut by_size: HashMap<u64, Vec<NodeId>> = HashMap::new();
        self.for_each_file(id, |file, node| {
            if node.size >= MIN_SIZE {
                by_size.entry(node.size).or_default().push(file);
            }
        });
        // Only the files that have a same-size partner walk up the tree.
        let mut skip = self.program_folders(&program_paths());
        skip.extend(self.known.items().iter().map(|item| item.node_id));
        let mut groups: Vec<Vec<Candidate>> = by_size
            .into_iter()
            .filter(|(_, ids)| ids.len() > 1)
            .filter_map(|(size, ids)| {
                let group: Vec<Candidate> = ids
                    .into_iter()
                    .filter(|&file| {
                        !self.has_ancestor_in(file, &skip) && !self.in_project_folder(file)
                    })
                    .filter_map(|file| {
                        Some(Candidate {
                            id: file,
                            size,
                            path: self.full_path(file)?,
                        })
                    })
                    .collect();
                (group.len() > 1).then_some(group)
            })
            .collect();
        groups.sort_unstable_by_key(|g| std::cmp::Reverse(g[0].size));
        Ok(groups)
    }

    /// The groups found, as the UI shows them: files gone from the tree are dropped, the
    /// oldest copy comes first and the groups that waste most come first.
    pub fn duplicate_groups(&self, found: Vec<Vec<Candidate>>) -> (Vec<DuplicateGroup>, u64, u64) {
        let mut groups: Vec<DuplicateGroup> = found
            .into_iter()
            .filter_map(|group| {
                let size = group.first()?.size;
                let mut files: Vec<FileEntry> = group
                    .into_iter()
                    .filter(|c| self.is_alive(c.id))
                    .filter_map(|c| self.file_entry(c.id))
                    .collect();
                files.sort_by(|a, b| {
                    let date = |f: &FileEntry| f.node.modified.unwrap_or(i64::MAX);
                    date(a).cmp(&date(b)).then_with(|| a.folder.cmp(&b.folder))
                });
                (files.len() > 1).then_some(DuplicateGroup { size, files })
            })
            .collect();
        let waste = |g: &DuplicateGroup| g.size * (g.files.len() as u64 - 1);
        groups.sort_by(|a, b| waste(b).cmp(&waste(a)).then_with(|| b.size.cmp(&a.size)));
        let wasted = groups.iter().map(waste).sum();
        let count = groups.len() as u64;
        groups.truncate(MAX_GROUPS);
        (groups, wasted, count)
    }

    /// `id` lies in a folder that programming tools fill and manage (dependencies, build
    /// output, Git data): the same package shows up in every project, and removing a copy
    /// breaks that project.
    fn in_project_folder(&self, id: NodeId) -> bool {
        let mut current = self.node(id).and_then(|n| n.parent());
        while let Some(at) = current {
            let Some(node) = self.node(at) else { break };
            let name = self.name_of(node);
            if PROJECT_FOLDERS.iter().any(|p| name.eq_ignore_ascii_case(p)) {
                return true;
            }
            // Build output, only next to the project file that makes it (a user's own "bin"
            // folder stays in).
            let built_by = |project: &dyn Fn(&str) -> bool| {
                node.parent().and_then(|p| self.node(p)).is_some_and(|p| {
                    self.children_of(p)
                        .iter()
                        .filter_map(|&c| self.node(c))
                        .any(|c| project(&self.name_of(c).to_ascii_lowercase()))
                })
            };
            let lower = name.to_ascii_lowercase();
            if (lower == "target" && built_by(&|n| n == "cargo.toml"))
                || ((lower == "bin" || lower == "obj")
                    && built_by(&|n| {
                        n.ends_with(".csproj") || n.ends_with(".fsproj") || n.ends_with(".vbproj")
                    }))
            {
                return true;
            }
            current = node.parent();
        }
        false
    }

    fn file_entry(&self, id: NodeId) -> Option<FileEntry> {
        let node = self.node(id)?;
        let folder = node
            .parent()
            .and_then(|parent| self.full_path(parent))
            .map(|p| p.display().to_string())
            .unwrap_or_default();
        Some(FileEntry {
            node: self.info(id, node),
            folder,
        })
    }

    /// The ids of `ids` still in the tree (the others were deleted or rescanned).
    pub fn alive_of(&self, ids: &[NodeId]) -> Vec<NodeId> {
        ids.iter()
            .copied()
            .filter(|&id| self.is_alive(id))
            .collect()
    }
}

/// Sends progress at most every [`PROGRESS_EVERY`], from any thread.
struct Throttle {
    last: Mutex<Instant>,
}

impl Throttle {
    fn new() -> Throttle {
        Throttle {
            last: Mutex::new(Instant::now()),
        }
    }

    fn due(&self) -> bool {
        let Ok(mut last) = self.last.try_lock() else {
            return false;
        };
        if last.elapsed() < PROGRESS_EVERY {
            return false;
        }
        *last = Instant::now();
        true
    }
}

/// Hash of the first bytes of a file and its identity (see [`platform::file_identity`]).
type Head = (u128, Option<(u32, u64)>);

/// Hash of the first [`HEAD`] bytes and identity of one file; `None` when it cannot be read.
fn head_of(path: &PathBuf) -> Option<Head> {
    let mut file = File::open(path).ok()?;
    let identity = platform::file_identity(&file);
    let mut buf = vec![0u8; HEAD];
    let mut filled = 0;
    while filled < HEAD {
        match file.read(&mut buf[filled..]) {
            Ok(0) => break,
            Ok(n) => filled += n,
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => {}
            Err(_) => return None,
        }
    }
    Some((xxh3_128(&buf[..filled]), identity))
}

/// Hash of the whole file; `None` when it cannot be read or the search is cancelled.
fn full_of(path: &PathBuf, cancel: &AtomicBool, read: &AtomicU64) -> Option<u128> {
    let mut file = File::open(path).ok()?;
    let mut hasher = Xxh3::new();
    let mut buf = vec![0u8; CHUNK];
    loop {
        if cancel.load(Relaxed) {
            return None;
        }
        match file.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                hasher.update(&buf[..n]);
                read.fetch_add(n as u64, Relaxed);
            }
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => {}
            Err(_) => return None,
        }
    }
    Some(hasher.digest128())
}

/// Splits `group` by `key`, keeping the parts with at least two files.
fn split_by<K: std::hash::Hash + Eq>(
    group: Vec<(Candidate, K)>,
) -> impl Iterator<Item = Vec<Candidate>> {
    let mut parts: HashMap<K, Vec<Candidate>> = HashMap::new();
    for (candidate, key) in group {
        parts.entry(key).or_default().push(candidate);
    }
    parts.into_values().filter(|part| part.len() > 1)
}

/// The groups of `candidates` (same size each) whose files have the same content. `None`
/// when cancelled.
pub fn find_equal(
    candidates: Vec<Vec<Candidate>>,
    cancel: &AtomicBool,
    emit: &(dyn Fn(DuplicateEvent) + Sync),
) -> Option<Vec<Vec<Candidate>>> {
    let pool = rayon::ThreadPoolBuilder::new()
        .num_threads(READ_THREADS)
        .build()
        .ok()?;
    pool.install(|| {
        // 1. The beginning of every candidate.
        let total = candidates.iter().map(|g| g.len() as u64).sum();
        let done = AtomicU64::new(0);
        let throttle = Throttle::new();
        emit(DuplicateEvent::Comparing { done: 0, total });
        let heads: Vec<Vec<(Candidate, Option<Head>)>> = candidates
            .into_par_iter()
            .map(|group| {
                group
                    .into_iter()
                    .map(|c| {
                        let head = if cancel.load(Relaxed) {
                            None
                        } else {
                            head_of(&c.path)
                        };
                        let now = done.fetch_add(1, Relaxed) + 1;
                        if throttle.due() {
                            emit(DuplicateEvent::Comparing { done: now, total });
                        }
                        (c, head)
                    })
                    .collect()
            })
            .collect();
        if cancel.load(Relaxed) {
            return None;
        }

        // Same size and beginning; one name per file (hard links are the same data).
        let mut equal_heads: Vec<Vec<Candidate>> = Vec::new();
        for group in heads {
            let mut seen = std::collections::HashSet::new();
            let readable: Vec<(Candidate, u128)> = group
                .into_iter()
                .filter_map(|(c, head)| head.map(|(hash, id)| (c, hash, id)))
                .filter(|(_, _, id)| id.is_none_or(|id| seen.insert(id)))
                .map(|(c, hash, _)| (c, hash))
                .collect();
            equal_heads.extend(split_by(readable));
        }

        // 2. Small files were read whole already.
        let (done_groups, to_read): (Vec<_>, Vec<_>) = equal_heads
            .into_iter()
            .partition(|g| g[0].size <= HEAD as u64);
        let total_bytes = to_read.iter().flat_map(|g| g.iter().map(|c| c.size)).sum();
        let read = AtomicU64::new(0);
        emit(DuplicateEvent::Checking {
            done_bytes: 0,
            total_bytes,
        });
        let full: Vec<Vec<(Candidate, Option<u128>)>> = to_read
            .into_par_iter()
            .map(|group| {
                group
                    .into_par_iter()
                    .map(|c| {
                        let hash = full_of(&c.path, cancel, &read);
                        if throttle.due() {
                            emit(DuplicateEvent::Checking {
                                done_bytes: read.load(Relaxed),
                                total_bytes,
                            });
                        }
                        (c, hash)
                    })
                    .collect()
            })
            .collect();
        if cancel.load(Relaxed) {
            return None;
        }

        let mut out = done_groups;
        for group in full {
            let readable: Vec<(Candidate, u128)> = group
                .into_iter()
                .filter_map(|(c, hash)| hash.map(|h| (c, h)))
                .collect();
            out.extend(split_by(readable));
        }
        Some(out)
    })
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use super::*;
    use crate::scanner;

    fn write(path: &Path, bytes: &[u8]) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).expect("create parent");
        }
        fs::write(path, bytes).expect("write file");
    }

    #[test]
    fn finds_copies_and_ignores_look_alikes() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        let mb = MIN_SIZE as usize;
        let video: Vec<u8> = (0..2 * mb).map(|i| (i % 251) as u8).collect();
        write(&root.join("Videos/ferias.mp4"), &video);
        write(&root.join("Backup/ferias (1).mp4"), &video);
        write(&root.join("Downloads/ferias.mp4"), &video);
        // Same size and beginning, different end: not a copy.
        let mut other = video.clone();
        *other.last_mut().expect("byte") ^= 1;
        write(&root.join("Downloads/outro.mp4"), &other);
        // The same package in two projects: managed by the tools, not the user's copies.
        let package = vec![9u8; mb];
        write(&root.join("Dev/a/node_modules/x/bin.node"), &package);
        write(&root.join("Dev/b/node_modules/x/bin.node"), &package);
        // Build output next to its project file.
        let lib = vec![5u8; mb];
        write(&root.join("Dev/rs/Cargo.toml"), b"[package]");
        write(&root.join("Dev/rs/target/debug/a.lib"), &lib);
        write(&root.join("Dev/rs/target/release/a.lib"), &lib);
        // Copies too small to count.
        write(&root.join("a.txt"), b"igual");
        write(&root.join("b.txt"), b"igual");
        // Hard link: the same data under another name, not a copy.
        let doc = vec![7u8; mb];
        write(&root.join("Docs/relatorio.pdf"), &doc);
        fs::hard_link(root.join("Docs/relatorio.pdf"), root.join("Docs/link.pdf"))
            .expect("hard link");

        let tree = scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        let candidates = tree.duplicate_candidates(tree.root).expect("candidates");
        let found = find_equal(candidates, &AtomicBool::new(false), &|_| {}).expect("found");
        let (groups, wasted, count) = tree.duplicate_groups(found);

        let names = |g: &DuplicateGroup| {
            let mut n: Vec<String> = g.files.iter().map(|f| f.node.name.clone()).collect();
            n.sort();
            n
        };
        if cfg!(windows) {
            assert_eq!(count, 1, "{groups:?}");
        }
        assert_eq!(
            names(&groups[0]),
            ["ferias (1).mp4", "ferias.mp4", "ferias.mp4"]
        );
        assert_eq!(groups[0].size, 2 * MIN_SIZE);
        if cfg!(windows) {
            assert_eq!(wasted, 4 * MIN_SIZE);
        }
    }

    /// Lists the duplicates of the system drive, as the app finds them:
    /// `cargo test duplicates_of_system_drive -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn duplicates_of_system_drive() {
        let started = Instant::now();
        let mut tree = scanner::scan(Path::new("C:\\"), false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        tree.known = crate::recognize::recognize(&tree);
        let candidates = tree.duplicate_candidates(tree.root).expect("candidates");
        let found = find_equal(candidates, &AtomicBool::new(false), &|_| {}).expect("found");
        let (groups, wasted, count) = tree.duplicate_groups(found);
        println!(
            "{count} grupos, {} MB, {:?}",
            wasted >> 20,
            started.elapsed()
        );
        for g in &groups {
            println!("{} MB x{}", g.size >> 20, g.files.len());
            for f in &g.files {
                println!("    {}\\{}", f.folder, f.node.name);
            }
        }
    }

    #[test]
    fn stops_when_cancelled() {
        let dir = tempfile::tempdir().expect("tempdir");
        let data = vec![1u8; MIN_SIZE as usize];
        write(&dir.path().join("a.bin"), &data);
        write(&dir.path().join("b.bin"), &data);
        let tree = scanner::scan(dir.path(), false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        let candidates = tree.duplicate_candidates(tree.root).expect("candidates");
        assert_eq!(candidates.len(), 1);
        assert!(find_equal(candidates, &AtomicBool::new(true), &|_| {}).is_none());
    }
}
