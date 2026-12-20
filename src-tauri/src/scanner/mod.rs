//! Disk scanner: parallel walk → finalize → [`ScanTree`].
//!
//! Independent of Tauri: progress goes to a plain callback, so it can be tested directly.

mod finalize;
mod progress;
mod walker;

use std::fs;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::mpsc;
use std::thread;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::platform;
use crate::tree::{NodeId, ScanTree};
use progress::Progress;
use walker::Walker;

/// Stack for walker threads: recursion follows folder depth, and rayon may stack stolen jobs.
const WALKER_STACK: usize = 8 * 1024 * 1024;

/// Progress events sent to the UI. Mirrored by `ScanEvent` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "phase",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ScanEvent {
    Scanning {
        bytes_seen: u64,
        /// Used bytes of the volume when scanning a drive root; `None` for a folder.
        bytes_total: Option<u64>,
        files: u64,
        dirs: u64,
        skipped: u64,
        current_path: String,
    },
    Finalizing {
        done: u64,
        total: u64,
    },
    Done {
        root_id: NodeId,
        elapsed_ms: u64,
        total_bytes: u64,
        files: u64,
        dirs: u64,
        skipped: u64,
    },
    Error {
        message: String,
    },
    Cancelled,
}

/// The finished tree plus the final counters.
#[derive(Debug)]
pub struct ScanOutput {
    pub tree: ScanTree,
    pub files: u64,
    pub dirs: u64,
    pub skipped: u64,
}

/// Scans `root`, sending `Scanning`/`Finalizing` events to `emit` about every 100 ms.
/// The caller sends `Done`, `Error` or `Cancelled` itself. With `with_allocated` the size on
/// disk of every file is measured too (slower: one extra system call per file).
///
/// Returns [`AppError::Cancelled`] if `cancel` is set before the scan finishes.
pub fn scan<F>(
    root: &Path,
    with_allocated: bool,
    cancel: &AtomicBool,
    emit: F,
) -> AppResult<ScanOutput>
where
    F: Fn(ScanEvent) + Sync,
{
    let metadata = fs::metadata(root)?;
    if !metadata.is_dir() {
        return Err(AppError::NotADirectory(root.display().to_string()));
    }
    let root_modified = walker::modified_secs(&metadata);
    let bytes_total = platform::volume_used_bytes(root);
    let cluster = if with_allocated {
        platform::cluster_size(root)
    } else {
        None
    };

    let progress = Progress::default();
    progress.set_path(root);
    let (stop_tx, stop_rx) = mpsc::channel::<()>();

    thread::scope(|scope| {
        let (progress, emit) = (&progress, &emit);
        scope.spawn(move || progress::report(progress, bytes_total, stop_rx, emit));

        let result = (|| {
            let pool = rayon::ThreadPoolBuilder::new()
                .stack_size(WALKER_STACK)
                .thread_name(|i| format!("dispace-scan-{i}"))
                .build()?;
            let walker = Walker {
                cancel,
                progress,
                cluster,
            };
            let entries = pool.install(|| walker.read_dir(root))?;
            if cancel.load(Relaxed) {
                return Err(AppError::Cancelled);
            }

            progress.start_finalizing();
            let tree =
                finalize::build_tree(root, root_modified, entries, progress, cluster.is_some())?;
            if cancel.load(Relaxed) {
                return Err(AppError::Cancelled);
            }
            Ok(ScanOutput {
                tree,
                files: progress.files.load(Relaxed),
                dirs: progress.dirs.load(Relaxed),
                skipped: progress.skipped.load(Relaxed),
            })
        })();

        // Dropping the sender stops the reporter after one last snapshot.
        drop(stop_tx);
        result
    })
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::sync::Mutex;

    use super::*;
    use crate::tree::{NodeKind, SkipReason};

    fn write_file(path: &Path, size: usize) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).expect("create parent");
        }
        fs::write(path, vec![0u8; size]).expect("write file");
    }

    fn scan_quiet(root: &Path) -> ScanOutput {
        scan(root, false, &AtomicBool::new(false), |_| {}).expect("scan should succeed")
    }

    fn child_named<'a>(tree: &'a ScanTree, parent: NodeId, name: &str) -> &'a crate::tree::Node {
        tree.children_of(&tree.nodes[parent as usize])
            .iter()
            .map(|&c| &tree.nodes[c as usize])
            .find(|n| tree.name_of(n) == name)
            .unwrap_or_else(|| panic!("child {name} not found"))
    }

    fn id_named(tree: &ScanTree, name: &str) -> NodeId {
        tree.nodes
            .iter()
            .position(|n| tree.name_of(n) == name)
            .unwrap_or_else(|| panic!("{name} not found")) as NodeId
    }

    /// Every folder's size equals the sum of its children, and parent links are consistent.
    fn assert_consistent(tree: &ScanTree) {
        for (id, node) in tree.nodes.iter().enumerate() {
            let children = tree.children_of(node);
            let name = tree.name_of(node);
            let sizes: Vec<u64> = children
                .iter()
                .map(|&c| tree.nodes[c as usize].size)
                .collect();
            if node.kind() == NodeKind::Dir {
                assert_eq!(node.size, sizes.iter().sum::<u64>(), "size of {name}");
            }
            for &c in children {
                assert_eq!(tree.nodes[c as usize].parent(), Some(id as NodeId));
            }
            assert!(
                sizes.windows(2).all(|w| w[0] >= w[1]),
                "children of {name} not sorted"
            );
        }
    }

    #[test]
    fn sums_sizes_and_sorts_children() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("a.bin"), 100);
        write_file(&root.join("big/b.bin"), 5_000);
        write_file(&root.join("big/deep/c.bin"), 3_000);
        write_file(&root.join("small/d.bin"), 10);
        fs::create_dir(root.join("empty")).expect("mkdir");

        let out = scan_quiet(root);
        let tree = &out.tree;
        let r = tree.root_node();

        assert_eq!(r.size, 8_110);
        assert_eq!(r.file_count, 4);
        assert_eq!((out.files, out.dirs, out.skipped), (4, 5, 0));
        assert_eq!(tree.nodes.len(), 4 + 5);

        let names: Vec<&str> = tree
            .children_of(r)
            .iter()
            .map(|&c| tree.name_of(&tree.nodes[c as usize]))
            .collect();
        assert_eq!(names, ["big", "a.bin", "small", "empty"]);

        let big = child_named(tree, tree.root, "big");
        assert_eq!((big.size, big.file_count), (8_000, 2));
        assert_consistent(tree);
    }

    #[test]
    fn rebuilds_full_paths() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("x/y/z.txt"), 1);
        let out = scan_quiet(dir.path());
        let tree = &out.tree;
        let z = id_named(tree, "z.txt");
        assert_eq!(
            tree.full_path(z),
            Some(dir.path().join("x").join("y").join("z.txt"))
        );
        assert_eq!(tree.full_path(tree.root), Some(PathBuf::from(dir.path())));
    }

    #[test]
    fn rejects_a_file_as_root() {
        let dir = tempfile::tempdir().expect("tempdir");
        let file = dir.path().join("f.txt");
        write_file(&file, 1);
        let err = scan(&file, false, &AtomicBool::new(false), |_| {}).expect_err("should fail");
        assert!(matches!(err, AppError::NotADirectory(_)));
    }

    #[test]
    fn honours_cancellation() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("a/b.bin"), 1);
        let err =
            scan(dir.path(), false, &AtomicBool::new(true), |_| {}).expect_err("should cancel");
        assert!(matches!(err, AppError::Cancelled));
    }

    #[test]
    fn reports_scanning_then_finalizing() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("a/b.bin"), 42);
        let events = Mutex::new(Vec::new());
        scan(dir.path(), false, &AtomicBool::new(false), |e| {
            events.lock().expect("lock").push(e);
        })
        .expect("scan");

        let events = events.into_inner().expect("lock");
        let last = events.last().expect("at least one event");
        // A temp folder is not a drive root: progress is indeterminate (no bytesTotal).
        assert!(events.iter().all(|e| !matches!(
            e,
            ScanEvent::Scanning {
                bytes_total: Some(_),
                ..
            }
        )));
        assert_eq!(last, &ScanEvent::Finalizing { done: 2, total: 2 });
    }

    #[test]
    fn serializes_events_in_camel_case() {
        let event = ScanEvent::Finalizing { done: 1, total: 2 };
        let json = serde_json::to_string(&event).expect("json");
        assert_eq!(json, r#"{"phase":"finalizing","done":1,"total":2}"#);

        let event = ScanEvent::Done {
            root_id: 0,
            elapsed_ms: 5,
            total_bytes: 9,
            files: 1,
            dirs: 1,
            skipped: 0,
        };
        let json = serde_json::to_string(&event).expect("json");
        assert!(json.contains(r#""phase":"done""#) && json.contains(r#""rootId":0"#));
        assert!(json.contains(r#""elapsedMs":5"#) && json.contains(r#""totalBytes":9"#));
    }

    /// Memory of this process in MiB: (peak working set, current working set, private bytes).
    #[cfg(windows)]
    fn memory_mib() -> (f64, f64, f64) {
        use windows::Win32::System::ProcessStatus::{
            GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS,
        };
        use windows::Win32::System::Threading::GetCurrentProcess;

        let mut counters = PROCESS_MEMORY_COUNTERS::default();
        let size = std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32;
        // SAFETY: `counters` is a valid, writable struct of `size` bytes; the pseudo handle
        // of the current process needs no closing.
        unsafe { GetProcessMemoryInfo(GetCurrentProcess(), &mut counters, size) }
            .expect("GetProcessMemoryInfo");
        let mib = |bytes: usize| bytes as f64 / (1u64 << 20) as f64;
        (
            mib(counters.PeakWorkingSetSize),
            mib(counters.WorkingSetSize),
            mib(counters.PagefileUsage),
        )
    }

    /// Manual benchmark of the whole system drive (not run by default):
    /// `cargo test --release -- --ignored --nocapture scan_system_drive`
    /// With `DISPACE_BENCH_STD=1` it lists folders with `std::fs::read_dir` instead of
    /// `FindFirstFileExW`, to compare both (on a cold disk, right after a restart).
    /// It also prints the memory of the test process: peak during the scan, and what is
    /// left afterwards while only the finished tree is alive.
    #[cfg(windows)]
    #[test]
    #[ignore = "slow: scans the whole system drive"]
    fn scan_system_drive() {
        let system = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
        let root = PathBuf::from(format!("{system}\\"));
        let (_, _, private_before) = memory_mib();
        let started = std::time::Instant::now();
        let out = scan_quiet(&root);
        let elapsed = started.elapsed();
        let (peak, working, private) = memory_mib();
        println!(
            "memory: peak working set {peak:.0} MiB; after the scan {working:.0} MiB working set, \
             {private:.0} MiB private ({:.0} MiB more than before the scan)",
            private - private_before,
        );
        let mib = |bytes: usize| bytes as f64 / (1u64 << 20) as f64;
        let tree = &out.tree;
        println!(
            "tree: Node {} bytes each; nodes {:.0} MiB, names {:.0} MiB, children {:.0} MiB, \
             allocated {:.0} MiB",
            std::mem::size_of::<crate::tree::Node>(),
            mib(tree.nodes.capacity() * std::mem::size_of::<crate::tree::Node>()),
            mib(tree.names.capacity()),
            mib(tree.children.capacity() * std::mem::size_of::<NodeId>()),
            mib(tree.allocated.capacity() * 8),
        );
        let listing = match platform::benchmark_listing() {
            platform::BenchListing::Std => "std::fs::read_dir",
            platform::BenchListing::Find => "FindFirstFileExW",
            platform::BenchListing::Ids => "FileIdExtdDirectoryInfo",
        };
        println!(
            "hard links: {} extra names, {:.2} GiB counted once",
            tree.links.len(),
            tree.hardlink_bytes() as f64 / (1u64 << 30) as f64,
        );
        println!(
            "{} ({listing}): {:.1} s, {} files, {} dirs, {} skipped, {:.1} GiB, {} nodes",
            root.display(),
            elapsed.as_secs_f64(),
            out.files,
            out.dirs,
            out.skipped,
            tree.root_node().size as f64 / (1u64 << 30) as f64,
            tree.nodes.len(),
        );
        assert_consistent(tree);

        let started = std::time::Instant::now();
        let known = crate::recognize::recognize(tree);
        let items = known.items();
        let of = |kind| items.iter().filter(|i| i.kind == kind).count();
        use crate::recognize::KnownKind;
        println!(
            "recognize: {:.1} ms, {} items ({} games, {} apps, {} launchers, {} system, {} caches)",
            started.elapsed().as_secs_f64() * 1000.0,
            items.len(),
            of(KnownKind::Game),
            of(KnownKind::App),
            of(KnownKind::Launcher),
            of(KnownKind::System),
            of(KnownKind::Cache),
        );
        let mut biggest: Vec<_> = items
            .iter()
            .map(|i| (tree.nodes[i.node_id as usize].size, i))
            .collect();
        biggest.sort_by_key(|(size, _)| std::cmp::Reverse(*size));
        // The 15 biggest, then whatever else the game stores found.
        use crate::recognize::Source;
        let shown = biggest.iter().enumerate().filter(|(rank, (_, item))| {
            *rank < 15 || !matches!(item.source, Source::Registry | Source::Rule)
        });
        for (_, (size, item)) in shown {
            let icon = item
                .icon
                .as_deref()
                .and_then(|key| known.icon(key))
                .and_then(|icon| icon.path.file_name())
                .map(|name| name.to_string_lossy().into_owned())
                .unwrap_or_default();
            println!(
                "  {:>7.1} GiB  {:?}/{:?}  {}  [{icon}]",
                *size as f64 / (1u64 << 30) as f64,
                item.kind,
                item.source,
                item.name
            );
        }

        // Every icon, as the UI would ask for them.
        let started = std::time::Instant::now();
        let keys: Vec<&str> = items.iter().filter_map(|i| i.icon.as_deref()).collect();
        let loaded = keys
            .iter()
            .filter_map(|key| known.icon(key))
            .filter_map(|icon| crate::recognize::load_png(icon, 32))
            .collect::<Vec<_>>();
        println!(
            "icons: {} of {} items have one, {} loaded ({} KiB) in {:.1} ms",
            keys.len(),
            items.len(),
            loaded.len(),
            loaded.iter().map(Vec::len).sum::<usize>() / 1024,
            started.elapsed().as_secs_f64() * 1000.0
        );

        fn count(node: &crate::tree::TreemapNode) -> usize {
            1 + node.children.iter().map(count).sum::<usize>()
        }
        let started = std::time::Instant::now();
        let map = tree.get_treemap(tree.root, 2, 0.005).expect("treemap");
        let json = serde_json::to_string(&map).expect("json");
        println!(
            "get_treemap(root): {} blocks, {} KiB of JSON, {:.2} ms",
            count(&map),
            json.len() / 1024,
            started.elapsed().as_secs_f64() * 1000.0,
        );
    }

    /// With `with_allocated`, every file gets its size on disk, summed up like `size`.
    #[cfg(windows)]
    #[test]
    fn measures_size_on_disk_when_asked() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("a/one.bin"), 10_000);
        write_file(&dir.path().join("two.bin"), 1);
        let cluster = platform::cluster_size(dir.path()).expect("cluster");

        let out = scan(dir.path(), true, &AtomicBool::new(false), |_| {}).expect("scan");
        let tree = &out.tree;
        assert!(tree.has_allocated);
        let allocated = tree.allocated_of(tree.root);
        assert_eq!(allocated % cluster, 0);
        assert!(allocated >= tree.root_node().size);
        let info = tree.get_node(tree.root).expect("root").node;
        assert_eq!(info.allocated, Some(allocated));
        let one = id_named(tree, "one.bin");
        assert!(tree.allocated_of(one) >= 10_000);

        let plain = scan_quiet(dir.path());
        assert!(!plain.tree.has_allocated);
        assert_eq!(
            plain
                .tree
                .get_node(plain.tree.root)
                .expect("root")
                .node
                .allocated,
            None
        );
    }

    /// Two names of the same file (a hard link) count its bytes once, in the first one by
    /// path order; the other shows the real size apart.
    #[cfg(windows)]
    #[test]
    fn hard_links_count_once() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("a/original.bin"), 1_000);
        write_file(&root.join("c/copy.bin"), 1_000);
        fs::create_dir_all(root.join("b")).expect("mkdir");
        fs::hard_link(root.join("a/original.bin"), root.join("b/link.bin")).expect("hard link");

        let out = scan_quiet(root);
        let tree = &out.tree;
        assert_eq!(tree.root_node().size, 2_000);
        assert_eq!(tree.root_node().file_count, 3);
        let original = id_named(tree, "original.bin");
        let link = id_named(tree, "link.bin");
        assert_eq!(tree.nodes[original as usize].size, 1_000);
        assert_eq!(tree.nodes[link as usize].size, 0);
        let info = |id| tree.get_node(id).expect("node").node;
        assert_eq!(info(link).hardlink, Some(1_000));
        assert_eq!(info(original).hardlink, None);
        assert_eq!(tree.hardlink_bytes(), 1_000);
        assert_consistent(tree);
    }

    /// A junction pointing at its own parent must not cause a loop.
    #[cfg(windows)]
    #[test]
    fn junction_to_parent_is_not_followed() {
        use std::process::Command;

        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("data/file.bin"), 1_000);
        let link = root.join("data").join("loop");
        let status = Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(&link)
            .arg(root)
            .output()
            .expect("run mklink");
        assert!(status.status.success(), "mklink failed: {status:?}");

        let out = scan_quiet(root);
        let tree = &out.tree;
        let data = id_named(tree, "data");
        let junction = child_named(tree, data, "loop");
        assert_eq!(junction.kind(), NodeKind::Skipped(SkipReason::ReparsePoint));
        assert_eq!(junction.size, 0);
        assert_eq!(tree.root_node().size, 1_000);
        assert_eq!(out.skipped, 1);
        assert_consistent(tree);
    }

    /// A folder that cannot be listed becomes `Skipped(AccessDenied)` and the scan goes on.
    #[cfg(windows)]
    #[test]
    fn folder_without_permission_is_skipped() {
        use std::process::Command;

        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("ok/a.bin"), 10);
        write_file(&root.join("locked/secret.bin"), 99);
        let locked = root.join("locked");

        // Deny "list folder" to Everyone (S-1-1-0), which includes the current user.
        let icacls = |args: &[&str]| {
            Command::new("icacls")
                .arg(&locked)
                .args(args)
                .output()
                .expect("run icacls")
        };
        let denied = icacls(&["/deny", "*S-1-1-0:(RD)"]);
        assert!(denied.status.success(), "icacls failed: {denied:?}");

        let out = scan_quiet(root);
        // Restore before any assertion so the temp dir can always be deleted.
        let restored = icacls(&["/remove:d", "*S-1-1-0"]);
        assert!(
            restored.status.success(),
            "icacls restore failed: {restored:?}"
        );

        let tree = &out.tree;
        let node = child_named(tree, tree.root, "locked");
        assert_eq!(node.kind(), NodeKind::Skipped(SkipReason::AccessDenied));
        assert_eq!(tree.root_node().size, 10);
        assert_eq!(out.skipped, 1);
        assert_consistent(tree);
    }
}
