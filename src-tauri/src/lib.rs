pub mod category;
pub mod commands;
pub mod error;
pub mod platform;
pub mod reports;
pub mod scanner;
pub mod tree;
pub mod tree_edit;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(commands::AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::list_drives,
            commands::start_scan,
            commands::cancel_scan,
            commands::get_node,
            commands::get_children,
            commands::get_breadcrumb,
            commands::get_treemap,
            commands::top_files,
            commands::top_extensions,
            commands::reveal_in_explorer,
            commands::move_to_trash,
            commands::open_ransomware_settings,
            commands::rescan,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
