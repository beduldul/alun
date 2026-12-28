use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{sync::Mutex, time::Duration};
use tauri::{AppHandle, Emitter, Manager, State, ipc::Response};

const INVITE: u8 = 1;
const ANSWER: u8 = 2;
const DIGITS: &[u8; 62] = b"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ID: usize = 22;
const MOST: usize = 50;
const LETTERS: usize = 40;
const LONGEST: usize = 3000;
const PHOTOS: &str = "https://i.scdn.co/image/";
const HEAVIEST: usize = 6 << 20;
const DOOR: &str = "alun://blend/";

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Parcel {
    who: String,
    name: String,
    face: String,
    ids: Vec<String>,
    answer: Option<Answer>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Answer {
    to: String,
    key: String,
    a: String,
    b: String,
    #[serde(rename = "match")]
    close: u8,
    both: u8,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Sealed {
    code: String,
    key: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Opened {
    #[serde(flatten)]
    parcel: Parcel,
    key: String,
    mine: bool,
    yours: bool,
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn unhex<const N: usize>(text: &str) -> Option<[u8; N]> {
    let mut out = [0; N];
    if text.len() != N * 2 || !text.is_ascii() {
        return None;
    }
    for (i, b) in out.iter_mut().enumerate() {
        *b = u8::from_str_radix(&text[i * 2..i * 2 + 2], 16).ok()?;
    }
    Some(out)
}

fn sign(own: &str) -> [u8; 6] {
    let all = Sha256::digest(format!("alun blend {own}"));
    std::array::from_fn(|i| all[i])
}

fn mark(bytes: &[u8]) -> [u8; 3] {
    let all = Sha256::digest(bytes);
    std::array::from_fn(|i| all[i])
}

fn small(id: &str) -> Option<[u8; 16]> {
    let digit = |b: u8| DIGITS.iter().position(|d| *d == b).map(|v| v as u128);
    let whole = |sum: u128, b: u8| sum.checked_mul(62)?.checked_add(digit(b)?);
    (id.len() == ID).then(|| id.bytes().try_fold(0, whole)).flatten().map(u128::to_be_bytes)
}

fn full(bytes: [u8; 16]) -> String {
    let mut rest = u128::from_be_bytes(bytes);
    let mut out = [b'0'; ID];
    for slot in out.iter_mut().rev() {
        *slot = DIGITS[(rest % 62) as usize];
        rest /= 62;
    }
    out.iter().map(|b| *b as char).collect()
}

fn clean(name: &str) -> String {
    let hidden = |c: &char| c.is_control() || matches!(c, '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{2069}' | '\u{feff}');
    let seen: String = name.chars().filter(|c| !hidden(c)).collect();
    let short: String = seen.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(LETTERS).collect();
    if short.is_empty() { "A friend".into() } else { short }
}

fn say(out: &mut Vec<u8>, name: &str) {
    let name = clean(name);
    out.push(name.len() as u8);
    out.extend(name.bytes());
}

fn pack(own: &str, parcel: &Parcel) -> Option<Sealed> {
    let mut out = vec![if parcel.answer.is_some() { ANSWER } else { INVITE }];
    out.extend(sign(own));
    say(&mut out, &parcel.name);
    match parcel.face.strip_prefix(PHOTOS).and_then(unhex::<20>) {
        Some(face) => {
            out.push(1);
            out.extend(face);
        }
        None => out.push(0),
    }
    if let Some(a) = &parcel.answer {
        out.extend(unhex::<6>(&a.to)?);
        out.extend(unhex::<3>(&a.key)?);
        say(&mut out, &a.a);
        say(&mut out, &a.b);
        out.extend([a.close, a.both]);
    }
    out.push(parcel.ids.len().min(MOST) as u8);
    for id in parcel.ids.iter().take(MOST) {
        out.extend(small(id)?);
    }
    let key = mark(&out);
    out.extend(key);
    Some(Sealed { code: URL_SAFE_NO_PAD.encode(&out), key: hex(&key) })
}

struct Reader<'a>(&'a [u8]);

impl Reader<'_> {
    fn take<const N: usize>(&mut self) -> Option<[u8; N]> {
        let (head, rest) = self.0.split_first_chunk::<N>()?;
        self.0 = rest;
        Some(*head)
    }

    fn one(&mut self) -> Option<u8> {
        self.take::<1>().map(|[b]| b)
    }

    fn name(&mut self) -> Option<String> {
        let long = self.one()? as usize;
        let (head, rest) = self.0.split_at_checked(long)?;
        self.0 = rest;
        std::str::from_utf8(head).ok().map(clean)
    }
}

fn unpack(own: &str, code: &str) -> Option<Opened> {
    if code.len() > LONGEST {
        return None;
    }
    let all = URL_SAFE_NO_PAD.decode(code).ok()?;
    let (body, key) = all.split_last_chunk::<3>()?;
    if mark(body) != *key {
        return None;
    }
    let mut r = Reader(body);
    let kind = r.one()?;
    let who = r.take::<6>()?;
    let name = r.name()?;
    let face = match r.one()? {
        0 => String::new(),
        1 => format!("{PHOTOS}{}", hex(&r.take::<20>()?)),
        _ => return None,
    };
    let answer = match kind {
        INVITE => None,
        ANSWER => Some(Answer { to: hex(&r.take::<6>()?), key: hex(&r.take::<3>()?), a: r.name()?, b: r.name()?, close: r.one()?.min(100), both: r.one()?.min(MOST as u8) }),
        _ => return None,
    };
    let count = r.one()? as usize;
    let ids = (0..count).map(|_| r.take::<16>().map(full)).collect::<Option<Vec<_>>>()?;
    if !r.0.is_empty() || ids.is_empty() || count > MOST || ids.iter().any(|id| small(id).is_none()) {
        return None;
    }
    let me = sign(own);
    let yours = answer.as_ref().is_none_or(|a| a.to == hex(&me));
    Some(Opened { parcel: Parcel { who: hex(&who), name, face, ids, answer }, key: hex(key), mine: who == me, yours })
}

#[tauri::command]
pub async fn seal(own: String, parcel: Parcel) -> Result<Sealed, String> {
    pack(&own, &parcel).ok_or_else(|| "These songs don’t fit in a link.".into())
}

#[tauri::command]
pub async fn unseal(own: String, code: String) -> Option<Opened> {
    unpack(&own, &code)
}

#[derive(Default)]
pub struct Door(Mutex<Option<String>>);

fn code_of(link: &str) -> Option<&str> {
    let code = link.strip_prefix(DOOR)?.trim_end_matches('/');
    let plain = |b: u8| b.is_ascii_alphanumeric() || b == b'-' || b == b'_';
    (!code.is_empty() && code.len() <= LONGEST && code.bytes().all(plain)).then_some(code)
}

pub fn keep<S: AsRef<str>>(app: &AppHandle, links: impl IntoIterator<Item = S>) -> bool {
    let code = links.into_iter().find_map(|l| code_of(l.as_ref()).map(str::to_owned));
    let came = code.is_some();
    if came {
        *app.state::<Door>().0.lock().unwrap() = code;
    }
    came
}

pub fn knock<S: AsRef<str>>(app: &AppHandle, links: impl IntoIterator<Item = S>) {
    if keep(app, links) {
        let _ = app.emit_to("main", "blend-link", ());
    }
}

#[tauri::command]
pub async fn handed(door: State<'_, Door>) -> Result<Option<String>, ()> {
    Ok(door.0.lock().unwrap().take())
}

fn portrait(src: &str) -> bool {
    let Ok(at) = url::Url::parse(src) else { return false };
    let host = at.host_str().unwrap_or_default();
    let known = [".scdn.co", ".spotifycdn.com", ".fbsbx.com", ".fbcdn.net"].iter().any(|end| host.ends_with(end));
    at.scheme() == "https" && known || cfg!(debug_assertions) && host == "127.0.0.1"
}

#[tauri::command]
pub async fn face(src: String) -> Result<Response, String> {
    let lost = |_| "The photo didn’t load.".to_string();
    if !portrait(&src) {
        return Err(lost(()));
    }
    let eye = reqwest::Client::builder().timeout(Duration::from_secs(8)).build().map_err(|_| lost(()))?;
    let mut reply = eye.get(src).send().await.and_then(reqwest::Response::error_for_status).map_err(|_| lost(()))?;
    let mut all = Vec::new();
    while let Some(part) = reply.chunk().await.map_err(|_| lost(()))? {
        all.extend_from_slice(&part);
        if all.len() > HEAVIEST {
            return Err(lost(()));
        }
    }
    Ok(Response::new(all))
}

#[cfg(test)]
mod tests {
    use super::*;

    const FACE: &str = "https://i.scdn.co/image/ab6775700000ee85a1b2c3d4e5f60718293a4b5c";

    fn songs(n: usize) -> Vec<String> {
        (0..n).map(|i| full((u128::MAX / 97 * (i as u128 + 1)).to_be_bytes())).collect()
    }

    fn invite(name: &str, n: usize) -> Parcel {
        Parcel { name: name.into(), face: FACE.into(), ids: songs(n), ..Default::default() }
    }

    #[test]
    fn song_names_survive_being_made_small() {
        for id in ["4uLU6hMCjMI75M1A2tKUQC", "0000000000000000000000", "7ouMYWpwJ422jRcDASZB7P"] {
            assert_eq!(full(small(id).unwrap()), id);
        }
        for id in ["", "t5", "4uLU6hMCjMI75M1A2tKUQ!", "ZZZZZZZZZZZZZZZZZZZZZZ", "4uLU6hMCjMI75M1A2tKUQCC"] {
            assert_eq!(small(id), None, "{id}");
        }
    }

    #[test]
    fn an_invite_arrives_as_it_was_sent() {
        let sent = pack("ana", &invite("Ana 한국 🎧", 50)).unwrap();
        let got = unpack("budi", &sent.code).unwrap();
        assert_eq!((got.parcel.name.as_str(), got.parcel.face.as_str(), got.parcel.ids.clone()), ("Ana 한국 🎧", FACE, songs(50)));
        assert_eq!((got.mine, got.yours, got.key == sent.key, got.parcel.answer.is_none()), (false, true, true, true));
        assert!(unpack("ana", &sent.code).unwrap().mine);
        assert!(sent.code.len() < 1300, "{}", sent.code.len());
    }

    #[test]
    fn an_answer_knows_who_it_is_for() {
        let first = pack("ana", &invite("Ana", 50)).unwrap();
        let from = unpack("budi", &first.code).unwrap();
        let answer = Answer { to: from.parcel.who, key: from.key, a: "Ana".into(), b: "Budi".into(), close: 84, both: 12 };
        let sent = pack("budi", &Parcel { answer: Some(answer.clone()), ..invite("Budi", 50) }).unwrap();
        let got = unpack("ana", &sent.code).unwrap();
        assert_eq!((got.parcel.answer, got.yours, got.mine), (Some(answer), true, false));
        assert!(!unpack("cici", &sent.code).unwrap().yours);
        assert!(sent.code.len() < 1500, "{}", sent.code.len());
    }

    #[test]
    fn a_broken_link_is_noticed() {
        let code = pack("ana", &invite("Ana", 20)).unwrap().code;
        for n in 0..code.len() {
            assert_eq!(unpack("budi", &code[..n]), None, "{n}");
        }
        for at in 0..code.len() - 1 {
            let mut other = code.clone().into_bytes();
            other[at] = if other[at] == b'A' { b'B' } else { b'A' };
            assert_eq!(unpack("budi", std::str::from_utf8(&other).unwrap()), None, "{at}");
        }
        assert_eq!(unpack("budi", ""), None);
        assert_eq!(unpack("budi", &"A".repeat(LONGEST + 1)), None);
        assert_eq!(unpack("budi", "né"), None);
    }

    #[test]
    fn names_are_tidied() {
        assert_eq!(clean("  Ana\n\t Putri \u{202e}\u{200b}"), "Ana Putri");
        assert_eq!(clean("\u{202e} \n"), "A friend");
        assert_eq!(clean(&"🎧".repeat(90)).chars().count(), LETTERS);
    }

    #[test]
    fn other_photos_stay_home() {
        for face in ["", "https://scontent.fbcdn.net/x.jpg", "https://i.scdn.co/image/zz", "https://i.scdn.co/image/ab6775700000ee85"] {
            let sent = pack("ana", &Parcel { face: face.into(), ..invite("Ana", 5) }).unwrap();
            assert_eq!(unpack("budi", &sent.code).unwrap().parcel.face, "");
        }
    }

    #[test]
    fn photos_come_only_from_known_places() {
        for src in [FACE, "https://scontent-cgk1-1.xx.fbcdn.net/v/t1.jpg?x=1", "https://platform-lookaside.fbsbx.com/platform/profilepic/?id=1"] {
            assert!(portrait(src), "{src}");
        }
        for src in ["", "https://example.com/a.jpg", "http://i.scdn.co/a", "https://scdn.co.evil.com/a", "https://evilscdn.co/a", "file:///etc/hosts", "https://i.scdn.co@evil.com/a"] {
            assert!(!portrait(src), "{src}");
        }
    }

    #[test]
    fn only_blend_links_open_the_door() {
        assert_eq!(code_of("alun://blend/AQx-_9"), Some("AQx-_9"));
        assert_eq!(code_of("alun://blend/AQx-_9/"), Some("AQx-_9"));
        for link in ["", "alun://blend/", "alun://other/AQ", "https://blend/AQ", "alun://blend/A Q", "alun://blend/A<b>", "--flag"] {
            assert_eq!(code_of(link), None, "{link}");
        }
        assert_eq!(code_of(&format!("{DOOR}{}", "A".repeat(LONGEST + 1))), None);
    }
}
