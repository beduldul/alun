use crate::latin::{is_han, is_hangul, is_kana, japanese, korean, neat};
use std::collections::HashMap;

type Word = (String, String);

pub async fn sounds(lines: Vec<String>) -> Option<HashMap<String, String>> {
    if !lines.iter().any(|l| l.contains(|c| is_hangul(c) || is_kana(c))) {
        return None;
    }
    tauri::async_runtime::spawn_blocking(move || latin(&lines, system::read)).await.unwrap_or_default()
}

fn latin(lines: &[String], cut: impl Fn(&[String]) -> Vec<Vec<Word>>) -> Option<HashMap<String, String>> {
    let mut out: HashMap<String, String> = lines.iter().filter(|l| l.contains(is_hangul)).map(|l| (l.clone(), neat(&korean(l)))).collect();
    if lines.iter().any(|l| l.contains(is_kana)) {
        let mut other: Vec<String> = lines.iter().filter(|l| !l.contains(is_hangul) && l.contains(|c| is_kana(c) || is_han(c))).cloned().collect();
        other.sort();
        other.dedup();
        other.truncate(400);
        let mut words = cut(&other).into_iter();
        for line in other {
            let parts = words.next().filter(|w| !w.is_empty()).unwrap_or_else(|| vec![(line.clone(), String::new())]);
            let say = japanese(&parts);
            if !say.is_empty() {
                out.insert(line, neat(&say));
            }
        }
    }
    (!out.is_empty()).then_some(out)
}

#[cfg(target_os = "macos")]
mod system {
    use super::Word;
    use objc2_foundation::NSString;
    use std::{ffi::c_void, ptr};

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct Range {
        at: isize,
        long: isize,
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    unsafe extern "C" {
        fn CFLocaleCreate(alloc: *const c_void, name: *const c_void) -> *const c_void;
        fn CFStringTokenizerCreate(alloc: *const c_void, text: *const c_void, range: Range, options: usize, locale: *const c_void) -> *const c_void;
        fn CFStringTokenizerSetString(tokenizer: *const c_void, text: *const c_void, range: Range);
        fn CFStringTokenizerAdvanceToNextToken(tokenizer: *const c_void) -> usize;
        fn CFStringTokenizerGetCurrentTokenRange(tokenizer: *const c_void) -> Range;
        fn CFStringTokenizerCopyCurrentTokenAttribute(tokenizer: *const c_void, attribute: usize) -> *const c_void;
        fn CFRelease(thing: *const c_void);
    }

    const WORD_BOUNDARY: usize = 4;
    const LATIN: usize = 1 << 16;

    fn bridge(text: &NSString) -> *const c_void {
        ptr::from_ref(text).cast()
    }

    pub fn read(lines: &[String]) -> Vec<Vec<Word>> {
        unsafe {
            let locale = CFLocaleCreate(ptr::null(), bridge(&NSString::from_str("ja")));
            let empty = NSString::from_str("");
            let tokenizer = CFStringTokenizerCreate(ptr::null(), bridge(&empty), Range { at: 0, long: 0 }, WORD_BOUNDARY, locale);
            let mut all = Vec::with_capacity(lines.len());
            for line in lines {
                let text = NSString::from_str(line);
                let units: Vec<u16> = line.encode_utf16().collect();
                if tokenizer.is_null() || units.is_empty() {
                    all.push(Vec::new());
                    continue;
                }
                CFStringTokenizerSetString(tokenizer, bridge(&text), Range { at: 0, long: units.len() as isize });
                let mut words = Vec::new();
                while CFStringTokenizerAdvanceToNextToken(tokenizer) != 0 {
                    let Range { at, long } = CFStringTokenizerGetCurrentTokenRange(tokenizer);
                    let Some(seen) = units.get(at as usize..(at + long) as usize) else { break };
                    let latin = CFStringTokenizerCopyCurrentTokenAttribute(tokenizer, LATIN);
                    let said = if latin.is_null() {
                        String::new()
                    } else {
                        let said = (*latin.cast::<NSString>()).to_string();
                        CFRelease(latin);
                        said
                    };
                    words.push((String::from_utf16_lossy(seen), said));
                }
                all.push(words);
            }
            for thing in [tokenizer, locale] {
                if !thing.is_null() {
                    CFRelease(thing);
                }
            }
            all
        }
    }
}

#[cfg(windows)]
mod system {
    use super::Word;
    use windows::{Globalization::JapanesePhoneticAnalyzer, Win32::System::WinRT::{RO_INIT_SINGLETHREADED, RoInitialize, RoUninitialize}, core::HSTRING};

    fn words(text: &str) -> windows::core::Result<Vec<Word>> {
        JapanesePhoneticAnalyzer::GetWords(&HSTRING::from(text))?
            .into_iter()
            .map(|w| Ok((w.DisplayText()?.to_string_lossy(), w.YomiText()?.to_string_lossy())))
            .collect()
    }

    fn line(text: &str) -> Vec<Word> {
        let letters: Vec<char> = text.chars().collect();
        letters.chunks(90).flat_map(|part| words(&part.iter().collect::<String>()).unwrap_or_default()).collect()
    }

    pub fn read(lines: &[String]) -> Vec<Vec<Word>> {
        std::thread::scope(|s| {
            s.spawn(|| unsafe {
                let ready = RoInitialize(RO_INIT_SINGLETHREADED).is_ok();
                let all = lines.iter().map(|l| line(l)).collect();
                if ready {
                    RoUninitialize();
                }
                all
            })
            .join()
            .unwrap_or_default()
        })
    }
}

#[cfg(not(any(target_os = "macos", windows)))]
mod system {
    pub fn read(_: &[String]) -> Vec<Vec<super::Word>> {
        Vec::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_line_gets_its_sound() {
        let lines = ["좋다", "plain", "君が", "君"].map(String::from);
        let cut = |l: &[String]| l.iter().map(|t| t.chars().map(|c| (c.to_string(), if c == '君' { "kimi".into() } else { String::new() })).collect()).collect();
        let all = latin(&lines, cut).unwrap();
        assert_eq!((all["좋다"].as_str(), all["君が"].as_str(), all["君"].as_str(), all.len()), ("Jota", "Kimi ga", "Kimi", 3));
        assert!(latin(&["plain".into()], |_| Vec::new()).is_none());
    }

    #[test]
    #[cfg(target_os = "macos")]
    fn japanese_words_come_with_their_sound() {
        let all = system::read(&["君の名前".into(), String::new(), "東京".into()]);
        let line: Vec<_> = all[0].iter().map(|(a, b)| (a.as_str(), b.as_str())).collect();
        assert_eq!(line, [("君", "kimi"), ("の", "no"), ("名前", "namae")]);
        assert!(all[1].is_empty());
        assert_eq!(all[2][0].1, "toukyou");
    }
}
