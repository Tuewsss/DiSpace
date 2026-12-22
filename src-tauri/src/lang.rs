//! Language of the texts the back end shows: error messages and recognized names and notes.
//! The front end sets it on start and whenever the user switches it.

use std::sync::atomic::{AtomicU8, Ordering::Relaxed};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Lang {
    Pt,
    En,
    Es,
}

impl Lang {
    /// "pt", "en" or "es", as the front end sends it (a region after a dash is fine); anything
    /// else is English.
    pub fn from_code(code: &str) -> Lang {
        let code = code.to_ascii_lowercase();
        let base = code.split('-').next().unwrap_or_default();
        match base {
            "pt" => Lang::Pt,
            "es" => Lang::Es,
            _ => Lang::En,
        }
    }

    /// The text of this language among the three.
    pub fn pick<'a>(self, pt: &'a str, en: &'a str, es: &'a str) -> &'a str {
        match self {
            Lang::Pt => pt,
            Lang::En => en,
            Lang::Es => es,
        }
    }

    fn to_u8(self) -> u8 {
        match self {
            Lang::Pt => 0,
            Lang::En => 1,
            Lang::Es => 2,
        }
    }
}

/// Portuguese until the front end says otherwise (it does before the first scan).
static CURRENT: AtomicU8 = AtomicU8::new(0);

pub fn current() -> Lang {
    match CURRENT.load(Relaxed) {
        1 => Lang::En,
        2 => Lang::Es,
        _ => Lang::Pt,
    }
}

/// Sets the language; returns whether it changed.
pub fn set(lang: Lang) -> bool {
    let value = lang.to_u8();
    CURRENT.swap(value, Relaxed) != value
}

/// The text of the current language among the three.
pub fn pick<'a>(pt: &'a str, en: &'a str, es: &'a str) -> &'a str {
    current().pick(pt, en, es)
}

/// Where the installer saves the language picked on its welcome page (`publisher` and
/// `productName` in tauri.conf.json; the value is the one NSIS's language selector uses).
#[cfg(windows)]
const INSTALLER_KEY: &str = r"Software\Mateus Monteiro Mendes\DiSpace";
#[cfg(windows)]
const INSTALLER_VALUE: &str = "Installer Language";

/// The language picked in the installer, as a Windows language id (1046 = Portuguese (Brazil),
/// 1033 = English…). `None` when DiSpace was not installed by its installer (e.g. in development).
pub fn installer_language() -> Option<u32> {
    #[cfg(windows)]
    {
        use crate::recognize::registry::{Hive, Key};
        Key::open(Hive::CurrentUser, INSTALLER_KEY)?
            .string(INSTALLER_VALUE)?
            .trim()
            .parse()
            .ok()
    }
    #[cfg(not(windows))]
    {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_codes_the_front_end_sends() {
        assert_eq!(Lang::from_code("pt"), Lang::Pt);
        assert_eq!(Lang::from_code("pt-BR"), Lang::Pt);
        assert_eq!(Lang::from_code("en"), Lang::En);
        assert_eq!(Lang::from_code("es"), Lang::Es);
        assert_eq!(Lang::from_code("es-ES"), Lang::Es);
        assert_eq!(Lang::from_code("fr"), Lang::En);
        assert_eq!(Lang::from_code("pten"), Lang::En);
        assert_eq!(Lang::En.pick("sim", "yes", "sí"), "yes");
        assert_eq!(Lang::Es.pick("sim", "yes", "sí"), "sí");
    }
}
