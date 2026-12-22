//! Other game stores: Xbox (from the `.GamingRoot` file of each drive), GOG and Ubisoft (from
//! the registry) and the EA app's folder. EA, Riot and Battle.net games are found through the
//! installed programs (see `installed.rs`).

use std::fs;
use std::path::{Path, PathBuf};

use super::{Candidate, KnownKind, Safety, Source};
use crate::lang;

/// Folders named in a `.GamingRoot` file, relative to its drive: the magic `RGBX`, a
/// little-endian count, then that many NUL-terminated UTF-16 names.
pub fn gaming_root_folders(bytes: &[u8]) -> Vec<String> {
    let Some(rest) = bytes.strip_prefix(b"RGBX") else {
        return Vec::new();
    };
    let Some((count, rest)) = rest.split_first_chunk::<4>() else {
        return Vec::new();
    };
    let units: Vec<u16> = rest
        .as_chunks::<2>()
        .0
        .iter()
        .map(|&pair| u16::from_le_bytes(pair))
        .collect();
    units
        .split(|&unit| unit == 0)
        .take(u32::from_le_bytes(*count) as usize)
        .map(String::from_utf16_lossy)
        .filter(|name| !name.trim().is_empty())
        .collect()
}

/// The games in one Xbox app library folder (each subfolder but the app's own `GameSave`).
pub fn xbox_games_in(library: &Path) -> Vec<Candidate> {
    let Ok(entries) = fs::read_dir(library) else {
        return Vec::new();
    };
    entries
        .flatten()
        .filter(|entry| entry.file_type().is_ok_and(|t| t.is_dir()))
        .filter(|entry| !entry.file_name().eq_ignore_ascii_case("GameSave"))
        .map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            Candidate::new(entry.path(), &name, KnownKind::Game, Source::Xbox)
        })
        .collect()
}

/// Xbox games of every fixed drive.
#[cfg(windows)]
fn xbox() -> Vec<Candidate> {
    use crate::platform::{DriveKind, list_drives};

    let drives = list_drives().unwrap_or_default();
    drives
        .iter()
        .filter(|drive| matches!(drive.kind, DriveKind::Fixed))
        .flat_map(|drive| {
            let root = PathBuf::from(&drive.path);
            let folders = fs::read(root.join(".GamingRoot"))
                .map(|bytes| gaming_root_folders(&bytes))
                .unwrap_or_default();
            folders
                .into_iter()
                .flat_map(move |folder| xbox_games_in(&root.join(folder)))
                .collect::<Vec<_>>()
        })
        .collect()
}

/// GOG Galaxy's games: `gameName` and `path` of each `GOG.com\Games\<id>` key.
#[cfg(windows)]
fn gog() -> Vec<Candidate> {
    use super::icon;
    use super::registry::{Hive, Key};

    let Some(games) = Key::open(Hive::LocalMachine, r"SOFTWARE\WOW6432Node\GOG.com\Games") else {
        return Vec::new();
    };
    games
        .subkeys()
        .iter()
        .filter_map(|id| {
            let key = games.child(id)?;
            let name = key.string("gameName")?;
            let path = key.string("path")?;
            let path = path.trim().trim_end_matches('\\');
            (!name.trim().is_empty() && !path.is_empty()).then(|| {
                let mut game =
                    Candidate::new(path.into(), name.trim(), KnownKind::Game, Source::Gog)
                        .external();
                game.icon = key.string("exe").and_then(|exe| icon::parse_location(&exe));
                game
            })
        })
        .collect()
}

/// Ubisoft Connect, its games (`Launcher\Installs\<id>`, named by their Uninstall entry) and
/// the updates it has downloaded.
#[cfg(windows)]
fn ubisoft() -> Vec<Candidate> {
    use super::IconRef;
    use super::registry::{Hive, Key};

    const UNINSTALL: &str = r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";
    let mut out = Vec::new();
    let Some(launcher) = Key::open(Hive::LocalMachine, r"SOFTWARE\WOW6432Node\Ubisoft\Launcher")
    else {
        return out;
    };
    if let Some(installs) = launcher.child("Installs") {
        for id in installs.subkeys() {
            let Some(dir) = installs.child(&id).and_then(|key| key.string("InstallDir")) else {
                continue;
            };
            let dir = PathBuf::from(dir.trim().trim_end_matches(['\\', '/']).replace('/', "\\"));
            let name = Key::open(
                Hive::LocalMachine,
                &format!(r"{UNINSTALL}\Uplay Install {id}"),
            )
            .and_then(|key| key.string("DisplayName"))
            .filter(|name| !name.trim().is_empty())
            .or_else(|| dir.file_name().map(|n| n.to_string_lossy().into_owned()));
            if let Some(name) = name {
                out.push(
                    Candidate::new(dir, name.trim(), KnownKind::Game, Source::Ubisoft).external(),
                );
            }
        }
    }
    let launcher_dir = launcher
        .string("InstallDir")
        .map(|dir| PathBuf::from(dir.trim().trim_end_matches('\\')));
    let launcher_icon = launcher_dir
        .as_ref()
        .map(|dir| IconRef::new(dir.join("UbisoftConnect.exe")));
    if let Some(dir) = launcher_dir {
        let mut app = Candidate::new(dir, "Ubisoft Connect", KnownKind::Launcher, Source::Ubisoft)
            .publisher("Ubisoft")
            .external();
        app.icon = launcher_icon.clone();
        out.push(app);
    }
    if let Some(data) = std::env::var_os("ProgramData") {
        let mut patch = Candidate::new(
            Path::new(&data).join(r"Ubisoft\Ubisoft Game Launcher\patch"),
            lang::pick(
                "Atualizações baixadas do Ubisoft Connect",
                "Ubisoft Connect downloaded updates",
                "Actualizaciones descargadas de Ubisoft Connect",
            ),
            KnownKind::Cache,
            Source::Ubisoft,
        )
        .safety(
            Safety::Safe,
            lang::pick(
                "Arquivos de atualização já baixados. Feche o Ubisoft Connect antes de limpar; o que faltar ele baixa de novo.",
                "Update files already downloaded. Close Ubisoft Connect before cleaning; it downloads again whatever is missing.",
                "Archivos de actualización ya descargados. Cierra Ubisoft Connect antes de limpiar; lo que falte lo vuelve a descargar.",
            ),
        );
        patch.icon = launcher_icon;
        out.push(patch);
    }
    out
}

/// The EA app, which leaves no install folder in the registry.
#[cfg(windows)]
fn ea() -> Vec<Candidate> {
    let Some(program_files) = std::env::var_os("ProgramFiles") else {
        return Vec::new();
    };
    vec![
        Candidate::new(
            Path::new(&program_files).join(r"Electronic Arts\EA Desktop"),
            "EA app",
            KnownKind::Launcher,
            Source::Ea,
        )
        .publisher("Electronic Arts"),
    ]
}

/// Every candidate of the stores in this module.
#[cfg(windows)]
pub fn candidates() -> Vec<Candidate> {
    let mut out = xbox();
    out.extend(gog());
    out.extend(ubisoft());
    out.extend(ea());
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn gaming_root(names: &[&str]) -> Vec<u8> {
        let mut bytes = b"RGBX".to_vec();
        bytes.extend((names.len() as u32).to_le_bytes());
        for name in names {
            bytes.extend(name.encode_utf16().chain([0]).flat_map(u16::to_le_bytes));
        }
        bytes
    }

    #[test]
    fn reads_the_gaming_root_file() {
        assert_eq!(
            gaming_root_folders(&gaming_root(&["XboxGames"])),
            ["XboxGames"]
        );
        assert_eq!(
            gaming_root_folders(&gaming_root(&["XboxGames", r"Games\Xbox"])),
            ["XboxGames", r"Games\Xbox"]
        );
        assert!(gaming_root_folders(b"ABCD\x01\x00\x00\x00").is_empty());
        assert!(gaming_root_folders(b"RGBX").is_empty());
        assert!(gaming_root_folders(&gaming_root(&[])).is_empty());
    }

    #[test]
    fn xbox_games_are_the_library_subfolders() {
        let dir = tempfile::tempdir().expect("tempdir");
        for sub in ["GameSave", "Forza Horizon 5", "Minecraft Launcher"] {
            fs::create_dir_all(dir.path().join(sub)).expect("mkdir");
        }
        fs::write(dir.path().join("file.txt"), b"x").expect("write");
        let mut names: Vec<String> = xbox_games_in(dir.path())
            .into_iter()
            .map(|c| c.name)
            .collect();
        names.sort_unstable();
        assert_eq!(names, ["Forza Horizon 5", "Minecraft Launcher"]);
    }
}
