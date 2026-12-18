//! Minimal parser for Valve's text KeyValues format (VDF / ACF), enough for Steam's
//! `libraryfolders.vdf` and `appmanifest_*.acf`:
//!
//! ```text
//! "AppState"
//! {
//!     "appid"   "730"
//!     "name"    "Counter-Strike 2"
//! }
//! ```
//!
//! Keys are compared case-insensitively, like Steam does.

/// A value: a string or a block of key/value pairs (in file order).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Vdf {
    Str(String),
    Block(Vec<(String, Vdf)>),
}

impl Vdf {
    /// The value of `key` in this block; `None` for a string or a missing key.
    pub fn get(&self, key: &str) -> Option<&Vdf> {
        match self {
            Vdf::Block(pairs) => pairs
                .iter()
                .find(|(k, _)| k.eq_ignore_ascii_case(key))
                .map(|(_, v)| v),
            Vdf::Str(_) => None,
        }
    }

    /// The string of `key` in this block.
    pub fn str(&self, key: &str) -> Option<&str> {
        match self.get(key)? {
            Vdf::Str(s) => Some(s),
            Vdf::Block(_) => None,
        }
    }

    /// The pairs of this block (empty for a string).
    pub fn pairs(&self) -> &[(String, Vdf)] {
        match self {
            Vdf::Block(pairs) => pairs,
            Vdf::Str(_) => &[],
        }
    }
}

/// Parses a whole file: its top-level pairs become one block. Returns `None` when the text
/// is not valid VDF (unbalanced braces, a key without value...).
pub fn parse(text: &str) -> Option<Vdf> {
    let mut tokens = Tokens {
        chars: text.chars().peekable(),
    };
    let pairs = parse_pairs(&mut tokens, false)?;
    Some(Vdf::Block(pairs))
}

#[derive(Debug, PartialEq, Eq)]
enum Token {
    Str(String),
    Open,
    Close,
}

struct Tokens<'a> {
    chars: std::iter::Peekable<std::str::Chars<'a>>,
}

impl Iterator for Tokens<'_> {
    type Item = Option<Token>;

    /// `Some(None)` means a syntax error (an unterminated string).
    fn next(&mut self) -> Option<Option<Token>> {
        loop {
            let c = self.chars.next()?;
            match c {
                c if c.is_whitespace() => {}
                '/' if self.chars.peek() == Some(&'/') => {
                    // Comment until the end of the line.
                    for c in self.chars.by_ref() {
                        if c == '\n' {
                            break;
                        }
                    }
                }
                '{' => return Some(Some(Token::Open)),
                '}' => return Some(Some(Token::Close)),
                '"' => return Some(self.quoted()),
                // Unquoted token (rare; ends at whitespace or a brace).
                c => {
                    let mut s = String::from(c);
                    while let Some(&next) = self.chars.peek() {
                        if next.is_whitespace() || next == '{' || next == '}' || next == '"' {
                            break;
                        }
                        s.push(next);
                        self.chars.next();
                    }
                    return Some(Some(Token::Str(s)));
                }
            }
        }
    }
}

impl Tokens<'_> {
    fn quoted(&mut self) -> Option<Token> {
        let mut s = String::new();
        loop {
            match self.chars.next()? {
                '"' => return Some(Token::Str(s)),
                '\\' => match self.chars.next()? {
                    'n' => s.push('\n'),
                    't' => s.push('\t'),
                    // `\\` and `\"`; anything else keeps the character as is.
                    other => s.push(other),
                },
                c => s.push(c),
            }
        }
    }
}

fn parse_pairs(tokens: &mut Tokens, nested: bool) -> Option<Vec<(String, Vdf)>> {
    let mut pairs = Vec::new();
    loop {
        let key = match tokens.next() {
            None if !nested => return Some(pairs),
            None => return None,
            Some(token) => match token? {
                Token::Str(key) => key,
                Token::Close if nested => return Some(pairs),
                Token::Close | Token::Open => return None,
            },
        };
        let value = match tokens.next()?? {
            Token::Str(value) => Vdf::Str(value),
            Token::Open => Vdf::Block(parse_pairs(tokens, true)?),
            Token::Close => return None,
        };
        pairs.push((key, value));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_an_app_manifest() {
        let text = r#"
"AppState"
{
	"appid"		"730"
	"name"		"Counter-Strike 2"
	"installdir"		"Counter-Strike Global Offensive"
	"LastPlayed"		"1734480000"
	"UserConfig"
	{
		"language"		"brazilian"
	}
}
"#;
        let vdf = parse(text).expect("valid");
        let app = vdf.get("appstate").expect("AppState");
        assert_eq!(app.str("appid"), Some("730"));
        assert_eq!(app.str("Name"), Some("Counter-Strike 2"));
        assert_eq!(app.str("lastplayed"), Some("1734480000"));
        assert_eq!(
            app.get("UserConfig").and_then(|c| c.str("language")),
            Some("brazilian")
        );
        assert_eq!(app.str("UserConfig"), None);
        assert_eq!(app.str("missing"), None);
    }

    #[test]
    fn unescapes_windows_paths_and_skips_comments() {
        let text = "// written by Steam\n\"libraryfolders\" { \"0\" { \"path\" \"D:\\\\Steam \\\"Lib\\\"\" } }";
        let vdf = parse(text).expect("valid");
        let path = vdf
            .get("libraryfolders")
            .and_then(|l| l.get("0"))
            .and_then(|l| l.str("path"));
        assert_eq!(path, Some(r#"D:\Steam "Lib""#));
    }

    #[test]
    fn rejects_broken_text() {
        assert_eq!(parse(r#""a" { "b" "c" "#), None);
        assert_eq!(parse(r#""a" }"#), None);
        assert_eq!(parse(r#""a""#), None);
        assert_eq!(parse(r#""a" "unterminated"#), None);
        assert_eq!(parse(""), Some(Vdf::Block(Vec::new())));
    }
}
