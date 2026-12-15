//! The scan result: an arena of nodes that lives entirely in Rust.

use std::path::PathBuf;

/// Index into [`ScanTree::nodes`].
pub type NodeId = u32;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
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

impl ScanTree {
    pub fn node(&self, id: NodeId) -> Option<&Node> {
        self.nodes.get(id as usize)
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
