//! Reports over a subtree: the largest files and the space per file extension.
//! Both walk the whole subtree once (no recursion, so depth does not matter).

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap, HashSet};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::category::{self, Category, MAX_EXTENSION};
use crate::error::AppResult;
use crate::recognize::KnownKind;
use crate::tree::{Node, NodeId, NodeInfo, NodeKind, ScanTree};

/// Most items a report returns, whatever the UI asks for.
pub const MAX_REPORT_ITEMS: u32 = 1_000;

/// A file of the "Maiores arquivos" tab. Mirrored by `FileEntry` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub node: NodeInfo,
    /// Full path of the folder that holds the file.
    pub folder: String,
}

/// One line of the "Por tipo" tab. Mirrored by `ExtensionStat` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionStat {
    /// Lowercase, without the dot; empty for files without an extension.
    pub extension: String,
    pub category: Category,
    pub size: u64,
    /// Size on disk; `None` when the scan did not measure it.
    pub allocated: Option<u64>,
    pub file_count: u32,
}

/// The extensions left out of the list, added together.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionOthers {
    pub extension_count: u32,
    pub size: u64,
    pub file_count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtensionStats {
    pub items: Vec<ExtensionStat>,
    pub others: Option<ExtensionOthers>,
}

/// Which files "Maiores arquivos" lists: all of them, or only the "grandes e velhos", and
/// maybe only one category. Mirrored by `FileFilter` in `src/lib/api.ts`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileFilter {
    /// Smallest size, in bytes.
    #[serde(default)]
    pub min_size: u64,
    /// Only files last written before this time (unix seconds); files with no known date are
    /// left out then.
    #[serde(default)]
    pub modified_before: Option<i64>,
    #[serde(default)]
    pub category: Option<Category>,
    /// Leave out the files of programs: recognized games, apps and parts of Windows, and the
    /// folders programs keep their files in (Windows, Program Files, ProgramData, AppData).
    /// Deleting one of those breaks a program, so they are never "forgotten" files.
    #[serde(default)]
    pub skip_programs: bool,
}

/// 1980-01-02 in unix seconds. Earlier dates are placeholders, not real ones: files unpacked
/// from a zip without a date get the zip epoch (1980-01-01), which shows as 31/12/1979 in
/// Brazil.
const FIRST_REAL_DATE: i64 = 315_619_200;

impl FileFilter {
    fn accepts(&self, node: &Node) -> bool {
        node.size >= self.min_size
            && self.modified_before.is_none_or(|limit| {
                node.modified()
                    .is_some_and(|m| (FIRST_REAL_DATE..limit).contains(&m))
            })
            && self.category.is_none_or(|c| node.category == c)
    }
}

/// Where programs keep their files, from the environment: Windows, Program Files,
/// ProgramData and the user's AppData.
pub(crate) fn program_paths() -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = [
        "SystemRoot",
        "ProgramFiles",
        "ProgramFiles(x86)",
        "ProgramW6432",
        "ProgramData",
    ]
    .iter()
    .filter_map(std::env::var_os)
    .map(PathBuf::from)
    .collect();
    if let Some(profile) = std::env::var_os("USERPROFILE") {
        out.push(PathBuf::from(profile).join("AppData"));
    }
    out
}

#[derive(Default)]
struct Tally {
    size: u64,
    allocated: u64,
    files: u32,
}

impl ScanTree {
    /// Calls `visit` for every file below `id` (any depth).
    pub(crate) fn for_each_file(&self, id: NodeId, mut visit: impl FnMut(NodeId, &Node)) {
        let mut stack = vec![id];
        while let Some(current) = stack.pop() {
            let Some(node) = self.node(current) else {
                continue;
            };
            match node.kind() {
                NodeKind::File => visit(current, node),
                NodeKind::Dir => stack.extend_from_slice(self.children_of(node)),
                NodeKind::Skipped(_) => {}
            }
        }
    }

    /// The `limit` largest files below `id`, largest first.
    pub fn top_files(&self, id: NodeId, limit: u32) -> AppResult<Vec<FileEntry>> {
        self.top_files_where(id, limit, FileFilter::default())
    }

    /// The `limit` largest files below `id` that `filter` accepts, largest first.
    pub fn top_files_where(
        &self,
        id: NodeId,
        limit: u32,
        filter: FileFilter,
    ) -> AppResult<Vec<FileEntry>> {
        self.require_alive(id)?;
        let limit = limit.min(MAX_REPORT_ITEMS) as usize;
        if limit == 0 {
            return Ok(Vec::new());
        }
        let programs = if filter.skip_programs {
            self.program_folders(&program_paths())
        } else {
            HashSet::new()
        };
        // Min-heap of the best `limit` so far: the smallest of them is on top.
        let mut heap: BinaryHeap<Reverse<(u64, NodeId)>> = BinaryHeap::with_capacity(limit + 1);
        self.for_each_file(id, |file, node| {
            // The cheap checks first: only the few files that pass them walk up the tree.
            if !filter.accepts(node) || self.has_ancestor_in(file, &programs) {
                return;
            }
            if heap.len() < limit {
                heap.push(Reverse((node.size, file)));
            } else if heap
                .peek()
                .is_some_and(|Reverse((min, _))| node.size > *min)
            {
                heap.pop();
                heap.push(Reverse((node.size, file)));
            }
        });

        let mut best: Vec<(u64, NodeId)> = heap.into_iter().map(|Reverse(item)| item).collect();
        best.sort_unstable_by(|a, b| b.cmp(a));
        let mut out = Vec::with_capacity(best.len());
        for (_, file) in best {
            let node = self.require(file)?;
            let folder = node
                .parent()
                .and_then(|parent| self.full_path(parent))
                .map(|p| p.display().to_string())
                .unwrap_or_default();
            out.push(FileEntry {
                node: self.info(file, node),
                folder,
            });
        }
        Ok(out)
    }

    /// The folders whose files belong to programs: recognized games, apps, launchers and parts
    /// of Windows, plus `paths` that are in the tree.
    pub(crate) fn program_folders(&self, paths: &[PathBuf]) -> HashSet<NodeId> {
        let mut out: HashSet<NodeId> = self
            .known
            .items()
            .iter()
            .filter(|item| item.kind != KnownKind::Cache)
            .map(|item| item.node_id)
            .collect();
        out.extend(paths.iter().filter_map(|path| self.find_path(path)));
        // Tools keep their programs and data in dot folders of the user folder (.vscode,
        // .local, .cargo...), never the user's own files.
        if let Some(home) =
            std::env::var_os("USERPROFILE").and_then(|h| self.find_path(Path::new(&h)))
            && let Some(node) = self.node(home)
        {
            out.extend(self.children_of(node).iter().copied().filter(|&c| {
                self.node(c)
                    .is_some_and(|n| self.name_of(n).starts_with('.'))
            }));
        }
        out
    }

    /// `id` lies below one of `folders` (never true for an empty set).
    pub(crate) fn has_ancestor_in(&self, id: NodeId, folders: &HashSet<NodeId>) -> bool {
        if folders.is_empty() {
            return false;
        }
        let mut current = self.node(id).and_then(Node::parent);
        while let Some(at) = current {
            if folders.contains(&at) {
                return true;
            }
            current = self.node(at).and_then(Node::parent);
        }
        false
    }

    /// Space per extension below `id`, largest first; past `limit` the rest is added together.
    pub fn top_extensions(&self, id: NodeId, limit: u32) -> AppResult<ExtensionStats> {
        self.require_alive(id)?;
        let mut tallies: HashMap<Box<str>, Tally> = HashMap::new();
        let mut buf = [0u8; MAX_EXTENSION];
        self.for_each_file(id, |file, node| {
            let ext = category::lower_extension(self.name_of(node), &mut buf).unwrap_or("");
            let add = |tally: &mut Tally| {
                tally.size += node.size;
                tally.allocated += self.allocated_of(file);
                tally.files = tally.files.saturating_add(1);
            };
            // Look up by &str first: a key is allocated only for a new extension.
            if let Some(tally) = tallies.get_mut(ext) {
                add(tally);
            } else {
                add(tallies.entry(ext.into()).or_default());
            }
        });

        let mut all: Vec<(Box<str>, Tally)> = tallies.into_iter().collect();
        all.sort_unstable_by(|a, b| b.1.size.cmp(&a.1.size).then_with(|| a.0.cmp(&b.0)));
        let limit = limit.min(MAX_REPORT_ITEMS) as usize;
        let rest = all.split_off(limit.min(all.len()));

        let items = all
            .into_iter()
            .map(|(ext, tally)| ExtensionStat {
                category: if ext.is_empty() {
                    Category::Other
                } else {
                    Category::from_extension(&ext)
                },
                extension: ext.into(),
                size: tally.size,
                allocated: self.has_allocated.then_some(tally.allocated),
                file_count: tally.files,
            })
            .collect();
        let others = (!rest.is_empty()).then(|| ExtensionOthers {
            extension_count: u32::try_from(rest.len()).unwrap_or(u32::MAX),
            size: rest.iter().map(|(_, t)| t.size).sum(),
            file_count: rest
                .iter()
                .fold(0u32, |acc, (_, t)| acc.saturating_add(t.files)),
        });
        Ok(ExtensionStats { items, others })
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;
    use std::sync::atomic::AtomicBool;

    use super::*;
    use crate::scanner;

    fn write_file(path: &Path, size: usize) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).expect("create parent");
        }
        fs::write(path, vec![0u8; size]).expect("write file");
    }

    fn sample() -> (tempfile::TempDir, ScanTree) {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("a/movie.MKV"), 9_000);
        write_file(&root.join("a/b/clip.mkv"), 4_000);
        write_file(&root.join("a/b/c/photo.jpg"), 3_000);
        write_file(&root.join("notes.txt"), 500);
        write_file(&root.join("README"), 100);
        write_file(&root.join("x/y/z/old.jpg"), 2_000);
        let tree = scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        (dir, tree)
    }

    #[test]
    fn top_files_finds_the_largest_at_any_depth() {
        let (dir, tree) = sample();
        let top = tree.top_files(tree.root, 3).expect("top files");
        let names: Vec<&str> = top.iter().map(|f| f.node.name.as_str()).collect();
        assert_eq!(names, ["movie.MKV", "clip.mkv", "photo.jpg"]);
        assert_eq!(
            top[2].folder,
            dir.path()
                .join("a")
                .join("b")
                .join("c")
                .display()
                .to_string()
        );

        let all = tree.top_files(tree.root, 100).expect("top files");
        assert_eq!(all.len(), 6);
        assert!(all.windows(2).all(|w| w[0].node.size >= w[1].node.size));
        assert!(tree.top_files(tree.root, 0).expect("empty").is_empty());
    }

    #[test]
    fn filters_big_and_old_files() {
        use std::time::{Duration, SystemTime};

        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        let two_years_ago = SystemTime::now() - Duration::from_secs(2 * 365 * 24 * 3600);
        let age = |rel: &str, size: usize, when: Option<SystemTime>| {
            let path = root.join(rel);
            write_file(&path, size);
            if let Some(when) = when {
                fs::File::options()
                    .write(true)
                    .open(&path)
                    .and_then(|f| f.set_modified(when))
                    .expect("set modified");
            }
        };
        age("old/movie.mkv", 5_000, Some(two_years_ago));
        age("old/small.mkv", 50, Some(two_years_ago));
        age("old/backup.zip", 4_000, Some(two_years_ago));
        age("new/fresh.mkv", 9_000, None);
        // The zip epoch (1980-01-01 UTC): a placeholder, not a real date.
        age(
            "chrome/weights.bin",
            8_000,
            Some(SystemTime::UNIX_EPOCH + Duration::from_secs(315_532_800)),
        );
        age("Games/Portal/pak01.vpk", 7_000, Some(two_years_ago));
        let mut tree = scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        tree.known = crate::recognize::index(
            &tree,
            vec![crate::recognize::Candidate::new(
                root.join("Games/Portal"),
                "Portal",
                KnownKind::Game,
                crate::recognize::Source::Steam,
            )],
        );

        let one_year_ago = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .expect("now")
            .as_secs() as i64
            - 365 * 24 * 3600;
        let names = |filter: FileFilter| -> Vec<String> {
            tree.top_files_where(tree.root, 10, filter)
                .expect("top files")
                .into_iter()
                .map(|f| f.node.name)
                .collect()
        };
        let old = FileFilter {
            min_size: 1_000,
            modified_before: Some(one_year_ago),
            category: None,
            skip_programs: false,
        };
        // weights.bin is left out: its date is a placeholder.
        assert_eq!(names(old), ["pak01.vpk", "movie.mkv", "backup.zip"]);
        // The game's file belongs to a program.
        let old = FileFilter {
            skip_programs: true,
            ..old
        };
        assert_eq!(names(old), ["movie.mkv", "backup.zip"]);
        assert_eq!(
            names(FileFilter {
                category: Some(Category::Video),
                ..old
            }),
            ["movie.mkv"]
        );
        assert_eq!(
            names(FileFilter {
                category: Some(Category::Video),
                ..FileFilter::default()
            }),
            ["fresh.mkv", "movie.mkv", "small.mkv"]
        );
    }

    #[test]
    fn top_files_stays_inside_the_folder() {
        let (_dir, tree) = sample();
        let x = tree
            .children_of(tree.root_node())
            .iter()
            .copied()
            .find(|&c| tree.node(c).is_some_and(|n| tree.name_of(n) == "x"));
        let top = tree.top_files(x.expect("x"), 10).expect("top files");
        let names: Vec<&str> = top.iter().map(|f| f.node.name.as_str()).collect();
        assert_eq!(names, ["old.jpg"]);
    }

    #[test]
    fn extensions_are_grouped_case_insensitively() {
        let (_dir, tree) = sample();
        let stats = tree.top_extensions(tree.root, 2).expect("extensions");
        let lines: Vec<(&str, u64, u32)> = stats
            .items
            .iter()
            .map(|s| (s.extension.as_str(), s.size, s.file_count))
            .collect();
        assert_eq!(lines, [("mkv", 13_000, 2), ("jpg", 5_000, 2)]);
        assert_eq!(stats.items[0].category, Category::Video);
        assert_eq!(stats.items[0].allocated, None);
        assert_eq!(
            stats.others,
            Some(ExtensionOthers {
                extension_count: 2,
                size: 600,
                file_count: 2
            })
        );

        let all = tree.top_extensions(tree.root, 100).expect("extensions");
        let no_ext = all.items.iter().find(|s| s.extension.is_empty());
        assert_eq!(
            no_ext.map(|s| (s.size, s.category)),
            Some((100, Category::Other))
        );
        let total: u64 = all.items.iter().map(|s| s.size).sum();
        assert_eq!(total, tree.root_node().size);
    }
}
