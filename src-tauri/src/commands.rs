//! Tauri command boundary: the only place where `AppError` becomes a `String`.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering::Relaxed};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError, RwLock, RwLockReadGuard, RwLockWriteGuard};
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::ipc::{Channel, Response};
use tauri::{AppHandle, Manager, State};

use crate::duplicates::{self, DuplicateEvent};
use crate::error::{AppError, AppResult};
use crate::platform::{self, DriveInfo};
use crate::recognize::{self, KnownEntry, KnownKind, Safety};
use crate::reports::{ExtensionStats, FileEntry, FileFilter};
use crate::scanner::{self, ScanEvent};
use crate::search::SearchHits;
use crate::snapshot::{self, Growth, Snapshot};
use crate::summary::Summary;
use crate::tree::{Children, Crumb, NodeDetails, NodeId, NodeKind, ScanTree, TreemapNode};
use crate::uninstall_watch::{self, Outcome, UninstallEvent};

pub type ScanId = u32;

/// Stack for the scan thread: the finalize phase recurses once per folder level.
const SCAN_STACK: usize = 16 * 1024 * 1024;

/// Deepest treemap the UI may ask for; each level adds up to `10 / min_fraction` blocks.
const MAX_TREEMAP_DEPTH: u32 = 4;

/// Shortest time between two progress events of a cleanup.
const CLEAN_REPORT: Duration = Duration::from_millis(50);

/// The tree of the last finished scan. `generation` changes with every full scan, so an
/// action that started on an older tree (a rescan, a trash) never touches a newer one.
struct Loaded {
    generation: u64,
    tree: ScanTree,
    /// The snapshot of the same root to compare with (first scan or last cleanup), for
    /// "O que cresceu".
    previous: Option<Snapshot>,
    /// Snapshots are kept for this tree: a cleanup then takes a new one.
    keep_history: bool,
}

/// Global state managed by Tauri.
#[derive(Default)]
pub struct AppState {
    next_scan_id: AtomicU32,
    next_generation: AtomicU64,
    /// At most one scan runs at a time; starting a new one cancels the previous one.
    active: Mutex<Option<ActiveScan>>,
    /// The search for duplicates, the same way (ids come from `next_scan_id` too).
    duplicates: Mutex<Option<ActiveScan>>,
    /// The uninstaller being followed, the same way.
    uninstall: Mutex<Option<ActiveScan>>,
    /// Queried by the navigation commands; changed by the trash and rescan actions.
    tree: RwLock<Option<Loaded>>,
}

struct ActiveScan {
    id: ScanId,
    cancel: Arc<AtomicBool>,
}

/// What a finished scan does with its result.
enum Target {
    /// Replace the whole tree. With `keep_history`, compare with the snapshot of the last
    /// scan of the same root and keep a new one.
    Full { keep_history: bool },
    /// Put the fresh contents into folder `node` of the tree of `generation`.
    Rescan { node: NodeId, generation: u64 },
}

/// Answer of `move_to_trash`. Mirrored by `TrashOutcome` in `src/lib/api.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrashOutcome {
    pub freed_bytes: u64,
    pub freed_files: u32,
}

// A poisoned lock only means another thread panicked; the data is still usable.
fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

fn read<T>(lock: &RwLock<T>) -> RwLockReadGuard<'_, T> {
    lock.read().unwrap_or_else(PoisonError::into_inner)
}

fn write<T>(lock: &RwLock<T>) -> RwLockWriteGuard<'_, T> {
    lock.write().unwrap_or_else(PoisonError::into_inner)
}

/// Runs a query on the current tree, holding the read lock only while it runs.
fn with_tree<T>(state: &AppState, query: impl FnOnce(&ScanTree) -> AppResult<T>) -> AppResult<T> {
    let guard = read(&state.tree);
    let loaded = guard.as_ref().ok_or(AppError::NoScan)?;
    query(&loaded.tree)
}

/// Runs `job` on a worker thread, so slow work never blocks the main thread (synchronous
/// commands run there), and turns its error into the string the UI receives.
async fn blocking<T: Send + 'static>(
    job: impl FnOnce() -> AppResult<T> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(job)
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

/// Same as [`with_tree`], on a worker thread: for queries that walk a whole subtree, so a
/// big folder never blocks the main thread.
async fn with_tree_blocking<T: Send + 'static>(
    app: AppHandle,
    query: impl FnOnce(&ScanTree) -> AppResult<T> + Send + 'static,
) -> Result<T, String> {
    blocking(move || with_tree(&app.state::<AppState>(), query)).await
}

/// Asks the job in `slot` to stop. Ignored if `id` is not the running job.
fn cancel_job(slot: &Mutex<Option<ActiveScan>>, id: ScanId) {
    if let Some(active) = lock(slot).as_ref().filter(|a| a.id == id) {
        active.cancel.store(true, Relaxed);
    }
}

/// Refuses items that must stay (Windows, programs in use...), saying why.
fn ensure_not_protected(tree: &ScanTree, id: NodeId) -> AppResult<()> {
    match tree.verdict(id) {
        Some(verdict) if verdict.safety == Safety::Keep => Err(AppError::Protected {
            name: verdict.name,
            note: verdict.note,
        }),
        _ => Ok(()),
    }
}

/// Off the main thread: a sleeping HD can take seconds to answer, and this also runs
/// every time the window gets focus back.
#[tauri::command]
pub async fn list_drives() -> Result<Vec<DriveInfo>, String> {
    blocking(platform::list_drives).await
}

/// Registers a new scan as the active one, cancelling the previous one.
fn begin_scan(state: &AppState) -> (ScanId, Arc<AtomicBool>) {
    begin_job(state, &state.active)
}

/// Puts a new job in `slot`, cancelling the one that was there.
fn begin_job(state: &AppState, slot: &Mutex<Option<ActiveScan>>) -> (ScanId, Arc<AtomicBool>) {
    let id = state.next_scan_id.fetch_add(1, Relaxed) + 1;
    let cancel = Arc::new(AtomicBool::new(false));
    let previous = lock(slot).replace(ActiveScan {
        id,
        cancel: Arc::clone(&cancel),
    });
    if let Some(previous) = previous {
        previous.cancel.store(true, Relaxed);
    }
    (id, cancel)
}

fn spawn_scan(
    app: AppHandle,
    id: ScanId,
    path: PathBuf,
    with_allocated: bool,
    cancel: Arc<AtomicBool>,
    channel: Channel<ScanEvent>,
    target: Target,
) -> Result<ScanId, String> {
    thread::Builder::new()
        .name(format!("dispace-scan-{id}"))
        .stack_size(SCAN_STACK)
        .spawn(move || {
            run_scan(&app, id, &path, with_allocated, &cancel, &channel, target);
        })
        .map_err(|e| AppError::from(e).to_string())?;
    Ok(id)
}

/// Starts scanning `path` in the background and returns at once with the scan id.
/// Progress, then `done` / `error` / `cancelled`, arrive through `on_event`.
/// With `with_allocated` the size on disk is measured too (slower). With `keep_history` a
/// snapshot is kept for "O que cresceu" (see [`crate::snapshot`]).
#[tauri::command]
pub fn start_scan(
    path: String,
    with_allocated: bool,
    keep_history: bool,
    on_event: Channel<ScanEvent>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ScanId, String> {
    let (id, cancel) = begin_scan(&state);
    // A search for duplicates of the old tree is no longer wanted.
    if let Some(search) = lock(&state.duplicates).take() {
        search.cancel.store(true, Relaxed);
    }
    // Free the previous tree now instead of holding two trees in memory.
    *write(&state.tree) = None;
    spawn_scan(
        app,
        id,
        PathBuf::from(path),
        with_allocated,
        cancel,
        on_event,
        Target::Full { keep_history },
    )
}

/// Scans folder `id` again and puts the result in place, updating the sizes above it.
/// Events arrive like in `start_scan`; `done` carries `rootId = id`.
#[tauri::command]
pub fn rescan(
    id: NodeId,
    on_event: Channel<ScanEvent>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ScanId, String> {
    let (path, generation, with_allocated) = {
        let guard = read(&state.tree);
        let loaded = guard.as_ref().ok_or(AppError::NoScan.to_string())?;
        let node = loaded.tree.require_alive(id).map_err(|e| e.to_string())?;
        let path = loaded
            .tree
            .full_path(id)
            .ok_or(AppError::NodeNotFound(id).to_string())?;
        if node.kind() != NodeKind::Dir {
            return Err(AppError::NotADirectory(path.display().to_string()).to_string());
        }
        (path, loaded.generation, loaded.tree.has_allocated)
    };
    let (scan_id, cancel) = begin_scan(&state);
    spawn_scan(
        app,
        scan_id,
        path,
        with_allocated,
        cancel,
        on_event,
        Target::Rescan {
            node: id,
            generation,
        },
    )
}

/// Asks the scan to stop. Ignored if `scan_id` is not the running scan.
#[tauri::command]
pub fn cancel_scan(scan_id: ScanId, state: State<'_, AppState>) {
    cancel_job(&state.active, scan_id);
}

/// Starts looking for files with the same content below folder `id` and returns the search
/// id. Progress, then `done` / `error` / `cancelled`, arrive through `on_event`.
#[tauri::command]
pub fn find_duplicates(
    id: NodeId,
    on_event: Channel<DuplicateEvent>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ScanId, String> {
    let (search_id, cancel) = begin_job(&state, &state.duplicates);
    thread::Builder::new()
        .name(format!("dispace-duplicates-{search_id}"))
        .spawn(move || {
            let event = match run_duplicates(&app, id, &cancel, &on_event) {
                Ok(Some(event)) => event,
                Ok(None) => DuplicateEvent::Cancelled,
                Err(err) => DuplicateEvent::Error {
                    message: err.to_string(),
                },
            };
            let _ = on_event.send(event);
        })
        .map_err(|e| AppError::from(e).to_string())?;
    Ok(search_id)
}

/// The search itself; `None` when cancelled (or the tree was replaced meanwhile).
fn run_duplicates(
    app: &AppHandle,
    id: NodeId,
    cancel: &AtomicBool,
    channel: &Channel<DuplicateEvent>,
) -> AppResult<Option<DuplicateEvent>> {
    let state = app.state::<AppState>();
    // The tree lock is held only to list the candidates, not while files are read.
    let (generation, candidates) = {
        let guard = read(&state.tree);
        let loaded = guard.as_ref().ok_or(AppError::NoScan)?;
        (loaded.generation, loaded.tree.duplicate_candidates(id)?)
    };
    let emit = |event: DuplicateEvent| {
        let _ = channel.send(event);
    };
    let Some(found) = duplicates::find_equal(candidates, cancel, &emit) else {
        return Ok(None);
    };
    let guard = read(&state.tree);
    let Some(loaded) = guard.as_ref().filter(|l| l.generation == generation) else {
        return Ok(None);
    };
    let (groups, wasted, group_count) = loaded.tree.duplicate_groups(found);
    Ok(Some(DuplicateEvent::Done {
        groups,
        wasted,
        group_count,
    }))
}

/// Asks the search to stop. Ignored if `search_id` is not the running search.
#[tauri::command]
pub fn cancel_duplicates(search_id: ScanId, state: State<'_, AppState>) {
    cancel_job(&state.duplicates, search_id);
}

/// The ids of `ids` still in the tree: the "Duplicados" list drops the files deleted since.
#[tauri::command]
pub fn alive_nodes(ids: Vec<NodeId>, state: State<'_, AppState>) -> Result<Vec<NodeId>, String> {
    with_tree(&state, |tree| Ok(tree.alive_of(&ids))).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_node(id: NodeId, state: State<'_, AppState>) -> Result<NodeDetails, String> {
    with_tree(&state, |tree| tree.get_node(id)).map_err(|e| e.to_string())
}

/// The `limit` largest children of `id`, plus the rest added together as "outros".
#[tauri::command]
pub fn get_children(
    id: NodeId,
    limit: u32,
    state: State<'_, AppState>,
) -> Result<Children, String> {
    with_tree(&state, |tree| tree.get_children(id, limit)).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_breadcrumb(id: NodeId, state: State<'_, AppState>) -> Result<Vec<Crumb>, String> {
    with_tree(&state, |tree| tree.get_breadcrumb(id)).map_err(|e| e.to_string())
}

/// The pruned subtree of `id` for the treemap (blocks below `min_fraction` become "outros").
#[tauri::command]
pub fn get_treemap(
    id: NodeId,
    depth: u32,
    min_fraction: f64,
    state: State<'_, AppState>,
) -> Result<TreemapNode, String> {
    with_tree(&state, |tree| {
        tree.get_treemap(id, depth.min(MAX_TREEMAP_DEPTH), min_fraction)
    })
    .map_err(|e| e.to_string())
}

/// The `limit` largest files anywhere below `id`; only those `filter` accepts, when given
/// ("grandes e velhos", one category).
#[tauri::command]
pub async fn top_files(
    id: NodeId,
    limit: u32,
    filter: Option<FileFilter>,
    app: AppHandle,
) -> Result<Vec<FileEntry>, String> {
    with_tree_blocking(app, move |tree| {
        tree.top_files_where(id, limit, filter.unwrap_or_default())
    })
    .await
}

/// Files and folders anywhere in the scan whose name contains `query`, the `limit` largest first.
#[tauri::command]
pub async fn search_names(query: String, limit: u32, app: AppHandle) -> Result<SearchHits, String> {
    with_tree_blocking(app, move |tree| Ok(tree.search_names(&query, limit))).await
}

/// Space per file extension below `id`.
#[tauri::command]
pub async fn top_extensions(
    id: NodeId,
    limit: u32,
    app: AppHandle,
) -> Result<ExtensionStats, String> {
    with_tree_blocking(app, move |tree| tree.top_extensions(id, limit)).await
}

/// The recognized games, apps, parts of Windows and caches, largest first.
#[tauri::command]
pub fn get_known_items(
    kind: Option<KnownKind>,
    state: State<'_, AppState>,
) -> Result<Vec<KnownEntry>, String> {
    with_tree(&state, |tree| Ok(tree.known_items(kind))).map_err(|e| e.to_string())
}

/// The whole scan split into games, apps, Windows, caches, the user's files and the rest.
#[tauri::command]
pub async fn get_summary(app: AppHandle) -> Result<Summary, String> {
    let home = std::env::var_os("USERPROFILE").map(PathBuf::from);
    with_tree_blocking(app, move |tree| Ok(tree.summary(home.as_deref()))).await
}

/// Where the snapshots of "O que cresceu" live: the app's local data folder, which the
/// uninstaller offers to delete.
fn snapshot_dir(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_local_data_dir()
        .ok()
        .map(|dir| dir.join("snapshots"))
}

fn unix_now() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| i64::try_from(d.as_secs()).unwrap_or(i64::MAX))
}

/// What grew or shrank since the previous scan of the same root; `None` when there is
/// nothing to compare with (first scan, or history off). Follows trash and rescans.
#[tauri::command]
pub async fn get_growth(app: AppHandle) -> Result<Option<Growth>, String> {
    blocking(move || {
        let state = app.state::<AppState>();
        let guard = read(&state.tree);
        let loaded = guard.as_ref().ok_or(AppError::NoScan)?;
        Ok(loaded
            .previous
            .as_ref()
            .map(|previous| loaded.tree.growth(previous)))
    })
    .await
}

/// The language picked in the installer (a Windows language id), if any. Only reads one
/// registry value, so it runs right away.
#[tauri::command]
pub fn installer_language() -> Option<u32> {
    crate::lang::installer_language()
}

/// Sets the language of messages and recognized names ("pt", "en" or "es"). When it changes and a
/// result is open, recognizes it again so its names and notes switch too; returns whether
/// that happened (the front end then loads the screen again).
#[tauri::command]
pub async fn set_language(app: AppHandle, lang: String) -> Result<bool, String> {
    blocking(move || {
        if !crate::lang::set(crate::lang::Lang::from_code(&lang)) {
            return Ok(false);
        }
        // Under the write lock for the whole recognition: nothing can change the tree meanwhile.
        let state = app.state::<AppState>();
        let mut guard = write(&state.tree);
        let Some(loaded) = guard.as_mut() else {
            return Ok(false);
        };
        loaded.tree.known = recognize::recognize(&loaded.tree);
        Ok(true)
    })
    .await
}

/// Deletes every snapshot, and the comparison on screen.
#[tauri::command]
pub async fn clear_history(app: AppHandle) -> Result<(), String> {
    blocking(move || {
        if let Some(loaded) = write(&app.state::<AppState>().tree).as_mut() {
            loaded.previous = None;
        }
        match snapshot_dir(&app) {
            Some(dir) => snapshot::clear(&dir).map_err(AppError::from),
            None => Ok(()),
        }
    })
    .await
}

/// The icon of a recognized item as PNG bytes, read from the program on disk; empty when it
/// has none (the UI then draws its own). Off the main thread: a sleeping disk can be slow.
#[tauri::command]
pub async fn get_icon(key: String, size: u32, app: AppHandle) -> Result<Response, String> {
    let size = size.clamp(16, 256);
    let icon = with_tree(&app.state::<AppState>(), |tree| {
        Ok(tree.known.icon(&key).cloned())
    })
    .map_err(|e| e.to_string())?;
    let png = tauri::async_runtime::spawn_blocking(move || {
        icon.and_then(|icon| recognize::load_png(&icon, size))
    })
    .await
    .map_err(|e| e.to_string())?;
    Ok(Response::new(png.unwrap_or_default()))
}

/// Opens the Windows Security page where DiSpace can be allowed through "Controlled folder access".
#[tauri::command]
pub fn open_ransomware_settings() -> Result<(), String> {
    platform::open_ransomware_settings()
}

/// Opens Explorer with the item selected.
#[tauri::command]
pub fn reveal_in_explorer(id: NodeId, state: State<'_, AppState>) -> Result<(), String> {
    let path = with_tree(&state, |tree| {
        tree.require_alive(id)?;
        tree.full_path(id).ok_or(AppError::NodeNotFound(id))
    })
    .map_err(|e| e.to_string())?;
    tauri_plugin_opener::reveal_item_in_dir(&path)
        .map_err(|e| AppError::Reveal(e.to_string()).to_string())
}

/// Moves `id` to the Recycle Bin (never deletes for good) and updates the sizes above it.
#[tauri::command]
pub async fn move_to_trash(id: NodeId, app: AppHandle) -> Result<TrashOutcome, String> {
    blocking(move || {
        let outcome = trash_node(&app.state::<AppState>(), id)?;
        snapshot_after_cleanup(&app);
        Ok(outcome)
    })
    .await
}

/// After a cleanup, "O que cresceu" starts over: the tree as it is now becomes the snapshot
/// to compare with, on screen and on disk. Nothing happens when history is off.
fn snapshot_after_cleanup(app: &AppHandle) {
    let state = app.state::<AppState>();
    let snapshot = {
        let mut guard = write(&state.tree);
        let Some(loaded) = guard.as_mut().filter(|l| l.keep_history) else {
            return;
        };
        let snapshot = Snapshot::of(&loaded.tree, unix_now(), snapshot::Reason::Cleanup);
        loaded.previous = Some(snapshot.clone());
        snapshot
    };
    // Written outside the lock. Losing it only means the next run compares with an older one.
    if let Some(dir) = snapshot_dir(app) {
        let _ = snapshot::save(&dir, &snapshot);
    }
}

fn trash_node(state: &AppState, id: NodeId) -> AppResult<TrashOutcome> {
    // The read lock is released while the file is moved, which may take a while.
    let (generation, path) = {
        let guard = read(&state.tree);
        let loaded = guard.as_ref().ok_or(AppError::NoScan)?;
        let node = loaded.tree.require_alive(id)?;
        if node.parent().is_none() {
            return Err(AppError::RootNotAllowed);
        }
        if !matches!(node.kind(), NodeKind::File | NodeKind::Dir) {
            return Err(AppError::NotTrashable);
        }
        ensure_not_protected(&loaded.tree, id)?;
        let path = loaded
            .tree
            .full_path(id)
            .ok_or(AppError::NodeNotFound(id))?;
        (loaded.generation, path)
    };

    trash::delete(&path)
        .map_err(|err| AppError::from_trash(err, platform::controlled_folder_access_on()))?;

    let mut guard = write(&state.tree);
    let loaded = guard
        .as_mut()
        .filter(|l| l.generation == generation)
        .ok_or(AppError::TreeChanged)?;
    let removed = loaded.tree.detach(id)?;
    Ok(TrashOutcome {
        freed_bytes: removed.size,
        freed_files: removed.files,
    })
}

/// Answer of `clean_items`. Mirrored by `CleanOutcome` in `src/lib/api.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanOutcome {
    pub freed_bytes: u64,
    pub freed_files: u32,
    /// Entries that stayed: in use by a program, or too big for the Recycle Bin.
    pub left: u32,
}

/// Progress of `clean_items`. Mirrored by `CleanProgress` in `src/lib/api.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanProgress {
    pub done_bytes: u64,
    pub total_bytes: u64,
    /// The entry being moved now.
    pub current_path: String,
}

/// Empties recognized caches: moves what is inside each folder to the Recycle Bin and keeps
/// the folder itself (programs expect `Temp` and their cache folders to exist).
#[tauri::command]
pub async fn clean_items(
    ids: Vec<NodeId>,
    on_event: Channel<CleanProgress>,
    app: AppHandle,
) -> Result<CleanOutcome, String> {
    blocking(move || {
        let outcome = clean_nodes(&app.state::<AppState>(), &ids, &|progress| {
            let _ = on_event.send(progress);
        })?;
        if outcome.freed_files > 0 || outcome.freed_bytes > 0 {
            snapshot_after_cleanup(&app);
        }
        Ok(outcome)
    })
    .await
}

fn clean_nodes(
    state: &AppState,
    ids: &[NodeId],
    emit: &dyn Fn(CleanProgress),
) -> AppResult<CleanOutcome> {
    let (generation, entries) = {
        let guard = read(&state.tree);
        let loaded = guard.as_ref().ok_or(AppError::NoScan)?;
        let tree = &loaded.tree;
        let mut entries: Vec<(NodeId, PathBuf, u64)> = Vec::new();
        for &id in ids {
            let node = tree.require_alive(id)?;
            let cleanable = tree
                .known
                .get(id)
                .is_some_and(|item| item.kind == KnownKind::Cache && item.safety != Safety::Keep);
            if !cleanable || node.kind() != NodeKind::Dir {
                return Err(AppError::NotCleanable);
            }
            ensure_not_protected(tree, id)?;
            for &child in tree.children_of(node) {
                if let Some(entry) = tree.node(child)
                    && matches!(entry.kind(), NodeKind::File | NodeKind::Dir)
                    && let Some(path) = tree.full_path(child)
                {
                    entries.push((child, path, entry.size));
                }
            }
        }
        (loaded.generation, entries)
    };

    // One at a time, to report the progress. An entry that cannot be moved (in use) does not
    // stop the others, so what is left is found by looking afterwards.
    let total_bytes = entries.iter().map(|(_, _, size)| size).sum();
    let mut done_bytes = 0;
    let mut reported: Option<Instant> = None;
    for (_, path, size) in &entries {
        if reported.is_none_or(|at| at.elapsed() >= CLEAN_REPORT) {
            reported = Some(Instant::now());
            emit(CleanProgress {
                done_bytes,
                total_bytes,
                current_path: path.display().to_string(),
            });
        }
        if path.symlink_metadata().is_ok() {
            let _ = trash::delete(path);
        }
        done_bytes += size;
    }

    let mut guard = write(&state.tree);
    let loaded = guard
        .as_mut()
        .filter(|l| l.generation == generation)
        .ok_or(AppError::TreeChanged)?;
    let mut outcome = CleanOutcome {
        freed_bytes: 0,
        freed_files: 0,
        left: 0,
    };
    for (id, path, _) in entries {
        if path.symlink_metadata().is_ok() {
            outcome.left += 1;
        } else if let Ok(removed) = loaded.tree.detach(id) {
            outcome.freed_bytes += removed.size;
            outcome.freed_files += removed.files;
        }
    }
    Ok(outcome)
}

/// Opens the uninstaller of a recognized game or app (Steam's, or the program's own) and
/// follows it in the background: progress, then `done` / `cancelled`, arrive through
/// `on_event`. Returns the id for `cancel_uninstall`, which only stops following.
#[tauri::command]
pub async fn uninstall(
    id: NodeId,
    on_event: Channel<UninstallEvent>,
    app: AppHandle,
) -> Result<ScanId, String> {
    blocking(move || start_uninstall(app, id, on_event)).await
}

fn start_uninstall(
    app: AppHandle,
    id: NodeId,
    channel: Channel<UninstallEvent>,
) -> AppResult<ScanId> {
    let state = app.state::<AppState>();
    let (generation, how, path, root) = {
        let guard = read(&state.tree);
        let loaded = guard.as_ref().ok_or(AppError::NoScan)?;
        let tree = &loaded.tree;
        tree.require_alive(id)?;
        let how = tree
            .known
            .get(id)
            .and_then(|item| item.uninstall.clone())
            .ok_or(AppError::NoUninstaller)?;
        let path = tree.full_path(id).ok_or(AppError::NodeNotFound(id))?;
        (loaded.generation, how, path, PathBuf::from(&tree.root_path))
    };

    let (watch_id, cancel) = begin_job(&state, &state.uninstall);
    // Both are read before the uninstaller can change them.
    let start = uninstall_watch::measure(&path, &cancel).unwrap_or_default();
    let was_registered = recognize::is_registered(&how);
    recognize::launch_uninstaller(&how)?;

    let handle = app.clone();
    thread::Builder::new()
        .name(format!("dispace-uninstall-{watch_id}"))
        .spawn(move || {
            let check = || recognize::is_registered(&how);
            let registered: Option<&dyn Fn() -> bool> =
                if was_registered { Some(&check) } else { None };
            let emit = |event: UninstallEvent| {
                let _ = channel.send(event);
            };
            let outcome = uninstall_watch::follow(&path, &root, start, registered, &cancel, &emit);
            emit(match outcome {
                None => UninstallEvent::Cancelled,
                Some(Outcome::Gone { freed }) => {
                    forget_uninstalled(&handle, generation, id);
                    UninstallEvent::Done {
                        freed_bytes: freed,
                        left_bytes: 0,
                        gone: true,
                    }
                }
                Some(Outcome::Leftovers { freed, left }) => UninstallEvent::Done {
                    freed_bytes: freed,
                    left_bytes: left,
                    gone: false,
                },
            });
        })?;
    Ok(watch_id)
}

/// Takes the folder of an uninstalled program out of the tree. Nothing to do when the tree was
/// replaced meanwhile, or a rescan already dropped the folder.
fn forget_uninstalled(app: &AppHandle, generation: u64, id: NodeId) {
    let detached = write(&app.state::<AppState>().tree)
        .as_mut()
        .filter(|l| l.generation == generation)
        .is_some_and(|loaded| loaded.tree.detach(id).is_ok());
    if detached {
        snapshot_after_cleanup(app);
    }
}

/// Stops following the uninstaller (which goes on by itself).
#[tauri::command]
pub fn cancel_uninstall(watch_id: ScanId, state: State<'_, AppState>) {
    cancel_job(&state.uninstall, watch_id);
}

fn run_scan(
    app: &AppHandle,
    id: ScanId,
    path: &Path,
    with_allocated: bool,
    cancel: &AtomicBool,
    channel: &Channel<ScanEvent>,
    target: Target,
) {
    let started = Instant::now();
    let result = scanner::scan(path, with_allocated, cancel, |event| {
        // The window may be gone; there is nothing useful to do with a send error.
        let _ = channel.send(event);
    })
    .map(|mut out| {
        let mut previous = None;
        // A rescan is recognized again after the graft, on the whole tree.
        if let Target::Full { keep_history } = target {
            out.tree.known = recognize::recognize(&out.tree);
            if keep_history && let Some(dir) = snapshot_dir(app) {
                previous = snapshot::load(&dir, &out.tree.root_path);
                // The first scan of a root is the starting point until the first cleanup.
                // Losing it only means the next scan has nothing to compare with.
                if previous.is_none() {
                    let first = Snapshot::of(&out.tree, unix_now(), snapshot::Reason::FirstScan);
                    let _ = snapshot::save(&dir, &first);
                }
            }
        }
        (out, previous)
    });

    let state = app.state::<AppState>();
    let event = {
        let mut active = lock(&state.active);
        let still_active = active.as_ref().is_some_and(|a| a.id == id);
        if still_active {
            *active = None;
        }
        let elapsed_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
        // The tree is stored while `active` is still locked, so a newer scan cannot be
        // overwritten by this one.
        match result {
            Ok((out, previous)) if still_active => match target {
                Target::Full { keep_history } => {
                    let event = ScanEvent::Done {
                        root_id: out.tree.root,
                        elapsed_ms,
                        total_bytes: out.tree.root_node().size,
                        files: out.files,
                        dirs: out.dirs,
                        skipped: out.skipped,
                    };
                    let generation = state.next_generation.fetch_add(1, Relaxed) + 1;
                    *write(&state.tree) = Some(Loaded {
                        generation,
                        tree: out.tree,
                        previous,
                        keep_history,
                    });
                    event
                }
                Target::Rescan { node, generation } => {
                    let mut guard = write(&state.tree);
                    let grafted = guard
                        .as_mut()
                        .filter(|l| l.generation == generation)
                        .ok_or(AppError::TreeChanged)
                        .and_then(|loaded| {
                            loaded.tree.graft(node, out.tree)?;
                            loaded.tree.known = recognize::recognize(&loaded.tree);
                            Ok(loaded.tree.nodes[node as usize].size)
                        });
                    match grafted {
                        Ok(total_bytes) => ScanEvent::Done {
                            root_id: node,
                            elapsed_ms,
                            total_bytes,
                            files: out.files,
                            dirs: out.dirs,
                            skipped: out.skipped,
                        },
                        Err(err) => ScanEvent::Error {
                            message: err.to_string(),
                        },
                    }
                }
            },
            // Finished, but a newer scan replaced it in the meantime.
            Ok(_) | Err(AppError::Cancelled) => ScanEvent::Cancelled,
            Err(err) => ScanEvent::Error {
                message: err.to_string(),
            },
        }
    };
    let _ = channel.send(event);
}
