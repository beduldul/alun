use icu_normalizer::DecomposingNormalizerBorrowed;
use icu_properties::{CodePointMapData, props::{GeneralCategory, GeneralCategoryGroup as Group}};

pub fn letter(c: char) -> bool {
    if c.is_ascii() {
        return c.is_ascii_alphanumeric();
    }
    let kind = CodePointMapData::<GeneralCategory>::new().get(c);
    Group::Letter.contains(kind) || Group::Number.contains(kind)
}

pub fn space(c: char) -> bool {
    c == '\u{feff}' || c != '\u{85}' && c.is_whitespace()
}

pub fn trim(text: &str) -> &str {
    text.trim_matches(space)
}

pub fn plain(text: &str) -> String {
    DecomposingNormalizerBorrowed::new_nfkd().normalize(text).to_lowercase().chars().filter(|&c| letter(c)).collect()
}

fn open(c: char) -> bool {
    c == '(' || c == '['
}

fn close(c: char) -> bool {
    c == ')' || c == ']'
}

fn guest(inside: &str) -> bool {
    ["feat", "ft", "with"].iter().any(|word| {
        inside.get(..word.len()).is_some_and(|start| start.eq_ignore_ascii_case(word)) && inside[word.len()..].chars().next().is_some_and(|c| !c.is_ascii_alphanumeric() && c != '_')
    })
}

pub fn name(title: &str) -> &str {
    let first = title.chars().next().map_or(0, char::len_utf8);
    for (at, _) in title.char_indices().skip(1).filter(|(_, c)| open(*c)) {
        let inside = &title[at + 1..];
        if guest(inside) && inside.contains(close) {
            return &title[..title[..at].trim_end_matches(space).len().max(first)];
        }
    }
    match title[first..].find(" - ") {
        Some(at) if first + at + 3 < title.len() => &title[..first + at],
        _ => title,
    }
}

pub fn unbracket(name: &str) -> String {
    let (mut out, mut rest) = (String::with_capacity(name.len()), name);
    while let Some((at, long)) = rest.find(open).and_then(|at| Some((at, rest[at..].find(close)?))) {
        out += rest[..at].trim_end_matches(space);
        rest = &rest[at + long + 1..];
    }
    out + rest
}

pub fn core(title: &str) -> String {
    match plain(&unbracket(name(title))) {
        short if short.is_empty() => plain(title),
        short => short,
    }
}

pub fn key(title: &str, artist: &str) -> String {
    format!("{}|{}", core(title), plain(artist))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_title_loses_its_guests_and_its_version() {
        for (title, short) in [
            ("Kota (feat. Lune)", "Kota"),
            ("Kota [With Lune] - Live", "Kota"),
            ("Kota (Withdrawn)", "Kota (Withdrawn)"),
            ("Kota - Remastered 2011", "Kota"),
            ("(ft. x) Kota", "(ft. x) Kota"),
            (" - Kota", " - Kota"),
            ("Kota - ", "Kota - "),
            ("", ""),
        ] {
            assert_eq!(name(title), short, "{title}");
        }
        assert_eq!(unbracket("Kota (Live) [2011] now"), "Kota now");
        assert_eq!(unbracket("Kota (Live"), "Kota (Live");
    }

    #[test]
    fn songs_are_the_same_whatever_their_marks() {
        assert_eq!(key("Café del Mar (Live)", "ÉLAN"), key("cafe del mar", "Elan"));
        assert_eq!(core("(Intro)"), "intro");
        assert_eq!(plain("ＫＯＴＡ １"), "kota1");
    }
}
