//! Roblox: installs per user in `%LocalAppData%\Roblox`, with one `Versions\version-…` folder
//! per update. Only the folders the registry points at (the player's and Studio's) are in use;
//! the others are left over from older updates.

use std::fs;
use std::path::{Path, PathBuf};

use super::{Candidate, KnownKind, Safety, Source};

const PUBLISHER: &str = "Roblox Corporation";

/// Roblox, its versions in use (`current`: folder and name) and the old ones. Without
/// `current` no folder is called old, since it is then unknown which one is in use.
pub fn candidates_in(root: &Path, current: &[(PathBuf, &str)]) -> Vec<Candidate> {
    let mut out: Vec<Candidate> = current
        .iter()
        .map(|(dir, name)| {
            Candidate::new(dir.clone(), name, KnownKind::App, Source::Roblox).publisher(PUBLISHER)
        })
        .collect();
    if !current.is_empty()
        && let Ok(entries) = fs::read_dir(root.join("Versions"))
    {
        let in_use: Vec<String> = current
            .iter()
            .filter_map(|(dir, _)| dir.file_name())
            .map(|name| name.to_string_lossy().to_lowercase())
            .collect();
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name.starts_with("version-")
                && !in_use.contains(&name)
                && entry.file_type().is_ok_and(|t| t.is_dir())
            {
                out.push(
                    Candidate::new(
                        entry.path(),
                        "Versão antiga do Roblox",
                        KnownKind::Cache,
                        Source::Roblox,
                    )
                    .safety(
                        Safety::Safe,
                        "Sobrou de uma atualização; o Roblox usa só a versão mais nova.",
                    ),
                );
            }
        }
    }
    out.push(
        Candidate::new(root.to_path_buf(), "Roblox", KnownKind::App, Source::Roblox)
            .publisher(PUBLISHER),
    );
    out
}

/// This user's Roblox, with the versions in use read from the registry.
#[cfg(windows)]
pub fn candidates() -> Vec<Candidate> {
    use super::registry::{Hive, Key};

    let Some(local) = std::env::var_os("LOCALAPPDATA") else {
        return Vec::new();
    };
    let root = Path::new(&local).join("Roblox");
    if !root.is_dir() {
        return Vec::new();
    }
    const UNINSTALL: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall";
    let current: Vec<(PathBuf, &str)> = [
        ("roblox-player", "Roblox Player"),
        ("roblox-studio", "Roblox Studio"),
    ]
    .into_iter()
    .filter_map(|(key, name)| {
        let location = Key::open(Hive::CurrentUser, &format!(r"{UNINSTALL}\{key}"))?
            .string("InstallLocation")?;
        let dir = PathBuf::from(location.trim().trim_end_matches('\\'));
        dir.is_dir().then_some((dir, name))
    })
    .collect();
    candidates_in(&root, &current)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn old_versions_are_the_ones_not_in_use() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        for v in ["version-aaa", "version-bbb", "version-ccc"] {
            fs::create_dir_all(root.join("Versions").join(v)).expect("mkdir");
        }
        fs::write(root.join("Versions/RobloxStudioInstaller.exe"), b"x").expect("write");
        let player = root.join("Versions").join("Version-AAA");
        let found = candidates_in(root, &[(player.clone(), "Roblox Player")]);

        let names: Vec<(&str, KnownKind)> =
            found.iter().map(|c| (c.name.as_str(), c.kind)).collect();
        assert_eq!(names[0], ("Roblox Player", KnownKind::App));
        assert_eq!(names.last(), Some(&("Roblox", KnownKind::App)));
        let old: Vec<&Candidate> = found
            .iter()
            .filter(|c| c.kind == KnownKind::Cache)
            .collect();
        assert_eq!(old.len(), 2);
        assert!(old.iter().all(|c| c.safety == Safety::Safe));
        assert!(old.iter().all(|c| !c.path.ends_with("version-aaa")));
    }

    #[test]
    fn without_versions_in_use_nothing_is_called_old() {
        let dir = tempfile::tempdir().expect("tempdir");
        fs::create_dir_all(dir.path().join("Versions/version-aaa")).expect("mkdir");
        let found = candidates_in(dir.path(), &[]);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].name, "Roblox");
    }
}
