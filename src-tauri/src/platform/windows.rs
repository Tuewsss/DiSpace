use std::os::windows::ffi::OsStrExt;
use std::path::Path;
use windows::Win32::Foundation::{CloseHandle, ERROR_FILE_NOT_FOUND, ERROR_NO_MORE_FILES, HANDLE};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_ATTRIBUTE_DIRECTORY, FILE_ATTRIBUTE_REPARSE_POINT, FILE_FLAGS_AND_ATTRIBUTES,
    FILE_SHARE_READ, FILE_SHARE_WRITE, GetCompressedFileSizeW, GetDiskFreeSpaceExW,
    GetDiskFreeSpaceW, GetDriveTypeW, GetLogicalDrives, GetVolumeInformationW, GetVolumePathNameW,
    INVALID_FILE_SIZE, OPEN_EXISTING,
};
use windows::Win32::System::IO::DeviceIoControl;
use windows::Win32::System::Ioctl::{
    DEVICE_SEEK_PENALTY_DESCRIPTOR, IOCTL_STORAGE_QUERY_PROPERTY, PropertyStandardQuery,
    STORAGE_PROPERTY_QUERY, StorageDeviceSeekPenaltyProperty,
};
use windows::Win32::System::Registry::{HKEY_LOCAL_MACHINE, RRF_RT_REG_DWORD, RegGetValueW};

use windows::core::PCWSTR;

use super::{DirItem, DriveInfo, DriveKind, DriveMedia};
use crate::error::AppResult;

/// The volume serial number and file index of an open file: two paths with the same identity
/// are hard links to the same data.
pub fn file_identity(file: &std::fs::File) -> Option<(u32, u64)> {
    use std::os::windows::io::AsRawHandle;
    use windows::Win32::Storage::FileSystem::{
        BY_HANDLE_FILE_INFORMATION, GetFileInformationByHandle,
    };
    let mut info = BY_HANDLE_FILE_INFORMATION::default();
    // SAFETY: the handle belongs to `file`, open for the whole call; `info` is a valid out pointer.
    unsafe { GetFileInformationByHandle(HANDLE(file.as_raw_handle()), &mut info) }.ok()?;
    let index = (u64::from(info.nFileIndexHigh) << 32) | u64::from(info.nFileIndexLow);
    Some((info.dwVolumeSerialNumber, index))
}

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

    let kind = drive_kind(drive_type);
    let media = match kind {
        DriveKind::Fixed => drive_media(letter),
        _ => DriveMedia::Unknown,
    };
    let is_system = std::env::var("SystemDrive")
        .is_ok_and(|system| system.eq_ignore_ascii_case(&format!("{letter}:")));

    Some(DriveInfo {
        path,
        label: from_wide(&label),
        file_system: from_wide(&fs_name),
        kind,
        media,
        is_system,
        total_bytes: total,
        free_bytes: free,
    })
}

/// SSD or HD, from the "seek penalty" Windows reports for the volume's disk (no seek
/// penalty means solid state). Needs no admin rights: the volume is opened without access.
fn drive_media(letter: char) -> DriveMedia {
    let device: Vec<u16> = format!(r"\\.\{letter}:")
        .encode_utf16()
        .chain(std::iter::once(0))
        .collect();
    // SAFETY: `device` is NUL-terminated and outlives the call; no security attributes or
    // template are passed. Access 0 only queries device metadata.
    let handle = unsafe {
        CreateFileW(
            PCWSTR(device.as_ptr()),
            0,
            FILE_SHARE_READ | FILE_SHARE_WRITE,
            None,
            OPEN_EXISTING,
            FILE_FLAGS_AND_ATTRIBUTES(0),
            None,
        )
    };
    let Ok(handle) = handle else {
        return DriveMedia::Unknown;
    };
    let media = seek_penalty(handle).map_or(DriveMedia::Unknown, |penalty| {
        if penalty {
            DriveMedia::Hdd
        } else {
            DriveMedia::Ssd
        }
    });
    // SAFETY: `handle` was opened above and is closed exactly once. A failed close leaves
    // nothing to recover.
    let _ = unsafe { CloseHandle(handle) };
    media
}

fn seek_penalty(handle: HANDLE) -> Option<bool> {
    let query = STORAGE_PROPERTY_QUERY {
        PropertyId: StorageDeviceSeekPenaltyProperty,
        QueryType: PropertyStandardQuery,
        AdditionalParameters: [0],
    };
    let mut out = DEVICE_SEEK_PENALTY_DESCRIPTOR::default();
    let mut returned = 0u32;
    // SAFETY: input and output point to live structs whose sizes are passed alongside;
    // the call is synchronous (no OVERLAPPED).
    unsafe {
        DeviceIoControl(
            handle,
            IOCTL_STORAGE_QUERY_PROPERTY,
            Some(std::ptr::from_ref(&query).cast()),
            size_of::<STORAGE_PROPERTY_QUERY>() as u32,
            Some(std::ptr::from_mut(&mut out).cast()),
            size_of::<DEVICE_SEEK_PENALTY_DESCRIPTOR>() as u32,
            Some(&mut returned),
            None,
        )
    }
    .ok()?;
    (returned as usize >= size_of::<DEVICE_SEEK_PENALTY_DESCRIPTOR>())
        .then_some(out.IncursSeekPenalty)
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

/// `\\?\` form of `path`, so folders deeper than MAX_PATH (260 characters) can be listed.
fn extended_path(path: &Path) -> Vec<u16> {
    let wide: Vec<u16> = path.as_os_str().encode_wide().collect();
    let backslash = u16::from(b'\\');
    let starts = |prefix: &str| {
        let p: Vec<u16> = prefix.encode_utf16().collect();
        wide.starts_with(&p)
    };
    let mut out: Vec<u16> = if starts(r"\\?\") || starts(r"\\.\") {
        wide.clone()
    } else if starts(r"\\") {
        // UNC path: \\server\share → \\?\UNC\server\share
        r"\\?\UNC\"
            .encode_utf16()
            .chain(wide[2..].iter().copied())
            .collect()
    } else if wide.len() >= 2 && wide[1] == u16::from(b':') {
        // `\\?\` turns off path normalization, so forward slashes must become backslashes.
        r"\\?\"
            .encode_utf16()
            .chain(
                wide.iter()
                    .map(|&c| if c == u16::from(b'/') { backslash } else { c }),
            )
            .collect()
    } else {
        wide.clone() // relative path: left to Windows as it is
    };
    if out.last() != Some(&backslash) {
        out.push(backslash);
    }
    out
}

/// FILETIME (100 ns ticks since 1601) to unix seconds.
#[cfg(test)]
fn filetime_secs(ft: windows::Win32::Foundation::FILETIME) -> Option<i64> {
    const UNIX_EPOCH_TICKS: i64 = 116_444_736_000_000_000;
    let ticks = (u64::from(ft.dwHighDateTime) << 32) | u64::from(ft.dwLowDateTime);
    let ticks = i64::try_from(ticks).ok()?;
    Some((ticks - UNIX_EPOCH_TICKS) / 10_000_000)
}

/// Bytes asked from the file system per batch of a folder listing (like
/// `FIND_FIRST_EX_LARGE_FETCH`). Kept as `u64`s so the entries inside are 8-byte aligned.
const LIST_BUFFER_WORDS: usize = 64 * 1024 / 8;

/// Lists a folder in batches with `GetFileInformationByHandleEx(FileIdExtdDirectoryInfo)`,
/// calling `each` for every item but `.` and `..`.
///
/// It costs the same as `FindFirstFileExW` with `FindExInfoBasic` (one open per folder, no
/// 8.3 short names, big batches) and also gives each file's ID, which tells hard links apart
/// without opening every file. Returns an error only when the folder itself cannot be opened.
pub fn list_dir(path: &Path, mut each: impl FnMut(DirItem)) -> std::io::Result<()> {
    use windows::Win32::Storage::FileSystem::{
        FILE_FLAG_BACKUP_SEMANTICS, FILE_ID_EXTD_DIR_INFO, FILE_LIST_DIRECTORY, FILE_SHARE_DELETE,
        FileIdExtdDirectoryInfo, GetFileInformationByHandleEx,
    };

    let mut wide = extended_path(path);
    // A folder opens without the trailing backslash; a drive root (`\\?\C:\`) needs it.
    if wide.len() > 1 && wide[wide.len() - 2] != u16::from(b':') {
        wide.pop();
    }
    wide.push(0);
    // SAFETY: `wide` is NUL-terminated and outlives the call; no security attributes or
    // template are passed. Backup semantics is what lets CreateFileW open a folder.
    let handle = unsafe {
        CreateFileW(
            PCWSTR(wide.as_ptr()),
            FILE_LIST_DIRECTORY.0,
            FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
            None,
            OPEN_EXISTING,
            FILE_FLAG_BACKUP_SEMANTICS,
            None,
        )
    }
    .map_err(|err| std::io::Error::from_raw_os_error(win32_code(&err)))?;

    let mut buffer = vec![0u64; LIST_BUFFER_WORDS];
    let bytes = buffer.len() * 8;
    let name_at = std::mem::offset_of!(FILE_ID_EXTD_DIR_INFO, FileName);
    let result = loop {
        // SAFETY: `handle` is an open folder; `buffer` is writable for `bytes` bytes.
        let batch = unsafe {
            GetFileInformationByHandleEx(
                handle,
                FileIdExtdDirectoryInfo,
                buffer.as_mut_ptr().cast(),
                bytes as u32,
            )
        };
        if let Err(err) = batch {
            let done = err.code() == ERROR_NO_MORE_FILES.to_hresult()
                || err.code() == ERROR_FILE_NOT_FOUND.to_hresult();
            break if done {
                Ok(())
            } else {
                Err(std::io::Error::from_raw_os_error(win32_code(&err)))
            };
        }
        let base = buffer.as_ptr().cast::<u8>();
        let mut offset = 0usize;
        while offset + name_at <= bytes {
            // SAFETY: a whole header fits in the buffer at `offset` (checked above); the read
            // does not assume alignment.
            let info = unsafe {
                base.add(offset)
                    .cast::<FILE_ID_EXTD_DIR_INFO>()
                    .read_unaligned()
            };
            let units = info.FileNameLength as usize / 2;
            if offset + name_at + units * 2 > bytes {
                break;
            }
            // SAFETY: the name's `units` UTF-16 units lie inside the buffer (checked above).
            let name_ptr = unsafe { base.add(offset + name_at) }.cast::<u16>();
            // SAFETY: each unit read is inside the buffer; the reads do not assume alignment.
            let unit = |i: usize| unsafe { name_ptr.add(i).read_unaligned() };
            let dot = u16::from(b'.');
            let is_dots =
                (units == 1 && unit(0) == dot) || (units == 2 && unit(0) == dot && unit(1) == dot);
            if !is_dots {
                let name: String = char::decode_utf16((0..units).map(unit))
                    .map(|c| c.unwrap_or(char::REPLACEMENT_CHARACTER))
                    .collect();
                let attributes = info.FileAttributes;
                let is_reparse = attributes & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0;
                // Bit 29 of the reparse tag marks "name surrogate" tags (links).
                let is_link = is_reparse && info.ReparsePointTag & 0x2000_0000 != 0;
                each(DirItem {
                    name: name.into(),
                    is_dir: attributes & FILE_ATTRIBUTE_DIRECTORY.0 != 0,
                    is_link,
                    size: u64::try_from(info.EndOfFile).unwrap_or(0),
                    modified: ticks_secs(info.LastWriteTime),
                    file_id: fold_file_id(info.FileId.Identifier),
                });
            }
            if info.NextEntryOffset == 0 {
                break;
            }
            offset += info.NextEntryOffset as usize;
        }
    };
    // SAFETY: `handle` came from CreateFileW and is closed exactly once.
    let _ = unsafe { CloseHandle(handle) };
    result
}

/// A 128-bit file ID in 64 bits. On NTFS the upper half is zero, so this is the NTFS file
/// reference itself; on ReFS both halves are mixed.
fn fold_file_id(id: [u8; 16]) -> u64 {
    let mut low = [0u8; 8];
    let mut high = [0u8; 8];
    low.copy_from_slice(&id[..8]);
    high.copy_from_slice(&id[8..]);
    u64::from_le_bytes(low) ^ u64::from_le_bytes(high).rotate_left(32)
}

/// FILETIME ticks as one `i64` (as directory listings give them) to unix seconds.
fn ticks_secs(ticks: i64) -> Option<i64> {
    const UNIX_EPOCH_TICKS: i64 = 116_444_736_000_000_000;
    (ticks > 0).then(|| (ticks - UNIX_EPOCH_TICKS) / 10_000_000)
}

/// The previous listing, with `FindFirstFileExW`; kept for the scan benchmark to compare.
#[cfg(test)]
pub fn list_dir_find(path: &Path, mut each: impl FnMut(DirItem)) -> std::io::Result<()> {
    use windows::Win32::Storage::FileSystem::{
        FIND_FIRST_EX_LARGE_FETCH, FindClose, FindExInfoBasic, FindExSearchNameMatch,
        FindFirstFileExW, FindNextFileW, WIN32_FIND_DATAW,
    };
    let mut pattern = extended_path(path);
    pattern.extend([u16::from(b'*'), 0]);
    let mut data = WIN32_FIND_DATAW::default();
    // SAFETY: `pattern` is NUL-terminated and outlives the call; `data` is a live
    // WIN32_FIND_DATAW, which is what FindExInfoBasic writes. No search filter is passed.
    let handle = unsafe {
        FindFirstFileExW(
            PCWSTR(pattern.as_ptr()),
            FindExInfoBasic,
            std::ptr::from_mut(&mut data).cast(),
            FindExSearchNameMatch,
            None,
            FIND_FIRST_EX_LARGE_FETCH,
        )
    };
    let handle = match handle {
        Ok(handle) => handle,
        // An empty folder (only possible for a drive root) has nothing to list.
        Err(err) if err.code() == ERROR_FILE_NOT_FOUND.to_hresult() => return Ok(()),
        Err(err) => return Err(std::io::Error::from_raw_os_error(win32_code(&err))),
    };

    let result = loop {
        let len = data
            .cFileName
            .iter()
            .position(|&c| c == 0)
            .unwrap_or(data.cFileName.len());
        let name = &data.cFileName[..len];
        let dot = u16::from(b'.');
        if name != [dot] && name != [dot, dot] {
            let attributes = data.dwFileAttributes;
            let is_reparse = attributes & FILE_ATTRIBUTE_REPARSE_POINT.0 != 0;
            // dwReserved0 holds the reparse tag; bit 29 marks "name surrogate" tags (links).
            let is_link = is_reparse && data.dwReserved0 & 0x2000_0000 != 0;
            each(DirItem {
                name: String::from_utf16_lossy(name).into(),
                is_dir: attributes & FILE_ATTRIBUTE_DIRECTORY.0 != 0,
                is_link,
                size: (u64::from(data.nFileSizeHigh) << 32) | u64::from(data.nFileSizeLow),
                modified: filetime_secs(data.ftLastWriteTime),
                file_id: 0,
            });
        }
        // SAFETY: `handle` is the open search handle; `data` is a live WIN32_FIND_DATAW.
        if let Err(err) = unsafe { FindNextFileW(handle, &mut data) } {
            break if err.code() == ERROR_NO_MORE_FILES.to_hresult() {
                Ok(())
            } else {
                Err(std::io::Error::from_raw_os_error(win32_code(&err)))
            };
        }
    };
    // SAFETY: `handle` came from FindFirstFileExW and is closed exactly once.
    let _ = unsafe { FindClose(handle) };
    result
}

/// The Win32 error code inside a `windows` error (HRESULT 0x8007xxxx), for `io::Error`.
fn win32_code(err: &windows::core::Error) -> i32 {
    let hresult = err.code().0;
    if (hresult as u32) & 0xFFFF_0000 == 0x8007_0000 {
        hresult & 0xFFFF
    } else {
        hresult
    }
}

/// Whether Windows Defender's "Controlled folder access" (ransomware protection) is on, in
/// block mode (1) or audit mode (2 only logs, so it does not count). The value is readable
/// without admin rights; a group policy, when present, wins over the user's setting.
pub fn controlled_folder_access_on() -> bool {
    const KEYS: [&str; 2] = [
        r"SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access",
        r"SOFTWARE\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access",
    ];
    KEYS.iter()
        .find_map(|key| read_hklm_dword(key, "EnableControlledFolderAccess"))
        .is_some_and(|mode| mode == 1)
}

fn read_hklm_dword(key: &str, value: &str) -> Option<u32> {
    let key: Vec<u16> = key.encode_utf16().chain(std::iter::once(0)).collect();
    let value: Vec<u16> = value.encode_utf16().chain(std::iter::once(0)).collect();
    let mut data = 0u32;
    let mut size = size_of::<u32>() as u32;
    // SAFETY: both names are NUL-terminated and outlive the call; `data` is a live u32 whose
    // size is passed in `size`, and RRF_RT_REG_DWORD guarantees at most 4 bytes are written.
    let status = unsafe {
        RegGetValueW(
            HKEY_LOCAL_MACHINE,
            PCWSTR(key.as_ptr()),
            PCWSTR(value.as_ptr()),
            RRF_RT_REG_DWORD,
            None,
            Some(std::ptr::from_mut(&mut data).cast()),
            Some(&mut size),
        )
    };
    status.is_ok().then_some(data)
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
        assert_eq!(drives.iter().filter(|d| d.is_system).count(), 1);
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
