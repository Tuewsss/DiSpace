use std::{fmt, io};

use crate::lang::{self, Lang};

/// Application-wide error type. Converted to a `String` only at the Tauri command boundary.
///
/// The messages are shown to the user (after "Não deu para …" / "Couldn't …"), so they are
/// short, in plain words, in the language of the app, and start in lower case.
#[derive(Debug)]
pub enum AppError {
    Io(io::Error),

    #[cfg(windows)]
    Windows(windows::core::Error),

    NotADirectory(String),

    Cancelled,

    ThreadPool(rayon::ThreadPoolBuildError),

    NoScan,

    NodeNotFound(crate::tree::NodeId),

    RootNotAllowed,

    NotTrashable,

    TreeChanged,

    TreeTooLarge,

    Trash(trash::Error),

    /// The front end looks for the name of Controlled folder access (in any language of the
    /// app) in this message to offer a button that opens the Windows Security page.
    TrashBlockedByDefender,

    TrashAccessDenied,

    TrashInUse,

    Reveal(String),

    /// A part of Windows (or something holding one), which DiSpace never removes.
    Protected {
        name: String,
        note: Option<String>,
    },

    NoUninstaller,

    Uninstall(String),

    NotCleanable,
}

impl AppError {
    /// The message in `lang`.
    pub fn message(&self, lang: Lang) -> String {
        let pick = |pt: &str, en: &str| lang.pick(pt, en).to_owned();
        match self {
            AppError::Io(err) => io_message(err, lang),
            #[cfg(windows)]
            AppError::Windows(err) => format!(
                "{} {}",
                lang.pick("o Windows respondeu:", "Windows said:"),
                system_text(&err.message())
            ),
            AppError::NotADirectory(path) => match lang {
                Lang::Pt => format!("{path} não é uma pasta"),
                Lang::En => format!("{path} is not a folder"),
            },
            AppError::Cancelled => pick("escaneamento cancelado", "scan cancelled"),
            AppError::ThreadPool(err) => match lang {
                Lang::Pt => format!("o Windows não deixou iniciar o escaneamento ({err})"),
                Lang::En => format!("Windows didn't let the scan start ({err})"),
            },
            AppError::NoScan => pick(
                "nenhum escaneamento terminado ainda",
                "no scan has finished yet",
            ),
            AppError::NodeNotFound(_) => pick(
                "este item não existe mais neste resultado; escaneie de novo",
                "this item no longer exists in this result; scan again",
            ),
            AppError::RootNotAllowed => pick(
                "a pasta escaneada não pode ser removida; escolha um item dentro dela",
                "the scanned folder can't be removed; choose an item inside it",
            ),
            AppError::NotTrashable => pick(
                "este item não pode ir para a lixeira (atalhos de pasta e itens não lidos não são removidos)",
                "this item can't go to the Recycle Bin (folder shortcuts and unread items are not removed)",
            ),
            AppError::TreeChanged => pick(
                "o resultado mudou enquanto a operação rodava; escaneie de novo para ver os tamanhos certos",
                "the result changed while the operation ran; scan again to see the right sizes",
            ),
            AppError::TreeTooLarge => pick(
                "a pasta tem itens demais para analisar de uma vez",
                "the folder has too many items to analyze at once",
            ),
            AppError::Trash(err) => trash_message(err, lang),
            AppError::TrashBlockedByDefender => {
                let name = controlled_folder_access(lang);
                match lang {
                    Lang::Pt => format!(
                        "o Windows Defender bloqueou o DiSpace: a proteção \"{name}\" não deixa apps desconhecidos mexerem em pastas como Vídeos, Documentos e Imagens. Libere o DiSpace nessa proteção e tente de novo"
                    ),
                    Lang::En => format!(
                        "Windows Defender blocked DiSpace: \"{name}\" doesn't let unknown apps change folders like Videos, Documents and Pictures. Allow DiSpace through that protection and try again"
                    ),
                }
            }
            AppError::TrashAccessDenied => pick(
                "o Windows negou acesso ao item; ele pode estar aberto em outro programa (feche-o e tente de novo) ou ser protegido pelo sistema",
                "Windows denied access to the item; it may be open in another program (close it and try again) or protected by the system",
            ),
            AppError::TrashInUse => pick(
                "o item está aberto em outro programa; feche-o e tente de novo",
                "the item is open in another program; close it and try again",
            ),
            AppError::Reveal(err) => match lang {
                Lang::Pt => format!("o Explorer não abriu ({err})"),
                Lang::En => format!("Explorer didn't open ({err})"),
            },
            AppError::Protected { name, note } => {
                let note = note_suffix(note);
                match lang {
                    Lang::Pt => format!("o DiSpace não move “{name}” para a lixeira{note}"),
                    Lang::En => format!("DiSpace doesn't move “{name}” to the Recycle Bin{note}"),
                }
            }
            AppError::NoUninstaller => pick(
                "este item não tem um desinstalador conhecido",
                "this item has no known uninstaller",
            ),
            AppError::Uninstall(err) => match lang {
                Lang::Pt => format!("o desinstalador não abriu ({err})"),
                Lang::En => format!("the uninstaller didn't open ({err})"),
            },
            AppError::NotCleanable => pick(
                "só caches reconhecidos podem ser esvaziados por aqui",
                "only recognized caches can be emptied here",
            ),
        }
    }
}

/// In the language of the app at the time it is shown.
impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message(lang::current()))
    }
}

impl std::error::Error for AppError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            AppError::Io(err) => Some(err),
            #[cfg(windows)]
            AppError::Windows(err) => Some(err),
            AppError::ThreadPool(err) => Some(err),
            AppError::Trash(err) => Some(err),
            _ => None,
        }
    }
}

impl From<io::Error> for AppError {
    fn from(err: io::Error) -> Self {
        AppError::Io(err)
    }
}

#[cfg(windows)]
impl From<windows::core::Error> for AppError {
    fn from(err: windows::core::Error) -> Self {
        AppError::Windows(err)
    }
}

impl From<rayon::ThreadPoolBuildError> for AppError {
    fn from(err: rayon::ThreadPoolBuildError) -> Self {
        AppError::ThreadPool(err)
    }
}

impl From<trash::Error> for AppError {
    fn from(err: trash::Error) -> Self {
        AppError::Trash(err)
    }
}

/// ": why", with the first letter in lower case so it reads inside the sentence.
fn note_suffix(note: &Option<String>) -> String {
    let Some(note) = note.as_deref().map(str::trim).filter(|n| !n.is_empty()) else {
        return String::new();
    };
    let mut chars = note.chars();
    let first = chars.next().map(|c| c.to_lowercase().collect::<String>());
    format!(": {}{}", first.unwrap_or_default(), chars.as_str())
}

pub type AppResult<T> = Result<T, AppError>;

/// Plain words for the I/O errors people actually meet; the system text for the rest.
fn io_message(err: &io::Error, lang: Lang) -> String {
    match err.kind() {
        io::ErrorKind::PermissionDenied => lang
            .pick(
                "o Windows não deu permissão para ler este caminho; abrir o DiSpace como administrador pode resolver",
                "Windows didn't give permission to read this path; opening DiSpace as administrator may help",
            )
            .to_owned(),
        io::ErrorKind::NotFound => lang
            .pick(
                "o caminho não existe mais (foi movido, apagado ou o disco saiu)",
                "the path no longer exists (it was moved, deleted or the drive was removed)",
            )
            .to_owned(),
        _ => format!(
            "{} {}",
            lang.pick("o Windows respondeu:", "Windows said:"),
            system_text(&err.to_string())
        ),
    }
}

/// Name of Windows Defender's ransomware protection as Windows Security shows it in `lang`.
pub fn controlled_folder_access(lang: Lang) -> &'static str {
    lang.pick("Acesso controlado a pastas", "Controlled folder access")
}

// HRESULTs the Recycle Bin move (IFileOperation) reports (winerror.h).
const E_ACCESSDENIED: u32 = 0x8007_0005;
const COPYENGINE_E_ACCESS_DENIED_SRC: u32 = 0x8027_0021;
const SHARING_VIOLATION: u32 = 0x8007_0020; // HRESULT_FROM_WIN32(ERROR_SHARING_VIOLATION)
const LOCK_VIOLATION: u32 = 0x8007_0021; // HRESULT_FROM_WIN32(ERROR_LOCK_VIOLATION)
const COPYENGINE_E_SHARING_VIOLATION_SRC: u32 = 0x8027_0027;

impl AppError {
    /// Turns a failed Recycle Bin move into a message that says what to do. An "access denied"
    /// while Controlled folder access is on is almost always Defender blocking the app (it
    /// does not say so in the error itself, only in its own event log).
    pub fn from_trash(err: trash::Error, controlled_folder_access: bool) -> Self {
        let trash::Error::Os { code, .. } = &err else {
            return Self::Trash(err);
        };
        // HRESULTs are negative as i32; compare their bits.
        match code.cast_unsigned() {
            E_ACCESSDENIED | COPYENGINE_E_ACCESS_DENIED_SRC if controlled_folder_access => {
                Self::TrashBlockedByDefender
            }
            E_ACCESSDENIED | COPYENGINE_E_ACCESS_DENIED_SRC => Self::TrashAccessDenied,
            SHARING_VIOLATION | LOCK_VIOLATION | COPYENGINE_E_SHARING_VIOLATION_SRC => {
                Self::TrashInUse
            }
            _ => Self::Trash(err),
        }
    }
}

fn trash_message(err: &trash::Error, lang: Lang) -> String {
    let detail = match err {
        trash::Error::Os { description, .. } | trash::Error::Unknown { description } => {
            system_text(description.trim_start_matches("windows error: "))
        }
        other => system_text(&other.to_string()),
    };
    match lang {
        Lang::Pt => format!("o Windows não conseguiu mover para a lixeira ({detail})"),
        Lang::En => format!("Windows couldn't move it to the Recycle Bin ({detail})"),
    }
}

/// System text without the "(os error 5)" tail and the final period, so it reads inside a sentence.
fn system_text(text: &str) -> String {
    let text = match text.rfind(" (os error ") {
        Some(at) => &text[..at],
        None => text,
    };
    text.trim().trim_end_matches('.').to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn io_errors_read_as_plain_sentences() {
        let denied = AppError::from(io::Error::from(io::ErrorKind::PermissionDenied));
        assert!(
            denied
                .message(Lang::Pt)
                .starts_with("o Windows não deu permissão")
        );
        assert!(
            denied
                .message(Lang::En)
                .starts_with("Windows didn't give permission")
        );

        let missing = AppError::from(io::Error::from(io::ErrorKind::NotFound));
        assert!(
            missing
                .message(Lang::Pt)
                .starts_with("o caminho não existe mais")
        );
    }

    #[test]
    fn trash_errors_say_what_to_do() {
        let os = |code: u32| trash::Error::Os {
            code: code.cast_signed(),
            description: "windows error: access denied".to_owned(),
        };
        assert!(matches!(
            AppError::from_trash(os(COPYENGINE_E_ACCESS_DENIED_SRC), true),
            AppError::TrashBlockedByDefender
        ));
        assert!(matches!(
            AppError::from_trash(os(E_ACCESSDENIED), false),
            AppError::TrashAccessDenied
        ));
        assert!(matches!(
            AppError::from_trash(os(SHARING_VIOLATION), true),
            AppError::TrashInUse
        ));
        assert!(matches!(
            AppError::from_trash(os(0x8000_4005), true),
            AppError::Trash(_)
        ));
        for lang in [Lang::Pt, Lang::En] {
            assert!(
                AppError::TrashBlockedByDefender
                    .message(lang)
                    .contains(controlled_folder_access(lang))
            );
        }
    }

    #[test]
    fn protected_items_say_why() {
        let err = AppError::Protected {
            name: "Sistema do Windows".into(),
            note: Some("Arquivos essenciais do Windows.".into()),
        };
        assert_eq!(
            err.message(Lang::Pt),
            "o DiSpace não move “Sistema do Windows” para a lixeira: arquivos essenciais do Windows."
        );
        let bare = AppError::Protected {
            name: "X".into(),
            note: None,
        };
        assert_eq!(
            bare.message(Lang::Pt),
            "o DiSpace não move “X” para a lixeira"
        );
        assert_eq!(
            bare.message(Lang::En),
            "DiSpace doesn't move “X” to the Recycle Bin"
        );
    }

    #[test]
    fn system_text_drops_the_error_code() {
        assert_eq!(
            system_text("O disco está cheio. (os error 112)"),
            "O disco está cheio"
        );
        assert_eq!(system_text("Algo deu errado."), "Algo deu errado");
    }
}
