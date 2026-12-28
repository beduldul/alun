use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use indexmap::IndexMap;
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::{Map, Value, json};
use std::{collections::BTreeMap, fs, path::{Path, PathBuf}, sync::{Arc, Mutex}, time::Duration};
use tauri::State;

fn sure<'a, D: Deserializer<'a>>(d: D) -> Result<f64, D::Error> {
    Ok(Option::deserialize(d)?.unwrap_or_default())
}

fn all_sure<'a, D: Deserializer<'a>>(d: D) -> Result<Vec<f64>, D::Error> {
    Ok(Vec::<Option<f64>>::deserialize(d)?.into_iter().map(Option::unwrap_or_default).collect())
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
struct Day {
    #[serde(default, deserialize_with = "sure")]
    s: f64,
    #[serde(default, deserialize_with = "all_sure")]
    h: Vec<f64>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
struct Plays(#[serde(deserialize_with = "sure")] f64, #[serde(deserialize_with = "sure")] f64);

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
struct Month {
    #[serde(default)]
    songs: IndexMap<String, Plays>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    top: Option<Vec<Value>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    kinds: Option<usize>,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Log {
    #[serde(default)]
    days: BTreeMap<String, Day>,
    #[serde(default)]
    songs: IndexMap<String, Map<String, Value>>,
    #[serde(default)]
    months: BTreeMap<String, Month>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Heard {
    who: String,
    day: String,
    hour: usize,
    gone: f64,
    id: String,
    song: Option<Map<String, Value>>,
    #[serde(default)]
    at: f64,
}

fn number(song: &Map<String, Value>, key: &str) -> f64 {
    song.get(key).and_then(Value::as_f64).unwrap_or(0.0)
}

fn count(v: f64) -> Value {
    if v.fract() == 0.0 && v.abs() < 9e15 { json!(v as i64) } else { json!(v) }
}

impl Log {
    pub fn hear(&mut self, h: Heard) {
        let day = self.days.entry(h.day.clone()).or_default();
        day.h.resize(24, 0.0);
        day.s += h.gone;
        day.h[h.hour.min(23)] += h.gone;
        let month = self.months.entry(h.day.chars().take(7).collect()).or_default();
        let played = month.songs.entry(h.id.clone()).or_default();
        played.1 += h.gone;
        if let Some(song) = h.song {
            played.0 += 1.0;
            let known = self.songs.entry(h.id).or_insert(song);
            let times = number(known, "n") + 1.0;
            known.insert("n".into(), count(times));
            known.insert("last".into(), count(h.at));
        }
    }

    pub fn seal(&mut self, now: &str) {
        if self.songs.len() > 1500 {
            let mut all: Vec<_> = std::mem::take(&mut self.songs).into_iter().collect();
            all.sort_by(|a, b| number(&b.1, "last").total_cmp(&number(&a.1, "last")));
            self.songs = all.into_iter().take(1200).collect();
        }
        while self.days.len() > 400 {
            self.days.pop_first();
        }
        while self.months.len() > 24 {
            self.months.pop_first();
        }
        for (key, month) in &mut self.months {
            let kinds = month.songs.values().filter(|x| x.0 > 0.0).count();
            if key == now && kinds <= 900 || key != now && month.top.is_some() {
                continue;
            }
            let mut best: Vec<_> = std::mem::take(&mut month.songs).into_iter().filter(|(_, x)| x.0 > 0.0).collect();
            best.sort_by(|a, b| b.1.0.total_cmp(&a.1.0).then(b.1.1.total_cmp(&a.1.1)));
            if key != now {
                let slim = |id: &String| {
                    let mut song = self.songs.get(id)?.clone();
                    song.retain(|k, _| k != "n" && k != "last");
                    Some(Value::Object(song))
                };
                month.top = Some(best.iter().take(50).filter_map(|(id, _)| slim(id)).collect());
                month.kinds = Some(kinds);
            }
            month.songs = best.into_iter().take(if key == now { 700 } else { 80 }).collect();
        }
    }
}

#[derive(Debug, Serialize)]
pub struct Opened {
    log: Log,
    kept: bool,
}

#[derive(Default)]
struct Notes {
    fresh: Vec<Heard>,
    waiting: bool,
}

#[derive(Clone)]
pub struct Journal {
    dir: PathBuf,
    notes: Arc<Mutex<Notes>>,
    pen: Arc<Mutex<()>>,
}

const REST: Duration = Duration::from_secs(24);

impl Journal {
    pub fn new(dir: PathBuf) -> Self {
        Self { dir, notes: Arc::default(), pen: Arc::default() }
    }

    fn page(&self, who: &str) -> PathBuf {
        self.dir.join(format!("{}.json", URL_SAFE_NO_PAD.encode(who)))
    }

    fn read(path: &Path) -> Option<Log> {
        let text = fs::read(path).ok()?;
        let log = serde_json::from_slice(&text).ok();
        if log.is_none() {
            let _ = fs::rename(path, path.with_extension("broken"));
        }
        log
    }

    fn adopt(&self, path: &Path, old: &str) -> Log {
        match serde_json::from_str(old) {
            Ok(log) => {
                let _ = self.keep(path, &log);
                log
            }
            Err(_) => {
                let _ = fs::create_dir_all(&self.dir).and_then(|()| fs::write(path.with_extension("broken"), old));
                Log::default()
            }
        }
    }

    fn keep(&self, path: &Path, log: &Log) -> std::io::Result<()> {
        fs::create_dir_all(&self.dir)?;
        let fresh = path.with_extension("new");
        fs::write(&fresh, serde_json::to_vec(log)?)?;
        fs::rename(fresh, path)
    }

    pub fn open(&self, who: &str, old: Option<&str>) -> Opened {
        self.write();
        let _pen = self.pen.lock().unwrap();
        let path = self.page(who);
        match Self::read(&path) {
            Some(log) => Opened { log, kept: true },
            None => Opened { log: old.map(|o| self.adopt(&path, o)).unwrap_or_default(), kept: false },
        }
    }

    pub fn write(&self) {
        let _pen = self.pen.lock().unwrap();
        let fresh = {
            let mut notes = self.notes.lock().unwrap();
            notes.waiting = false;
            std::mem::take(&mut notes.fresh)
        };
        let mut books: BTreeMap<String, Vec<Heard>> = BTreeMap::new();
        for h in fresh {
            books.entry(h.who.clone()).or_default().push(h);
        }
        for (who, heard) in books {
            let path = self.page(&who);
            let mut log = Self::read(&path).unwrap_or_default();
            let now: String = heard.last().map(|h| h.day.chars().take(7).collect()).unwrap_or_default();
            heard.iter().cloned().for_each(|h| log.hear(h));
            log.seal(&now);
            if self.keep(&path, &log).is_err() {
                self.notes.lock().unwrap().fresh.extend(heard);
            }
        }
    }

    fn note(&self, h: Heard) -> bool {
        let mut notes = self.notes.lock().unwrap();
        notes.fresh.push(h);
        !std::mem::replace(&mut notes.waiting, true)
    }

    fn clear(&self, who: &str) {
        let _pen = self.pen.lock().unwrap();
        self.notes.lock().unwrap().fresh.retain(|h| h.who != who);
        let _ = self.keep(&self.page(who), &Log::default());
    }
}

#[tauri::command(async)]
pub fn journal_open(who: String, old: Option<String>, journal: State<'_, Journal>) -> Opened {
    journal.open(&who, old.as_deref())
}

#[tauri::command]
pub fn journal_hear(heard: Heard, journal: State<'_, Journal>) {
    if journal.note(heard) {
        let journal = journal.inner().clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(REST).await;
            let _ = tauri::async_runtime::spawn_blocking(move || journal.write()).await;
        });
    }
}

#[tauri::command(async)]
pub fn journal_clear(who: String, journal: State<'_, Journal>) {
    journal.clear(&who);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn heard(day: &str, id: &str, gone: f64, counted: bool) -> Heard {
        let song = counted.then(|| json!({ "id": id, "title": format!("Song {id}") }).as_object().unwrap().clone());
        Heard { who: "tide-me".into(), day: day.into(), hour: 21, gone, id: id.into(), song, at: 1_700_000_000_000.0 }
    }

    #[test]
    fn listening_adds_up() {
        let mut log = Log::default();
        for h in [heard("2026-12-28", "a", 4.0, false), heard("2026-12-28", "a", 4.0, true), heard("2026-12-29", "a", 2.0, true)] {
            log.hear(h);
        }
        assert_eq!((log.days["2026-12-28"].s, log.days["2026-12-28"].h[21], log.days["2026-12-29"].s), (8.0, 8.0, 2.0));
        assert_eq!(log.months["2026-12"].songs["a"], Plays(2.0, 10.0));
        assert_eq!(log.songs["a"]["n"], 2);
        assert_eq!(log.songs["a"]["title"], "Song a");
    }

    #[test]
    fn a_finished_month_is_sealed_once() {
        let mut log = Log::default();
        for i in 0..120 {
            for _ in 0..=i % 7 {
                log.hear(heard("2026-11-03", &format!("s{i}"), 30.0, true));
            }
        }
        log.hear(heard("2026-12-01", "s1", 30.0, true));
        log.seal("2026-12");
        let month = log.months["2026-11"].clone();
        assert_eq!((month.kinds, month.songs.len(), month.top.as_ref().unwrap().len()), (Some(120), 80, 50));
        assert_eq!(month.songs.values().next(), Some(&Plays(7.0, 210.0)));
        assert!(month.top.as_ref().unwrap()[0].get("n").is_none());
        log.seal("2026-12");
        assert_eq!(log.months["2026-11"], month);
        assert!(log.months["2026-12"].top.is_none());
    }

    #[test]
    fn old_songs_and_days_make_room() {
        let mut log = Log::default();
        for i in 0..1600 {
            let mut h = heard(&format!("{}-01-{:02}", 1500 + i / 28, i % 28 + 1), &format!("s{i}"), 5.0, true);
            h.at = f64::from(i);
            log.hear(h);
        }
        log.seal("1557-01");
        assert_eq!((log.songs.len(), log.days.len(), log.months.len()), (1200, 400, 24));
        assert!(log.songs.contains_key("s1599") && !log.songs.contains_key("s399"));
    }

    #[test]
    fn an_old_journal_moves_in_and_stays() {
        let dir = tempfile::tempdir().unwrap();
        let book = Journal::new(dir.path().join("journal"));
        let old = r#"{"days":{"2026-12-27":{"s":90,"h":[90,null]}},"songs":{"z":{"n":3,"last":5,"title":"Z"},"a":{"n":3,"last":4}},"months":{"2026-12":{"songs":{"z":[3,0],"a":[3,null]}}}}"#;
        let first = book.open("tide-me", Some(old));
        assert!(!first.kept && first.log.songs.keys().eq(["z", "a"]) && first.log.days["2026-12-27"].s == 90.0);
        assert!(book.note(heard("2026-12-28", "a", 4.0, true)));
        assert!(!book.note(heard("2026-12-28", "a", 4.0, false)));
        let again = Journal::new(dir.path().join("journal"));
        book.write();
        let second = again.open("tide-me", None);
        assert!(second.kept && second.log.songs["a"]["n"] == 4 && second.log.months["2026-12"].songs["a"] == Plays(4.0, 8.0));
        assert!(!again.open("tide-other", None).kept);
        again.clear("tide-me");
        assert_eq!(again.open("tide-me", Some(old)).log, Log::default());
    }

    #[test]
    fn a_torn_page_is_set_aside() {
        let dir = tempfile::tempdir().unwrap();
        let book = Journal::new(dir.path().into());
        fs::write(book.page("tide-me"), "{\"days\":{\"2026").unwrap();
        assert_eq!(book.open("tide-me", None).log, Log::default());
        assert!(book.page("tide-me").with_extension("broken").exists());
        assert!(!book.open("tide-me", Some("nonsense")).kept);
    }
}
