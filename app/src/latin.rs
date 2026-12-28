use crate::names::{letter, space, trim};
use icu_normalizer::ComposingNormalizerBorrowed;

const LEAD: [&str; 19] = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
const MID: [&str; 21] = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
const END: [&str; 28] = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
const LINK: [&str; 28] = ["", "g", "kk", "ks", "n", "nj", "n", "d", "r", "lg", "lm", "lb", "ls", "lt", "lp", "r", "m", "b", "ps", "s", "ss", "ng", "j", "ch", "k", "t", "p", ""];
const SILENT: usize = 11;
const BREATH: usize = 18;

const KANA: &str = "あ a い i う u え e お o か ka き ki く ku け ke こ ko が ga ぎ gi ぐ gu げ ge ご go さ sa し shi す su せ se そ so ざ za じ ji ず zu ぜ ze ぞ zo た ta ち chi つ tsu て te と to だ da ぢ ji づ zu で de ど do な na に ni ぬ nu ね ne の no は ha ひ hi ふ fu へ he ほ ho ば ba び bi ぶ bu べ be ぼ bo ぱ pa ぴ pi ぷ pu ぺ pe ぽ po ま ma み mi む mu め me も mo や ya ゆ yu よ yo ら ra り ri る ru れ re ろ ro わ wa ゐ i ゑ e を o ん n ゔ vu ぁ a ぃ i ぅ u ぇ e ぉ o ゃ ya ゅ yu ょ yo ゎ wa ゕ ka ゖ ke";
const PAIR: &str = "ふぁ fa ふぃ fi ふぇ fe ふぉ fo てぃ ti でぃ di とぅ tu どぅ du でゅ dyu うぃ wi うぇ we うぉ wo ゔぁ va ゔぃ vi ゔぇ ve ゔぉ vo しぇ she ちぇ che じぇ je つぁ tsa つぇ tse つぉ tso いぇ ye";
const ODD: &str = "は wa へ e を o では dewa には niwa とは towa または matawa こんにちは konnichiwa こんばんは konbanwa 私 watashi 私達 watashitachi 私たち watashitachi 明日 ashita 貴方 anata 何処 doko 此処 koko";
const TAIL: &str = "て た で だ ば れる られる せる させる ず たい たく たかっ なかっ ない なく ます ました ません まし たら たり だり ちゃ ちゃう ちゃっ じゃう てる てた てく てい う よう そう さ";
const ALONE: &str = "のにがもとでねよ";
const MARKS: [(char, char); 12] = [('、', ','), ('。', '.'), ('「', '“'), ('」', '”'), ('『', '“'), ('』', '”'), ('（', '('), ('）', ')'), ('！', '!'), ('？', '?'), ('・', ' '), ('\u{3000}', ' ')];

fn listed(all: &'static str, wanted: &str) -> Option<&'static str> {
    let mut words = all.split(' ');
    while let (Some(kana), Some(say)) = (words.next(), words.next()) {
        if kana == wanted {
            return Some(say);
        }
    }
    None
}

fn kana(c: char) -> Option<&'static str> {
    listed(KANA, c.encode_utf8(&mut [0; 4]))
}

pub fn is_han(c: char) -> bool {
    matches!(c, '\u{3400}'..='\u{9fff}' | '\u{f900}'..='\u{faff}' | '々' | '〆')
}

pub fn is_kana(c: char) -> bool {
    matches!(c, '\u{3041}'..='\u{30fa}')
}

pub fn is_hangul(c: char) -> bool {
    matches!(c, '\u{ac00}'..='\u{d7a3}')
}

pub fn neat(text: &str) -> String {
    let mut letters = text.chars();
    match letters.next() {
        Some(c) if (c as u32) < 0x10000 => c.to_uppercase().chain(letters).collect(),
        _ => text.into(),
    }
}

fn nasal(tail: &str) -> Option<&'static str> {
    match tail {
        "k" => Some("ng"),
        "t" => Some("n"),
        "p" => Some("m"),
        _ => None,
    }
}

pub fn korean(text: &str) -> String {
    let cut: Vec<Result<[usize; 3], char>> = text
        .chars()
        .map(|c| match (c as usize).checked_sub(0xac00) {
            Some(n) if n < 11172 => Ok([n / 588, n % 588 / 28, n % 28]),
            _ => Err(c),
        })
        .collect();
    let mut out = String::with_capacity(text.len());
    let mut carried = None;
    for (i, part) in cut.iter().enumerate() {
        let [lead, mid, end] = match part {
            Ok(part) => *part,
            Err(c) => {
                out.push(*c);
                continue;
            }
        };
        out += carried.take().unwrap_or(LEAD[lead]);
        out += MID[mid];
        let Some(Ok([at, vowel, _])) = cut.get(i + 1) else {
            out += END[end];
            continue;
        };
        let (on, before_i, breathy) = (LEAD[*at], MID[*vowel] == "i", [6, 15, 27].contains(&end));
        let soft = if end == 6 { "n" } else if end == 15 { "l" } else { "" };
        let puffed = match on {
            "g" => Some("k"),
            "d" => Some("t"),
            "j" => Some("ch"),
            _ => None,
        };
        let mut tail = END[end];
        if *at == SILENT {
            tail = match end {
                7 if before_i => "j",
                25 if before_i => "ch",
                _ => LINK[end],
            };
        } else if *at == BREATH && ["k", "t", "p"].contains(&tail) {
            carried = Some("");
            if end == 22 || before_i && (end == 7 || end == 25) {
                tail = "ch";
            }
        } else if *at == BREATH && end == 5 {
            carried = Some("ch");
            tail = "n";
        } else if breathy && puffed.is_some() {
            carried = puffed;
            tail = soft;
        } else if breathy && on == "s" {
            carried = Some("ss");
            tail = soft;
        } else if let Some(closed) = nasal(tail).filter(|_| on == "n" || on == "m") {
            tail = closed;
        } else if on == "r" && !tail.is_empty() {
            if tail == "n" || tail == "l" {
                tail = "l";
                carried = Some("l");
            } else {
                tail = nasal(tail).unwrap_or(tail);
                carried = Some("n");
            }
        } else if on == "n" && tail == "l" {
            carried = Some("l");
        }
        out += tail;
    }
    out
}

fn vowel(c: char) -> bool {
    "aiueo".contains(c)
}

fn spelled(text: &str) -> String {
    let flat: Vec<char> = ComposingNormalizerBorrowed::new_nfkc()
        .normalize(text)
        .chars()
        .map(|c| if matches!(c, '\u{30a1}'..='\u{30f6}') { char::from_u32(c as u32 - 96).unwrap_or(c) } else { c })
        .collect();
    let mut out = String::new();
    let mut i = 0;
    while i < flat.len() {
        let c = flat[i];
        let next = flat.get(i + 1).copied();
        let mut at = i;
        let mut own = [0; 4];
        let small = next.filter(|n| "ゃゅょ".contains(*n)).and_then(kana);
        let bent = kana(c).filter(|_| c != 'い').and_then(|k| k.strip_suffix('i'));
        let say = if let Some(two) = next.and_then(|n| listed(PAIR, &String::from_iter([c, n]))) {
            at += 1;
            two.to_string()
        } else if let (Some(small), Some(bent)) = (small, bent) {
            at += 1;
            let hushed = ["sh", "ch", "j"].iter().any(|s| bent.ends_with(s));
            format!("{bent}{}", if hushed { &small[1..] } else { small })
        } else if c == 'っ' {
            "~".into()
        } else if c == 'ー' || c == '〜' {
            out.chars().last().filter(|l| c == 'ー' && vowel(*l)).map(String::from).unwrap_or_default()
        } else {
            kana(c).unwrap_or_else(|| c.encode_utf8(&mut own)).to_string()
        };
        let told = !matches!(c, 'っ' | 'ー' | '〜') || at > i;
        if told && out.ends_with('n') && at > 0 && flat[at - 1] == 'ん' && say.starts_with(|s| vowel(s) || s == 'y') {
            out.push('’');
        }
        out += &say;
        i = at + 1;
    }
    out
}

fn doubled(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut letters = text.chars().peekable();
    while let Some(c) = letters.next() {
        if c != '~' {
            out.push(c);
            continue;
        }
        while letters.next_if_eq(&'~').is_some() {}
        let mut ahead = letters.clone();
        match (ahead.next(), ahead.next()) {
            (Some('c'), Some('h')) => out.push('t'),
            (Some(n), _) if "bcdfghjkmpqrstvwyz".contains(n) => out.push(n),
            _ => {}
        }
    }
    out
}

fn long(c: char) -> Option<&'static str> {
    Some(match c {
        'ā' => "aa",
        'ī' => "ii",
        'ū' => "uu",
        'ē' => "ee",
        'ō' => "ou",
        _ => return None,
    })
}

fn sounded(said: &str) -> String {
    let low = said.to_lowercase().replace("~tsu", "~");
    let mut out = String::with_capacity(low.len());
    for c in ComposingNormalizerBorrowed::new_nfc().normalize(&low).chars() {
        match long(c) {
            Some(two) => out += two,
            None => out.push(c),
        }
    }
    out
}

pub fn japanese(parts: &[(String, String)]) -> String {
    let (mut out, mut last, mut verb) = (String::new(), "", false);
    for (seen, said) in parts {
        if trim(seen).is_empty() {
            out = doubled(&out) + " ";
            last = "";
            continue;
        }
        let han = seen.contains(is_han);
        let tail = TAIL.split(' ').any(|t| t == seen);
        let say = if let Some(odd) = listed(ODD, seen) {
            odd.to_string()
        } else if han {
            if said.is_empty() || said.contains(is_han) {
                return String::new();
            }
            let say = if said.contains(is_kana) { spelled(said) } else { sounded(said) };
            match say.strip_suffix("tsu") {
                Some(short) if seen.ends_with(['っ', 'ッ']) => format!("{short}~"),
                _ => say,
            }
        } else {
            spelled(seen).chars().map(|c| MARKS.iter().find(|m| m.0 == c).map_or(c, |m| m.1)).collect()
        };
        let mark = !say.is_empty() && !say.contains(letter);
        let held = (seen == "だ" || seen == "で") && (!last.ends_with(['ん', 'い']) || last == "ん");
        let follows = tail && !last.is_empty() && (verb || !last.contains(is_han)) && !held && listed(ODD, last).is_none() && !ALONE.contains(last);
        let glue = out.is_empty() || out.ends_with([' ', '“', '(', '~']) || mark && !say.starts_with(['“', '(']) || follows;
        if !glue {
            out.push(' ');
        }
        out += &say;
        if mark {
            (last, verb) = ("", false);
        } else {
            verb = if han { seen.ends_with(|c| matches!(c, '\u{3041}'..='\u{3096}')) } else { verb && tail };
            last = seen;
        }
    }
    doubled(&out).split(space).filter(|w| !w.is_empty()).collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(parts: &[(&str, &str)]) -> String {
        japanese(&parts.iter().map(|(a, b)| (a.to_string(), b.to_string())).collect::<Vec<_>>())
    }

    #[test]
    fn korean_reads_the_way_it_sounds() {
        for (seen, said) in [("한국어", "hangugeo"), ("독립", "dongnip"), ("신라", "silla"), ("좋다", "jota"), ("같이", "gachi"), ("축하", "chuka"), ("설날", "seollal"), ("a 밤 b", "a bam b")] {
            assert_eq!(korean(seen), said, "{seen}");
        }
    }

    #[test]
    fn japanese_reads_the_way_it_sounds() {
        assert_eq!(line(&[("君", "kimi"), ("の", "no"), ("名前", "namae"), ("は", "wa")]), "kimi no namae wa");
        assert_eq!(line(&[("待っ", "ma~tsu"), ("て", "te"), ("、", "")]), "matte,");
        assert_eq!(line(&[("コーヒー", ""), ("が", ""), ("しゃっちょう", "")]), "koohii ga shatchou");
        assert_eq!(line(&[("謎", "")]), "");
        assert_eq!(spelled("しんや きんようび"), "shin’ya kin’youbi");
    }
}
