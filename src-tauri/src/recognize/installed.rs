//! Installed programs, from the "Uninstall" keys of the registry (what Settings › Apps lists).

use std::path::PathBuf;

use super::{Candidate, KnownKind, Source, Uninstall};

/// The fields of one `...\Uninstall\<key>` entry that recognition uses.
#[derive(Debug, Clone, Default)]
pub struct UninstallEntry {
    pub key_name: String,
    pub display_name: Option<String>,
    pub publisher: Option<String>,
    pub install_location: Option<String>,
    pub uninstall_string: Option<String>,
    /// `SystemComponent = 1`: hidden from the list of apps.
    pub system_component: bool,
    /// Has `ParentKeyName`: an update or add-on of another entry.
    pub has_parent: bool,
    pub release_type: Option<String>,
}

/// Turns an entry into a candidate; `None` for hidden entries, updates and entries without
/// an install folder.
pub fn candidate(entry: &UninstallEntry) -> Option<Candidate> {
    if entry.system_component || entry.has_parent {
        return None;
    }
    if entry.release_type.as_deref().is_some_and(|t| {
        let t = t.to_ascii_lowercase();
        t.contains("update") || t.contains("hotfix") || t.contains("service pack")
    }) {
        return None;
    }
    let name = entry.display_name.as_deref()?.trim();
    let location = clean_location(entry.install_location.as_deref()?)?;
    if name.is_empty() {
        return None;
    }
    let kind = if entry.key_name.starts_with("Steam App ") {
        KnownKind::Game
    } else {
        KnownKind::App
    };
    let mut candidate = Candidate::new(location, name, kind, Source::Registry);
    candidate.publisher = entry
        .publisher
        .as_deref()
        .map(str::trim)
        .filter(|p| !p.is_empty())
        .map(String::from);
    candidate.uninstall = entry
        .uninstall_string
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|command| Uninstall::Command {
            command: command.to_string(),
        });
    Some(candidate)
}

/// `InstallLocation` comes in many shapes: quoted, with a trailing `\`, or empty.
fn clean_location(raw: &str) -> Option<PathBuf> {
    let trimmed = raw.trim().trim_matches('"').trim();
    let trimmed = trimmed.trim_end_matches(['\\', '/']);
    // "C:" after trimming "C:\": keep the root (the generic-folder check drops it later).
    if trimmed.is_empty() {
        return None;
    }
    if trimmed.len() == 2 && trimmed.ends_with(':') {
        return Some(PathBuf::from(format!("{trimmed}\\")));
    }
    Some(PathBuf::from(trimmed))
}

/// Every entry of the three Uninstall keys: 64-bit, 32-bit and per-user programs.
#[cfg(windows)]
pub fn candidates() -> Vec<Candidate> {
    use super::registry::{Hive, Key};

    const UNINSTALL: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall";
    const UNINSTALL_32: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";

    let mut out = Vec::new();
    for (hive, path) in [
        (Hive::LocalMachine, UNINSTALL),
        (Hive::LocalMachine, UNINSTALL_32),
        (Hive::CurrentUser, UNINSTALL),
    ] {
        let Some(root) = Key::open(hive, path) else {
            continue;
        };
        for key_name in root.subkeys() {
            let Some(key) = root.child(&key_name) else {
                continue;
            };
            let entry = UninstallEntry {
                display_name: key.string("DisplayName"),
                publisher: key.string("Publisher"),
                install_location: key.string("InstallLocation"),
                uninstall_string: key
                    .string("UninstallString")
                    .or_else(|| key.string("QuietUninstallString")),
                system_component: key.dword("SystemComponent") == Some(1),
                has_parent: key.string("ParentKeyName").is_some(),
                release_type: key.string("ReleaseType"),
                key_name,
            };
            out.extend(candidate(&entry));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(name: &str, location: &str) -> UninstallEntry {
        UninstallEntry {
            key_name: "{GUID}".into(),
            display_name: Some(name.into()),
            install_location: Some(location.into()),
            ..UninstallEntry::default()
        }
    }

    #[test]
    fn reads_a_normal_entry() {
        let mut e = entry("Discord", r#""C:\Users\ana\AppData\Local\Discord\""#);
        e.publisher = Some("Discord Inc.".into());
        e.uninstall_string = Some(r#""C:\...\Update.exe" --uninstall"#.into());
        let c = candidate(&e).expect("candidate");
        assert_eq!(c.path, PathBuf::from(r"C:\Users\ana\AppData\Local\Discord"));
        assert_eq!(c.name, "Discord");
        assert_eq!(c.kind, KnownKind::App);
        assert_eq!(c.publisher.as_deref(), Some("Discord Inc."));
        assert!(matches!(c.uninstall, Some(Uninstall::Command { .. })));
    }

    #[test]
    fn skips_hidden_updates_and_entries_without_a_folder() {
        let mut hidden = entry("Runtime", r"C:\Program Files\Runtime");
        hidden.system_component = true;
        assert!(candidate(&hidden).is_none());

        let mut child = entry("Update for X", r"C:\Program Files\X");
        child.has_parent = true;
        assert!(candidate(&child).is_none());

        let mut hotfix = entry("KB123", r"C:\Program Files\X");
        hotfix.release_type = Some("Security Update".into());
        assert!(candidate(&hotfix).is_none());

        assert!(candidate(&entry("No folder", "  ")).is_none());
        assert!(candidate(&entry("  ", r"C:\X")).is_none());
        let mut no_location = entry("App", "");
        no_location.install_location = None;
        assert!(candidate(&no_location).is_none());
    }

    #[test]
    fn steam_entries_are_games_and_roots_stay_roots() {
        let mut steam = entry("Portal 2", r"D:\SteamLibrary\steamapps\common\Portal 2");
        steam.key_name = "Steam App 620".into();
        assert_eq!(candidate(&steam).expect("game").kind, KnownKind::Game);

        let root = candidate(&entry("Broken", r"D:\")).expect("candidate");
        assert_eq!(root.path, PathBuf::from(r"D:\"));
    }
}
