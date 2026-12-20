//! "Busca por nome": files and folders anywhere in the scan whose name holds some text.
//! Walks the live tree once from the root (about 1 million names in well under a second).

use std::cmp::Reverse;
use std::collections::BinaryHeap;

use serde::Serialize;

use crate::reports::{FileEntry, MAX_REPORT_ITEMS};
use crate::tree::{NodeId, ScanTree};

/// Answer of `search_names`. Mirrored by `SearchHits` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHits {
    /// The largest matches first, at most the limit asked for.
    pub items: Vec<FileEntry>,
    /// Every match, also those not sent.
    pub total: u32,
}

/// Case-insensitive "contains". ASCII text is compared in place (no allocation per name);
/// other text (accents) is lowercased first.
struct Matcher {
    needle: String,
    ascii: bool,
}

impl Matcher {
    fn new(query: &str) -> Matcher {
        let needle = query.trim().to_lowercase();
        Matcher {
            ascii: needle.is_ascii(),
            needle,
        }
    }

    fn matches(&self, name: &str) -> bool {
        if self.ascii {
            let (hay, pin) = (name.as_bytes(), self.needle.as_bytes());
            hay.len() >= pin.len() && hay.windows(pin.len()).any(|w| w.eq_ignore_ascii_case(pin))
        } else {
            name.to_lowercase().contains(&self.needle)
        }
    }
}

impl ScanTree {
    /// Entries whose name contains `query` (ignoring case), the `limit` largest first. The
    /// scanned folder itself is not a match. An empty query finds nothing.
    pub fn search_names(&self, query: &str, limit: u32) -> SearchHits {
        let matcher = Matcher::new(query);
        let limit = limit.min(MAX_REPORT_ITEMS) as usize;
        if matcher.needle.is_empty() || limit == 0 {
            return SearchHits {
                items: Vec::new(),
                total: 0,
            };
        }
        let mut total = 0u32;
        // Min-heap of the best `limit` so far: the smallest of them is on top.
        let mut heap: BinaryHeap<Reverse<(u64, NodeId)>> = BinaryHeap::with_capacity(limit + 1);
        let mut stack: Vec<NodeId> = self.children_of(self.root_node()).to_vec();
        while let Some(id) = stack.pop() {
            let Some(node) = self.node(id) else { continue };
            stack.extend_from_slice(self.children_of(node));
            if !matcher.matches(self.name_of(node)) {
                continue;
            }
            total = total.saturating_add(1);
            if heap.len() < limit {
                heap.push(Reverse((node.size, id)));
            } else if heap
                .peek()
                .is_some_and(|Reverse((min, _))| node.size > *min)
            {
                heap.pop();
                heap.push(Reverse((node.size, id)));
            }
        }
        let mut best: Vec<(u64, NodeId)> = heap.into_iter().map(|Reverse(item)| item).collect();
        best.sort_unstable_by(|a, b| b.cmp(a));
        let items = best
            .into_iter()
            .filter_map(|(_, id)| {
                let node = self.node(id)?;
                let folder = node
                    .parent()
                    .and_then(|parent| self.full_path(parent))
                    .map(|p| p.display().to_string())
                    .unwrap_or_default();
                Some(FileEntry {
                    node: self.info(id, node),
                    folder,
                })
            })
            .collect();
        SearchHits { items, total }
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;
    use std::sync::atomic::AtomicBool;

    use crate::scanner;

    fn write(path: &Path, size: usize) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).expect("create parent");
        }
        fs::write(path, vec![0u8; size]).expect("write file");
    }

    /// Time of a search over the system drive:
    /// `cargo test --release search_system_drive -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn search_system_drive() {
        let tree = scanner::scan(Path::new("C:\\"), false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        for query in ["a", "steam", "ação", ".mp4"] {
            let started = std::time::Instant::now();
            let hits = tree.search_names(query, 200);
            println!(
                "{query:>6}: {} achados em {:?}",
                hits.total,
                started.elapsed()
            );
        }
    }

    #[test]
    fn finds_files_and_folders_by_part_of_the_name() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write(&root.join("Fotos/Férias 2025/praia.JPG"), 300);
        write(&root.join("Fotos/Férias 2025/praia (1).jpg"), 100);
        write(&root.join("Docs/Praia.txt"), 50);
        write(&root.join("Docs/notas.txt"), 10);
        let tree = scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;

        let names = |query: &str, limit: u32| -> (Vec<String>, u32) {
            let hits = tree.search_names(query, limit);
            (
                hits.items.into_iter().map(|f| f.node.name).collect(),
                hits.total,
            )
        };
        // Any case, largest first.
        assert_eq!(
            names("PRAIA", 10),
            (
                vec![
                    "praia.JPG".to_string(),
                    "praia (1).jpg".to_string(),
                    "Praia.txt".to_string()
                ],
                3
            )
        );
        // Accents, and folders too.
        assert_eq!(names("FÉRIAS", 10), (vec!["Férias 2025".to_string()], 1));
        // The limit keeps the largest, the total counts all.
        assert_eq!(names("praia", 1), (vec!["praia.JPG".to_string()], 3));
        assert_eq!(names("   ", 10), (Vec::new(), 0));
        assert_eq!(names("nada disso", 10), (Vec::new(), 0));
        let hits = tree.search_names("notas", 10);
        assert!(hits.items[0].folder.ends_with("Docs"));
    }
}
