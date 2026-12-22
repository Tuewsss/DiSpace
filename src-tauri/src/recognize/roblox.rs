//! Roblox: installs per user in `%LocalAppData%\Roblox`, with one `Versions\version-…` folder
//! per update. Only the folders the registry points at (the player's and Studio's) are in use;
//! the others are left over from older updates.

use std::fs;
use std::path::{Path, PathBuf};

use super::{Candidate, IconRef, KnownKind, Safety, Source};
use crate::lang;

const PUBLISHER: &str = "Roblox Corporation";

/// A version folder in use: where it is, its name and its program.
pub struct InUse {
    pub dir: PathBuf,
    pub name: &'static str,
    pub exe: &'static str,
}

/// Roblox, its versions in use and the old ones. Without `current` no folder is called old,
/// since it is then unknown which one is in use. Every item shows the first program's icon.
pub fn candidates_in(root: &Path, current: &[InUse]) -> Vec<Candidate> {
    let main_icon = current.first().map(|v| v.dir.join(v.exe));
    let with_icon = |mut candidate: Candidate| {
        candidate.icon = main_icon.clone().map(IconRef::new);
        candidate
    };
    let mut out: Vec<Candidate> = current
        .iter()
        .map(|v| {
            Candidate::new(v.dir.clone(), v.name, KnownKind::App, Source::Roblox)
                .publisher(PUBLISHER)
                .icon(v.dir.join(v.exe))
        })
        .collect();
    if !current.is_empty()
        && let Ok(entries) = fs::read_dir(root.join("Versions"))
    {
        let in_use: Vec<String> = current
            .iter()
            .filter_map(|v| v.dir.file_name())
            .map(|name| name.to_string_lossy().to_lowercase())
            .collect();
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if name.starts_with("version-")
                && !in_use.contains(&name)
                && entry.file_type().is_ok_and(|t| t.is_dir())
            {
                out.push(with_icon(
                    Candidate::new(
                        entry.path(),
                        lang::pick(
                            "Versão antiga do Roblox",
                            "Old Roblox version",
                            "Versión antigua de Roblox",
                        ),
                        KnownKind::Cache,
                        Source::Roblox,
                    )
                    .safety(
                        Safety::Safe,
                        lang::pick(
                            "Sobrou de uma atualização; o Roblox usa só a versão mais nova.",
                            "Left over from an update; Roblox only uses the newest version.",
                            "Sobra de una actualización; Roblox solo usa la versión más nueva.",
                        ),
                    ),
                ));
            }
        }
    }
    out.push(with_icon(
        Candidate::new(root.to_path_buf(), "Roblox", KnownKind::App, Source::Roblox)
            .publisher(PUBLISHER),
    ));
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
    let current: Vec<InUse> = [
        ("roblox-player", "Roblox Player", "RobloxPlayerBeta.exe"),
        ("roblox-studio", "Roblox Studio", "RobloxStudioBeta.exe"),
    ]
    .into_iter()
    .filter_map(|(key, name, exe)| {
        let location = Key::open(Hive::CurrentUser, &format!(r"{UNINSTALL}\{key}"))?
            .string("InstallLocation")?;
        let dir = PathBuf::from(location.trim().trim_end_matches('\\'));
        dir.is_dir().then_some(InUse { dir, name, exe })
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
        let found = candidates_in(
            root,
            &[InUse {
                dir: player.clone(),
                name: "Roblox Player",
                exe: "RobloxPlayerBeta.exe",
            }],
        );
        // Every item shows the player's icon.
        let icon = player.join("RobloxPlayerBeta.exe");
        assert!(
            found
                .iter()
                .all(|c| c.icon.as_ref().map(|i| &i.path) == Some(&icon))
        );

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
