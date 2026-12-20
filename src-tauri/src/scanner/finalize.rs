//! Finalize phase: turns the walker's temporary tree into the node arena,
//! summing sizes bottom-up, counting files, sorting children by size and picking each
//! folder's dominant category. It has its own progress counter (one step per folder).

use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::atomic::Ordering::Relaxed;

use super::progress::Progress;
use super::walker::Entry;
use crate::category::Category;
use crate::error::{AppError, AppResult};
use crate::recognize::Known;
use crate::tree::{Node, NodeId, NodeKind, ScanTree, pack_time};

/// Bytes per category inside a folder (recursive).
type CategorySizes = [u64; Category::COUNT];

pub(crate) fn build_tree(
    root_path: &Path,
    root_modified: Option<i64>,
    entries: Vec<Entry>,
    progress: &Progress,
    has_allocated: bool,
) -> AppResult<ScanTree> {
    let capacity = usize::try_from(
        progress.files.load(Relaxed) + progress.dirs.load(Relaxed) + progress.skipped.load(Relaxed),
    )
    .unwrap_or(0);
    let mut builder = Builder {
        nodes: Vec::with_capacity(capacity),
        names: String::new(),
        // Every node but the root is the child of exactly one folder.
        children: Vec::with_capacity(capacity),
        allocated: if has_allocated {
            Vec::with_capacity(capacity)
        } else {
            Vec::new()
        },
        has_allocated,
        progress,
        too_large: false,
        seen_ids: HashSet::new(),
        links: HashMap::new(),
    };
    let name = root_path.display().to_string();
    let mut sizes = [0; Category::COUNT];
    let root = builder.push_dir(&name, None, pack_time(root_modified), entries, &mut sizes);
    if builder.too_large {
        return Err(AppError::TreeTooLarge);
    }

    let Builder {
        nodes,
        mut names,
        mut children,
        allocated,
        mut links,
        ..
    } = builder;
    // `names` grew by doubling: give the spare room back.
    names.shrink_to_fit();
    children.shrink_to_fit();
    links.shrink_to_fit();
    Ok(ScanTree {
        nodes,
        names,
        children,
        allocated,
        links,
        root,
        root_path: root_path.to_path_buf(),
        has_allocated,
        known: Known::default(),
    })
}

struct Builder<'a> {
    nodes: Vec<Node>,
    names: String,
    children: Vec<NodeId>,
    allocated: Vec<u64>,
    has_allocated: bool,
    progress: &'a Progress,
    /// Set when the names no longer fit in `u32` offsets (over 4 GiB of names).
    too_large: bool,
    /// IDs of the files met so far (see [`ScanTree::links`]).
    seen_ids: HashSet<u64>,
    links: HashMap<NodeId, u64>,
}

impl Builder<'_> {
    /// Appends a node named `name`; its size and children are filled in by the caller.
    fn push(&mut self, mut node: Node, name: &str, allocated: u64) -> NodeId {
        let id = self.nodes.len() as NodeId;
        let start = self.names.len();
        match (u32::try_from(start), u32::try_from(name.len())) {
            (Ok(off), Ok(len)) if u32::try_from(start + name.len()).is_ok() => {
                self.names.push_str(name);
                node.name_off = off;
                node.name_len = len;
            }
            _ => self.too_large = true,
        }
        self.nodes.push(node);
        if self.has_allocated {
            self.allocated.push(allocated);
        }
        id
    }

    /// Adds folder `name` and everything below it; its bytes per category are added to
    /// `parent_sizes`. Recursion depth equals folder depth; the scan thread has a large stack.
    fn push_dir(
        &mut self,
        name: &str,
        parent: Option<NodeId>,
        modified: u32,
        entries: Vec<Entry>,
        parent_sizes: &mut CategorySizes,
    ) -> NodeId {
        let mut node = Node::new(NodeKind::Dir, parent, None);
        node.modified = modified;
        let id = self.push(node, name, 0);

        let mut sizes: CategorySizes = [0; Category::COUNT];
        let mut children = Vec::with_capacity(entries.len());
        let mut size = 0u64;
        let mut allocated = 0u64;
        let mut file_count = 0u32;
        // Each entry is dropped (with its name) as soon as it is copied into the arena.
        for entry in entries {
            let child = match entry {
                Entry::File {
                    name,
                    size,
                    allocated,
                    modified,
                    id: file_id,
                } => {
                    file_count = file_count.saturating_add(1);
                    let category = Category::from_file_name(&name);
                    // Another name of a file met before (a hard link): its bytes already
                    // count there. Files come before folders and the listing is in name
                    // order, so the copy that counts is always the same one.
                    let extra_link = size > 0 && file_id != 0 && !self.seen_ids.insert(file_id);
                    let mut node = Node::new(NodeKind::File, Some(id), None);
                    node.modified = modified;
                    node.category = category;
                    if extra_link {
                        let child = self.push(node, &name, 0);
                        self.links.insert(child, size);
                        child
                    } else {
                        sizes[category.index()] += size;
                        node.size = size;
                        self.push(node, &name, allocated)
                    }
                }
                Entry::Skipped {
                    name,
                    reason,
                    modified,
                } => {
                    let mut node = Node::new(NodeKind::Skipped(reason), Some(id), None);
                    node.modified = modified;
                    self.push(node, &name, 0)
                }
                Entry::Dir {
                    name,
                    modified,
                    children,
                } => self.push_dir(&name, Some(id), modified, children, &mut sizes),
            };
            let node = &self.nodes[child as usize];
            size += node.size;
            file_count = file_count.saturating_add(node.file_count);
            if self.has_allocated {
                allocated += self.allocated[child as usize];
            }
            children.push(child);
        }
        let nodes = &self.nodes;
        children.sort_unstable_by_key(|&child| Reverse(nodes[child as usize].size));

        for (total, own) in parent_sizes.iter_mut().zip(sizes) {
            *total += own;
        }
        let first_child = self.children.len();
        self.children.extend_from_slice(&children);
        if u32::try_from(self.children.len()).is_err() {
            self.too_large = true;
        }
        let node = &mut self.nodes[id as usize];
        node.size = size;
        node.file_count = file_count;
        node.first_child = first_child as u32;
        node.child_count = children.len() as u32;
        node.category = Category::dominant(&sizes);
        if self.has_allocated {
            self.allocated[id as usize] = allocated;
        }
        self.progress.finalize_done.fetch_add(1, Relaxed);
        id
    }
}
