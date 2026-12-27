//! Starts the proper uninstaller of a recognized game or app: Steam's for Steam games, the
//! program's own (`UninstallString`) for the rest. DiSpace only opens it; the uninstaller asks
//! its own questions, and Windows asks for admin rights when it needs them.

use super::{Uninstall, installed};
use crate::error::{AppError, AppResult};

/// Splits an `UninstallString` into the program and its arguments. Handles a quoted program
/// (`"C:\App\uninst.exe" /S`) and an unquoted one with spaces (`C:\Program Files\App\uninst.exe /S`,
/// cut after `.exe`).
pub fn split_command(raw: &str) -> Option<(String, String)> {
    let raw = raw.trim();
    let (program, args) = if let Some(quoted) = raw.strip_prefix('"') {
        let end = quoted.find('"')?;
        (&quoted[..end], &quoted[end + 1..])
    } else {
        let lower = raw.to_ascii_lowercase();
        let exe_end = lower
            .match_indices(".exe")
            .map(|(at, _)| at + 4)
            .find(|&end| raw[end..].chars().next().is_none_or(char::is_whitespace));
        match exe_end {
            Some(end) => raw.split_at(end),
            None => raw.split_once(char::is_whitespace).unwrap_or((raw, "")),
        }
    };
    let program = program.trim();
    (!program.is_empty()).then(|| (program.to_string(), args.trim().to_string()))
}

/// Opens the uninstaller and returns right away (it runs on its own).
pub fn launch(uninstall: &Uninstall) -> AppResult<()> {
    match uninstall {
        Uninstall::SteamUri { app_id } => {
            tauri_plugin_opener::open_url(format!("steam://uninstall/{app_id}"), None::<&str>)
                .map_err(|e| AppError::Uninstall(e.to_string()))
        }
        Uninstall::Command { command } => {
            let (program, args) = split_command(command).ok_or_else(|| {
                AppError::Uninstall(
                    crate::lang::pick("comando vazio", "empty command", "comando vacío")
                        .to_string(),
                )
            })?;
            run(&program, &args)
        }
    }
}

/// Whether Windows still lists the program among the installed ones: its entry goes away when
/// the uninstaller finishes. A cancelled uninstall keeps it.
#[cfg(windows)]
pub fn is_registered(uninstall: &Uninstall) -> bool {
    installed::candidates()
        .iter()
        .filter_map(|candidate| candidate.uninstall.as_ref())
        .any(|listed| same_program(uninstall, listed))
}

#[cfg(not(windows))]
pub fn is_registered(_uninstall: &Uninstall) -> bool {
    false
}

/// `listed` comes from the registry, where Steam games have a command such as
/// `"C:\Steam\steam.exe" steam://uninstall/620`.
#[cfg_attr(not(windows), allow(dead_code))]
fn same_program(uninstall: &Uninstall, listed: &Uninstall) -> bool {
    let Uninstall::Command { command: listed } = listed else {
        return false;
    };
    match uninstall {
        Uninstall::SteamUri { app_id } => listed
            .trim_end_matches(['"', ' '])
            .ends_with(&format!("steam://uninstall/{app_id}")),
        Uninstall::Command { command } => command == listed,
    }
}

/// `ShellExecuteW` rather than `CreateProcess`: it shows the UAC prompt for uninstallers that
/// need admin rights, where `CreateProcess` would only fail.
#[cfg(windows)]
fn run(program: &str, args: &str) -> AppResult<()> {
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
    use windows::core::{HSTRING, w};

    let file = HSTRING::from(program);
    let params = HSTRING::from(args);
    // SAFETY: every string is a NUL-terminated HSTRING that outlives the call.
    let result = unsafe { ShellExecuteW(None, w!("open"), &file, &params, None, SW_SHOWNORMAL) };
    // Values above 32 mean success; the others are error codes.
    let code = result.0 as isize;
    if code > 32 {
        Ok(())
    } else {
        let label = crate::lang::pick("código", "code", "código");
        Err(AppError::Uninstall(format!("{label} {code}")))
    }
}

#[cfg(not(windows))]
fn run(_program: &str, _args: &str) -> AppResult<()> {
    Err(AppError::Uninstall(
        crate::lang::pick("só no Windows", "Windows only", "solo en Windows").to_string(),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn split(raw: &str) -> Option<(String, String)> {
        split_command(raw)
    }

    fn pair(program: &str, args: &str) -> Option<(String, String)> {
        Some((program.to_string(), args.to_string()))
    }

    #[test]
    fn matches_the_registry_entry_of_a_program() {
        let command = |c: &str| Uninstall::Command {
            command: c.to_string(),
        };
        let steam = command(r#""C:\Steam\steam.exe" steam://uninstall/620"#);
        assert!(same_program(&Uninstall::SteamUri { app_id: 620 }, &steam));
        assert!(!same_program(&Uninstall::SteamUri { app_id: 20 }, &steam));
        assert!(same_program(&command("a.exe /x"), &command("a.exe /x")));
        assert!(!same_program(&command("a.exe /x"), &command("b.exe /x")));
    }

    #[test]
    fn splits_program_and_arguments() {
        assert_eq!(
            split(r#""C:\Users\ana\AppData\Local\Discord\Update.exe" --uninstall"#),
            pair(
                r"C:\Users\ana\AppData\Local\Discord\Update.exe",
                "--uninstall"
            )
        );
        assert_eq!(
            split(r"C:\Program Files\Some App\unins000.exe /SILENT"),
            pair(r"C:\Program Files\Some App\unins000.exe", "/SILENT")
        );
        assert_eq!(
            split(r"MsiExec.exe /X{1234-ABCD}"),
            pair("MsiExec.exe", "/X{1234-ABCD}")
        );
        assert_eq!(
            split(r"C:\Games\app.exe.backup\uninstall.exe"),
            pair(r"C:\Games\app.exe.backup\uninstall.exe", "")
        );
        assert_eq!(
            split(r#""C:\Odd\uninst.exe""#),
            pair(r"C:\Odd\uninst.exe", "")
        );
        assert_eq!(
            split(r"rundll32 shell32.dll"),
            pair("rundll32", "shell32.dll")
        );
        assert_eq!(split("   "), None);
        assert_eq!(split(r#""unclosed"#), None);
    }
}
