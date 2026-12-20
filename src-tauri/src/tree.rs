//! The scan result: an arena of nodes that lives entirely in Rust, plus the queries the UI
//! uses to look at small pieces of it (the front-end never receives the whole tree).

use std::collections::HashMap;
use std::path::{Component, Path, PathBuf, Prefix};

use serde::Serialize;

use crate::category::Category;
use crate::error::{AppError, AppResult};
use crate::recognize::{Known, KnownBadge, Verdict};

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

impl NodeKind {
    fn pack(self) -> u8 {
        match self {
            NodeKind::File => 0,
            NodeKind::Dir => 1,
            NodeKind::Skipped(SkipReason::AccessDenied) => 2,
            NodeKind::Skipped(SkipReason::ReparsePoint) => 3,
            NodeKind::Skipped(SkipReason::Error) => 4,
        }
    }

    fn unpack(code: u8) -> NodeKind {
        match code {
            0 => NodeKind::File,
            1 => NodeKind::Dir,
            2 => NodeKind::Skipped(SkipReason::AccessDenied),
            3 => NodeKind::Skipped(SkipReason::ReparsePoint),
            _ => NodeKind::Skipped(SkipReason::Error),
        }
    }
}

/// Marks "no parent" in [`Node`] (the root, or an entry cut from the tree).
const NO_PARENT: NodeId = NodeId::MAX;

/// Packs a last write time into 4 bytes: unix seconds, 0 when unknown (times before 1970
/// count as unknown; `u32` lasts until 2106).
pub(crate) fn pack_time(time: Option<i64>) -> u32 {
    match time {
        Some(secs) if secs > 0 => u32::try_from(secs).unwrap_or(u32::MAX),
        _ => 0,
    }
}

/// One entry of the arena: 40 bytes and no heap allocation of its own. The name lives in
/// [`ScanTree::names`] and the list of children in [`ScanTree::children`]; read them through
/// [`ScanTree::name_of`] and [`ScanTree::children_of`].
#[derive(Debug, Clone, Copy)]
pub struct Node {
    /// Logical size for files; sum of the children for folders; 0 for skipped entries.
    pub size: u64,
    /// Byte range of the name in [`ScanTree::names`]. Only the entry name, not the full
    /// path; the root holds the scanned path.
    pub(crate) name_off: u32,
    pub(crate) name_len: u32,
    /// [`NO_PARENT`] for the root and for entries cut from the tree.
    pub(crate) parent: NodeId,
    /// Range in [`ScanTree::children`], sorted by size, largest first.
    pub(crate) first_child: u32,
    pub(crate) child_count: u32,
    /// Number of files inside (recursive). 0 for files and skipped entries.
    pub file_count: u32,
    /// See [`pack_time`].
    pub(crate) modified: u32,
    /// See [`NodeKind::pack`].
    kind: u8,
    /// By extension for files; the category holding most bytes for folders.
    pub category: Category,
}

impl Node {
    pub(crate) fn new(kind: NodeKind, parent: Option<NodeId>, modified: Option<i64>) -> Node {
        Node {
            size: 0,
            name_off: 0,
            name_len: 0,
            parent: parent.unwrap_or(NO_PARENT),
            first_child: 0,
            child_count: 0,
            file_count: 0,
            modified: pack_time(modified),
            kind: kind.pack(),
            category: Category::Other,
        }
    }

    pub fn kind(&self) -> NodeKind {
        NodeKind::unpack(self.kind)
    }

    pub fn parent(&self) -> Option<NodeId> {
        (self.parent != NO_PARENT).then_some(self.parent)
    }

    pub(crate) fn set_parent(&mut self, parent: Option<NodeId>) {
        self.parent = parent.unwrap_or(NO_PARENT);
    }

    /// Last write time, as a unix timestamp in seconds.
    pub fn modified(&self) -> Option<i64> {
        (self.modified != 0).then_some(i64::from(self.modified))
    }

    /// Number of direct children.
    pub fn child_count(&self) -> u32 {
        self.child_count
    }

    pub(crate) fn child_range(&self) -> std::ops::Range<usize> {
        let first = self.first_child as usize;
        first..first + self.child_count as usize
    }
}

#[derive(Debug)]
pub struct ScanTree {
    /// Arena; a `NodeId` is an index into it.
    pub nodes: Vec<Node>,
    /// Every name, one after the other (see [`Node::name_off`]).
    pub(crate) names: String,
    /// Every list of children, one after the other (see [`Node::first_child`]).
    pub(crate) children: Vec<NodeId>,
    /// Size on disk of each node (clusters, compression, cloud files), summed like `size`.
    /// Empty when the scan did not measure it (see [`ScanTree::has_allocated`]).
    pub(crate) allocated: Vec<u64>,
    /// Hard links: files that are one more name of a file met earlier in the scan, with the
    /// size they would have had. Their own `size` is 0, so the data counts only once.
    pub(crate) links: HashMap<NodeId, u64>,
    pub root: NodeId,
    pub root_path: PathBuf,
    /// Whether the size on disk was measured by the scan.
    pub has_allocated: bool,
    /// What each recognized entry is (games, apps, Windows, caches). Empty until
    /// [`crate::recognize::recognize`] runs after the scan.
    pub known: Known,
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
    /// Size on disk; `None` when the scan did not measure it.
    pub allocated: Option<u64>,
    pub file_count: u32,
    /// Number of direct children; a folder can only be entered when this is not 0.
    pub child_count: u32,
    pub modified: Option<i64>,
    pub category: Category,
    /// Set when the entry was recognized (a game, an app, part of Windows...).
    pub known: Option<KnownBadge>,
    /// For a hard link whose data already counts elsewhere: the file's real size.
    pub hardlink: Option<u64>,
}

/// One block of the treemap. Mirrored by `TreemapNode` in `src/lib/api.ts`.
///
/// Children smaller than the cut are merged into one block with `id: None` ("outros"),
/// so the sizes of `children` always add up to `size`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TreemapNode {
    /// `None` for an "outros" block.
    pub id: Option<NodeId>,
    pub name: String,
    pub kind: EntryKind,
    pub category: Category,
    pub size: u64,
    pub file_count: u32,
    /// Direct children in the tree (not only the ones sent here).
    pub child_count: u32,
    /// For an "outros" block: how many items it merges.
    pub merged_count: u32,
    /// Set when the entry was recognized; always `None` for "outros".
    pub known: Option<KnownBadge>,
    pub children: Vec<TreemapNode>,
}

/// Answer of `get_node`: the node, its full path and whether it may be removed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NodeDetails {
    pub node: NodeInfo,
    pub path: String,
    pub verdict: Option<Verdict>,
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

    /// The name of `node` (the scanned path for the root).
    pub fn name_of(&self, node: &Node) -> &str {
        let start = node.name_off as usize;
        self.names
            .get(start..start + node.name_len as usize)
            .unwrap_or("")
    }

    /// The children of `node`, largest first.
    pub fn children_of(&self, node: &Node) -> &[NodeId] {
        self.children.get(node.child_range()).unwrap_or(&[])
    }

    /// Size on disk of `id`; 0 when the scan did not measure it.
    pub fn allocated_of(&self, id: NodeId) -> u64 {
        self.allocated.get(id as usize).copied().unwrap_or(0)
    }

    pub(crate) fn require(&self, id: NodeId) -> AppResult<&Node> {
        self.node(id).ok_or(AppError::NodeNotFound(id))
    }

    /// Whether `id` is still part of the tree: entries moved to the trash or replaced by a
    /// rescan stay in the arena (IDs never move) but are cut from their parent.
    pub fn is_alive(&self, id: NodeId) -> bool {
        let mut current = id;
        // Parent links always point to a smaller index, so this walk ends.
        for _ in 0..self.nodes.len() {
            if current == self.root {
                return true;
            }
            match self.node(current).and_then(Node::parent) {
                Some(parent) => current = parent,
                None => return false,
            }
        }
        false
    }

    /// Like [`Self::require`], but entries cut from the tree are reported as missing.
    pub(crate) fn require_alive(&self, id: NodeId) -> AppResult<&Node> {
        let node = self.require(id)?;
        if self.is_alive(id) {
            Ok(node)
        } else {
            Err(AppError::NodeNotFound(id))
        }
    }

    pub(crate) fn info(&self, id: NodeId, node: &Node) -> NodeInfo {
        let (kind, skip_reason) = match node.kind() {
            NodeKind::File => (EntryKind::File, None),
            NodeKind::Dir => (EntryKind::Dir, None),
            NodeKind::Skipped(reason) => (EntryKind::Skipped, Some(reason)),
        };
        NodeInfo {
            id,
            parent: node.parent(),
            name: self.name_of(node).to_string(),
            kind,
            skip_reason,
            size: node.size,
            allocated: self.has_allocated.then(|| self.allocated_of(id)),
            file_count: node.file_count,
            child_count: node.child_count,
            modified: node.modified(),
            category: node.category,
            known: self.known.badge(id),
            hardlink: self.links.get(&id).copied(),
        }
    }

    /// Bytes not counted twice because of hard links, inside the live tree.
    pub fn hardlink_bytes(&self) -> u64 {
        self.links
            .iter()
            .filter(|&(&id, _)| self.is_alive(id))
            .map(|(_, &size)| size)
            .sum()
    }

    /// The subtree of `id`, `depth` levels down, pruned for drawing:
    /// - a child smaller than `min_fraction` of its parent is merged into "outros";
    /// - so is anything smaller than `min_fraction / 10` of `id` itself (too small to see),
    ///   which bounds the answer to about `10 / min_fraction` blocks per level below the first;
    /// - empty entries (size 0) are left out, since they would have no area.
    pub fn get_treemap(&self, id: NodeId, depth: u32, min_fraction: f64) -> AppResult<TreemapNode> {
        let root = self.require_alive(id)?;
        let min_fraction = if min_fraction.is_finite() {
            min_fraction.clamp(0.0, 1.0)
        } else {
            0.0
        };
        // Absolute floor in bytes; at least 1 so empty entries are always dropped.
        let floor = ((root.size as f64 * min_fraction / 10.0) as u64).max(1);
        self.treemap_node(id, root, depth, min_fraction, floor)
    }

    fn treemap_node(
        &self,
        id: NodeId,
        node: &Node,
        depth: u32,
        min_fraction: f64,
        floor: u64,
    ) -> AppResult<TreemapNode> {
        let info = self.info(id, node);
        let mut out = TreemapNode {
            id: Some(id),
            name: info.name,
            kind: info.kind,
            category: info.category,
            size: node.size,
            file_count: node.file_count,
            child_count: info.child_count,
            merged_count: 0,
            known: info.known,
            children: Vec::new(),
        };
        if depth == 0 || node.child_count == 0 {
            return Ok(out);
        }

        let cut = ((node.size as f64 * min_fraction) as u64).max(floor);
        let mut merged = TreemapNode {
            id: None,
            name: String::new(),
            kind: EntryKind::Dir,
            category: Category::Other,
            size: 0,
            file_count: 0,
            child_count: 0,
            merged_count: 0,
            known: None,
            children: Vec::new(),
        };
        // Children are sorted by size, largest first: once one is below the cut, so is the rest.
        for &child_id in self.children_of(node) {
            let child = self.require(child_id)?;
            if child.size >= cut {
                out.children.push(self.treemap_node(
                    child_id,
                    child,
                    depth - 1,
                    min_fraction,
                    floor,
                )?);
            } else if child.size > 0 {
                merged.size += child.size;
                merged.merged_count += 1;
                merged.file_count = merged.file_count.saturating_add(match child.kind() {
                    NodeKind::File => 1,
                    _ => child.file_count,
                });
            } else {
                break;
            }
        }
        // The UI writes the label ("outros (N itens)"); the name stays empty.
        if merged.merged_count > 0 {
            out.children.push(merged);
        }
        Ok(out)
    }

    /// The node `id` and its full path.
    pub fn get_node(&self, id: NodeId) -> AppResult<NodeDetails> {
        let node = self.require_alive(id)?;
        let path = self.full_path(id).ok_or(AppError::NodeNotFound(id))?;
        Ok(NodeDetails {
            node: self.info(id, node),
            path: path.display().to_string(),
            verdict: self.verdict(id),
        })
    }

    /// The `limit` largest children of `id` (children are already sorted by size);
    /// the remaining ones are added together in [`Children::others`].
    pub fn get_children(&self, id: NodeId, limit: u32) -> AppResult<Children> {
        let node = self.require_alive(id)?;
        let limit = usize::try_from(limit).unwrap_or(usize::MAX);
        let children = self.children_of(node);
        let (shown, rest) = children.split_at(limit.min(children.len()));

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
                others.file_count = others.file_count.saturating_add(match child.kind() {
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
        self.require_alive(id)?;
        let mut crumbs = Vec::new();
        let mut current = Some(id);
        while let Some(id) = current {
            let node = self.require(id)?;
            crumbs.push(Crumb {
                id,
                name: self.name_of(node).to_string(),
            });
            current = node.parent();
            // Parent links always point to a smaller index (the arena is built top-down),
            // so this cannot loop; the guard only protects against a corrupted tree.
            if crumbs.len() > self.nodes.len() {
                return Err(AppError::NodeNotFound(id));
            }
        }
        crumbs.reverse();
        Ok(crumbs)
    }

    /// The live entries at `pattern`, an absolute path inside [`Self::root_path`] compared
    /// case-insensitively (like Windows). A `*` component matches every folder at that
    /// level. Paths outside the scanned folder match nothing.
    pub fn find_pattern(&self, pattern: &Path) -> Vec<NodeId> {
        let Some(rest) = self.relative_components(pattern) else {
            return Vec::new();
        };
        let mut current = vec![self.root];
        for part in rest {
            let mut next = Vec::new();
            for &id in &current {
                let Some(node) = self.node(id) else {
                    continue;
                };
                for &child_id in self.children_of(node) {
                    let Some(child) = self.node(child_id) else {
                        continue;
                    };
                    if part == "*" {
                        if child.kind() == NodeKind::Dir {
                            next.push(child_id);
                        }
                    } else if same_name(self.name_of(child), &part) {
                        next.push(child_id);
                        break;
                    }
                }
            }
            if next.is_empty() {
                return next;
            }
            current = next;
        }
        current
    }

    /// The live entry at `path`, see [`Self::find_pattern`] (no wildcards here).
    pub fn find_path(&self, path: &Path) -> Option<NodeId> {
        if path.components().any(|c| c.as_os_str() == "*") {
            return None;
        }
        self.find_pattern(path).first().copied()
    }

    /// The names of `path` below the scanned root; `None` when `path` is not inside it.
    fn relative_components(&self, path: &Path) -> Option<Vec<String>> {
        let mut root = self.root_path.components();
        let mut path = path.components();
        loop {
            match (root.next(), path.next()) {
                (None, Some(first)) => {
                    let mut out = vec![normal_name(first)?];
                    for c in path {
                        out.push(normal_name(c)?);
                    }
                    return Some(out);
                }
                (None, None) => return Some(Vec::new()),
                (Some(_), None) => return None,
                (Some(a), Some(b)) => {
                    if !same_component(a, b) {
                        return None;
                    }
                }
            }
        }
    }

    pub fn root_node(&self) -> &Node {
        &self.nodes[self.root as usize]
    }

    /// Rebuilds the full path of a node by walking up the `parent` links.
    pub fn full_path(&self, id: NodeId) -> Option<PathBuf> {
        let mut names = Vec::new();
        let mut current = self.node(id)?;
        while let Some(parent) = current.parent() {
            names.push(self.name_of(current));
            current = self.node(parent)?;
        }
        let mut path = self.root_path.clone();
        path.extend(names.iter().rev());
        Some(path)
    }
}

/// Windows compares names without case. ASCII is the fast path; other letters are
/// lowercased, which covers accented names.
fn same_name(a: &str, b: &str) -> bool {
    a.eq_ignore_ascii_case(b)
        || (!a.is_ascii() && !b.is_ascii() && a.to_lowercase() == b.to_lowercase())
}

fn normal_name(component: Component) -> Option<String> {
    match component {
        Component::Normal(name) => Some(name.to_string_lossy().into_owned()),
        _ => None,
    }
}

/// Like [`same_name`], with drive prefixes such as `C:` and `\\?\C:` taken as equal.
fn same_component(a: Component, b: Component) -> bool {
    match (a, b) {
        (Component::Prefix(a), Component::Prefix(b)) => {
            let disk = |p: Prefix| match p {
                Prefix::Disk(d) | Prefix::VerbatimDisk(d) => Some(d.to_ascii_uppercase()),
                _ => None,
            };
            match (disk(a.kind()), disk(b.kind())) {
                (Some(a), Some(b)) => a == b,
                _ => same_name(
                    &a.as_os_str().to_string_lossy(),
                    &b.as_os_str().to_string_lossy(),
                ),
            }
        }
        (Component::RootDir, Component::RootDir) => true,
        (Component::Normal(a), Component::Normal(b)) => {
            same_name(&a.to_string_lossy(), &b.to_string_lossy())
        }
        _ => false,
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
            allocated: None,
            file_count: 0,
            child_count: 0,
            modified: None,
            category: Category::Other,
            known: None,
            hardlink: None,
        };
        let json = serde_json::to_string(&info).expect("json");
        assert!(json.contains(r#""kind":"skipped""#));
        assert!(json.contains(r#""skipReason":"reparsePoint""#));
        assert!(json.contains(r#""fileCount":0"#) && json.contains(r#""childCount":0"#));
        assert!(json.contains(r#""category":"other""#));
    }

    /// Checks the treemap invariants at every level: sizes add up, depth is respected,
    /// and nothing empty is sent.
    fn assert_treemap(node: &TreemapNode, depth: u32) {
        assert!(node.size > 0 || node.id.is_some(), "empty merged block");
        if node.children.is_empty() {
            return;
        }
        assert!(depth > 0, "{} goes deeper than asked", node.name);
        let sum: u64 = node.children.iter().map(|c| c.size).sum();
        assert_eq!(sum, node.size, "children of {} must add up", node.name);
        assert!(node.children.iter().all(|c| c.size > 0));
        assert!(node.children.iter().filter(|c| c.id.is_none()).count() <= 1);
        for child in &node.children {
            assert_treemap(child, depth - 1);
        }
    }

    #[test]
    fn treemap_merges_small_children_and_respects_depth() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("movie.mp4"), 600_000);
        write_file(&root.join("photos/a.jpg"), 200_000);
        write_file(&root.join("photos/b.jpg"), 100_000);
        write_file(&root.join("photos/deep/c.jpg"), 50_000);
        for i in 0..20 {
            write_file(&root.join(format!("tiny{i}.txt")), 100); // 0,01% each
        }
        write_file(&root.join("empty.txt"), 0);
        fs::create_dir(root.join("empty-dir")).expect("mkdir");
        let tree = scan(root);

        let map = tree.get_treemap(tree.root, 2, 0.005).expect("treemap");
        assert_treemap(&map, 2);
        assert_eq!(map.id, Some(tree.root));
        assert_eq!(map.size, 952_000);

        let names: Vec<&str> = map.children.iter().map(|c| c.name.as_str()).collect();
        assert_eq!(names, ["movie.mp4", "photos", ""]);
        let others = &map.children[2];
        assert_eq!(others.id, None);
        assert_eq!((others.merged_count, others.size), (20, 2_000));

        let photos = &map.children[1];
        assert_eq!(photos.category, Category::Image);
        assert_eq!(photos.children.len(), 3);
        // Depth 2: the grandchild folder "deep" is sent without its own children.
        let deep = photos
            .children
            .iter()
            .find(|c| c.name == "deep")
            .expect("deep");
        assert_eq!((deep.child_count, deep.children.len()), (1, 0));

        // Depth 0: just the node itself.
        let flat = tree.get_treemap(tree.root, 0, 0.005).expect("treemap");
        assert!(flat.children.is_empty());
        // Depth 1 with no cut: every non-empty child is its own block.
        let all = tree.get_treemap(tree.root, 1, 0.0).expect("treemap");
        assert_eq!(all.children.len(), 2 + 20);
        assert_treemap(&all, 1);
    }

    #[test]
    fn finds_paths_without_case_and_only_inside_the_root() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("Program Files/Ação/app.exe"), 10);
        write_file(&root.join("Program Files/Other/x"), 10);
        let tree = scan(root);

        let app = tree
            .find_path(&root.join("PROGRAM FILES").join("AÇÃO").join("app.EXE"))
            .expect("found");
        assert_eq!(tree.name_of(&tree.nodes[app as usize]), "app.exe");
        assert_eq!(tree.find_path(root), Some(tree.root));
        assert_eq!(tree.find_path(&root.join("Program Files/Missing")), None);
        assert_eq!(tree.find_path(&root.join("Program Files/*")), None);
        // Outside the scanned folder, or a sibling that only shares a prefix of the name.
        assert_eq!(tree.find_path(root.parent().expect("parent")), None);
        let sibling = PathBuf::from(format!("{}-other", root.display()));
        assert_eq!(tree.find_path(&sibling.join("Program Files")), None);
        // Entries moved to the trash are not found any more.
        let mut tree = tree;
        tree.detach(app).expect("detach");
        assert_eq!(
            tree.find_path(&root.join("Program Files/Ação/app.exe")),
            None
        );
    }

    #[test]
    fn node_is_small_and_packs_its_fields() {
        assert!(std::mem::size_of::<Node>() <= 40);
        for kind in [
            NodeKind::File,
            NodeKind::Dir,
            NodeKind::Skipped(SkipReason::AccessDenied),
            NodeKind::Skipped(SkipReason::ReparsePoint),
            NodeKind::Skipped(SkipReason::Error),
        ] {
            assert_eq!(Node::new(kind, None, None).kind(), kind);
        }
        let node = Node::new(NodeKind::File, Some(7), Some(1_700_000_000));
        assert_eq!(node.parent(), Some(7));
        assert_eq!(node.modified(), Some(1_700_000_000));
        assert_eq!(Node::new(NodeKind::Dir, None, Some(-5)).modified(), None);
        assert_eq!(Node::new(NodeKind::Dir, None, None).parent(), None);
    }

    #[test]
    fn folders_take_the_dominant_category() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("media/clip.mkv"), 5_000);
        write_file(&root.join("media/cover.png"), 1_000);
        write_file(&root.join("media/sub/notes.pdf"), 4_500);
        write_file(&root.join("game/data.pak"), 10);
        let tree = scan(root);

        let category_of = |name: &str| {
            tree.nodes
                .iter()
                .find(|n| tree.name_of(n) == name)
                .map(|n| n.category)
                .expect("node")
        };
        assert_eq!(category_of("media"), Category::Video);
        assert_eq!(category_of("sub"), Category::Document);
        assert_eq!(category_of("game"), Category::AppData);
        assert_eq!(tree.root_node().category, Category::Video);
    }
}
