//! File categories by extension, used to color the treemap. Folders take the category that
//! holds most of their bytes (computed in the finalize phase).

use serde::Serialize;

/// Longest extension recognised (without the dot); longer suffixes count as no extension.
pub const MAX_EXTENSION: usize = 16;

/// The lowercase extension of `name` (without the dot), written into `buf` so no allocation
/// happens per file. `None` when there is no extension: no dot, only a leading dot
/// (`.gitignore`), or a suffix that is too long, has spaces or is not ASCII.
pub fn lower_extension<'b>(name: &str, buf: &'b mut [u8; MAX_EXTENSION]) -> Option<&'b str> {
    let (stem, ext) = name.rsplit_once('.')?;
    if stem.is_empty()
        || ext.is_empty()
        || ext.len() > MAX_EXTENSION
        || !ext.bytes().all(|b| b.is_ascii_graphic())
    {
        return None;
    }
    for (dst, src) in buf.iter_mut().zip(ext.bytes()) {
        *dst = src.to_ascii_lowercase();
    }
    std::str::from_utf8(&buf[..ext.len()]).ok()
}

/// Mirrored by `Category` in `src/lib/api.ts`; colors live in `src/lib/colors.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "camelCase")]
#[repr(u8)]
pub enum Category {
    Video,
    Image,
    Audio,
    Code,
    /// Executables, libraries, drivers, installers and other system files.
    System,
    Archive,
    #[default]
    Other,
}

impl Category {
    pub const COUNT: usize = 7;

    pub const ALL: [Category; Self::COUNT] = [
        Category::Video,
        Category::Image,
        Category::Audio,
        Category::Code,
        Category::System,
        Category::Archive,
        Category::Other,
    ];

    pub fn index(self) -> usize {
        self as usize
    }

    /// The category of a file, from the extension of its name (case-insensitive).
    pub fn from_file_name(name: &str) -> Category {
        let mut buf = [0u8; MAX_EXTENSION];
        lower_extension(name, &mut buf).map_or(Category::Other, Self::from_extension)
    }

    /// The category of a lowercase extension without the dot (`"mp4"`).
    pub fn from_extension(ext: &str) -> Category {
        match ext {
            // "ts" is left to code (TypeScript); MPEG transport streams usually use "m2ts".
            "mp4" | "mkv" | "avi" | "mov" | "wmv" | "webm" | "flv" | "m4v" | "mpg" | "mpeg"
            | "m2ts" | "mts" | "3gp" | "vob" => Category::Video,
            "jpg" | "jpeg" | "png" | "gif" | "bmp" | "webp" | "tif" | "tiff" | "heic" | "heif"
            | "raw" | "cr2" | "nef" | "arw" | "dng" | "psd" | "svg" | "ico" | "avif" => {
                Category::Image
            }
            "mp3" | "wav" | "flac" | "aac" | "ogg" | "m4a" | "wma" | "opus" | "aiff" | "mid" => {
                Category::Audio
            }
            "rs" | "c" | "h" | "cpp" | "hpp" | "cs" | "java" | "kt" | "py" | "js" | "jsx"
            | "ts" | "tsx" | "mjs" | "cjs" | "go" | "rb" | "php" | "swift" | "html" | "css"
            | "scss" | "json" | "xml" | "yml" | "yaml" | "toml" | "sql" | "sh" | "ps1" | "bat"
            | "lua" | "pdb" | "obj" | "o" | "rlib" | "rmeta" | "class" | "jar" | "pyc" | "map" => {
                Category::Code
            }
            "exe" | "dll" | "sys" | "msi" | "msp" | "cab" | "drv" | "ocx" | "efi" | "mui"
            | "cat" | "inf" | "etl" | "evtx" | "dat" | "bin" | "vhd" | "vhdx" | "iso" | "img"
            | "wim" | "esd" | "appx" | "msix" => Category::System,
            "zip" | "rar" | "7z" | "tar" | "gz" | "tgz" | "bz2" | "xz" | "zst" | "lz" | "lzma" => {
                Category::Archive
            }
            _ => Category::Other,
        }
    }

    /// The category holding most bytes; `Other` when everything is empty.
    pub fn dominant(sizes: &[u64; Self::COUNT]) -> Category {
        let mut best = Category::Other;
        let mut best_size = 0;
        for category in Self::ALL {
            let size = sizes[category.index()];
            if size > best_size {
                best = category;
                best_size = size;
            }
        }
        best
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_by_extension_ignoring_case() {
        assert_eq!(Category::from_file_name("Filme.MKV"), Category::Video);
        assert_eq!(Category::from_file_name("foto.jpeg"), Category::Image);
        assert_eq!(Category::from_file_name("song.flac"), Category::Audio);
        assert_eq!(Category::from_file_name("main.rs"), Category::Code);
        assert_eq!(Category::from_file_name("setup.exe"), Category::System);
        assert_eq!(Category::from_file_name("backup.tar.gz"), Category::Archive);
        assert_eq!(Category::from_file_name("README"), Category::Other);
        assert_eq!(Category::from_file_name(".gitignore"), Category::Other);
        assert_eq!(Category::from_file_name("x.verylongext"), Category::Other);
        assert_eq!(Category::from_file_name("nome.ção"), Category::Other);
    }

    #[test]
    fn extracts_lowercase_extensions() {
        let mut buf = [0u8; MAX_EXTENSION];
        assert_eq!(lower_extension("Foto.JPG", &mut buf), Some("jpg"));
        assert_eq!(lower_extension("a.tar.gz", &mut buf), Some("gz"));
        assert_eq!(lower_extension("README", &mut buf), None);
        assert_eq!(lower_extension(".gitignore", &mut buf), None);
        assert_eq!(lower_extension("arquivo.", &mut buf), None);
        assert_eq!(lower_extension("v1.0 final", &mut buf), None);
        assert_eq!(lower_extension("x.abcdefghijklmnopq", &mut buf), None);
    }

    #[test]
    fn dominant_picks_the_biggest_and_defaults_to_other() {
        let mut sizes = [0; Category::COUNT];
        assert_eq!(Category::dominant(&sizes), Category::Other);
        sizes[Category::Image.index()] = 10;
        sizes[Category::Video.index()] = 30;
        assert_eq!(Category::dominant(&sizes), Category::Video);
    }
}
