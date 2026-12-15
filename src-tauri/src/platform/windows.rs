use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use windows::Win32::Storage::FileSystem::{
    GetCompressedFileSizeW, GetDiskFreeSpaceExW, GetDiskFreeSpaceW, GetDriveTypeW,
    GetLogicalDrives, GetVolumeInformationW, GetVolumePathNameW, INVALID_FILE_SIZE,
};

use windows::core::PCWSTR;

use super::{DriveInfo, DriveKind};
use crate::error::AppResult;

// Return values of GetDriveTypeW (winbase.h).
const DRIVE_NO_ROOT_DIR: u32 = 1;
const DRIVE_REMOVABLE: u32 = 2;
const DRIVE_FIXED: u32 = 3;
const DRIVE_REMOTE: u32 = 4;
const DRIVE_CDROM: u32 = 5;
const DRIVE_RAMDISK: u32 = 6;

const MAX_NAME_LEN: usize = 261; // MAX_PATH + 1

pub fn list_drives() -> AppResult<Vec<DriveInfo>> {
    // SAFETY: GetLogicalDrives takes no arguments and only returns a bitmask.
    let mask = unsafe { GetLogicalDrives() };
    if mask == 0 {
        return Err(windows::core::Error::from_thread().into());
    }

    let drives = (0..26u8)
        .filter(|bit| mask & (1 << bit) != 0)
        .filter_map(|bit| query_drive(char::from(b'A' + bit)))
        .collect();
    Ok(drives)
}

/// Returns `None` for drives that are not ready (e.g. an empty card reader) or not mounted.
fn query_drive(letter: char) -> Option<DriveInfo> {
    let path = format!("{letter}:\\");
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    let root = PCWSTR(wide.as_ptr());

    // SAFETY: `root` points to a NUL-terminated UTF-16 string that outlives the call.
    let drive_type = unsafe { GetDriveTypeW(root) };
    if drive_type == DRIVE_NO_ROOT_DIR {
        return None;
    }

    let mut label = [0u16; MAX_NAME_LEN];
    let mut fs_name = [0u16; MAX_NAME_LEN];
    // SAFETY: the buffers are valid for writes of their full length during the call.
    unsafe { GetVolumeInformationW(root, Some(&mut label), None, None, None, Some(&mut fs_name)) }
        .ok()?;

    let mut total = 0u64;
    let mut free = 0u64;
    // SAFETY: the out pointers refer to live, properly aligned u64 locals.
    unsafe { GetDiskFreeSpaceExW(root, None, Some(&mut total), Some(&mut free)) }.ok()?;

    Some(DriveInfo {
        path,
        label: from_wide(&label),
        file_system: from_wide(&fs_name),
        kind: drive_kind(drive_type),
        total_bytes: total,
        free_bytes: free,
    })
}

pub fn volume_used_bytes(path: &Path) -> Option<u64> {
    // Only a drive root (`C:\`) has a meaningful "used bytes" total for its scan.
    if path.parent().is_some() || !path.has_root() {
        return None;
    }
    let wide: Vec<u16> = path
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut total = 0u64;
    let mut free = 0u64;
    // SAFETY: `wide` is NUL-terminated and outlives the call; the out pointers are live u64s.
    unsafe {
        GetDiskFreeSpaceExW(
            PCWSTR(wide.as_ptr()),
            None,
            Some(&mut total),
            Some(&mut free),
        )
    }
    .ok()?;
    Some(total.saturating_sub(free))
}

fn to_wide(path: &Path) -> Vec<u16> {
    path.as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect()
}

/// Cluster size in bytes of the volume that holds `path`.
pub fn cluster_size(path: &Path) -> Option<u64> {
    let wide = to_wide(path);
    let mut volume = [0u16; MAX_NAME_LEN];
    // SAFETY: `wide` is NUL-terminated and outlives the call; `volume` is a writable buffer.
    unsafe { GetVolumePathNameW(PCWSTR(wide.as_ptr()), &mut volume) }.ok()?;
    let (mut sectors_per_cluster, mut bytes_per_sector) = (0u32, 0u32);
    // SAFETY: `volume` was NUL-terminated by the call above; the out pointers are live u32s.
    unsafe {
        GetDiskFreeSpaceW(
            PCWSTR(volume.as_ptr()),
            Some(&mut sectors_per_cluster),
            Some(&mut bytes_per_sector),
            None,
            None,
        )
    }
    .ok()?;
    let cluster = u64::from(sectors_per_cluster) * u64::from(bytes_per_sector);
    (cluster > 0).then_some(cluster)
}

/// Space the file really takes on disk: its compressed/sparse size rounded up to whole
/// clusters. Cloud-only files (e.g. OneDrive placeholders) take 0. `None` on error.
pub fn allocated_size(path: &Path, cluster: u64) -> Option<u64> {
    let wide = to_wide(path);
    let mut high = 0u32;
    // SAFETY: `wide` is NUL-terminated and outlives the call; `high` is a live u32.
    let low = unsafe { GetCompressedFileSizeW(PCWSTR(wide.as_ptr()), Some(&mut high)) };
    if low == INVALID_FILE_SIZE {
        // INVALID_FILE_SIZE is also a valid low half; only an error code makes it a failure.
        let err = windows::core::Error::from_thread();
        if err.code().is_err() {
            return None;
        }
    }
    let size = (u64::from(high) << 32) | u64::from(low);
    Some(size.div_ceil(cluster) * cluster)
}

fn drive_kind(drive_type: u32) -> DriveKind {
    match drive_type {
        DRIVE_FIXED => DriveKind::Fixed,
        DRIVE_REMOVABLE => DriveKind::Removable,
        DRIVE_REMOTE => DriveKind::Network,
        DRIVE_CDROM => DriveKind::Optical,
        DRIVE_RAMDISK => DriveKind::RamDisk,
        _ => DriveKind::Unknown,
    }
}

fn from_wide(buf: &[u16]) -> String {
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..len])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn from_wide_stops_at_nul() {
        let buf = [b'N' as u16, b'T' as u16, 0, b'X' as u16];
        assert_eq!(from_wide(&buf), "NT");
    }

    #[test]
    fn lists_at_least_the_system_drive() {
        let drives = list_drives().expect("list_drives should succeed");
        let system = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
        assert!(
            drives.iter().any(|d| d.path.starts_with(&system)),
            "system drive {system} missing from {drives:?}"
        );
        assert!(drives.iter().all(|d| d.free_bytes <= d.total_bytes));
    }

    #[test]
    fn used_bytes_only_for_drive_roots() {
        let system = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
        let root = format!("{system}\\");
        assert!(volume_used_bytes(Path::new(&root)).is_some_and(|b| b > 0));
        assert_eq!(volume_used_bytes(&Path::new(&root).join("Windows")), None);
    }

    #[test]
    fn allocated_size_is_rounded_to_clusters() {
        let dir = tempfile::tempdir().expect("tempdir");
        let cluster = cluster_size(dir.path()).expect("cluster size");
        assert!(cluster.is_power_of_two() && cluster >= 512);

        let file = dir.path().join("a.bin");
        std::fs::write(&file, vec![1u8; 10_000]).expect("write");
        let allocated = allocated_size(&file, cluster).expect("allocated");
        assert_eq!(allocated % cluster, 0);
        assert!(allocated >= 10_000);
        assert_eq!(allocated_size(&dir.path().join("missing"), cluster), None);
    }
}
