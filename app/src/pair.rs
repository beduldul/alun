use crate::names;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

const HALF: usize = 50;

#[derive(Debug, Clone, Deserialize)]
pub struct Song {
    id: String,
    title: String,
    lead: String,
    who: Vec<String>,
    year: Option<f64>,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Blend {
    ids: Vec<String>,
    both: usize,
    #[serde(rename = "match")]
    close: u32,
}

fn tally<T: PartialEq>(all: &mut Vec<(T, f64)>, key: T, more: f64) {
    match all.iter_mut().find(|(k, _)| *k == key) {
        Some((_, sum)) => *sum += more,
        None => all.push((key, more)),
    }
}

fn weight<T: PartialEq>(all: &[(T, f64)], key: &T) -> f64 {
    all.iter().find(|(k, _)| k == key).map_or(0.0, |(_, v)| *v)
}

fn crowd(songs: &[Song]) -> Vec<(&str, f64)> {
    let mut all = Vec::new();
    for song in songs {
        song.who.iter().enumerate().for_each(|(i, name)| tally(&mut all, name.as_str(), if i > 0 { 0.5 } else { 1.0 }));
    }
    all
}

fn eras(songs: &[Song]) -> Vec<(i64, f64)> {
    let years: Vec<f64> = songs.iter().filter_map(|s| s.year.filter(|y| *y != 0.0)).collect();
    let mut all = Vec::new();
    years.iter().for_each(|y| tally(&mut all, (y / 5.0).floor() as i64, 1.0 / years.len() as f64));
    all
}

fn size(all: &[(&str, f64)]) -> f64 {
    all.iter().map(|(_, v)| v * v).sum::<f64>().sqrt()
}

pub fn blend(x: &[Song], y: &[Song]) -> Blend {
    let keys = |l: &[Song]| l.iter().map(|s| names::key(&s.title, &s.lead)).collect::<Vec<_>>();
    let (kx, ky) = (keys(x), keys(y));
    let theirs: HashSet<&String> = ky.iter().collect();
    let common: HashSet<&String> = kx.iter().filter(|k| theirs.contains(k)).collect();
    let both: Vec<&Song> = x.iter().zip(&kx).filter(|(_, k)| common.contains(k)).map(|(s, _)| s).collect();
    let (a, b) = (crowd(x), crowd(y));
    let scale = match size(&a) * size(&b) {
        0.0 => 1.0,
        v => v,
    };
    let who = a.iter().map(|(n, v)| v * weight(&b, n)).sum::<f64>() / scale;
    let (p, q) = (eras(x), eras(y));
    let era: f64 = p.iter().map(|(n, v)| v.min(weight(&q, n))).sum();
    let shared = both.len() as f64 / x.len().min(y.len()).max(1) as f64;
    let close = (100.0 * (1.0 - (1.0 - who).powi(2) * (1.0 - shared).powi(2) * (1.0 - 0.35 * era))).round().clamp(3.0, 100.0) as u32;
    let own = |l: &[Song], keys: &[String]| l.iter().zip(keys).filter(|(_, k)| !common.contains(k)).map(|(s, _)| s.id.clone()).collect::<Vec<_>>();
    let (mine, yours) = (own(x, &kx), own(y, &ky));
    let mut ids: Vec<String> = both.iter().take(30).map(|s| s.id.clone()).collect();
    let top = ids.len();
    let turns = mine.len().min(yours.len()).min((HALF - top) / 2);
    ids.extend(mine.into_iter().zip(yours).take(turns).flat_map(|(a, b)| [a, b]));
    Blend { ids, both: top, close }
}

#[tauri::command(async)]
pub fn weld(x: Vec<Song>, y: Vec<Song>) -> Blend {
    blend(&x, &y)
}

#[derive(Debug, Clone, Deserialize)]
pub struct Copy {
    id: String,
    title: String,
    artist: String,
}

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Doubles {
    again: Vec<String>,
    twins: Vec<String>,
}

pub fn sift(songs: Vec<Copy>) -> Doubles {
    let (mut ids, mut names, mut out) = (HashSet::new(), HashSet::new(), Doubles::default());
    for song in songs {
        if !ids.insert(song.id.clone()) {
            out.again.push(song.id);
        } else if !names.insert(format!("{}|{}", song.title, song.artist).to_lowercase()) {
            out.twins.push(song.id);
        }
    }
    out
}

#[tauri::command]
pub async fn doubles(songs: Vec<Copy>) -> Doubles {
    sift(songs)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn song(id: &str, title: &str, lead: &str, year: f64) -> Song {
        Song { id: id.into(), title: title.into(), lead: lead.into(), who: vec![lead.into()], year: Some(year) }
    }

    #[test]
    fn the_same_taste_is_a_full_match() {
        let l: Vec<_> = (0..8).map(|i| song(&format!("s{i}"), &format!("Song {i}"), "Oru", 2020.0)).collect();
        let w = blend(&l, &l);
        assert_eq!((w.both, w.close, w.ids.len()), (8, 100, 8));
    }

    #[test]
    fn strangers_take_turns() {
        let x: Vec<_> = (0..6).map(|i| song(&format!("x{i}"), &format!("Day {i}"), "Oru", 1980.0)).collect();
        let y: Vec<_> = (0..9).map(|i| song(&format!("y{i}"), &format!("Night {i}"), "Lune", 2020.0)).collect();
        let w = blend(&x, &y);
        assert_eq!((w.both, w.close, w.ids.len()), (0, 3, 12));
        assert_eq!(w.ids[..3], ["x0", "y0", "x1"]);
    }

    #[test]
    fn copies_and_twins_are_told_apart() {
        let song = |id: &str, title: &str| Copy { id: id.into(), title: title.into(), artist: "Oru".into() };
        let got = sift(vec![song("1", "Blue"), song("2", "BLUE"), song("1", "Blue"), song("3", "Red"), song("2", "BLUE")]);
        assert_eq!(got, Doubles { again: vec!["1".into(), "2".into()], twins: vec!["2".into()] });
    }
}
