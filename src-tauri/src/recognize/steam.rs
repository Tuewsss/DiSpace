//! Steam: every library (any drive) from `libraryfolders.vdf`, and every installed game from
//! its `appmanifest_*.acf`. Only small text files are read.

use std::fs;
use std::path::{Path, PathBuf};

use super::vdf::{self, Vdf};
use super::{Candidate, KnownKind, Safety, Source, Uninstall};
use crate::lang;

/// "Steamworks Common Redistributables": installed like a game, but it is not one.
const REDISTRIBUTABLES_APP_ID: u32 = 228_980;

/// One installed game, as its manifest describes it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SteamGame {
    pub app_id: u32,
    pub name: String,
    /// `<library>\steamapps\common\<installdir>`.
    pub dir: PathBuf,
    pub last_played: Option<i64>,
}

/// The library folders listed in `libraryfolders.vdf`. Handles the current format
/// (`"0" { "path" "..." }`) and the old one (`"1" "D:\\SteamLibrary"`).
pub fn library_paths(file: &Vdf) -> Vec<PathBuf> {
    let Some(folders) = file
        .get("libraryfolders")
        .or_else(|| file.get("LibraryFolders"))
    else {
        return Vec::new();
    };
    folders
        .pairs()
        .iter()
        .filter(|(key, _)| key.chars().all(|c| c.is_ascii_digit()))
        .filter_map(|(_, value)| match value {
            Vdf::Str(path) => Some(PathBuf::from(path)),
            Vdf::Block(_) => value.str("path").map(PathBuf::from),
        })
        .collect()
}

/// Reads one `appmanifest_*.acf` of `library`.
pub fn parse_manifest(text: &str, library: &Path) -> Option<SteamGame> {
    let file = vdf::parse(text)?;
    let app = file.get("AppState")?;
    let app_id = app.str("appid")?.parse().ok()?;
    let name = app.str("name")?.trim().to_string();
    let install_dir = app.str("installdir")?.trim();
    if name.is_empty() || install_dir.is_empty() {
        return None;
    }
    let last_played = app
        .str("LastPlayed")
        .and_then(|s| s.parse::<i64>().ok())
        .filter(|&t| t > 0);
    Some(SteamGame {
        app_id,
        name,
        dir: library.join("steamapps").join("common").join(install_dir),
        last_played,
    })
}

/// Steam, its libraries and its games, starting from the Steam folder.
pub fn candidates(steam_root: &Path) -> Vec<Candidate> {
    let steam_exe = steam_root.join("steam.exe");
    let mut out = vec![
        Candidate::new(
            steam_root.to_path_buf(),
            "Steam",
            KnownKind::Launcher,
            Source::Steam,
        )
        .publisher("Valve")
        .icon(steam_exe.clone()),
    ];

    let vdf_path = steam_root.join("steamapps").join("libraryfolders.vdf");
    let mut libraries = fs::read_to_string(vdf_path)
        .ok()
        .and_then(|text| vdf::parse(&text))
        .map(|file| library_paths(&file))
        .unwrap_or_default();
    if !libraries.iter().any(|lib| same_path(lib, steam_root)) {
        libraries.insert(0, steam_root.to_path_buf());
    }

    for library in &libraries {
        let steamapps = library.join("steamapps");
        out.push(
            Candidate::new(
                steamapps.join("shadercache"),
                lang::pick(
                    "Cache de shaders da Steam",
                    "Steam shader cache",
                    "Caché de sombreadores de Steam",
                ),
                KnownKind::Cache,
                Source::Steam,
            )
            .safety(
                Safety::Safe,
                lang::pick(
                    "A Steam recria esses arquivos quando o jogo precisa deles.",
                    "Steam recreates these files when the game needs them.",
                    "Steam vuelve a crear estos archivos cuando el juego los necesita.",
                ),
            )
            .icon(steam_exe.clone()),
        );
        let Ok(entries) = fs::read_dir(&steamapps) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if !(name.starts_with("appmanifest_") && name.ends_with(".acf")) {
                continue;
            }
            let Some(game) = fs::read_to_string(entry.path())
                .ok()
                .and_then(|text| parse_manifest(&text, library))
            else {
                continue;
            };
            let kind = if game.app_id == REDISTRIBUTABLES_APP_ID {
                KnownKind::App
            } else {
                KnownKind::Game
            };
            let mut candidate = Candidate::new(game.dir, &game.name, kind, Source::Steam).safety(
                Safety::Caution,
                lang::pick(
                    "Desinstale pela Steam para não deixar restos.",
                    "Uninstall through Steam so nothing is left behind.",
                    "Desinstálalo desde Steam para que no queden restos.",
                ),
            );
            candidate.uninstall = Some(Uninstall::SteamUri {
                app_id: game.app_id,
            });
            candidate.last_used = game.last_played;
            out.push(candidate);
        }
    }
    out
}

fn same_path(a: &Path, b: &Path) -> bool {
    let norm = |p: &Path| {
        p.to_string_lossy()
            .replace('/', "\\")
            .trim_end_matches('\\')
            .to_lowercase()
    };
    norm(a) == norm(b)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_libraries_in_both_formats() {
        let current = vdf::parse(
            r#""libraryfolders"
{
	"0"
	{
		"path"		"C:\\Program Files (x86)\\Steam"
		"apps" { "228980" "0" }
	}
	"1"
	{
		"path"		"D:\\SteamLibrary"
	}
}"#,
        )
        .expect("vdf");
        assert_eq!(
            library_paths(&current),
            [
                PathBuf::from(r"C:\Program Files (x86)\Steam"),
                PathBuf::from(r"D:\SteamLibrary")
            ]
        );

        let old = vdf::parse(
            r#""LibraryFolders" { "TimeNextStatsReport" "1" "ContentStatsID" "-1" "1" "E:\\Games\\Steam" }"#,
        )
        .expect("vdf");
        // "TimeNextStatsReport" and "ContentStatsID" are not numbered entries.
        assert_eq!(library_paths(&old), [PathBuf::from(r"E:\Games\Steam")]);
    }

    #[test]
    fn reads_a_manifest() {
        let text = r#""AppState"
{
	"appid"		"730"
	"Universe"		"1"
	"name"		"Counter-Strike 2"
	"StateFlags"		"4"
	"installdir"		"Counter-Strike Global Offensive"
	"LastUpdated"		"1734000000"
	"LastPlayed"		"1734480000"
	"SizeOnDisk"		"37591845371"
}"#;
        let game = parse_manifest(text, Path::new(r"D:\SteamLibrary")).expect("manifest");
        assert_eq!(
            game,
            SteamGame {
                app_id: 730,
                name: "Counter-Strike 2".into(),
                dir: PathBuf::from(
                    r"D:\SteamLibrary\steamapps\common\Counter-Strike Global Offensive"
                ),
                last_played: Some(1_734_480_000),
            }
        );

        let never_played = text.replace("1734480000", "0");
        let game = parse_manifest(&never_played, Path::new("D:\\")).expect("manifest");
        assert_eq!(game.last_played, None);

        assert_eq!(
            parse_manifest(r#""AppState" { "appid" "1" }"#, Path::new("D:\\")),
            None
        );
        assert_eq!(parse_manifest("not vdf {", Path::new("D:\\")), None);
    }

    #[test]
    fn compares_paths_like_windows() {
        assert!(same_path(
            Path::new("c:/program files (x86)/steam"),
            Path::new(r"C:\Program Files (x86)\Steam\")
        ));
        assert!(!same_path(Path::new(r"C:\Steam"), Path::new(r"D:\Steam")));
    }
}
