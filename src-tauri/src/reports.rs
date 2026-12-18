//! Reports over a subtree: the largest files and the space per file extension.
//! Both walk the whole subtree once (no recursion, so depth does not matter).

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap};

use serde::Serialize;

use crate::category::{self, Category, MAX_EXTENSION};
use crate::error::AppResult;
use crate::tree::{NodeId, NodeInfo, NodeKind, ScanTree};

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

#[derive(Default)]
struct Tally {
    size: u64,
    allocated: u64,
    files: u32,
}

impl ScanTree {
    /// Calls `visit` for every file below `id` (any depth).
    fn for_each_file(&self, id: NodeId, mut visit: impl FnMut(NodeId, &crate::tree::Node)) {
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
        self.require_alive(id)?;
        let limit = limit.min(MAX_REPORT_ITEMS) as usize;
        if limit == 0 {
            return Ok(Vec::new());
        }
        // Min-heap of the best `limit` so far: the smallest of them is on top.
        let mut heap: BinaryHeap<Reverse<(u64, NodeId)>> = BinaryHeap::with_capacity(limit + 1);
        self.for_each_file(id, |file, node| {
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
