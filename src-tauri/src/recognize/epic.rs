//! Epic Games: one JSON manifest (`*.item`) per installed game, in the launcher's data folder.

use std::fs;
use std::path::{Path, PathBuf};

use serde::Deserialize;

use super::{Candidate, IconRef, KnownKind, Source};

/// The fields of a manifest that recognition uses.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
struct Manifest {
    display_name: Option<String>,
    install_location: Option<String>,
    app_name: Option<String>,
    main_game_app_name: Option<String>,
    launch_executable: Option<String>,
}

/// One installed game, as its manifest describes it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EpicGame {
    pub name: String,
    pub dir: PathBuf,
    /// The program the launcher starts, when the manifest names it.
    pub exe: Option<PathBuf>,
}

/// Reads one manifest. `None` for add-ons (their folder is the main game's) and for manifests
/// without a name or folder.
pub fn parse_manifest(text: &str) -> Option<EpicGame> {
    let manifest: Manifest = serde_json::from_str(text).ok()?;
    if let (Some(app), Some(main)) = (&manifest.app_name, &manifest.main_game_app_name)
        && app != main
    {
        return None;
    }
    let name = manifest.display_name?.trim().to_string();
    let dir = manifest.install_location?;
    let dir = dir.trim().trim_end_matches(['\\', '/']);
    if name.is_empty() || dir.is_empty() {
        return None;
    }
    let dir = PathBuf::from(dir.replace('/', "\\"));
    let exe = manifest
        .launch_executable
        .map(|exe| exe.trim().replace('/', "\\"))
        .filter(|exe| exe.to_lowercase().ends_with(".exe"))
        .map(|exe| dir.join(exe));
    Some(EpicGame { name, dir, exe })
}

/// The games of every manifest in `manifests`.
pub fn candidates_in(manifests: &Path) -> Vec<Candidate> {
    let Ok(entries) = fs::read_dir(manifests) else {
        return Vec::new();
    };
    entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("item"))
        })
        .filter_map(|path| fs::read_to_string(path).ok())
        .filter_map(|text| parse_manifest(&text))
        .map(|game| {
            let mut candidate =
                Candidate::new(game.dir, &game.name, KnownKind::Game, Source::Epic).external();
            candidate.icon = game.exe.map(IconRef::new);
            candidate
        })
        .collect()
}

/// The games of this machine's Epic Games Launcher.
pub fn candidates() -> Vec<Candidate> {
    let Some(data) = std::env::var_os("ProgramData") else {
        return Vec::new();
    };
    candidates_in(
        &Path::new(&data)
            .join("Epic")
            .join("EpicGamesLauncher")
            .join("Data")
            .join("Manifests"),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    const FORTNITE: &str = r#"{
        "FormatVersion": 0,
        "bIsIncompleteInstall": false,
        "LaunchExecutable": "FortniteGame/Binaries/Win64/FortniteLauncher.exe",
        "DisplayName": "Fortnite",
        "InstallLocation": "C:\\Program Files\\Epic Games\\Fortnite",
        "InstallSize": 93837432832,
        "AppName": "Fortnite",
        "MainGameAppName": "Fortnite"
    }"#;

    #[test]
    fn reads_a_game_manifest() {
        let game = parse_manifest(FORTNITE).expect("game");
        assert_eq!(game.name, "Fortnite");
        assert_eq!(
            game.dir,
            PathBuf::from(r"C:\Program Files\Epic Games\Fortnite")
        );
        assert_eq!(
            game.exe,
            Some(PathBuf::from(
                r"C:\Program Files\Epic Games\Fortnite\FortniteGame\Binaries\Win64\FortniteLauncher.exe"
            ))
        );
    }

    #[test]
    fn skips_add_ons_and_broken_manifests() {
        let add_on = FORTNITE
            .replace(
                r#""DisplayName": "Fortnite""#,
                r#""DisplayName": "Fortnite Festival""#,
            )
            .replace(r#""AppName": "Fortnite""#, r#""AppName": "09e442f8""#);
        assert!(parse_manifest(&add_on).is_none());
        assert!(parse_manifest("not json").is_none());
        assert!(parse_manifest(r#"{"DisplayName": "X"}"#).is_none());
        assert!(parse_manifest(r#"{"DisplayName": " ", "InstallLocation": "D:\\X"}"#).is_none());
    }

    #[test]
    fn lists_the_manifests_of_a_folder() {
        let dir = tempfile::tempdir().expect("tempdir");
        fs::write(dir.path().join("A1B2.item"), FORTNITE).expect("write");
        fs::write(dir.path().join("notes.txt"), FORTNITE).expect("write");
        let found = candidates_in(dir.path());
        assert_eq!(found.len(), 1);
        assert_eq!(
            (found[0].kind, found[0].source),
            (KnownKind::Game, Source::Epic)
        );
        assert!(found[0].external);
        assert!(candidates_in(&dir.path().join("missing")).is_empty());
    }
}
