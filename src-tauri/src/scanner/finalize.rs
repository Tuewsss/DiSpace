//! Finalize phase: turns the walker's temporary tree into the node arena,
//! summing sizes bottom-up, counting files, sorting children by size and picking each
//! folder's dominant category. It has its own progress counter (one step per folder).

use std::cmp::Reverse;
use std::path::Path;
use std::sync::atomic::Ordering::Relaxed;

use super::progress::Progress;
use super::walker::Entry;
use crate::category::Category;
use crate::tree::{Node, NodeId, NodeKind, ScanTree};

/// Bytes per category inside a folder (recursive).
type CategorySizes = [u64; Category::COUNT];

pub(crate) fn build_tree(
    root_path: &Path,
    root_modified: Option<i64>,
    entries: Vec<Entry>,
    progress: &Progress,
    has_allocated: bool,
) -> ScanTree {
    let capacity =
        progress.files.load(Relaxed) + progress.dirs.load(Relaxed) + progress.skipped.load(Relaxed);
    let mut nodes = Vec::with_capacity(usize::try_from(capacity).unwrap_or(0));
    let name: Box<str> = root_path.display().to_string().into();
    let mut sizes = [0; Category::COUNT];
    let root = push_dir(
        &mut nodes,
        name,
        None,
        root_modified,
        entries,
        progress,
        &mut sizes,
    );
    ScanTree {
        nodes,
        root,
        root_path: root_path.to_path_buf(),
        has_allocated,
    }
}

fn push_leaf(
    nodes: &mut Vec<Node>,
    name: Box<str>,
    parent: NodeId,
    kind: NodeKind,
    (size, allocated): (u64, u64),
    modified: Option<i64>,
    category: Category,
) -> NodeId {
    let id = nodes.len() as NodeId;
    nodes.push(Node {
        name,
        parent: Some(parent),
        kind,
        size,
        allocated,
        file_count: 0,
        children: Vec::new(),
        modified,
        category,
    });
    id
}

/// Adds folder `name` and everything below it; its bytes per category are added to
/// `parent_sizes`. Recursion depth equals folder depth; the scan thread has a large stack.
fn push_dir(
    nodes: &mut Vec<Node>,
    name: Box<str>,
    parent: Option<NodeId>,
    modified: Option<i64>,
    entries: Vec<Entry>,
    progress: &Progress,
    parent_sizes: &mut CategorySizes,
) -> NodeId {
    let id = nodes.len() as NodeId;
    nodes.push(Node {
        name,
        parent,
        kind: NodeKind::Dir,
        size: 0,
        allocated: 0,
        file_count: 0,
        children: Vec::new(),
        modified,
        category: Category::Other,
    });

    let mut sizes: CategorySizes = [0; Category::COUNT];
    let mut children = Vec::with_capacity(entries.len());
    let mut size = 0u64;
    let mut allocated = 0u64;
    let mut file_count = 0u32;
    for entry in entries {
        let child = match entry {
            Entry::File {
                name,
                size,
                allocated,
                modified,
            } => {
                file_count = file_count.saturating_add(1);
                let category = Category::from_file_name(&name);
                sizes[category.index()] += size;
                push_leaf(
                    nodes,
                    name,
                    id,
                    NodeKind::File,
                    (size, allocated),
                    modified,
                    category,
                )
            }
            Entry::Skipped {
                name,
                reason,
                modified,
            } => push_leaf(
                nodes,
                name,
                id,
                NodeKind::Skipped(reason),
                (0, 0),
                modified,
                Category::Other,
            ),
            Entry::Dir {
                name,
                modified,
                children,
            } => push_dir(
                nodes,
                name,
                Some(id),
                modified,
                children,
                progress,
                &mut sizes,
            ),
        };
        let node = &nodes[child as usize];
        size += node.size;
        allocated += node.allocated;
        file_count = file_count.saturating_add(node.file_count);
        children.push(child);
    }
    children.sort_unstable_by_key(|&child| Reverse(nodes[child as usize].size));

    for (total, own) in parent_sizes.iter_mut().zip(sizes) {
        *total += own;
    }
    let node = &mut nodes[id as usize];
    node.size = size;
    node.allocated = allocated;
    node.file_count = file_count;
    node.children = children;
    node.category = Category::dominant(&sizes);
    progress.finalize_done.fetch_add(1, Relaxed);
    id
}
