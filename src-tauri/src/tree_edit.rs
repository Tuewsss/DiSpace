//! Changes to a finished tree without scanning everything again: removing an entry (moved
//! to the trash) and replacing a folder's contents with a fresh scan of it.
//!
//! IDs never move: removed or replaced entries stay in the arena, cut from their parent, and
//! [`ScanTree::is_alive`] reports them as gone. Their memory is freed by the next full scan.
//! Ancestors get new sizes and sorted children; their category is not recomputed.

use std::cmp::Reverse;

use crate::error::{AppError, AppResult};
use crate::tree::{NodeId, NodeKind, ScanTree};

/// Sizes that move up the tree when an entry is removed or replaced.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Totals {
    pub size: u64,
    pub allocated: u64,
    pub files: u32,
}

impl ScanTree {
    fn totals(&self, id: NodeId) -> Totals {
        let node = &self.nodes[id as usize];
        Totals {
            size: node.size,
            allocated: node.allocated,
            files: match node.kind {
                NodeKind::File => 1,
                _ => node.file_count,
            },
        }
    }

    /// Sorts the children of `parent` again after one of them changed size. The list is
    /// almost sorted already, which the stable sort handles in about linear time.
    fn resort(&mut self, parent: NodeId) {
        let mut children = std::mem::take(&mut self.nodes[parent as usize].children);
        children.sort_by_key(|&child| Reverse(self.nodes[child as usize].size));
        self.nodes[parent as usize].children = children;
    }

    /// Replaces `old` by `new` in the totals of `from` and every folder above it.
    fn adjust_up(&mut self, from: Option<NodeId>, old: Totals, new: Totals) {
        let mut current = from;
        while let Some(id) = current {
            let node = &mut self.nodes[id as usize];
            node.size = node.size.saturating_sub(old.size) + new.size;
            node.allocated = node.allocated.saturating_sub(old.allocated) + new.allocated;
            node.file_count = node
                .file_count
                .saturating_sub(old.files)
                .saturating_add(new.files);
            let parent = node.parent;
            if let Some(parent) = parent {
                self.resort(parent);
            }
            current = parent;
        }
    }

    /// Cuts `id` (and everything below it) from the tree, after it was moved to the trash.
    /// Returns what it held.
    pub fn detach(&mut self, id: NodeId) -> AppResult<Totals> {
        self.require_alive(id)?;
        let Some(parent) = self.nodes[id as usize].parent else {
            return Err(AppError::RootNotAllowed);
        };
        let removed = self.totals(id);
        self.nodes[parent as usize].children.retain(|&c| c != id);
        self.nodes[id as usize].parent = None;
        self.adjust_up(Some(parent), removed, Totals::default());
        Ok(removed)
    }

    /// Replaces the contents of folder `id` with `fresh`, a new scan of that same folder.
    pub fn graft(&mut self, id: NodeId, fresh: ScanTree) -> AppResult<()> {
        let node = self.require_alive(id)?;
        if node.kind != NodeKind::Dir {
            return Err(AppError::NotADirectory(node.name.to_string()));
        }
        let old = self.totals(id);
        for child in std::mem::take(&mut self.nodes[id as usize].children) {
            self.nodes[child as usize].parent = None;
        }

        // The fresh tree is built top-down from index 0 (its root, which becomes `id`); the
        // other entries are appended to the arena, their links shifted by `base - 1`.
        let base = NodeId::try_from(self.nodes.len()).map_err(|_| AppError::TreeTooLarge)?;
        let shift = |i: NodeId| if i == fresh.root { id } else { base + i - 1 };
        let mut entries = fresh.nodes.into_iter();
        let Some(fresh_root) = entries.next() else {
            return Err(AppError::NodeNotFound(id));
        };
        self.nodes.reserve(entries.len());
        for mut entry in entries {
            entry.parent = entry.parent.map(shift);
            for child in &mut entry.children {
                *child = shift(*child);
            }
            self.nodes.push(entry);
        }

        let target = &mut self.nodes[id as usize];
        target.children = fresh_root.children.into_iter().map(shift).collect();
        target.size = fresh_root.size;
        target.allocated = fresh_root.allocated;
        target.file_count = fresh_root.file_count;
        target.category = fresh_root.category;
        target.modified = fresh_root.modified;
        let parent = target.parent;
        let new = self.totals(id);
        if let Some(parent) = parent {
            self.resort(parent);
        }
        self.adjust_up(parent, old, new);
        Ok(())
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

    fn scan(root: &Path) -> ScanTree {
        scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree
    }

    fn find(tree: &ScanTree, name: &str) -> NodeId {
        tree.nodes
            .iter()
            .enumerate()
            .rev() // after a graft the live copy is the newest one
            .find(|(i, n)| &*n.name == name && tree.is_alive(*i as NodeId))
            .map(|(i, _)| i as NodeId)
            .unwrap_or_else(|| panic!("{name} not found"))
    }

    /// Walks the live tree: sizes add up, children are sorted, links point both ways.
    fn assert_consistent(tree: &ScanTree) {
        let mut stack = vec![tree.root];
        while let Some(id) = stack.pop() {
            let node = &tree.nodes[id as usize];
            let sizes: Vec<u64> = node
                .children
                .iter()
                .map(|&c| tree.nodes[c as usize].size)
                .collect();
            if node.kind == NodeKind::Dir {
                assert_eq!(
                    node.size,
                    sizes.iter().sum::<u64>(),
                    "size of {}",
                    node.name
                );
                let files: u32 = node.children.iter().map(|&c| tree.totals(c).files).sum();
                assert_eq!(node.file_count, files, "file count of {}", node.name);
            }
            assert!(
                sizes.windows(2).all(|w| w[0] >= w[1]),
                "{} unsorted",
                node.name
            );
            for &c in &node.children {
                assert_eq!(tree.nodes[c as usize].parent, Some(id));
                stack.push(c);
            }
        }
    }

    #[test]
    fn detach_updates_every_ancestor() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("a/b/big.bin"), 5_000);
        write_file(&root.join("a/b/small.bin"), 1_000);
        write_file(&root.join("c/mid.bin"), 4_000);
        let mut tree = scan(root);
        let (a, b, big) = (find(&tree, "a"), find(&tree, "b"), find(&tree, "big.bin"));
        // Before: a (6.000) comes before c (4.000).
        assert_eq!(tree.root_node().children[0], a);

        let removed = tree.detach(big).expect("detach");
        assert_eq!(
            removed,
            Totals {
                size: 5_000,
                allocated: 0,
                files: 1
            }
        );
        assert!(!tree.is_alive(big));
        assert!(tree.get_node(big).is_err());
        assert_eq!(tree.nodes[b as usize].size, 1_000);
        assert_eq!(tree.nodes[a as usize].file_count, 1);
        assert_eq!(tree.root_node().size, 5_000);
        // After: c (4.000) moved ahead of a (1.000).
        assert_eq!(tree.root_node().children[1], a);
        assert_consistent(&tree);

        // A removed folder takes its whole subtree with it.
        let small = find(&tree, "small.bin");
        tree.detach(a).expect("detach folder");
        assert!(!tree.is_alive(small));
        assert_eq!(tree.root_node().size, 4_000);
        assert_consistent(&tree);
    }

    #[test]
    fn detach_refuses_the_root_and_dead_entries() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("f.bin"), 10);
        let mut tree = scan(dir.path());
        assert!(matches!(
            tree.detach(tree.root),
            Err(AppError::RootNotAllowed)
        ));
        let f = find(&tree, "f.bin");
        tree.detach(f).expect("detach");
        assert!(matches!(tree.detach(f), Err(AppError::NodeNotFound(_))));
    }

    #[test]
    fn graft_replaces_a_folder_with_a_fresh_scan() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("data/old.bin"), 3_000);
        write_file(&root.join("data/sub/keep.bin"), 1_000);
        write_file(&root.join("other/x.bin"), 2_000);
        let mut tree = scan(root);
        let data = find(&tree, "data");
        let old = find(&tree, "old.bin");

        // The folder changes on disk: one file goes, two arrive.
        fs::remove_file(root.join("data/old.bin")).expect("remove");
        write_file(&root.join("data/new.bin"), 7_000);
        write_file(&root.join("data/sub/deep/more.bin"), 500);
        let fresh = scan(&root.join("data"));
        tree.graft(data, fresh).expect("graft");

        assert!(!tree.is_alive(old));
        assert_eq!(tree.nodes[data as usize].size, 8_500);
        assert_eq!(tree.nodes[data as usize].file_count, 3);
        assert_eq!(tree.root_node().size, 10_500);
        assert_eq!(tree.root_node().file_count, 4);
        let more = find(&tree, "more.bin");
        assert_eq!(
            tree.get_node(more).expect("more").path,
            root.join("data")
                .join("sub")
                .join("deep")
                .join("more.bin")
                .display()
                .to_string()
        );
        assert_eq!(tree.get_breadcrumb(more).expect("crumbs").len(), 5);
        assert_consistent(&tree);
    }
}
