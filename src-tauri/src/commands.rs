//! Tauri command boundary: the only place where `AppError` becomes a `String`.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering::Relaxed};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Instant;

use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

use crate::error::AppError;
use crate::platform::{self, DriveInfo};
use crate::scanner::{self, ScanEvent};
use crate::tree::{Children, Crumb, NodeDetails, NodeId, ScanTree, TreemapNode};

pub type ScanId = u32;

/// Stack for the scan thread: the finalize phase recurses once per folder level.
const SCAN_STACK: usize = 16 * 1024 * 1024;

/// Global state managed by Tauri.
#[derive(Default)]
pub struct AppState {
    next_scan_id: AtomicU32,
    /// At most one scan runs at a time; starting a new one cancels the previous one.
    active: Mutex<Option<ActiveScan>>,
    /// The tree of the last finished scan, queried by the navigation commands.
    pub tree: Mutex<Option<Arc<ScanTree>>>,
}

struct ActiveScan {
    id: ScanId,
    cancel: Arc<AtomicBool>,
}

/// A poisoned lock only means another thread panicked; the data is still usable.
fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

#[tauri::command]
pub fn list_drives() -> Result<Vec<DriveInfo>, String> {
    platform::list_drives().map_err(|e| e.to_string())
}

/// Starts scanning `path` in the background and returns at once with the scan id.
/// Progress, then `done` / `error` / `cancelled`, arrive through `on_event`.
#[tauri::command]
pub fn start_scan(
    path: String,
    on_event: Channel<ScanEvent>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ScanId, String> {
    let id = state.next_scan_id.fetch_add(1, Relaxed) + 1;
    let cancel = Arc::new(AtomicBool::new(false));
    let previous = lock(&state.active).replace(ActiveScan {
        id,
        cancel: Arc::clone(&cancel),
    });
    if let Some(previous) = previous {
        previous.cancel.store(true, Relaxed);
    }
    // Free the previous tree now instead of holding two trees in memory.
    *lock(&state.tree) = None;

    thread::Builder::new()
        .name(format!("dispace-scan-{id}"))
        .stack_size(SCAN_STACK)
        .spawn(move || run_scan(&app, id, &PathBuf::from(path), &cancel, &on_event))
        .map_err(|e| AppError::from(e).to_string())?;
    Ok(id)
}

/// The tree of the last finished scan. The `Arc` is cloned so the lock is released at once.
fn current_tree(state: &AppState) -> Result<Arc<ScanTree>, String> {
    lock(&state.tree)
        .clone()
        .ok_or_else(|| AppError::NoScan.to_string())
}

#[tauri::command]
pub fn get_node(id: NodeId, state: State<'_, AppState>) -> Result<NodeDetails, String> {
    current_tree(&state)?
        .get_node(id)
        .map_err(|e| e.to_string())
}

/// The `limit` largest children of `id`, plus the rest added together as "outros".
#[tauri::command]
pub fn get_children(
    id: NodeId,
    limit: u32,
    state: State<'_, AppState>,
) -> Result<Children, String> {
    current_tree(&state)?
        .get_children(id, limit)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_breadcrumb(id: NodeId, state: State<'_, AppState>) -> Result<Vec<Crumb>, String> {
    current_tree(&state)?
        .get_breadcrumb(id)
        .map_err(|e| e.to_string())
}

/// Deepest treemap the UI may ask for; each level adds up to `10 / min_fraction` blocks.
const MAX_TREEMAP_DEPTH: u32 = 4;

/// The pruned subtree of `id` for the treemap (blocks below `min_fraction` become "outros").
#[tauri::command]
pub fn get_treemap(
    id: NodeId,
    depth: u32,
    min_fraction: f64,
    state: State<'_, AppState>,
) -> Result<TreemapNode, String> {
    current_tree(&state)?
        .get_treemap(id, depth.min(MAX_TREEMAP_DEPTH), min_fraction)
        .map_err(|e| e.to_string())
}

/// Asks the scan to stop. Ignored if `scan_id` is not the running scan.
#[tauri::command]
pub fn cancel_scan(scan_id: ScanId, state: State<'_, AppState>) {
    if let Some(active) = lock(&state.active).as_ref().filter(|a| a.id == scan_id) {
        active.cancel.store(true, Relaxed);
    }
}

fn run_scan(
    app: &AppHandle,
    id: ScanId,
    path: &std::path::Path,
    cancel: &AtomicBool,
    channel: &Channel<ScanEvent>,
) {
    let started = Instant::now();
    let result = scanner::scan(path, cancel, |event| {
        // The window may be gone; there is nothing useful to do with a send error.
        let _ = channel.send(event);
    });

    let state = app.state::<AppState>();
    let event = {
        let mut active = lock(&state.active);
        let still_active = active.as_ref().is_some_and(|a| a.id == id);
        if still_active {
            *active = None;
        }
        match result {
            Ok(out) if still_active => {
                let event = ScanEvent::Done {
                    root_id: out.tree.root,
                    elapsed_ms: u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX),
                    total_bytes: out.tree.root_node().size,
                    files: out.files,
                    dirs: out.dirs,
                    skipped: out.skipped,
                };
                // Stored while `active` is still locked, so a newer scan cannot be overwritten.
                *lock(&state.tree) = Some(Arc::new(out.tree));
                event
            }
            // Finished, but a newer scan replaced it in the meantime.
            Ok(_) | Err(AppError::Cancelled) => ScanEvent::Cancelled,
            Err(err) => ScanEvent::Error {
                message: err.to_string(),
            },
        }
    };
    let _ = channel.send(event);
}
