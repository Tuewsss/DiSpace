use serde::Serialize;

use crate::error::AppResult;

#[cfg(windows)]
mod windows;

/// Information about a mounted volume, shown on the start screen.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveInfo {
    /// Root path, e.g. `C:\`.
    pub path: String,
    /// Volume label, e.g. `Windows`. Empty when the volume has none.
    pub label: String,
    /// File system name, e.g. `NTFS`.
    pub file_system: String,
    pub kind: DriveKind,
    /// Solid-state or spinning disk, when Windows can tell.
    pub media: DriveMedia,
    /// The volume Windows runs from (`%SystemDrive%`).
    pub is_system: bool,
    pub total_bytes: u64,
    pub free_bytes: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DriveMedia {
    Ssd,
    Hdd,
    Unknown,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DriveKind {
    Fixed,
    Removable,
    Network,
    Optical,
    RamDisk,
    Unknown,
}

/// Used bytes (total − free) of the volume when `path` is a drive root such as `C:\`.
/// This is the denominator of the progress bar; `None` for any other folder.
pub fn volume_used_bytes(path: &std::path::Path) -> Option<u64> {
    #[cfg(windows)]
    {
        windows::volume_used_bytes(path)
    }
    #[cfg(not(windows))]
    {
        let _ = path;
        None
    }
}

/// Cluster size of the volume holding `path`; `None` where "size on disk" is not supported.
pub fn cluster_size(path: &std::path::Path) -> Option<u64> {
    #[cfg(windows)]
    {
        windows::cluster_size(path)
    }
    #[cfg(not(windows))]
    {
        let _ = path;
        None
    }
}

/// Space a file really takes on disk (compression, sparse and cloud files, cluster rounding).
pub fn allocated_size(path: &std::path::Path, cluster: u64) -> Option<u64> {
    #[cfg(windows)]
    {
        windows::allocated_size(path, cluster)
    }
    #[cfg(not(windows))]
    {
        let _ = (path, cluster);
        None
    }
}

/// What tells hard links apart from copies: equal for two paths to the same data.
pub fn file_identity(file: &std::fs::File) -> Option<(u32, u64)> {
    #[cfg(windows)]
    {
        windows::file_identity(file)
    }
    #[cfg(not(windows))]
    {
        let _ = file;
        None
    }
}

/// One item of a folder, with what the folder listing already says about it (no extra I/O).
pub struct DirItem {
    pub name: Box<str>,
    pub is_dir: bool,
    /// Junction, symbolic link or mount point: never followed, so the walk cannot loop.
    pub is_link: bool,
    pub size: u64,
    /// Last write time as unix seconds (negative before 1970).
    pub modified: Option<i64>,
    /// The file's ID on its volume: two items with the same ID are hard links to the same
    /// data. 0 when the listing does not give it.
    pub file_id: u64,
}

/// Calls `each` for every item of the folder `path` (not `.` and `..`). Fails only when the
/// folder itself cannot be listed.
pub fn list_dir(path: &std::path::Path, each: impl FnMut(DirItem)) -> std::io::Result<()> {
    #[cfg(all(windows, test))]
    match benchmark_listing() {
        BenchListing::Std => return list_dir_std(path, each),
        BenchListing::Find => return windows::list_dir_find(path, each),
        BenchListing::Ids => {}
    }
    #[cfg(windows)]
    {
        windows::list_dir(path, each)
    }
    #[cfg(not(windows))]
    {
        list_dir_std(path, each)
    }
}

#[cfg(all(windows, test))]
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum BenchListing {
    Ids,
    Find,
    Std,
}

/// `DISPACE_BENCH_STD=1` makes the scan benchmark use `std::fs::read_dir`, and
/// `DISPACE_BENCH_FIND=1` the earlier `FindFirstFileExW` listing, to compare them.
#[cfg(all(windows, test))]
pub fn benchmark_listing() -> BenchListing {
    static ON: std::sync::OnceLock<BenchListing> = std::sync::OnceLock::new();
    *ON.get_or_init(|| {
        let on = |name: &str| std::env::var_os(name).is_some_and(|v| v == "1");
        if on("DISPACE_BENCH_STD") {
            BenchListing::Std
        } else if on("DISPACE_BENCH_FIND") {
            BenchListing::Find
        } else {
            BenchListing::Ids
        }
    })
}

/// Portable listing with `std::fs::read_dir`; items that cannot be read are left out.
#[cfg(any(not(windows), test))]
fn list_dir_std(path: &std::path::Path, mut each: impl FnMut(DirItem)) -> std::io::Result<()> {
    for item in std::fs::read_dir(path)?.flatten() {
        let (Ok(file_type), Ok(metadata)) = (item.file_type(), item.metadata()) else {
            continue;
        };
        let modified = metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .and_then(|d| i64::try_from(d.as_secs()).ok());
        each(DirItem {
            name: item.file_name().to_string_lossy().into(),
            is_dir: file_type.is_dir(),
            is_link: file_type.is_symlink(),
            size: metadata.len(),
            modified,
            file_id: 0,
        });
    }
    Ok(())
}

/// Whether Windows Defender's "Controlled folder access" is blocking unknown apps from
/// changing protected folders (Documents, Pictures, Videos, Desktop...).
pub fn controlled_folder_access_on() -> bool {
    #[cfg(windows)]
    {
        windows::controlled_folder_access_on()
    }
    #[cfg(not(windows))]
    {
        false
    }
}

/// Opens the Windows Security page where apps are allowed through "Controlled folder access".
pub fn open_ransomware_settings() -> Result<(), String> {
    tauri_plugin_opener::open_url("windowsdefender://ransomwareprotection", None::<&str>)
        .map_err(|e| e.to_string())
}

/// Lists the volumes available on this machine.
pub fn list_drives() -> AppResult<Vec<DriveInfo>> {
    #[cfg(windows)]
    {
        windows::list_drives()
    }
    #[cfg(not(windows))]
    {
        // Windows is the target platform; other OSes compile but report nothing yet.
        Ok(Vec::new())
    }
}
