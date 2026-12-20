//! "O que cresceu": a small picture of the disk (the folders of the first levels and their
//! sizes), kept so every scan can say what grew since the last cleanup.
//!
//! One file per scanned root: `<hash of the root>.bin` in the app's local data folder. It is
//! written by the first scan of a root and then replaced after every cleanup (the "Limpar"
//! tab, or anything moved to the Recycle Bin); plain scans only read it. Only folders of at
//! least [`MIN_SIZE`] and up to [`MAX_DEPTH`] levels below the root go in, so a whole drive
//! fits in about a megabyte.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::io;
use std::path::Path;

use serde::Serialize;

use crate::recognize::KnownBadge;
use crate::tree::{NodeId, NodeKind, ScanTree};

const MAGIC: &[u8; 4] = b"DSPS";
/// 2 added [`Reason`]; version 1 files read as [`Reason::FirstScan`].
const VERSION: u8 = 2;

/// When a snapshot was taken. Mirrored by `SnapshotReason` in `src/lib/api.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Reason {
    /// The first scan of the root: the starting point until a cleanup.
    FirstScan,
    /// Right after a cleanup.
    Cleanup,
}

impl Reason {
    fn code(self) -> u8 {
        match self {
            Reason::FirstScan => 0,
            Reason::Cleanup => 1,
        }
    }

    fn from_code(code: u8) -> Option<Reason> {
        match code {
            0 => Some(Reason::FirstScan),
            1 => Some(Reason::Cleanup),
            _ => None,
        }
    }
}

/// Levels below the root kept in a snapshot: enough for `Users\ana\AppData\Local\<app>`
/// and `...\steamapps\common\<game>`.
pub const MAX_DEPTH: usize = 5;
/// Smaller folders are left out (they never make a change worth showing).
pub const MIN_SIZE: u64 = 1 << 20;
/// Smaller changes are not listed.
const MIN_CHANGE: u64 = 64 << 20;
/// A folder is left out of the list when one folder inside it explains this much of its
/// change: "Users\ana\AppData\Local\Temp +10 GB" says more than "Users +10 GB".
const EXPLAINED: f64 = 0.8;
/// Most changes listed.
const MAX_CHANGES: usize = 30;

/// The folders of one scan and their sizes.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Snapshot {
    /// Unix seconds.
    pub taken_at: i64,
    pub reason: Reason,
    /// The scanned path.
    pub root: String,
    /// Path relative to the root (`""` for the root itself, `\` between folders) and size.
    entries: Vec<(String, u64)>,
    /// Lowercase path → index in `entries` (Windows paths ignore case).
    index: HashMap<String, usize>,
}

impl Snapshot {
    fn new(taken_at: i64, reason: Reason, root: String, entries: Vec<(String, u64)>) -> Snapshot {
        let index = entries
            .iter()
            .enumerate()
            .map(|(i, (path, _))| (path.to_lowercase(), i))
            .collect();
        Snapshot {
            taken_at,
            reason,
            root,
            entries,
            index,
        }
    }

    /// The folders of `tree` worth keeping.
    pub fn of(tree: &ScanTree, taken_at: i64, reason: Reason) -> Snapshot {
        let mut entries = Vec::new();
        tree.walk_dirs(|_, path, size, _| {
            // Paths are stored with a 16-bit length; longer ones (never seen) are left out.
            let keep = path.len() <= usize::from(u16::MAX) && (path.is_empty() || size >= MIN_SIZE);
            if keep {
                entries.push((path.to_string(), size));
            }
            keep
        });
        Snapshot::new(
            taken_at,
            reason,
            tree.root_path.display().to_string(),
            entries,
        )
    }

    fn size_of(&self, key: &str) -> Option<u64> {
        self.index.get(key).map(|&i| self.entries[i].1)
    }

    fn encode(&self) -> Vec<u8> {
        let mut out = Vec::with_capacity(32 + self.entries.len() * 48);
        out.extend_from_slice(MAGIC);
        out.push(VERSION);
        out.push(self.reason.code());
        out.extend_from_slice(&self.taken_at.to_le_bytes());
        put_str(&mut out, &self.root);
        out.extend_from_slice(
            &u32::try_from(self.entries.len())
                .unwrap_or(u32::MAX)
                .to_le_bytes(),
        );
        for (path, size) in &self.entries {
            put_str(&mut out, path);
            out.extend_from_slice(&size.to_le_bytes());
        }
        out
    }

    /// `None` for anything that is not a snapshot of a known version.
    fn decode(bytes: &[u8]) -> Option<Snapshot> {
        let mut r = Reader { bytes, at: 0 };
        if r.take(4)? != MAGIC {
            return None;
        }
        let reason = match r.take(1)?[0] {
            1 => Reason::FirstScan,
            2 => Reason::from_code(r.take(1)?[0])?,
            _ => return None,
        };
        let taken_at = i64::from_le_bytes(r.take(8)?.try_into().ok()?);
        let root = r.str()?;
        let count = u32::from_le_bytes(r.take(4)?.try_into().ok()?) as usize;
        let mut entries = Vec::with_capacity(count.min(1 << 20));
        for _ in 0..count {
            let path = r.str()?;
            let size = u64::from_le_bytes(r.take(8)?.try_into().ok()?);
            entries.push((path, size));
        }
        Some(Snapshot::new(taken_at, reason, root, entries))
    }
}

fn put_str(out: &mut Vec<u8>, text: &str) {
    let bytes = &text.as_bytes()[..text.len().min(u16::MAX as usize)];
    out.extend_from_slice(&(bytes.len() as u16).to_le_bytes());
    out.extend_from_slice(bytes);
}

struct Reader<'a> {
    bytes: &'a [u8],
    at: usize,
}

impl<'a> Reader<'a> {
    fn take(&mut self, n: usize) -> Option<&'a [u8]> {
        let slice = self.bytes.get(self.at..self.at + n)?;
        self.at += n;
        Some(slice)
    }

    fn str(&mut self) -> Option<String> {
        let len = u16::from_le_bytes(self.take(2)?.try_into().ok()?) as usize;
        String::from_utf8(self.take(len)?.to_vec()).ok()
    }
}

/// FNV-1a: stable across Rust versions, unlike `DefaultHasher`, so the file name of a root
/// never changes.
fn fnv1a(text: &str) -> u64 {
    text.bytes().fold(0xcbf2_9ce4_8422_2325, |hash, byte| {
        (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3)
    })
}

fn normalize(root: &str) -> String {
    root.replace('/', "\\")
        .trim_end_matches('\\')
        .to_lowercase()
}

fn file_for(dir: &Path, root: &str) -> std::path::PathBuf {
    dir.join(format!("{:016x}.bin", fnv1a(&normalize(root))))
}

/// The last snapshot of `root` kept in `dir`; `None` when there is none or it is unreadable.
pub fn load(dir: &Path, root: &Path) -> Option<Snapshot> {
    let root = root.display().to_string();
    let bytes = fs::read(file_for(dir, &root)).ok()?;
    let snapshot = Snapshot::decode(&bytes)?;
    // Two roots with the same hash: not ours.
    (normalize(&snapshot.root) == normalize(&root)).then_some(snapshot)
}

/// Replaces the snapshot of its root in `dir`. Written aside and then renamed, so a crash
/// never leaves half a file.
pub fn save(dir: &Path, snapshot: &Snapshot) -> io::Result<()> {
    fs::create_dir_all(dir)?;
    let file = file_for(dir, &snapshot.root);
    let temp = file.with_extension("tmp");
    fs::write(&temp, snapshot.encode())?;
    fs::rename(&temp, &file)
}

/// Deletes every snapshot.
pub fn clear(dir: &Path) -> io::Result<()> {
    match fs::remove_dir_all(dir) {
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(()),
        other => other,
    }
}

/// One folder that grew or shrank. Mirrored by `Change` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Change {
    /// `None` when the folder is gone.
    pub node_id: Option<NodeId>,
    /// The recognized name, else the folder name.
    pub name: String,
    /// Relative to the scanned root.
    pub path: String,
    pub before: u64,
    pub now: u64,
    pub known: Option<KnownBadge>,
}

/// Answer of `get_growth`. Mirrored by `Growth` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Growth {
    /// When the snapshot compared with was taken (unix seconds).
    pub previous_at: i64,
    /// What it was taken after: the first scan, or a cleanup.
    pub since: Reason,
    pub before: u64,
    pub now: u64,
    /// Largest changes first.
    pub changes: Vec<Change>,
}

struct Row {
    key: String,
    node_id: Option<NodeId>,
    path: String,
    before: u64,
    now: u64,
}

impl Row {
    fn delta(&self) -> i128 {
        i128::from(self.now) - i128::from(self.before)
    }
}

fn parent_key(key: &str) -> &str {
    key.rsplit_once('\\').map_or("", |(parent, _)| parent)
}

impl ScanTree {
    /// Visits the folders of the first [`MAX_DEPTH`] levels, parents before children, with
    /// their path relative to the root. `visit` returns whether to go inside.
    fn walk_dirs(&self, mut visit: impl FnMut(NodeId, &str, u64, usize) -> bool) {
        let mut stack = vec![(self.root, String::new(), 0usize)];
        while let Some((id, path, depth)) = stack.pop() {
            let Some(node) = self.node(id) else { continue };
            if !visit(id, &path, node.size, depth) || depth == MAX_DEPTH {
                continue;
            }
            for &child in self.children_of(node) {
                let Some(child_node) = self.node(child) else {
                    continue;
                };
                if child_node.kind() != NodeKind::Dir {
                    continue;
                }
                let name = self.name_of(child_node);
                let child_path = if path.is_empty() {
                    name.to_string()
                } else {
                    format!("{path}\\{name}")
                };
                stack.push((child, child_path, depth + 1));
            }
        }
    }

    /// What changed since `previous`, a snapshot of the same root.
    pub fn growth(&self, previous: &Snapshot) -> Growth {
        let mut rows = Vec::new();
        let mut seen = HashSet::new();
        self.walk_dirs(|id, path, size, _| {
            let key = path.to_lowercase();
            let before = previous.size_of(&key);
            // Below the size kept and new: nothing inside it can make a change worth showing.
            if before.is_none() && size < MIN_SIZE {
                return false;
            }
            seen.insert(key.clone());
            rows.push(Row {
                key,
                node_id: Some(id),
                path: path.to_string(),
                before: before.unwrap_or(0),
                now: size,
            });
            true
        });
        for (path, size) in &previous.entries {
            let key = path.to_lowercase();
            if !seen.contains(&key) {
                rows.push(Row {
                    key,
                    node_id: None,
                    path: path.clone(),
                    before: *size,
                    now: 0,
                });
            }
        }

        let root = rows.iter().find(|row| row.key.is_empty());
        let (before, now) = root.map_or((0, self.root_node().size), |row| (row.before, row.now));

        let big =
            |row: &Row| !row.key.is_empty() && row.delta().unsigned_abs() >= u128::from(MIN_CHANGE);
        // For every folder, the largest change of the same sign among the big ones inside it.
        let mut explained: HashMap<(&str, bool), i128> = HashMap::new();
        for row in rows.iter().filter(|row| big(row)) {
            let grew = row.delta() > 0;
            let mut key = parent_key(&row.key);
            loop {
                let best = explained.entry((key, grew)).or_insert(0);
                *best = (*best).max(row.delta().abs());
                if key.is_empty() {
                    break;
                }
                key = parent_key(key);
            }
        }
        let mut changes: Vec<&Row> = rows
            .iter()
            .filter(|row| big(row))
            .filter(|row| {
                let inside = explained
                    .get(&(row.key.as_str(), row.delta() > 0))
                    .copied()
                    .unwrap_or(0);
                (inside as f64) < row.delta().abs() as f64 * EXPLAINED
            })
            .collect();
        changes.sort_by(|a, b| {
            b.delta()
                .abs()
                .cmp(&a.delta().abs())
                .then_with(|| a.key.cmp(&b.key))
        });
        changes.truncate(MAX_CHANGES);

        Growth {
            previous_at: previous.taken_at,
            since: previous.reason,
            before,
            now,
            changes: changes
                .into_iter()
                .map(|row| {
                    let known = row.node_id.and_then(|id| self.known.badge(id));
                    let folder = row
                        .path
                        .rsplit('\\')
                        .next()
                        .unwrap_or(&row.path)
                        .to_string();
                    Change {
                        node_id: row.node_id,
                        name: known.as_ref().map_or(folder, |badge| badge.name.clone()),
                        path: row.path.clone(),
                        before: row.before,
                        now: row.now,
                        known,
                    }
                })
                .collect(),
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::AtomicBool;

    use super::*;
    use crate::scanner;

    const MB: usize = 1 << 20;

    fn write_file(path: &Path, size: usize) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).expect("create parent");
        }
        fs::write(path, vec![0u8; size]).expect("write file");
    }

    fn scan(root: &Path) -> ScanTree {
        scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree
    }

    /// Manual: `cargo test --release -- --ignored --nocapture snapshot_of_system_drive`.
    #[test]
    #[ignore]
    fn snapshot_of_system_drive() {
        let tree = scan(Path::new("C:\\"));
        let started = std::time::Instant::now();
        let snapshot = Snapshot::of(&tree, 0, Reason::FirstScan);
        let built = started.elapsed();
        let bytes = snapshot.encode().len();
        let started = std::time::Instant::now();
        let growth = tree.growth(&snapshot);
        println!(
            "{} folders, {:.2} MiB, built in {built:?}, compared in {:?}, {} changes",
            snapshot.entries.len(),
            bytes as f64 / f64::from(1 << 20),
            started.elapsed(),
            growth.changes.len()
        );
    }

    #[test]
    fn keeps_the_first_levels_and_reads_back() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path().join("disk");
        write_file(&root.join("Big/a.bin"), 2 * MB);
        write_file(&root.join("Small/a.bin"), 10);
        write_file(&root.join("Big/1/2/3/4/5/deep.bin"), 2 * MB);
        let tree = scan(&root);
        let snapshot = Snapshot::of(&tree, 1_700_000_000, Reason::Cleanup);
        let paths: Vec<&str> = snapshot.entries.iter().map(|(p, _)| p.as_str()).collect();
        assert!(paths.contains(&"") && paths.contains(&"Big") && paths.contains(&r"Big\1\2\3"));
        // Too small, and too deep.
        assert!(!paths.contains(&"Small") && !paths.contains(&r"Big\1\2\3\4\5"));
        assert!(paths.contains(&r"Big\1\2\3\4"));

        let store = dir.path().join("snapshots");
        save(&store, &snapshot).expect("save");
        assert_eq!(load(&store, &root), Some(snapshot.clone()));
        // Same root written differently.
        let other_case = root.display().to_string().to_uppercase() + "\\";
        assert!(load(&store, Path::new(&other_case)).is_some());
        assert_eq!(load(&store, &dir.path().join("elsewhere")), None);
        assert_eq!(Snapshot::decode(b"DSPS\x09"), None);
        // A version 1 file (no reason byte) reads as the first scan.
        let mut v1 = snapshot.encode();
        v1[4] = 1;
        v1.remove(5);
        let old = Snapshot::decode(&v1).expect("version 1");
        assert_eq!(
            (old.reason, old.taken_at),
            (Reason::FirstScan, 1_700_000_000)
        );
        assert_eq!(old.entries, snapshot.entries);
        clear(&store).expect("clear");
        assert_eq!(load(&store, &root), None);
        clear(&store).expect("clear twice");
    }

    #[test]
    fn lists_the_folders_that_explain_the_change() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("Users/ana/AppData/Local/Temp/old.bin"), 70 * MB);
        write_file(&root.join("Users/ana/Docs/a.bin"), 2 * MB);
        write_file(&root.join("Games/Old/game.bin"), 100 * MB);
        write_file(&root.join("Stable/s.bin"), 5 * MB);
        let before = Snapshot::of(&scan(root), 42, Reason::Cleanup);

        // Temp grows by 200 MB, a new game arrives, the old one is gone, Docs grows a bit.
        write_file(&root.join("Users/ana/AppData/Local/Temp/new.bin"), 200 * MB);
        write_file(&root.join("Games/New/game.bin"), 80 * MB);
        fs::remove_dir_all(root.join("Games/Old")).expect("remove");
        write_file(&root.join("Users/ana/Docs/b.bin"), 3 * MB);
        let tree = scan(root);
        let growth = tree.growth(&before);

        assert_eq!((growth.previous_at, growth.since), (42, Reason::Cleanup));
        assert_eq!(
            growth.now - growth.before,
            (200 + 80 + 3) as u64 * MB as u64 - 100 * MB as u64
        );
        let listed: Vec<(&str, i128)> = growth
            .changes
            .iter()
            .map(|c| {
                (
                    c.path.as_str(),
                    (i128::from(c.now) - i128::from(c.before)) / MB as i128,
                )
            })
            .collect();
        // Temp explains Users, Users\ana...; "Games" is mixed (+80, -100) and its net -20 MB
        // is too small; Docs (+3 MB) and Stable are too small.
        assert_eq!(
            listed,
            [
                (r"Users\ana\AppData\Local\Temp", 200),
                (r"Games\Old", -100),
                (r"Games\New", 80)
            ]
        );
        assert_eq!(growth.changes[1].node_id, None);
        assert_eq!(growth.changes[1].name, "Old");
        assert!(growth.changes[0].node_id.is_some());
    }
}
