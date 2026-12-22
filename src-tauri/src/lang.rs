//! Language of the texts the back end shows: error messages and recognized names and notes.
//! The front end sets it on start and whenever the user switches it.

use std::sync::atomic::{AtomicU8, Ordering::Relaxed};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Lang {
    Pt,
    En,
}

impl Lang {
    /// "pt" or "en", as the front end sends it; anything else is English.
    pub fn from_code(code: &str) -> Lang {
        if code.eq_ignore_ascii_case("pt") || code.to_ascii_lowercase().starts_with("pt-") {
            Lang::Pt
        } else {
            Lang::En
        }
    }

    /// The text of this language among the two.
    pub fn pick<'a>(self, pt: &'a str, en: &'a str) -> &'a str {
        match self {
            Lang::Pt => pt,
            Lang::En => en,
        }
    }
}

/// Portuguese until the front end says otherwise (it does before the first scan).
static CURRENT: AtomicU8 = AtomicU8::new(0);

pub fn current() -> Lang {
    match CURRENT.load(Relaxed) {
        1 => Lang::En,
        _ => Lang::Pt,
    }
}

/// Sets the language; returns whether it changed.
pub fn set(lang: Lang) -> bool {
    let value = match lang {
        Lang::Pt => 0,
        Lang::En => 1,
    };
    CURRENT.swap(value, Relaxed) != value
}

/// The text of the current language among the two.
pub fn pick<'a>(pt: &'a str, en: &'a str) -> &'a str {
    current().pick(pt, en)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_codes_the_front_end_sends() {
        assert_eq!(Lang::from_code("pt"), Lang::Pt);
        assert_eq!(Lang::from_code("pt-BR"), Lang::Pt);
        assert_eq!(Lang::from_code("en"), Lang::En);
        assert_eq!(Lang::from_code("fr"), Lang::En);
        assert_eq!(Lang::En.pick("sim", "yes"), "yes");
    }
}
