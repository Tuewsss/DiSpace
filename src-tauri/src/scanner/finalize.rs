//! Finalize phase: turns the walker's temporary tree into the node arena,
//! summing sizes bottom-up, counting files and sorting children by size. It has its own
//! progress counter (one step per folder).

use std::cmp::Reverse;
use std::path::Path;
use std::sync::atomic::Ordering::Relaxed;

use super::progress::Progress;
use super::walker::Entry;
use crate::tree::{Node, NodeId, NodeKind, ScanTree};

pub(crate) fn build_tree(
    root_path: &Path,
    root_modified: Option<i64>,
    entries: Vec<Entry>,
    progress: &Progress,
) -> ScanTree {
    let capacity =
        progress.files.load(Relaxed) + progress.dirs.load(Relaxed) + progress.skipped.load(Relaxed);
    let mut nodes = Vec::with_capacity(usize::try_from(capacity).unwrap_or(0));
    let name: Box<str> = root_path.display().to_string().into();
    let root = push_dir(&mut nodes, name, None, root_modified, entries, progress);
    ScanTree {
        nodes,
        root,
        root_path: root_path.to_path_buf(),
    }
}

fn push_leaf(
    nodes: &mut Vec<Node>,
    name: Box<str>,
    parent: NodeId,
    kind: NodeKind,
    size: u64,
    modified: Option<i64>,
) -> NodeId {
    let id = nodes.len() as NodeId;
    nodes.push(Node {
        name,
        parent: Some(parent),
        kind,
        size,
        file_count: 0,
        children: Vec::new(),
        modified,
    });
    id
}

/// Recursion depth equals folder depth; the scan thread is given a large stack for it.
fn push_dir(
    nodes: &mut Vec<Node>,
    name: Box<str>,
    parent: Option<NodeId>,
    modified: Option<i64>,
    entries: Vec<Entry>,
    progress: &Progress,
) -> NodeId {
    let id = nodes.len() as NodeId;
    nodes.push(Node {
        name,
        parent,
        kind: NodeKind::Dir,
        size: 0,
        file_count: 0,
        children: Vec::new(),
        modified,
    });

    let mut children = Vec::with_capacity(entries.len());
    let mut size = 0u64;
    let mut file_count = 0u32;
    for entry in entries {
        let child = match entry {
            Entry::File {
                name,
                size,
                modified,
            } => {
                file_count = file_count.saturating_add(1);
                push_leaf(nodes, name, id, NodeKind::File, size, modified)
            }
            Entry::Skipped {
                name,
                reason,
                modified,
            } => push_leaf(nodes, name, id, NodeKind::Skipped(reason), 0, modified),
            Entry::Dir {
                name,
                modified,
                children,
            } => push_dir(nodes, name, Some(id), modified, children, progress),
        };
        let node = &nodes[child as usize];
        size += node.size;
        file_count = file_count.saturating_add(node.file_count);
        children.push(child);
    }
    children.sort_unstable_by_key(|&child| Reverse(nodes[child as usize].size));

    let node = &mut nodes[id as usize];
    node.size = size;
    node.file_count = file_count;
    node.children = children;
    progress.finalize_done.fetch_add(1, Relaxed);
    id
}
