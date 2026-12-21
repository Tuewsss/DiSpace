//! Helpers shared by the unit tests: build a folder on disk and scan it.

use std::fs;
use std::path::Path;
use std::sync::atomic::AtomicBool;

use crate::scanner;
use crate::tree::ScanTree;

/// Writes `bytes` to `path`, creating the folders above it.
pub fn write_bytes(path: &Path, bytes: &[u8]) {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).expect("create parent");
    }
    fs::write(path, bytes).expect("write file");
}

/// Writes a file of `size` zero bytes to `path`, creating the folders above it.
pub fn write_file(path: &Path, size: usize) {
    write_bytes(path, &vec![0u8; size]);
}

/// Scans `root` to the end (no size on disk, never cancelled) and returns the tree.
pub fn scan_tree(root: &Path) -> ScanTree {
    scanner::scan(root, false, &AtomicBool::new(false), |_| {})
        .expect("scan")
        .tree
}
