use std::io;

use thiserror::Error;

/// Application-wide error type. Converted to a `String` only at the Tauri command boundary.
///
/// The messages are shown to the user (after "Não deu para …"), so they are short, in plain
/// Portuguese and start in lower case.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("{}", io_message(.0))]
    Io(#[from] io::Error),

    #[cfg(windows)]
    #[error("{}", windows_message(.0))]
    Windows(#[from] windows::core::Error),

    #[error("{0} não é uma pasta")]
    NotADirectory(String),

    #[error("escaneamento cancelado")]
    Cancelled,

    #[error("o Windows não deixou iniciar o escaneamento ({0})")]
    ThreadPool(#[from] rayon::ThreadPoolBuildError),

    #[error("nenhum escaneamento terminado ainda")]
    NoScan,

    #[error("este item não existe mais neste resultado; escaneie de novo")]
    NodeNotFound(crate::tree::NodeId),

    #[error("a pasta escaneada não pode ser removida; escolha um item dentro dela")]
    RootNotAllowed,

    #[error(
        "este item não pode ir para a lixeira (atalhos de pasta e itens não lidos não são removidos)"
    )]
    NotTrashable,

    #[error(
        "o resultado mudou enquanto a operação rodava; escaneie de novo para ver os tamanhos certos"
    )]
    TreeChanged,

    #[error("a pasta tem itens demais para analisar de uma vez")]
    TreeTooLarge,

    #[error("{}", trash_message(.0))]
    Trash(#[from] trash::Error),

    /// The front end looks for `CONTROLLED_FOLDER_ACCESS` in this message to offer a button
    /// that opens the Windows Security page.
    #[error(
        "o Windows Defender bloqueou o DiSpace: a proteção \"{CONTROLLED_FOLDER_ACCESS}\" não deixa apps desconhecidos mexerem em pastas como Vídeos, Documentos e Imagens. Libere o DiSpace nessa proteção e tente de novo"
    )]
    TrashBlockedByDefender,

    #[error(
        "o Windows negou acesso ao item; ele pode estar aberto em outro programa (feche-o e tente de novo) ou ser protegido pelo sistema"
    )]
    TrashAccessDenied,

    #[error("o item está aberto em outro programa; feche-o e tente de novo")]
    TrashInUse,

    #[error("o Explorer não abriu ({0})")]
    Reveal(String),

    /// A part of Windows (or something holding one), which DiSpace never removes.
    #[error("o DiSpace não move “{name}” para a lixeira{}", note_suffix(.note))]
    Protected { name: String, note: Option<String> },

    #[error("este item não tem um desinstalador conhecido")]
    NoUninstaller,

    #[error("o desinstalador não abriu ({0})")]
    Uninstall(String),

    #[error("só caches reconhecidos podem ser esvaziados por aqui")]
    NotCleanable,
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
fn io_message(err: &io::Error) -> String {
    match err.kind() {
        io::ErrorKind::PermissionDenied => {
            "o Windows não deu permissão para ler este caminho; abrir o DiSpace como administrador pode resolver"
                .to_owned()
        }
        io::ErrorKind::NotFound => "o caminho não existe mais (foi movido, apagado ou o disco saiu)".to_owned(),
        _ => format!("o Windows respondeu: {}", system_text(&err.to_string())),
    }
}

#[cfg(windows)]
fn windows_message(err: &windows::core::Error) -> String {
    format!("o Windows respondeu: {}", system_text(&err.message()))
}

/// Name of Windows Defender's ransomware protection as Windows Security shows it in pt-BR.
pub const CONTROLLED_FOLDER_ACCESS: &str = "Acesso controlado a pastas";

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

fn trash_message(err: &trash::Error) -> String {
    let detail = match err {
        trash::Error::Os { description, .. } | trash::Error::Unknown { description } => {
            system_text(description.trim_start_matches("windows error: "))
        }
        other => system_text(&other.to_string()),
    };
    format!("o Windows não conseguiu mover para a lixeira ({detail})")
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
                .to_string()
                .starts_with("o Windows não deu permissão")
        );

        let missing = AppError::from(io::Error::from(io::ErrorKind::NotFound));
        assert!(missing.to_string().starts_with("o caminho não existe mais"));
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
        assert!(
            AppError::TrashBlockedByDefender
                .to_string()
                .contains(CONTROLLED_FOLDER_ACCESS)
        );
    }

    #[test]
    fn protected_items_say_why() {
        let err = AppError::Protected {
            name: "Sistema do Windows".into(),
            note: Some("Arquivos essenciais do Windows.".into()),
        };
        assert_eq!(
            err.to_string(),
            "o DiSpace não move “Sistema do Windows” para a lixeira: arquivos essenciais do Windows."
        );
        let bare = AppError::Protected {
            name: "X".into(),
            note: None,
        };
        assert_eq!(bare.to_string(), "o DiSpace não move “X” para a lixeira");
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
