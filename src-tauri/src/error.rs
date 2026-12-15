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

    #[error("a pasta escaneada não pode ser removida; escolha um item dentro dela")]
    RootNotAllowed,

    #[error(
        "este item não pode ir para a lixeira (atalhos de pasta e itens ignorados não são removidos)"
    )]
    NotTrashable,

    #[error(
        "a varredura mudou enquanto a operação rodava; escaneie de novo para ver os tamanhos certos"
    )]
    TreeChanged,

    #[error("a árvore ficou grande demais")]
    TreeTooLarge,

    #[error("não foi possível mover para a lixeira: {0}")]
    Trash(#[from] trash::Error),

    #[error("não foi possível abrir no Explorer: {0}")]
    Reveal(String),
}

pub type AppResult<T> = Result<T, AppError>;
