use thiserror::Error;

/// Application-wide error type. Converted to a `String` only at the Tauri command boundary.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("erro de E/S: {0}")]
    Io(#[from] std::io::Error),

    #[cfg(windows)]
    #[error("erro do Windows: {0}")]
    Windows(#[from] windows::core::Error),

    #[error("não é uma pasta: {0}")]
    NotADirectory(String),

    #[error("varredura cancelada")]
    Cancelled,

    #[error("não foi possível criar as threads da varredura: {0}")]
    ThreadPool(#[from] rayon::ThreadPoolBuildError),

    #[error("nenhuma varredura concluída")]
    NoScan,

    #[error("item {0} não existe na varredura atual")]
    NodeNotFound(crate::tree::NodeId),
}

pub type AppResult<T> = Result<T, AppError>;
