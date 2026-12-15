//! The scan result: an arena of nodes that lives entirely in Rust, plus the queries the UI
//! uses to look at small pieces of it (the front-end never receives the whole tree).

use std::path::PathBuf;

use serde::Serialize;

use crate::error::{AppError, AppResult};

/// Index into [`ScanTree::nodes`].
pub type NodeId = u32;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SkipReason {
    /// The folder could not be listed (no permission).
    AccessDenied,
    /// Junction / symbolic link / mount point: never followed, to avoid loops.
    ReparsePoint,
    /// Any other I/O error while listing the folder.
    Error,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum NodeKind {
    File,
    Dir,
    Skipped(SkipReason),
}

#[derive(Debug, Clone)]
pub struct Node {
    /// Only the entry name, not the full path (saves memory). The root holds the scanned path.
    pub name: Box<str>,
    pub parent: Option<NodeId>,
    pub kind: NodeKind,
    /// Logical size for files; sum of the children for folders; 0 for skipped entries.
    pub size: u64,
    /// Number of files inside (recursive). 0 for files and skipped entries.
    pub file_count: u32,
    /// Sorted by size, largest first.
    pub children: Vec<NodeId>,
    /// Last write time, as a unix timestamp in seconds.
    pub modified: Option<i64>,
}

#[derive(Debug)]
pub struct ScanTree {
    /// Arena; a `NodeId` is an index into it.
    pub nodes: Vec<Node>,
    pub root: NodeId,
    pub root_path: PathBuf,
}

/// What a node is, as the UI sees it. The skip reason travels in [`NodeInfo::skip_reason`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum EntryKind {
    File,
    Dir,
    Skipped,
}

/// One node as sent to the UI. Mirrored by `NodeInfo` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NodeInfo {
    pub id: NodeId,
    pub parent: Option<NodeId>,
    pub name: String,
    pub kind: EntryKind,
    pub skip_reason: Option<SkipReason>,
    pub size: u64,
    pub file_count: u32,
    /// Number of direct children; a folder can only be entered when this is not 0.
    pub child_count: u32,
    pub modified: Option<i64>,
}

/// Answer of `get_node`: the node plus its full path.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NodeDetails {
    pub node: NodeInfo,
    pub path: String,
}

/// The children left out of a [`Children`] page, added together.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Others {
    pub count: u32,
    pub size: u64,
    pub file_count: u32,
}

/// Answer of `get_children`: the largest children, then the rest as one aggregate.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Children {
    pub items: Vec<NodeInfo>,
    pub others: Option<Others>,
}

/// One step of the breadcrumb.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Crumb {
    pub id: NodeId,
    pub name: String,
}

impl ScanTree {
    pub fn node(&self, id: NodeId) -> Option<&Node> {
        self.nodes.get(id as usize)
    }

    fn require(&self, id: NodeId) -> AppResult<&Node> {
        self.node(id).ok_or(AppError::NodeNotFound(id))
    }

    fn info(&self, id: NodeId, node: &Node) -> NodeInfo {
        let (kind, skip_reason) = match node.kind {
            NodeKind::File => (EntryKind::File, None),
            NodeKind::Dir => (EntryKind::Dir, None),
            NodeKind::Skipped(reason) => (EntryKind::Skipped, Some(reason)),
        };
        NodeInfo {
            id,
            parent: node.parent,
            name: node.name.to_string(),
            kind,
            skip_reason,
            size: node.size,
            file_count: node.file_count,
            child_count: u32::try_from(node.children.len()).unwrap_or(u32::MAX),
            modified: node.modified,
        }
    }

    /// The node `id` and its full path.
    pub fn get_node(&self, id: NodeId) -> AppResult<NodeDetails> {
        let node = self.require(id)?;
        let path = self.full_path(id).ok_or(AppError::NodeNotFound(id))?;
        Ok(NodeDetails {
            node: self.info(id, node),
            path: path.display().to_string(),
        })
    }

    /// The `limit` largest children of `id` (children are already sorted by size);
    /// the remaining ones are added together in [`Children::others`].
    pub fn get_children(&self, id: NodeId, limit: u32) -> AppResult<Children> {
        let node = self.require(id)?;
        let limit = usize::try_from(limit).unwrap_or(usize::MAX);
        let (shown, rest) = node.children.split_at(limit.min(node.children.len()));

        let mut items = Vec::with_capacity(shown.len());
        for &child in shown {
            items.push(self.info(child, self.require(child)?));
        }
        let others = if rest.is_empty() {
            None
        } else {
            let mut others = Others {
                count: u32::try_from(rest.len()).unwrap_or(u32::MAX),
                size: 0,
                file_count: 0,
            };
            for &child in rest {
                let child = self.require(child)?;
                others.size += child.size;
                others.file_count = others.file_count.saturating_add(match child.kind {
                    NodeKind::File => 1,
                    _ => child.file_count,
                });
            }
            Some(others)
        };
        Ok(Children { items, others })
    }

    /// The chain from the root down to `id` (both included).
    pub fn get_breadcrumb(&self, id: NodeId) -> AppResult<Vec<Crumb>> {
        let mut crumbs = Vec::new();
        let mut current = Some(id);
        while let Some(id) = current {
            let node = self.require(id)?;
            crumbs.push(Crumb {
                id,
                name: node.name.to_string(),
            });
            current = node.parent;
            // Parent links always point to a smaller index (the arena is built top-down),
            // so this cannot loop; the guard only protects against a corrupted tree.
            if crumbs.len() > self.nodes.len() {
                return Err(AppError::NodeNotFound(id));
            }
        }
        crumbs.reverse();
        Ok(crumbs)
    }

    pub fn root_node(&self) -> &Node {
        &self.nodes[self.root as usize]
    }

    /// Rebuilds the full path of a node by walking up the `parent` links.
    pub fn full_path(&self, id: NodeId) -> Option<PathBuf> {
        let mut names = Vec::new();
        let mut current = self.node(id)?;
        while let Some(parent) = current.parent {
            names.push(&*current.name);
            current = self.node(parent)?;
        }
        let mut path = self.root_path.clone();
        path.extend(names.iter().rev());
        Some(path)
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
        scanner::scan(root, &AtomicBool::new(false), |_| {})
            .expect("scan should succeed")
            .tree
    }

    /// Milestone 2 criterion: go 10+ levels down and back up again, never "entering the same
    /// folder". Each level holds a big file next to the next folder, so the folder is not
    /// always the first child.
    #[test]
    fn navigates_deep_and_back_without_repeating_a_folder() {
        const DEPTH: usize = 12;
        let dir = tempfile::tempdir().expect("tempdir");
        let mut path = dir.path().to_path_buf();
        for level in 0..DEPTH {
            write_file(&path.join(format!("big{level}.bin")), 10_000);
            path.push(format!("level{level}"));
        }
        write_file(&path.join("leaf.txt"), 1);
        let tree = scan(dir.path());

        let mut stack = vec![tree.root];
        for level in 0..DEPTH {
            let current = *stack.last().expect("stack is never empty");
            let children = tree.get_children(current, 100).expect("children");
            let next = children
                .items
                .iter()
                .find(|c| c.kind == EntryKind::Dir && c.child_count > 0)
                .unwrap_or_else(|| panic!("no folder to enter at level {level}"));
            assert_eq!(next.name, format!("level{level}"));
            assert_ne!(next.id, current, "entered the same folder at level {level}");
            assert!(!stack.contains(&next.id), "folder visited twice");
            assert_eq!(next.parent, Some(current));

            let crumbs = tree.get_breadcrumb(next.id).expect("breadcrumb");
            let crumb_ids: Vec<NodeId> = crumbs.iter().map(|c| c.id).collect();
            stack.push(next.id);
            assert_eq!(crumb_ids, stack, "breadcrumb must match the history");
        }

        let deepest = tree
            .get_node(*stack.last().expect("deepest"))
            .expect("node");
        assert_eq!(deepest.path, path.display().to_string());
        assert_eq!(deepest.node.size, 1);

        // Back up: every parent link leads exactly to the previous history entry.
        while stack.len() > 1 {
            let current = stack.pop().expect("current");
            let parent = tree.get_node(current).expect("node").node.parent;
            assert_eq!(parent, stack.last().copied());
        }
        assert_eq!(stack, [tree.root]);
        assert_eq!(tree.get_node(tree.root).expect("root").node.parent, None);
    }

    #[test]
    fn children_are_limited_and_the_rest_aggregated() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        for (name, size) in [("a", 500), ("b", 400), ("c", 300), ("d", 200)] {
            write_file(&root.join(format!("{name}.bin")), size);
        }
        write_file(&root.join("sub/x.bin"), 50);
        write_file(&root.join("sub/y.bin"), 50);
        let tree = scan(root);

        let page = tree.get_children(tree.root, 2).expect("children");
        let names: Vec<&str> = page.items.iter().map(|c| c.name.as_str()).collect();
        assert_eq!(names, ["a.bin", "b.bin"]);
        assert_eq!(
            page.others,
            Some(Others {
                count: 3,
                size: 600,
                file_count: 4
            })
        );

        let all = tree.get_children(tree.root, 100).expect("children");
        assert_eq!(all.items.len(), 5);
        assert_eq!(all.others, None);
        let total: u64 = all.items.iter().map(|c| c.size).sum();
        assert_eq!(total, tree.root_node().size);

        let none = tree.get_children(tree.root, 0).expect("children");
        assert!(none.items.is_empty());
        assert_eq!(none.others.map(|o| (o.count, o.size)), Some((5, 1_500)));

        // A file has no children.
        let file = all.items[0].id;
        assert_eq!(tree.get_children(file, 10).expect("file").items, []);
    }

    #[test]
    fn unknown_ids_are_errors() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("a.bin"), 1);
        let tree = scan(dir.path());
        let bad = tree.nodes.len() as NodeId;
        assert!(matches!(tree.get_node(bad), Err(AppError::NodeNotFound(id)) if id == bad));
        assert!(tree.get_children(bad, 10).is_err());
        assert!(tree.get_breadcrumb(bad).is_err());
    }

    #[test]
    fn serializes_in_camel_case() {
        let info = NodeInfo {
            id: 3,
            parent: Some(0),
            name: "loop".into(),
            kind: EntryKind::Skipped,
            skip_reason: Some(SkipReason::ReparsePoint),
            size: 0,
            file_count: 0,
            child_count: 0,
            modified: None,
        };
        let json = serde_json::to_string(&info).expect("json");
        assert!(json.contains(r#""kind":"skipped""#));
        assert!(json.contains(r#""skipReason":"reparsePoint""#));
        assert!(json.contains(r#""fileCount":0"#) && json.contains(r#""childCount":0"#));
    }
}
