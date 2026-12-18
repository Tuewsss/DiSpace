//! Icons of recognized items: taken from the program itself (its `.exe`, `.ico` or `.dll`),
//! only when the UI shows the item. Nothing is bundled with the app.

use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::PathBuf;

use crate::tree::{NodeId, NodeKind, ScanTree};

/// A file holding the icon and which icon of it, as Windows writes it in `DisplayIcon`:
/// `0`, `1`... count icons; a negative number is a resource id.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct IconRef {
    pub path: PathBuf,
    pub index: i32,
}

impl IconRef {
    pub fn new(path: PathBuf) -> IconRef {
        IconRef { path, index: 0 }
    }

    /// Short and stable id for the UI: the same file gives the same key in every scan, so the
    /// UI keeps what it already loaded.
    pub fn key(&self) -> String {
        let mut hasher = DefaultHasher::new();
        self.path.to_string_lossy().to_lowercase().hash(&mut hasher);
        self.index.hash(&mut hasher);
        format!("{:016x}", hasher.finish())
    }
}

/// Reads a `DisplayIcon` value: `"C:\app.exe",0`, `C:\app.exe,-101`, `C:\app.ico`.
/// `None` for the Windows Installer's own program, whose icon says nothing about the app.
pub fn parse_location(raw: &str) -> Option<IconRef> {
    let raw = raw.trim();
    let (path, rest) = match raw.strip_prefix('"') {
        Some(quoted) => {
            let end = quoted.find('"')?;
            (&quoted[..end], &quoted[end + 1..])
        }
        None => match raw.rsplit_once(',') {
            Some((path, index)) if index.trim().parse::<i32>().is_ok() => {
                (path, &raw[path.len()..])
            }
            _ => (raw, ""),
        },
    };
    let index = rest
        .trim()
        .trim_start_matches(',')
        .trim()
        .parse()
        .unwrap_or(0);
    let path = path.trim();
    let lower = path.to_lowercase();
    let usable = [".exe", ".ico", ".dll"]
        .iter()
        .any(|ext| lower.ends_with(ext));
    if path.is_empty() || !usable || lower.ends_with("msiexec.exe") {
        return None;
    }
    Some(IconRef {
        path: PathBuf::from(path),
        index,
    })
}

/// Parts of program names that are not the program: installers, crash reporters, anti-cheat...
const NOT_THE_APP: &[&str] = &[
    "unins",
    "setup",
    "install",
    "redist",
    "crash",
    "report",
    "update",
    "helper",
    "service",
    "dxsetup",
    "dotnet",
    "anticheat",
    "battleye",
    "protected",
    "cefprocess",
    "webhelper",
    "notification",
    "elevat",
    "prereq",
];

/// How deep below the item a program is looked for: games keep theirs in `Binaries\Win64`,
/// the Epic launcher in `Launcher\Portal\Binaries\Win64`.
const MAX_DEPTH: usize = 5;
/// Entries looked at, at most, so a huge folder never slows recognition down.
const MAX_VISITED: usize = 20_000;

/// The program that best stands for the folder `id`: one named like `name` or the folder,
/// else the one closest to the top, else the biggest.
pub fn best_exe(tree: &ScanTree, id: NodeId, name: &str) -> Option<IconRef> {
    let root = tree.node(id)?;
    let wanted = [squash(name), squash(tree.name_of(root))];
    // (matches the name, depth, size, node)
    let mut best: Option<(bool, usize, u64, NodeId)> = None;
    let mut level = vec![id];
    let mut visited = 0;
    for depth in 0..MAX_DEPTH {
        let mut next = Vec::new();
        for &parent in &level {
            let Some(node) = tree.node(parent) else {
                continue;
            };
            for &child in tree.children_of(node) {
                visited += 1;
                if visited > MAX_VISITED {
                    break;
                }
                let Some(entry) = tree.node(child) else {
                    continue;
                };
                match entry.kind() {
                    NodeKind::Dir => next.push(child),
                    NodeKind::File => {
                        let file = tree.name_of(entry).to_lowercase();
                        let Some(stem) = file.strip_suffix(".exe") else {
                            continue;
                        };
                        if NOT_THE_APP.iter().any(|part| stem.contains(part)) {
                            continue;
                        }
                        let stem = squash(stem);
                        let named = !stem.is_empty() && wanted.contains(&stem);
                        let better = match best {
                            None => true,
                            Some((b_named, b_depth, b_size, _)) => {
                                (named, std::cmp::Reverse(depth), entry.size)
                                    > (b_named, std::cmp::Reverse(b_depth), b_size)
                            }
                        };
                        if better {
                            best = Some((named, depth, entry.size, child));
                        }
                    }
                    NodeKind::Skipped(_) => {}
                }
            }
        }
        level = next;
    }
    let (_, _, _, node) = best?;
    tree.full_path(node).map(IconRef::new)
}

/// Letters and digits only, lower case: "Dead by Daylight" and "DeadByDaylight" are equal.
fn squash(name: &str) -> String {
    name.chars()
        .filter(char::is_ascii_alphanumeric)
        .map(|c| c.to_ascii_lowercase())
        .collect()
}

/// The icon as a `size`×`size` PNG; `None` when the file is gone or has no icon.
#[cfg(windows)]
pub fn load_png(icon: &IconRef, size: u32) -> Option<Vec<u8>> {
    let (width, height, rgba) = extract::rgba(icon, size)?;
    super::png::encode(width, height, &rgba)
}

/// Program icons are read through Windows only.
#[cfg(not(windows))]
pub fn load_png(_icon: &IconRef, _size: u32) -> Option<Vec<u8>> {
    None
}

#[cfg(windows)]
mod extract {
    use windows::Win32::Graphics::Gdi::{
        BI_RGB, BITMAPINFO, BITMAPINFOHEADER, DIB_RGB_COLORS, DeleteObject, GetDC, GetDIBits,
        HBITMAP, ReleaseDC,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        DestroyIcon, GetIconInfo, HICON, ICONINFO, PrivateExtractIconsW,
    };

    use super::IconRef;

    /// Longest path `PrivateExtractIconsW` takes, NUL included.
    const MAX_PATH: usize = 260;

    /// Pixels of the icon, RGBA, rows top to bottom.
    pub fn rgba(icon: &IconRef, size: u32) -> Option<(u32, u32, Vec<u8>)> {
        let wide: Vec<u16> = icon.path.to_string_lossy().encode_utf16().collect();
        if wide.len() >= MAX_PATH {
            return None;
        }
        let mut name = [0u16; MAX_PATH];
        name[..wide.len()].copy_from_slice(&wide);
        let mut handles = [HICON::default()];
        let side = i32::try_from(size).ok()?;
        // SAFETY: `name` is a NUL-terminated buffer of MAX_PATH units and `handles` has room
        // for the one icon asked for.
        let found = unsafe {
            PrivateExtractIconsW(&name, icon.index, side, side, Some(&mut handles), None, 0)
        };
        if found == 0 || found == u32::MAX || handles[0].is_invalid() {
            return None;
        }
        let pixels = pixels(handles[0]);
        // SAFETY: the handle came from PrivateExtractIconsW and is destroyed only here.
        unsafe {
            let _ = DestroyIcon(handles[0]);
        }
        pixels
    }

    fn pixels(icon: HICON) -> Option<(u32, u32, Vec<u8>)> {
        let mut info = ICONINFO::default();
        // SAFETY: `info` is a live ICONINFO the call fills in.
        unsafe { GetIconInfo(icon, &mut info) }.ok()?;
        let color = read_bitmap(info.hbmColor);
        let mask = read_bitmap(info.hbmMask);
        // SAFETY: GetIconInfo created both bitmaps for the caller, who must delete them.
        unsafe {
            let _ = DeleteObject(info.hbmColor.into());
            let _ = DeleteObject(info.hbmMask.into());
        }
        let (width, height, mut bgra) = color?;
        // Old icons have no alpha channel: the mask says which pixels are transparent.
        if bgra.as_chunks::<4>().0.iter().all(|px| px[3] == 0) {
            let (_, _, mask) = mask?;
            let mask = mask.as_chunks::<4>().0;
            for (px, m) in bgra.as_chunks_mut::<4>().0.iter_mut().zip(mask) {
                px[3] = if m[0] == 0 { 255 } else { 0 };
            }
        }
        for px in bgra.as_chunks_mut::<4>().0 {
            px.swap(0, 2);
        }
        Some((width, height, bgra))
    }

    /// A bitmap as 32-bit pixels, rows top to bottom.
    fn read_bitmap(bitmap: HBITMAP) -> Option<(u32, u32, Vec<u8>)> {
        if bitmap.is_invalid() {
            return None;
        }
        let mut info = BITMAPINFO::default();
        info.bmiHeader.biSize = size_of::<BITMAPINFOHEADER>() as u32;
        // SAFETY: no DC is owned yet; GetDC(None) gives the screen DC, released below.
        let dc = unsafe { GetDC(None) };
        // SAFETY: with no buffer, GetDIBits only fills the header with the bitmap's size.
        let ok = unsafe { GetDIBits(dc, bitmap, 0, 0, None, &mut info, DIB_RGB_COLORS) };
        let width = info.bmiHeader.biWidth;
        let height = info.bmiHeader.biHeight.abs();
        let mut out = None;
        if ok != 0 && width > 0 && height > 0 && width <= 1024 && height <= 1024 {
            let header = &mut info.bmiHeader;
            header.biBitCount = 32;
            header.biCompression = BI_RGB.0;
            header.biHeight = -height; // top-down rows
            header.biSizeImage = 0;
            let mut buf = vec![0u8; width as usize * height as usize * 4];
            // SAFETY: `buf` holds `height` rows of `width` 32-bit pixels, as the header asks.
            let lines = unsafe {
                GetDIBits(
                    dc,
                    bitmap,
                    0,
                    height as u32,
                    Some(buf.as_mut_ptr().cast()),
                    &mut info,
                    DIB_RGB_COLORS,
                )
            };
            if lines == height {
                out = Some((width as u32, height as u32, buf));
            }
        }
        // SAFETY: `dc` came from GetDC(None) above.
        unsafe {
            ReleaseDC(None, dc);
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;
    use std::sync::atomic::AtomicBool;

    use super::*;
    use crate::scanner;

    #[test]
    fn reads_display_icon_values() {
        let icon = |raw| parse_location(raw).map(|i| (i.path, i.index));
        assert_eq!(
            icon(r#""C:\Program Files\App\app.exe",0"#),
            Some((PathBuf::from(r"C:\Program Files\App\app.exe"), 0))
        );
        assert_eq!(
            icon(r"C:\Games\x\game.exe,-101"),
            Some((PathBuf::from(r"C:\Games\x\game.exe"), -101))
        );
        assert_eq!(
            icon(r"C:\App\app.ico"),
            Some((PathBuf::from(r"C:\App\app.ico"), 0))
        );
        assert_eq!(
            icon(r"C:\Odd, Folder\app.exe"),
            Some((PathBuf::from(r"C:\Odd, Folder\app.exe"), 0))
        );
        assert_eq!(icon(r"C:\Windows\System32\msiexec.exe"), None);
        assert_eq!(icon(r"C:\App\readme.txt"), None);
        assert_eq!(icon(""), None);
        assert_eq!(icon(r#""C:\unclosed.exe"#), None);
    }

    #[test]
    fn keys_ignore_case_and_differ_by_index() {
        let a = IconRef::new(PathBuf::from(r"C:\App\App.exe"));
        let b = IconRef::new(PathBuf::from(r"c:\app\app.exe"));
        let c = IconRef {
            index: 1,
            ..a.clone()
        };
        assert_eq!(a.key(), b.key());
        assert_ne!(a.key(), c.key());
        assert_eq!(a.key().len(), 16);
    }

    fn write_file(path: &Path, size: usize) {
        fs::create_dir_all(path.parent().expect("parent")).expect("mkdir");
        fs::write(path, vec![0u8; size]).expect("write");
    }

    fn pick(root: &Path, name: &str) -> Option<String> {
        let tree = scanner::scan(root, false, &AtomicBool::new(false), |_| {})
            .expect("scan")
            .tree;
        best_exe(&tree, tree.root, name).map(|icon| {
            icon.path
                .file_name()
                .expect("file name")
                .to_string_lossy()
                .into_owned()
        })
    }

    #[test]
    fn picks_the_program_that_stands_for_the_folder() {
        let dir = tempfile::tempdir().expect("tempdir");
        let root = dir.path();
        write_file(&root.join("UnityCrashHandler64.exe"), 900);
        write_file(&root.join("unins000.exe"), 900);
        write_file(&root.join("Binaries/Win64/Game-Win64-Shipping.exe"), 800);
        write_file(&root.join("Tools/huge.exe"), 2000);
        // Nothing named like the game: the shallowest, then the biggest.
        assert_eq!(pick(root, "Some Game").as_deref(), Some("huge.exe"));
        // Named like the game wins, at any depth.
        write_file(&root.join("Binaries/Win64/DeadByDaylight.exe"), 10);
        assert_eq!(
            pick(root, "Dead by Daylight").as_deref(),
            Some("DeadByDaylight.exe")
        );
        // A program at the top beats deeper ones.
        write_file(&root.join("start.exe"), 5);
        assert_eq!(pick(root, "Some Game").as_deref(), Some("start.exe"));
    }

    #[test]
    fn no_program_no_icon() {
        let dir = tempfile::tempdir().expect("tempdir");
        write_file(&dir.path().join("data/readme.txt"), 10);
        write_file(&dir.path().join("setup.exe"), 10);
        assert_eq!(pick(dir.path(), "X"), None);
    }

    #[cfg(windows)]
    #[test]
    fn extracts_a_windows_icon_as_png() {
        let Some(root) = std::env::var_os("SystemRoot") else {
            return;
        };
        let explorer = IconRef::new(Path::new(&root).join("explorer.exe"));
        let png = load_png(&explorer, 32).expect("explorer has an icon");
        assert!(png.starts_with(b"\x89PNG"));
        assert_eq!(&png[16..24], &[0, 0, 0, 32, 0, 0, 0, 32]);
        assert!(load_png(&IconRef::new(PathBuf::from(r"C:\nope\missing.exe")), 32).is_none());
    }
}
