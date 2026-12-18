//! Recognition: tells what a folder is (a game, an app, part of Windows, a cache) from local
//! sources only — the game stores' files, the registry and fixed rules. No internet.
//!
//! Every source yields [`Candidate`]s (a path and what it is); [`index`] matches them with
//! the scanned tree. Reading the sources takes milliseconds, so this runs again after every
//! scan and rescan.

mod epic;
mod icon;
mod installed;
mod launchers;
mod png;
#[cfg(windows)]
mod registry;
mod roblox;
mod rules;
mod steam;
mod uninstall;
mod vdf;

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::tree::{NodeId, ScanTree};

pub use icon::{IconRef, load_png};
pub use uninstall::launch as launch_uninstaller;

/// Mirrored by `KnownKind` in `src/lib/api.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum KnownKind {
    Game,
    App,
    Launcher,
    System,
    Cache,
}

/// Where the recognition came from: a game store, the installed programs or a fixed rule.
/// Mirrored by `KnownSource` in `src/lib/api.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Source {
    Steam,
    Epic,
    Gog,
    Ubisoft,
    Ea,
    Riot,
    BattleNet,
    Xbox,
    Roblox,
    Registry,
    Rule,
}

/// Whether the item can go to the Recycle Bin. Mirrored by `Safety` in `src/lib/api.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Safety {
    /// Recreated by Windows or the app: fine to clean.
    Safe,
    /// Works, but has consequences (uninstall instead, or think twice).
    Caution,
    /// Do not remove through DiSpace.
    Keep,
}

/// How to remove an app properly. Mirrored by `Uninstall` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Uninstall {
    /// `steam://uninstall/<app_id>`.
    SteamUri { app_id: u32 },
    /// The `UninstallString` of the registry.
    Command { command: String },
}

/// Something a source knows about, before it is matched with the tree.
#[derive(Debug, Clone)]
pub struct Candidate {
    /// May hold `*` components (any folder at that level).
    pub path: PathBuf,
    pub name: String,
    pub kind: KnownKind,
    pub source: Source,
    pub publisher: Option<String>,
    pub safety: Safety,
    /// Why, in a short sentence for the UI.
    pub note: Option<String>,
    pub uninstall: Option<Uninstall>,
    pub last_used: Option<i64>,
    /// The path came from another program's data (the registry, a manifest): dropped when it
    /// points at a shared folder, since one broken entry would otherwise label a huge folder.
    pub external: bool,
    /// Where its icon is, when the source knows it; otherwise a program inside the folder.
    pub icon: Option<IconRef>,
}

impl Candidate {
    pub fn new(path: PathBuf, name: &str, kind: KnownKind, source: Source) -> Candidate {
        let safety = match kind {
            KnownKind::Game | KnownKind::App | KnownKind::Launcher => Safety::Caution,
            KnownKind::System => Safety::Keep,
            KnownKind::Cache => Safety::Safe,
        };
        Candidate {
            path,
            name: name.to_string(),
            kind,
            source,
            publisher: None,
            safety,
            note: None,
            uninstall: None,
            last_used: None,
            external: false,
            icon: None,
        }
    }

    pub fn external(mut self) -> Candidate {
        self.external = true;
        self
    }

    /// The icon of the program at `path`.
    pub fn icon(mut self, path: PathBuf) -> Candidate {
        self.icon = Some(IconRef::new(path));
        self
    }

    pub fn publisher(mut self, publisher: &str) -> Candidate {
        self.publisher = Some(publisher.to_string());
        self
    }

    pub fn safety(mut self, safety: Safety, note: &str) -> Candidate {
        self.safety = safety;
        self.note = Some(note.to_string());
        self
    }
}

/// A recognized folder (or file) of the tree. Mirrored by `KnownItem` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KnownItem {
    pub node_id: NodeId,
    pub name: String,
    pub kind: KnownKind,
    pub source: Source,
    pub publisher: Option<String>,
    pub safety: Safety,
    pub note: Option<String>,
    pub uninstall: Option<Uninstall>,
    /// Unix seconds, when the source knows it (Steam's last played).
    pub last_used: Option<i64>,
    /// Key for `get_icon`; `None` when no program icon was found.
    pub icon: Option<String>,
}

/// What a list row or treemap block shows of a recognized item. Mirrored by `KnownBadge`
/// in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KnownBadge {
    pub name: String,
    pub kind: KnownKind,
    pub source: Source,
    pub icon: Option<String>,
    /// Has a known uninstaller (the "Desinstalar" action).
    pub can_uninstall: bool,
}

/// The recognized items of one tree, looked up by node.
#[derive(Debug, Default)]
pub struct Known {
    items: Vec<KnownItem>,
    by_node: HashMap<NodeId, usize>,
    /// Where each icon key of `items` points.
    icons: HashMap<String, IconRef>,
}

impl Known {
    pub fn get(&self, id: NodeId) -> Option<&KnownItem> {
        self.by_node.get(&id).map(|&i| &self.items[i])
    }

    pub fn badge(&self, id: NodeId) -> Option<KnownBadge> {
        self.get(id).map(|item| KnownBadge {
            name: item.name.clone(),
            kind: item.kind,
            source: item.source,
            icon: item.icon.clone(),
            can_uninstall: item.uninstall.is_some(),
        })
    }

    pub fn items(&self) -> &[KnownItem] {
        &self.items
    }

    /// The file behind an icon key.
    pub fn icon(&self, key: &str) -> Option<&IconRef> {
        self.icons.get(key)
    }
}

impl Safety {
    fn rank(self) -> u8 {
        match self {
            Safety::Safe => 0,
            Safety::Caution => 1,
            Safety::Keep => 2,
        }
    }
}

/// Whether an entry may go to the Recycle Bin, and which recognized item says so. Mirrored by
/// `Verdict` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Verdict {
    pub safety: Safety,
    /// The recognized item behind the verdict: the entry itself, a folder above it (a file of
    /// a game) or one inside it (Program Files holding a game).
    pub node_id: NodeId,
    pub name: String,
    pub kind: KnownKind,
    pub note: Option<String>,
    pub relation: Relation,
    /// The entry itself can be uninstalled (it has a known uninstaller).
    pub can_uninstall: bool,
}

/// How an entry stands to the recognized item behind its verdict. Mirrored by `Relation`
/// in `src/lib/api.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Relation {
    /// It is the item.
    Own,
    /// It is inside the item (a file of a game).
    PartOf,
    /// It holds the item (Program Files holding a game).
    Holds,
}

/// One line of the "Jogos e apps" tab. Mirrored by `KnownEntry` in `src/lib/api.ts`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct KnownEntry {
    #[serde(flatten)]
    pub item: KnownItem,
    pub size: u64,
    pub path: String,
}

impl ScanTree {
    /// The recognized entries still in the tree, largest first; only `kind` when given.
    pub fn known_items(&self, kind: Option<KnownKind>) -> Vec<KnownEntry> {
        let mut out: Vec<KnownEntry> = self
            .known
            .items()
            .iter()
            .filter(|item| kind.is_none_or(|k| item.kind == k))
            .filter(|item| self.is_alive(item.node_id))
            .filter_map(|item| {
                Some(KnownEntry {
                    item: item.clone(),
                    size: self.node(item.node_id)?.size,
                    path: self.full_path(item.node_id)?.display().to_string(),
                })
            })
            .collect();
        out.sort_by(|a, b| {
            b.size
                .cmp(&a.size)
                .then_with(|| a.item.name.cmp(&b.item.name))
        });
        out
    }

    /// What recognition says about removing `id`: the nearest recognized item at or above it
    /// (a file in `Temp` is as safe as `Temp`), made stricter by any recognized item inside it
    /// (a folder holding Windows is as protected as Windows). `None` when nothing is known.
    pub fn verdict(&self, id: NodeId) -> Option<Verdict> {
        let mut best: Option<(&KnownItem, Relation)> = None;
        let mut current = Some(id);
        while let Some(at) = current {
            if let Some(item) = self.known.get(at) {
                let relation = if at == id {
                    Relation::Own
                } else {
                    Relation::PartOf
                };
                best = Some((item, relation));
                break;
            }
            current = self.node(at).and_then(|node| node.parent());
        }
        for item in self.known.items() {
            let stricter = best.is_none_or(|(b, _)| item.safety.rank() > b.safety.rank());
            if stricter && item.node_id != id && self.is_inside(item.node_id, id) {
                best = Some((item, Relation::Holds));
            }
        }
        let (item, relation) = best?;
        Some(Verdict {
            safety: item.safety,
            node_id: item.node_id,
            name: item.name.clone(),
            kind: item.kind,
            note: item.note.clone(),
            relation,
            can_uninstall: relation == Relation::Own && item.uninstall.is_some(),
        })
    }

    /// `id` is `ancestor` or lies somewhere below it, in the live tree.
    fn is_inside(&self, id: NodeId, ancestor: NodeId) -> bool {
        let mut current = Some(id);
        while let Some(at) = current {
            if at == ancestor {
                return self.is_alive(id);
            }
            current = self.node(at).and_then(|node| node.parent());
        }
        false
    }
}

/// Reads every source and matches it with `tree`.
pub fn recognize(tree: &ScanTree) -> Known {
    index(tree, collect())
}

/// Every candidate this machine has, most trusted first: each store knows its games best,
/// the rules know Windows, and the installed programs cover the rest.
pub fn collect() -> Vec<Candidate> {
    let mut out = Vec::new();
    #[cfg(windows)]
    if let Some(root) = steam_root() {
        out.extend(steam::candidates(&root));
    }
    out.extend(epic::candidates());
    #[cfg(windows)]
    {
        out.extend(launchers::candidates());
        out.extend(roblox::candidates());
    }
    out.extend(rules::candidates());
    #[cfg(windows)]
    out.extend(installed::candidates());
    out
}

#[cfg(windows)]
fn steam_root() -> Option<PathBuf> {
    use registry::{Hive, Key};
    let path = Key::open(Hive::CurrentUser, r"Software\Valve\Steam")
        .and_then(|key| key.string("SteamPath"))
        .or_else(|| {
            Key::open(Hive::LocalMachine, r"SOFTWARE\WOW6432Node\Valve\Steam")
                .and_then(|key| key.string("InstallPath"))
        })?;
    let path = PathBuf::from(path.replace('/', "\\"));
    path.is_dir().then_some(path)
}

/// Matches `candidates` with `tree`. When two candidates hit the same entry the first wins.
/// External paths pointing at a shared folder (a drive root, Program Files...) are dropped.
pub fn index(tree: &ScanTree, candidates: Vec<Candidate>) -> Known {
    let generic = generic_folders();
    let mut known = Known::default();
    for candidate in candidates {
        if candidate.external && is_generic(&candidate.path, &generic) {
            continue;
        }
        let found = tree.find_pattern(&candidate.path);
        // Levels between the last `*` and the end, when a wildcard matched several folders:
        // each line then gets the folder the `*` stood for ("Cache do Chrome (Profile 1)").
        let wildcard_up = (found.len() > 1)
            .then(|| {
                let parts: Vec<_> = candidate.path.components().collect();
                let last = parts.iter().rposition(|c| c.as_os_str() == "*")?;
                Some(parts.len() - 1 - last)
            })
            .flatten();
        for node_id in found {
            if known.by_node.contains_key(&node_id) {
                continue;
            }
            let name = match wildcard_up.and_then(|up| wildcard_name(tree, node_id, up)) {
                Some(part) => format!("{} ({part})", candidate.name),
                None => candidate.name.clone(),
            };
            let has_programs = matches!(
                candidate.kind,
                KnownKind::Game | KnownKind::App | KnownKind::Launcher
            );
            let icon = candidate.icon.clone().or_else(|| {
                has_programs
                    .then(|| icon::best_exe(tree, node_id, &name))
                    .flatten()
            });
            let icon = icon.map(|icon| {
                let key = icon.key();
                known.icons.insert(key.clone(), icon);
                key
            });
            known.by_node.insert(node_id, known.items.len());
            known.items.push(KnownItem {
                node_id,
                name,
                kind: candidate.kind,
                source: candidate.source,
                publisher: candidate.publisher.clone(),
                safety: candidate.safety,
                note: candidate.note.clone(),
                uninstall: candidate.uninstall.clone(),
                last_used: candidate.last_used,
                icon,
            });
        }
    }
    known
}

/// The name of the folder `up` levels above `id`. `None` for Chrome's and Edge's main profile
/// ("Default"), which keeps the plain name: only the other profiles get a suffix.
fn wildcard_name(tree: &ScanTree, id: NodeId, up: usize) -> Option<String> {
    let mut current = tree.node(id)?;
    for _ in 0..up {
        current = tree.node(current.parent()?)?;
    }
    let name = tree.name_of(current);
    (!name.eq_ignore_ascii_case("Default")).then(|| name.to_string())
}

/// Folders shared by many programs, from the environment.
fn generic_folders() -> Vec<String> {
    let mut out: Vec<String> = [
        "ProgramFiles",
        "ProgramFiles(x86)",
        "ProgramW6432",
        "CommonProgramFiles",
        "CommonProgramFiles(x86)",
        "ProgramData",
        "SystemRoot",
        "USERPROFILE",
        "LOCALAPPDATA",
        "APPDATA",
        "PUBLIC",
    ]
    .iter()
    .filter_map(std::env::var_os)
    .map(|value| normalize(Path::new(&value)))
    .collect();
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        out.push(normalize(&Path::new(&local).join("Programs")));
    }
    if let Some(profile) = std::env::var_os("USERPROFILE") {
        for sub in ["Desktop", "Documents", "Downloads", "AppData"] {
            out.push(normalize(&Path::new(&profile).join(sub)));
        }
        if let Some(users) = Path::new(&profile).parent() {
            out.push(normalize(users));
        }
    }
    out
}

/// A drive root, a single folder below it, or one of `generic`.
fn is_generic(path: &Path, generic: &[String]) -> bool {
    let depth = path
        .components()
        .filter(|c| matches!(c, std::path::Component::Normal(_)))
        .count();
    depth < 2 || generic.contains(&normalize(path))
}

fn normalize(path: &Path) -> String {
    path.to_string_lossy()
        .replace('/', "\\")
        .trim_end_matches('\\')
        .to_lowercase()
}

#[cfg(test)]
mod tests {
    use std::fs;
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

    #[test]
    fn matches_candidates_with_the_tree_first_one_winning() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(
            &root.join("Games/Steam/steamapps/common/Portal 2/portal2.exe"),
            100,
        );
        write_file(&root.join("Games/Other/app.exe"), 10);
        let tree = scan(root);

        // Different case than on disk: Windows paths are case-insensitive.
        let portal = root.join("games").join("STEAM/steamapps/common/portal 2");
        let candidates = vec![
            Candidate::new(portal.clone(), "Portal 2", KnownKind::Game, Source::Steam),
            Candidate::new(portal, "Portal 2 (registro)", KnownKind::App, Source::Rule),
            Candidate::new(
                root.join("Games/Missing"),
                "Nada",
                KnownKind::App,
                Source::Rule,
            ),
            Candidate::new(
                PathBuf::from(r"Z:\elsewhere"),
                "Fora",
                KnownKind::App,
                Source::Rule,
            ),
        ];
        let known = index(&tree, candidates);
        assert_eq!(known.items().len(), 1);
        let item = &known.items()[0];
        assert_eq!(
            (item.name.as_str(), item.kind),
            ("Portal 2", KnownKind::Game)
        );
        assert_eq!(tree.name_of(&tree.nodes[item.node_id as usize]), "Portal 2");
        assert_eq!(
            known.badge(item.node_id).map(|b| b.source),
            Some(Source::Steam)
        );

        // Through the tree: the badge reaches the UI types, and the list skips dead entries.
        let mut tree = tree;
        let id = item.node_id;
        tree.known = known;
        assert_eq!(
            tree.get_node(id).expect("node").node.known.map(|b| b.name),
            Some("Portal 2".to_string())
        );
        let entries = tree.known_items(Some(KnownKind::Game));
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0].size, 100);
        assert!(tree.known_items(Some(KnownKind::Cache)).is_empty());
        tree.detach(id).expect("detach");
        assert!(tree.known_items(None).is_empty());
    }

    #[test]
    fn wildcards_match_every_folder_at_that_level() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("User Data/Default/Cache/a"), 10);
        write_file(&root.join("User Data/Profile 1/Cache/b"), 10);
        write_file(&root.join("User Data/Profile 2/other/c"), 10);
        let tree = scan(root);
        let caches = tree.find_pattern(&root.join("User Data").join("*").join("Cache"));
        assert_eq!(caches.len(), 2);
        let known = index(
            &tree,
            vec![Candidate::new(
                root.join("User Data/*/Cache"),
                "Cache do Chrome",
                KnownKind::Cache,
                Source::Rule,
            )],
        );
        assert_eq!(known.items().len(), 2);
        assert!(known.items().iter().all(|i| i.safety == Safety::Safe));
        // Several matches: the other profiles say which one they are; the main one stays plain.
        let mut names: Vec<&str> = known.items().iter().map(|i| i.name.as_str()).collect();
        names.sort_unstable();
        assert_eq!(names, ["Cache do Chrome", "Cache do Chrome (Profile 1)"]);

        // A single match keeps the plain name.
        let one = index(
            &tree,
            vec![Candidate::new(
                root.join("User Data/*/other"),
                "Outro",
                KnownKind::Cache,
                Source::Rule,
            )],
        );
        assert_eq!(one.items()[0].name, "Outro");
    }

    #[test]
    fn verdicts_follow_the_nearest_item_and_what_is_inside() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("Windows/System32/kernel.dll"), 10);
        write_file(&root.join("Windows/Temp/old.tmp"), 10);
        write_file(&root.join("Games/Portal 2/portal2.exe"), 10);
        write_file(&root.join("Docs/a.txt"), 10);
        let mut tree = scan(root);
        let rule = |rel: &str, name: &str, kind, safety| {
            Candidate::new(root.join(rel), name, kind, Source::Rule).safety(safety, "Porque sim.")
        };
        let mut portal = Candidate::new(
            root.join("Games/Portal 2"),
            "Portal 2",
            KnownKind::Game,
            Source::Steam,
        );
        portal.uninstall = Some(Uninstall::SteamUri { app_id: 620 });
        tree.known = index(
            &tree,
            vec![
                rule(
                    "Windows/Temp",
                    "Temporários",
                    KnownKind::Cache,
                    Safety::Safe,
                ),
                rule("Windows", "Windows", KnownKind::System, Safety::Keep),
                portal,
            ],
        );
        let id = |rel: &str| tree.find_path(&root.join(rel)).expect(rel);
        let verdict = |rel: &str| tree.verdict(id(rel));

        // The item itself.
        let windows = verdict("Windows").expect("Windows");
        assert_eq!(
            (windows.safety, windows.relation),
            (Safety::Keep, Relation::Own)
        );
        // Inside it: the nearest item above decides, so Temp stays safe inside Windows.
        assert_eq!(
            verdict("Windows/System32/kernel.dll").map(|v| v.safety),
            Some(Safety::Keep)
        );
        let tmp = verdict("Windows/Temp/old.tmp").expect("tmp");
        assert_eq!(
            (tmp.safety, tmp.relation, tmp.name.as_str()),
            (Safety::Safe, Relation::PartOf, "Temporários")
        );
        // Above it: the root holds Windows, so it is protected too.
        let above = tree.verdict(tree.root).expect("root");
        assert_eq!(
            (above.safety, above.relation, above.name.as_str()),
            (Safety::Keep, Relation::Holds, "Windows")
        );
        // A game can be uninstalled from its own folder, not from a file inside it.
        let game = verdict("Games/Portal 2").expect("game");
        assert_eq!((game.safety, game.can_uninstall), (Safety::Caution, true));
        assert!(
            !verdict("Games/Portal 2/portal2.exe")
                .expect("exe")
                .can_uninstall
        );
        assert_eq!(verdict("Games").map(|v| v.safety), Some(Safety::Caution));
        // Nothing known.
        assert_eq!(verdict("Docs/a.txt"), None);
    }

    #[test]
    fn registry_entries_on_shared_folders_are_dropped() {
        let generic = vec![normalize(Path::new(r"C:\Program Files"))];
        assert!(is_generic(Path::new(r"C:\"), &generic));
        assert!(is_generic(Path::new(r"D:\Games"), &generic));
        assert!(is_generic(Path::new(r"C:\Program Files\"), &generic));
        assert!(!is_generic(Path::new(r"C:\Program Files\App"), &generic));
        assert!(!is_generic(Path::new(r"D:\Games\Some Game"), &generic));
    }

    #[test]
    fn serializes_for_the_ui() {
        let item = KnownItem {
            node_id: 4,
            name: "Counter-Strike 2".into(),
            kind: KnownKind::Game,
            source: Source::Steam,
            publisher: None,
            safety: Safety::Caution,
            note: None,
            uninstall: Some(Uninstall::SteamUri { app_id: 730 }),
            last_used: Some(1),
            icon: Some("00ff".into()),
        };
        let json = serde_json::to_string(&item).expect("json");
        assert!(json.contains(r#""nodeId":4"#) && json.contains(r#""lastUsed":1"#));
        assert!(json.contains(r#""uninstall":{"kind":"steamUri","appId":730}"#));
        assert!(json.contains(r#""kind":"game""#) && json.contains(r#""source":"steam""#));
        assert!(json.contains(r#""icon":"00ff""#));
    }
}
