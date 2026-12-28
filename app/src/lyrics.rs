use crate::{names::{self, trim}, reading};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{collections::HashMap, sync::{Arc, Mutex, atomic::{AtomicBool, Ordering}}, time::Duration};
use tauri::State;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Word {
    text: String,
    t: f64,
    end: f64,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Line {
    t: f64,
    text: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    words: Vec<Word>,
}

#[derive(Debug, Default, Serialize)]
pub struct Sheet {
    state: &'static str,
    lines: Vec<Line>,
    shown: Vec<Row>,
    guess: bool,
    read: Option<HashMap<String, String>>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
struct Beat {
    text: String,
    s: f64,
    d: f64,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Row {
    t: f64,
    go: f64,
    end: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    sing: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    ws: Option<Vec<Beat>>,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    dots: bool,
}

#[derive(Debug, Deserialize)]
pub struct Song {
    title: String,
    artist: String,
    lead: String,
    #[serde(default)]
    album: Option<String>,
    sec: f64,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Found {
    track_name: Option<String>,
    artist_name: Option<String>,
    duration: Option<f64>,
    instrumental: Option<bool>,
    has_word_sync: Option<bool>,
    lyricsfile: Option<String>,
    synced_lyrics: Option<String>,
    plain_lyrics: Option<String>,
}

fn said(text: &Option<String>) -> Option<&str> {
    text.as_deref().filter(|t| !t.is_empty())
}

impl Found {
    fn off(&self, song: &Song) -> f64 {
        (self.duration.filter(|d| *d != 0.0).unwrap_or(song.sec) - song.sec).abs()
    }

    fn rank(&self, song: &Song) -> f64 {
        let off = self.off(song);
        let synced = said(&self.synced_lyrics).is_some();
        if self.has_word_sync == Some(true) && said(&self.lyricsfile).is_some() && off <= 2.5 {
            off * 0.01
        } else if synced && off <= 3.0 {
            1.0 + off
        } else if self.instrumental == Some(true) && off <= 3.0 {
            SILENT
        } else if synced && off <= 45.0 {
            10.0 + off * 0.1
        } else if said(&self.plain_lyrics).is_some() {
            20.0 + off * 0.1
        } else if synced {
            40.0 + off * 0.1
        } else {
            NOTHING
        }
    }
}

const SILENT: f64 = 9.0;
const NOTHING: f64 = 99.0;

fn number(text: &str) -> Option<f64> {
    match trim(text) {
        "" => Some(0.0),
        t => t.parse().ok().filter(|v: &f64| v.is_finite()),
    }
}

fn digits(text: &str) -> usize {
    text.bytes().take_while(u8::is_ascii_digit).count()
}

fn stamp(inside: &str) -> Option<f64> {
    let (minutes, seconds) = inside.split_once(':')?;
    let whole = digits(seconds);
    let part = seconds[whole..].strip_prefix('.');
    let fits = !minutes.is_empty() && digits(minutes) == minutes.len() && whole > 0;
    if !fits || part.map_or(whole < seconds.len(), |p| p.is_empty() || digits(p) < p.len()) {
        return None;
    }
    Some(minutes.parse::<f64>().ok()? * 60.0 + seconds.parse::<f64>().ok()?)
}

fn without_words(text: &str) -> String {
    let (mut out, mut rest) = (String::with_capacity(text.len()), text);
    while let Some(at) = rest.find('<') {
        let inside = &rest[at + 1..];
        let minutes = digits(inside);
        let seconds = inside[minutes..].strip_prefix(':').map(|s| (s, s.find(|c: char| !c.is_ascii_digit() && c != '.').unwrap_or(s.len())));
        match seconds {
            Some((s, long)) if minutes > 0 && long > 0 && s[long..].starts_with('>') => {
                out += &rest[..at];
                rest = &s[long + 1..];
            }
            _ => {
                out += &rest[..=at];
                rest = inside;
            }
        }
    }
    out + rest
}

fn timed(sheet: &str) -> Vec<Line> {
    let mut lines = Vec::new();
    for row in sheet.split('\n') {
        let (mut times, mut text, mut rest) = (Vec::new(), String::new(), row);
        while let Some(at) = rest.find('[') {
            let Some(long) = rest[at..].find(']') else { break };
            let inside = &rest[at + 1..at + long];
            times.extend(stamp(&inside[inside.rfind('[').map_or(0, |i| i + 1)..]));
            text += &rest[..at];
            rest = &rest[at + long + 1..];
        }
        text += rest;
        let text = without_words(&text);
        lines.extend(times.into_iter().map(|t| Line { t, text: trim(&text).into(), words: Vec::new() }));
    }
    lines.sort_by(|a, b| a.t.total_cmp(&b.t));
    lines
}

fn inner(text: &str) -> &str {
    let mut letters = text.chars();
    letters.next();
    letters.next_back();
    letters.as_str()
}

fn bare(value: &str) -> String {
    let value = trim(value);
    if value.starts_with('\'') {
        return inner(value).replace("''", "'");
    }
    if value.starts_with('"') {
        return serde_json::from_str(value).unwrap_or_else(|_| inner(value).into());
    }
    value.into()
}

#[derive(Default)]
struct Part {
    text: String,
    t: Option<f64>,
    end: Option<f64>,
}

fn row(text: &str) -> Option<(usize, bool, &str, &str)> {
    let rest = text.trim_start_matches(' ');
    let (dash, body) = rest.strip_prefix("- ").map_or((false, rest), |b| (true, b));
    let (key, value) = body.split_once(':')?;
    let fits = ["text", "start_ms", "end_ms"].contains(&key) && !value.contains(['\r', '\u{2028}', '\u{2029}']);
    fits.then(|| (text.len() - rest.len(), dash, key, value.strip_prefix(' ').unwrap_or(value)))
}

fn joined(text: &str) -> bool {
    text.chars().any(|c| matches!(c, '\u{3000}'..='\u{9fff}' | '\u{ac00}'..='\u{d7ff}'))
}

fn worded(sheet: &str) -> Vec<Line> {
    let mut all: Vec<(Part, Vec<Part>)> = Vec::new();
    let mut on = false;
    for text in sheet.split('\n') {
        if text.starts_with(|c: char| c.is_ascii_lowercase()) {
            on = text.starts_with("lines:");
            continue;
        }
        let Some((pad, dash, key, value)) = row(text).filter(|_| on) else { continue };
        if dash {
            let part = Part { text: bare(value), ..Part::default() };
            match all.last_mut() {
                Some((_, words)) if pad > 0 => words.push(part),
                None if pad > 0 => {}
                _ => all.push((Part { text: trim(&part.text).into(), ..part }, Vec::new())),
            }
        } else if key != "text" {
            let at = all.last_mut().and_then(|(line, words)| if pad > 2 { words.last_mut() } else { Some(line) });
            if let Some(at) = at {
                let time = number(value).map(|v| v / 1000.0);
                *(if key == "start_ms" { &mut at.t } else { &mut at.end }) = time;
            }
        }
    }
    let mut lines: Vec<Line> = all.into_iter().filter_map(|(line, parts)| Some(Line { t: line.t.filter(|t| *t >= 0.0)?, words: sung(parts, line.end), text: line.text })).collect();
    lines.sort_by(|a, b| a.t.total_cmp(&b.t));
    lines
}

fn sung(parts: Vec<Part>, over: Option<f64>) -> Vec<Word> {
    let mut words: Vec<Word> = Vec::new();
    let mut ends: Vec<Option<f64>> = Vec::new();
    let mut glue = false;
    for part in parts {
        let text = trim(&part.text);
        let Some(t) = part.t.filter(|t| !text.is_empty() && *t >= words.last().map_or(0.0, |w| w.t)) else {
            glue = false;
            continue;
        };
        if let Some(end) = ends.last_mut() {
            *end = Some(end.map_or(t, |e| e.min(t)));
        }
        match words.last_mut() {
            Some(last) if glue && !part.text.starts_with(names::space) && !joined(text) => {
                last.text += text;
                *ends.last_mut().unwrap() = part.end;
            }
            _ => {
                words.push(Word { text: text.into(), t, end: 0.0 });
                ends.push(part.end);
            }
        }
        glue = !part.text.ends_with(names::space);
    }
    if let (Some(last), Some(end)) = (words.last(), ends.last_mut()) {
        *end = Some((last.t + 0.2).max(over.unwrap_or(last.t + 0.5)));
    }
    words.iter_mut().zip(ends).for_each(|(w, end)| w.end = end.unwrap_or(w.t));
    words
}

fn heading(text: &str) -> bool {
    let closed = text.starts_with(['[', '(']) && text.ends_with([']', ')']) && !inner(text).contains([']', ')']) && text.len() > 1;
    let low = text.to_lowercase();
    closed && ["verse", "chorus", "bridge", "intro", "outro", "hook", "refrain"].iter().any(|w| low.contains(w))
}

fn paced(sheet: &str, sec: f64) -> Vec<Line> {
    let mut rows = Vec::new();
    let (mut gap, mut sum) = (false, 0.0);
    for text in sheet.split('\n').map(trim) {
        if text.is_empty() || heading(text) {
            gap = !rows.is_empty();
            continue;
        }
        let (lead, long) = (if gap { 80.0 } else { 0.0 }, 30.0 + (text.encode_utf16().count() as f64).min(60.0));
        gap = false;
        sum += lead + long;
        rows.push((text, lead, long));
    }
    let mut at = (sec * 0.07).min(24.0);
    let pace = ((sec - (sec * 0.08).min(14.0) - at) / sum).min(0.3);
    rows.into_iter()
        .map(|(text, lead, long)| {
            let t = at + lead * pace;
            at = t + long * pace;
            Line { t, text: text.into(), words: Vec::new() }
        })
        .collect()
}

fn long(text: &str) -> f64 {
    text.encode_utf16().count() as f64
}

fn spread(text: &str, sing: f64) -> Vec<Beat> {
    let mut words = vec![String::new()];
    let mut blank = false;
    for c in text.chars() {
        if !names::space(c) {
            words.last_mut().unwrap().push(c);
        } else if !blank {
            words.push(String::new());
        }
        blank = names::space(c);
    }
    let all: f64 = words.iter().map(|w| long(w) + 1.5).sum();
    let mut at = 0.0;
    words.into_iter().map(|text| {
        let d = (long(&text) + 1.5) / all * sing;
        let beat = Beat { text, s: at, d: d.max(0.18) };
        at += d;
        beat
    }).collect()
}

fn shape(lines: &[Line], guess: bool, sec: f64) -> Vec<Row> {
    let raw: Vec<&Line> = lines.iter().enumerate().filter(|(i, l)| !l.text.is_empty() || *i == 0 || !lines[i - 1].text.is_empty()).map(|(_, l)| l).collect();
    let dots = |t: f64, end: f64| Row { t, go: t, end, dots: true, ..Row::default() };
    let mut out: Vec<Row> = Vec::new();
    for (i, l) in raw.iter().enumerate() {
        let end = raw.get(i + 1).map_or(sec, |n| n.t);
        let gap = (end - l.t).max(0.1);
        if guess {
            out.push(Row { t: l.t, go: l.t, end, text: Some(l.text.clone()), ..Row::default() });
            continue;
        }
        if l.text.is_empty() {
            if gap > 3.5 {
                out.push(dots(l.t, end));
            }
            continue;
        }
        if out.is_empty() && l.t > 4.0 {
            out.push(dots(0.0, l.t));
        }
        let sing = l.words.last().map_or((gap * 0.94).min(0.7 + long(&l.text) * 0.105), |w| w.end - l.t);
        let free = out.last().map_or(0.0, |r| l.t - r.sing.map_or(0.0, |s| r.t + s));
        let ws = if l.words.is_empty() { spread(&l.text, sing) } else { l.words.iter().map(|w| Beat { text: w.text.clone(), s: w.t - l.t, d: (w.end - w.t).max(0.12) }).collect() };
        let over = l.t + sing + 0.6;
        let rest = gap - sing > 7.0;
        out.push(Row { t: l.t, go: l.t - free.max(0.06).min(0.26), end: if rest { over } else { end }, sing: Some(sing), text: Some(l.text.clone()), ws: Some(ws), dots: false });
        if rest {
            out.push(dots(over, end));
        }
    }
    out
}

fn retime(base: &[Line], taps: &[(usize, f64)], sec: f64) -> Vec<Line> {
    let mut lines = base.to_vec();
    let (Some(&(first, from)), Some(&(last, to))) = (taps.first(), taps.last()) else { return lines };
    if taps.iter().any(|(i, _)| *i >= base.len()) {
        return lines;
    }
    let b = |i: usize| base[i].t;
    let (room, need) = ((sec - 3.0 - to).max(2.0), b(base.len() - 1) - b(last));
    let k = if need > room { room / need } else { 1.0 };
    for (i, l) in lines.iter_mut().enumerate() {
        l.t = if i <= first {
            if b(first) == 0.0 { from } else { (from - (b(first) - b(i))).max(from * b(i) / b(first) * 0.5) }.max(0.0)
        } else if i >= last {
            to + (b(i) - b(last)) * k
        } else {
            let n = taps.iter().position(|x| x.0 > i).unwrap_or(taps.len() - 1);
            let ((ia, ta), (ib, tb)) = (taps[n - 1], taps[n]);
            let wide = b(ib) - b(ia);
            ta + (tb - ta) * (b(i) - b(ia)) / if wide == 0.0 { 1.0 } else { wide }
        };
    }
    lines
}

pub struct Lyrics {
    http: reqwest::Client,
    api: String,
    jobs: Mutex<HashMap<u32, Arc<AtomicBool>>>,
}

impl Lyrics {
    pub fn new(api: String) -> Self {
        let http = reqwest::Client::builder().timeout(Duration::from_secs(15)).pool_idle_timeout(Duration::from_secs(20)).build().expect("HTTP client");
        Self { http, api, jobs: Mutex::default() }
    }

    async fn ask(&self, path: &str, query: &[(&str, &str)], stop: &AtomicBool) -> Result<Vec<Found>, String> {
        for turn in 0.. {
            if stop.load(Ordering::Relaxed) {
                break;
            }
            let reply = self.http.get(format!("{}/{path}", self.api)).query(query).send().await.map_err(|_| "offline")?;
            let status = reply.status();
            if status.is_success() {
                let list = match reply.json().await.map_err(|_| "unreadable")? {
                    Value::Array(list) => list,
                    one => vec![one],
                };
                return Ok(list.into_iter().filter_map(|v| serde_json::from_value(v).ok()).collect());
            }
            if status == 404 {
                return Ok(Vec::new());
            }
            if turn > 4 || status != 429 && status.as_u16() < 500 {
                return Err(status.to_string());
            }
            let wait = reply.headers().get("retry-after").and_then(|v| v.to_str().ok()?.parse().ok()).filter(|s: &f64| *s > 0.0).unwrap_or(1.0);
            tokio::time::sleep(Duration::from_secs_f64(wait.min(60.0) + turn as f64 * 0.7)).await;
        }
        Err("skipped".into())
    }

    async fn find(&self, song: &Song, stop: &AtomicBool) -> Result<Sheet, String> {
        let name = names::name(&song.title);
        let short = names::unbracket(name);
        let core = if trim(&short).is_empty() { name } else { trim(&short) };
        let key = names::plain(core);
        let singers: Vec<String> = song.artist.split(", ").map(names::plain).filter(|a| !a.is_empty()).collect();
        let near = |f: &Found| {
            let title = names::plain(f.track_name.as_deref().unwrap_or_default());
            let by = names::plain(f.artist_name.as_deref().unwrap_or_default()) + &title;
            singers.iter().any(|a| by.contains(a.as_str())) && (title.contains(&key) || !title.is_empty() && key.contains(&title))
        };
        let best = |found: &mut Vec<Found>| {
            found.sort_by(|a, b| a.rank(song).total_cmp(&b.rank(song)));
            found.first().map_or(NOTHING, |f| f.rank(song))
        };
        let length = song.sec.round().to_string();
        let mut found = self.ask("get", &[("track_name", &song.title), ("artist_name", &song.lead), ("album_name", song.album.as_deref().unwrap_or_default()), ("duration", &length)], stop).await?;
        if found.first().is_none_or(|f| f.has_word_sync != Some(true)) {
            found.extend(self.ask("search", &[("track_name", core), ("artist_name", &song.lead)], stop).await?);
        }
        if best(&mut found) > 5.0 {
            found.extend(self.ask("search", &[("q", &format!("{core} {}", song.lead))], stop).await?.into_iter().filter(near));
        }
        let rank = best(&mut found);
        Ok(found.first().map_or_else(|| none("none"), |f| pick(f, rank, song)))
    }
}

fn none(state: &'static str) -> Sheet {
    Sheet { state, ..Sheet::default() }
}

fn pick(found: &Found, rank: f64, song: &Song) -> Sheet {
    let synced = said(&found.synced_lyrics);
    if rank == NOTHING {
        return none("none");
    }
    if rank == SILENT {
        return none("instrumental");
    }
    if rank < 1.0 {
        let lines = worded(found.lyricsfile.as_deref().unwrap_or_default());
        if !lines.is_empty() {
            return Sheet { state: "synced", lines, ..Sheet::default() };
        }
    }
    if let Some(text) = synced.filter(|_| found.off(song) <= 3.0) {
        return Sheet { state: "synced", lines: timed(text), ..Sheet::default() };
    }
    let lines = match synced {
        Some(text) => timed(text).into_iter().filter(|l| !l.text.is_empty()).collect(),
        None => paced(found.plain_lyrics.as_deref().unwrap_or_default(), song.sec),
    };
    if lines.is_empty() { none("none") } else { Sheet { state: "synced", lines, guess: true, ..Sheet::default() } }
}

#[tauri::command]
pub async fn lyrics(song: Song, job: u32, all: State<'_, Lyrics>) -> Result<Sheet, String> {
    let stop = all.jobs.lock().unwrap().entry(job).or_default().clone();
    let found = all.find(&song, &stop).await;
    all.jobs.lock().unwrap().remove(&job);
    let mut sheet = found?;
    sheet.shown = shape(&sheet.lines, sheet.guess, song.sec);
    sheet.read = reading::sounds(sheet.lines.iter().map(|l| l.text.clone()).collect()).await;
    Ok(sheet)
}

#[tauri::command]
pub async fn lyrics_lines(base: Vec<Line>, taps: Vec<(usize, f64)>, sec: f64) -> Vec<Row> {
    shape(&retime(&base, &taps, sec), true, sec)
}

#[tauri::command]
pub fn lyrics_drop(job: u32, all: State<'_, Lyrics>) {
    if let Some(stop) = all.jobs.lock().unwrap().get(&job) {
        stop.store(true, Ordering::Relaxed);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use wiremock::{Mock, MockServer, ResponseTemplate, matchers::*};

    fn song() -> Song {
        Song { title: "Kota (feat. Lune)".into(), artist: "Oru, Lune".into(), lead: "Oru".into(), album: Some("One".into()), sec: 200.0 }
    }

    async fn answer(server: &MockServer, route: &str, body: Value) {
        Mock::given(path(route)).respond_with(ResponseTemplate::new(200).set_body_json(body)).mount(server).await;
    }

    async fn found(server: &MockServer) -> Sheet {
        Lyrics::new(server.uri()).find(&song(), &AtomicBool::default()).await.unwrap()
    }

    #[test]
    fn timed_lines_are_read_in_order() {
        let lines = timed("[ar:Oru]\n[00:12.50][01:02] <00:12.5>Again <00:13.1>and\n[00:05] First\r\nno time\n[00:20.]");
        assert_eq!(lines.iter().map(|l| (l.t, l.text.as_str())).collect::<Vec<_>>(), [(5.0, "First"), (12.5, "Again and"), (62.0, "Again and")]);
    }

    #[test]
    fn word_times_are_joined_and_closed() {
        let sheet = "version: 1\nlines:\n- text: 'It''s day'\n  start_ms: 1000\n  end_ms: 2400\n  words:\n    - text: \"It\"\n      start_ms: 1000\n    - text: \"'s \"\n      start_ms: 1200\n    - text: day\n      start_ms: 1500\n      end_ms: 1600\ntail:\n- text: no\n";
        let words = [("It's", 1.0, 1.5), ("day", 1.5, 2.4)].map(|(text, t, end)| Word { text: text.into(), t, end }).to_vec();
        assert_eq!(worded(sheet), [Line { t: 1.0, text: "It's day".into(), words }]);
    }

    #[test]
    fn plain_words_are_spread_over_the_song() {
        let lines = paced("[Verse 1]\nOne line\n\nAnother line\n[Chorus]\n(Oh)", 200.0);
        assert_eq!(lines.iter().map(|l| l.text.as_str()).collect::<Vec<_>>(), ["One line", "Another line", "(Oh)"]);
        assert!((lines[0].t - 14.0).abs() < 1e-9 && lines.windows(2).all(|w| w[0].t < w[1].t) && lines[2].t < 200.0);
    }

    fn line(t: f64, text: &str) -> Line {
        Line { t, text: text.into(), words: Vec::new() }
    }

    #[test]
    fn long_silences_become_dots() {
        let rows = shape(&[line(6.0, "one two"), line(9.0, "three"), line(30.0, ""), line(30.5, ""), line(40.0, "end")], false, 60.0);
        let kinds: Vec<Option<&str>> = rows.iter().map(|r| r.text.as_deref()).collect();
        assert_eq!(kinds, [None, Some("one two"), Some("three"), None, None, Some("end"), None]);
        assert_eq!((rows[0].t, rows[0].end, rows[1].go), (0.0, 6.0, 5.74));
        let beats = rows[1].ws.as_ref().unwrap();
        assert!(beats.len() == 2 && beats[0].text == "one" && beats[1].s > 0.0 && beats[1].d > 0.18);
    }

    #[test]
    fn lining_up_moves_the_lines_between() {
        let base: Vec<Line> = (0..5).map(|i| line(f64::from(i) * 10.0, "la")).collect();
        let times = |taps: &[(usize, f64)], sec| retime(&base, taps, sec).iter().map(|l| l.t).collect::<Vec<_>>();
        assert_eq!(times(&[], 60.0), [0.0, 10.0, 20.0, 30.0, 40.0]);
        assert_eq!(times(&[(1, 14.0), (3, 24.0)], 60.0), [4.0, 14.0, 19.0, 24.0, 34.0]);
        assert_eq!(times(&[(3, 30.0)], 38.0)[4], 35.0);
        assert_eq!(times(&[(9, 1.0)], 60.0)[4], 40.0);
    }

    #[tokio::test]
    async fn the_closest_timed_sheet_wins() {
        let server = MockServer::start().await;
        answer(&server, "/get", json!({ "trackName": "Kota", "artistName": "Oru", "duration": 200, "plainLyrics": "far" })).await;
        answer(&server, "/search", json!([{ "trackName": "Kota", "artistName": "Oru", "duration": 202, "syncedLyrics": "[00:01]near" }, { "trackName": 4 }])).await;
        let sheet = found(&server).await;
        assert_eq!((sheet.state, sheet.guess, sheet.lines[0].text.as_str()), ("synced", false, "near"));
    }

    #[tokio::test]
    async fn an_empty_sheet_is_no_lyrics_and_a_busy_shelf_is_asked_again() {
        let server = MockServer::start().await;
        Mock::given(path("/get")).respond_with(ResponseTemplate::new(429).insert_header("retry-after", "0.01")).up_to_n_times(1).mount(&server).await;
        answer(&server, "/get", json!({ "trackName": "Kota", "artistName": "Oru", "duration": 200, "hasWordSync": true, "lyricsfile": "lines:\n" })).await;
        answer(&server, "/search", json!([])).await;
        assert_eq!(found(&server).await.state, "none");
    }

    #[tokio::test]
    async fn a_skipped_song_is_not_looked_up() {
        let server = MockServer::start().await;
        let shelf = Lyrics::new(server.uri());
        assert_eq!(shelf.find(&song(), &AtomicBool::new(true)).await.unwrap_err(), "skipped");
        assert!(server.received_requests().await.unwrap().is_empty());
    }
}
