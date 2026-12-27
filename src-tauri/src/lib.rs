pub mod category;
pub mod commands;
pub mod duplicates;
pub mod error;
pub mod lang;
pub mod platform;
pub mod recognize;
pub mod reports;
pub mod scanner;
pub mod search;
pub mod snapshot;
pub mod summary;
#[cfg(test)]
mod test_support;
pub mod tree;
pub mod tree_edit;
pub mod uninstall_watch;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut context = tauri::generate_context!();
    // `tauri dev` gets its own data folder: Vite leaves hundreds of MB in the WebView2 cache, which
    // would otherwise pile up in the folder of the installed app.
    if tauri::is_dev() {
        context.config_mut().identifier.push_str(".dev");
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(commands::AppState::default())
        .setup(|app| {
            // The window starts hidden and the front-end shows it after its first paint.
            // Fallback so it never stays invisible if that call does not come.
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(3));
                if let Some(window) = handle.get_webview_window("main") {
                    let _ = window.show();
                }
            });
            Ok(())
        })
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
            commands::get_known_items,
            commands::get_summary,
            commands::get_growth,
            commands::clear_history,
            commands::get_icon,
            commands::reveal_in_explorer,
            commands::move_to_trash,
            commands::clean_items,
            commands::uninstall,
            commands::cancel_uninstall,
            commands::open_ransomware_settings,
            commands::rescan,
            commands::find_duplicates,
            commands::cancel_duplicates,
            commands::alive_nodes,
            commands::search_names,
            commands::set_language,
            commands::installer_language,
        ])
        .run(context)
        .expect("error while running tauri application");
}
