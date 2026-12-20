//! The "Resumo" tab: the whole scan split into games, apps, Windows, what can be cleaned now,
//! the user's own files and the rest.
//!
//! Every byte is counted once: it belongs to the nearest recognized item at or above it (a
//! game inside the Steam folder counts as the game, the rest of Steam as an app), and what no
//! item covers is either the user's files (the profile folder, without `AppData`) or the rest.

use std::collections::{HashMap, HashSet};
use std::path::Path;

use serde::Serialize;

use crate::recognize::{KnownBadge, KnownKind, Safety};
use crate::tree::{NodeId, ScanTree};

/// Largest entries shown in each card.
const TOP: usize = 3;

/// One line of a card. Mirrored by `SummaryItem` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SummaryItem {
    pub node_id: NodeId,
    pub name: String,
    /// The bytes it adds to its group (without the recognized items inside it).
    pub size: u64,
    pub known: Option<KnownBadge>,
}

/// One card. Mirrored by `SummaryGroup` in `src/lib/api.ts`.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SummaryGroup {
    pub bytes: u64,
    /// Recognized items in the group (folders, for the user's files).
    pub count: u32,
    /// The largest ones, at most [`TOP`].
    pub top: Vec<SummaryItem>,
}

/// Answer of `get_summary`. The groups add up to `total`. Mirrored by `Summary` in
/// `src/lib/api.ts`.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub total: u64,
    pub games: SummaryGroup,
    /// Apps and launchers.
    pub apps: SummaryGroup,
    /// Parts of Windows (and anything recognized that must stay).
    pub system: SummaryGroup,
    /// Caches that are safe to clean: what the "Limpar" tab checks by itself.
    pub freeable: SummaryGroup,
    /// Caches that can be cleaned with care.
    pub caution: SummaryGroup,
    /// The profile folder without `AppData`, minus what was recognized in it.
    pub personal: SummaryGroup,
    /// Everything else.
    pub other: u64,
    /// The profile folder, when it is inside the scan (the "Seus arquivos" card opens it).
    pub home_id: Option<NodeId>,
    /// Bytes of hard links that would have counted twice (not part of `total`).
    pub hardlinks: u64,
}

/// Collects items of one group and keeps the largest.
#[derive(Default)]
struct Builder {
    group: SummaryGroup,
}

impl Builder {
    fn add(&mut self, item: SummaryItem) {
        self.group.bytes += item.size;
        self.group.count += 1;
        if item.size > 0 {
            self.group.top.push(item);
        }
    }

    fn finish(mut self) -> SummaryGroup {
        self.group
            .top
            .sort_by(|a, b| b.size.cmp(&a.size).then_with(|| a.name.cmp(&b.name)));
        self.group.top.truncate(TOP);
        self.group
    }
}

impl ScanTree {
    /// The summary of the whole scan; `home` is the user's profile folder.
    pub fn summary(&self, home: Option<&Path>) -> Summary {
        let items: Vec<_> = self
            .known
            .items()
            .iter()
            .filter(|item| self.is_alive(item.node_id))
            .collect();
        let ids: HashSet<NodeId> = items.iter().map(|item| item.node_id).collect();

        // Each item minus the items right below it.
        let mut own: HashMap<NodeId, u64> = items
            .iter()
            .map(|item| (item.node_id, self.size_of(item.node_id)))
            .collect();
        for item in &items {
            if let Some(above) = self.known_above(item.node_id, &ids)
                && let Some(bytes) = own.get_mut(&above)
            {
                *bytes = bytes.saturating_sub(self.size_of(item.node_id));
            }
        }

        let mut groups: [Builder; 5] = Default::default();
        for item in &items {
            let slot = match (item.kind, item.safety) {
                (KnownKind::Game, _) => 0,
                (KnownKind::App | KnownKind::Launcher, _) => 1,
                (KnownKind::Cache, Safety::Safe) => 3,
                (KnownKind::Cache, Safety::Caution) => 4,
                (KnownKind::System, _) | (KnownKind::Cache, Safety::Keep) => 2,
            };
            groups[slot].add(SummaryItem {
                node_id: item.node_id,
                name: item.name.clone(),
                size: own.get(&item.node_id).copied().unwrap_or(0),
                known: self.known.badge(item.node_id),
            });
        }

        let home_id = home.and_then(|path| self.find_path(path));
        let mut personal = Builder::default();
        if let Some(home) = home_id.and_then(|id| self.node(id)) {
            for &child in self.children_of(home) {
                let is_app_data = self
                    .node(child)
                    .is_some_and(|node| self.name_of(node).eq_ignore_ascii_case("AppData"));
                if is_app_data {
                    continue;
                }
                let size = self.unrecognized(child, &ids);
                if size > 0 {
                    personal.add(SummaryItem {
                        node_id: child,
                        name: self
                            .node(child)
                            .map(|n| self.name_of(n))
                            .unwrap_or("")
                            .to_string(),
                        size,
                        known: None,
                    });
                }
            }
        }

        let total = self.root_node().size;
        let [games, apps, system, freeable, caution] = groups.map(Builder::finish);
        let personal = personal.finish();
        let counted = [&games, &apps, &system, &freeable, &caution, &personal]
            .iter()
            .map(|group| group.bytes)
            .sum::<u64>();
        Summary {
            total,
            games,
            apps,
            system,
            freeable,
            caution,
            personal,
            other: total.saturating_sub(counted),
            home_id,
            hardlinks: self.hardlink_bytes(),
        }
    }

    fn size_of(&self, id: NodeId) -> u64 {
        self.node(id).map_or(0, |node| node.size)
    }

    /// The nearest item of `ids` strictly above `id`.
    fn known_above(&self, id: NodeId, ids: &HashSet<NodeId>) -> Option<NodeId> {
        let mut current = self.node(id)?.parent();
        while let Some(at) = current {
            if ids.contains(&at) {
                return Some(at);
            }
            current = self.node(at)?.parent();
        }
        None
    }

    /// The bytes of `region` that no recognized item covers.
    fn unrecognized(&self, region: NodeId, ids: &HashSet<NodeId>) -> u64 {
        if ids.contains(&region) || self.known_above(region, ids).is_some() {
            return 0;
        }
        // No item covers `region`, so the outermost items inside it have no item above them.
        let inside: u64 = ids
            .iter()
            .filter(|&&id| self.known_above(id, ids).is_none() && self.is_below(id, region))
            .map(|&id| self.size_of(id))
            .sum();
        self.size_of(region).saturating_sub(inside)
    }

    /// `id` lies somewhere below `ancestor`.
    fn is_below(&self, id: NodeId, ancestor: NodeId) -> bool {
        let mut current = self.node(id).and_then(|node| node.parent());
        while let Some(at) = current {
            if at == ancestor {
                return true;
            }
            current = self.node(at).and_then(|node| node.parent());
        }
        false
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::sync::atomic::AtomicBool;

    use super::*;
    use crate::recognize::{Candidate, Source, index};
    use crate::scanner;

    fn write_file(path: &Path, size: usize) {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).expect("create parent");
        }
        fs::write(path, vec![0u8; size]).expect("write file");
    }

    #[test]
    fn every_byte_is_counted_once() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("Steam/steam.exe"), 10);
        write_file(
            &root.join("Steam/steamapps/common/Portal 2/portal2.exe"),
            100,
        );
        write_file(&root.join("Windows/System32/kernel.dll"), 50);
        write_file(&root.join("Windows/Temp/old.tmp"), 20);
        write_file(&root.join("Users/ana/Documents/a.txt"), 30);
        write_file(&root.join("Users/ana/Videos/v.mp4"), 40);
        write_file(&root.join("Users/ana/AppData/Local/x.dat"), 5);
        write_file(&root.join("Users/ana/AppData/Local/Cache/c.bin"), 7);
        write_file(&root.join("Users/ana/Documents/Shaders/s.bin"), 3);
        write_file(&root.join("Other/thing.bin"), 1);
        let mut tree = scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        let candidate =
            |rel: &str, name: &str, kind| Candidate::new(root.join(rel), name, kind, Source::Rule);
        tree.known = index(
            &tree,
            vec![
                candidate(
                    "Steam/steamapps/common/Portal 2",
                    "Portal 2",
                    KnownKind::Game,
                ),
                candidate("Steam", "Steam", KnownKind::Launcher),
                candidate("Windows/Temp", "Temporários", KnownKind::Cache),
                candidate("Windows", "Windows", KnownKind::System),
                candidate("Users/ana/AppData/Local/Cache", "Cache", KnownKind::Cache)
                    .safety(Safety::Caution, "Cuidado."),
                candidate("Users/ana/Documents/Shaders", "Shaders", KnownKind::Cache),
            ],
        );

        let summary = tree.summary(Some(&root.join("Users").join("ana")));
        assert_eq!(summary.total, 266);
        assert_eq!((summary.games.bytes, summary.games.count), (100, 1));
        // Steam without the game inside it.
        assert_eq!(summary.apps.bytes, 10);
        // Windows without its Temp, which is a safe cache.
        assert_eq!(summary.system.bytes, 50);
        assert_eq!(summary.freeable.bytes, 23);
        assert_eq!(summary.caution.bytes, 7);
        // Documents (minus the shader cache) and Videos; AppData is left out.
        assert_eq!(summary.personal.bytes, 70);
        let names: Vec<&str> = summary
            .personal
            .top
            .iter()
            .map(|i| i.name.as_str())
            .collect();
        assert_eq!(names, ["Videos", "Documents"]);
        assert_eq!(summary.personal.top[1].size, 30);
        // AppData\Local\x.dat and Other.
        assert_eq!(summary.other, 6);
        assert!(summary.home_id.is_some());

        // Without a profile in the scan, the user's files count as the rest.
        let elsewhere = tree.summary(Some(Path::new(r"Z:\nowhere")));
        assert_eq!((elsewhere.personal.bytes, elsewhere.other), (0, 76));
        assert_eq!(elsewhere.home_id, None);

        // Items moved to the trash leave the summary.
        let game = tree
            .find_path(&root.join("Steam/steamapps/common/Portal 2"))
            .expect("game");
        tree.detach(game).expect("detach");
        let after = tree.summary(None);
        assert_eq!(
            (after.total, after.games.bytes, after.apps.bytes),
            (166, 0, 10)
        );
    }
}
