use crate::names;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{collections::HashSet, time::Duration};

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Song {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    pub title: String,
    pub artist: String,
}

pub struct Radio {
    http: reqwest::Client,
    api: String,
}

impl Radio {
    pub fn new(api: String) -> Self {
        let http = reqwest::Client::builder().connect_timeout(Duration::from_secs(5)).timeout(Duration::from_secs(9)).pool_idle_timeout(Duration::from_secs(20)).build().expect("HTTP client");
        Self { http, api }
    }

    async fn list(&self, path: &str, query: &[(&str, &str)]) -> Vec<Value> {
        let Ok(reply) = self.http.get(format!("{}{path}", self.api)).query(query).send().await else { return Vec::new() };
        let Ok(mut body) = reply.json::<Value>().await else { return Vec::new() };
        match body["data"].take() {
            Value::Array(list) => list,
            _ => Vec::new(),
        }
    }

    async fn artist(&self, title: &str, artist: &str) -> Option<u64> {
        let wanted = plain(artist);
        let named = |name: &Value| name.as_str().is_some_and(|n| plain(n) == wanted);
        let songs = self.list("/search", &[("q", &format!("{artist} {title}")), ("limit", "10")]).await;
        if let Some(song) = songs.iter().find(|s| named(&s["artist"]["name"])) {
            return song["artist"]["id"].as_u64();
        }
        let artists = self.list("/search/artist", &[("q", artist), ("limit", "5")]).await;
        artists.iter().find(|a| named(&a["name"]))?["id"].as_u64()
    }

    pub async fn like(&self, title: &str, artist: &str) -> Vec<Song> {
        let Some(id) = self.artist(title, artist).await else { return Vec::new() };
        let mut found = self.list(&format!("/artist/{id}/radio"), &[("limit", "40")]).await;
        if found.len() < 12 {
            for other in self.list(&format!("/artist/{id}/related"), &[("limit", "6")]).await {
                if let Some(id) = other["id"].as_u64() {
                    found.extend(self.list(&format!("/artist/{id}/top"), &[("limit", "4")]).await);
                }
            }
        }
        let mut seen = HashSet::from([plain(title)]);
        found
            .iter()
            .filter_map(|s| Some(Song { id: None, title: s["title"].as_str()?.into(), artist: s["artist"]["name"].as_str()?.into() }))
            .filter(|s| seen.insert(plain(&s.title)))
            .collect()
    }
}

fn plain(text: &str) -> String {
    text.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

const ODD: [&str; 9] = ["karaoke", "instrumental", "tribute", "sped up", "slowed", "nightcore", "8d", "cover version", "made famous"];

fn odd(title: &str) -> bool {
    let low = title.to_ascii_lowercase();
    let part = |c: char| c.is_ascii_alphanumeric() || c == '_';
    ODD.iter().any(|word| low.match_indices(word).any(|(at, _)| !low[..at].ends_with(part) && !low[at + word.len()..].starts_with(part)))
}

pub fn order(title: &str, artist: &str, list: Vec<Song>) -> Vec<Song> {
    let own = names::plain(artist);
    let mut had = HashSet::from([names::key(title, artist)]);
    let plain_seed = !odd(title);
    let mut rest: Vec<(String, Song)> = list
        .into_iter()
        .filter(|s| {
            let key = names::key(&s.title, &s.artist);
            !(plain_seed && odd(&s.title)) && had.insert(key)
        })
        .map(|s| (names::plain(&s.artist), s))
        .collect();
    let mut out: Vec<Song> = Vec::with_capacity(rest.len());
    let mut last = own.clone();
    while !rest.is_empty() {
        let mine = out.len() % 4 == 2;
        let next = rest.iter().position(|(a, _)| *a != last && (*a == own) == mine).or_else(|| rest.iter().position(|(a, _)| *a != last && *a != own));
        if next.is_none() && out.len() > 5 {
            break;
        }
        let (by, song) = rest.remove(next.unwrap_or(0));
        last = if song.artist.is_empty() { own.clone() } else { by };
        out.push(song);
    }
    out
}

#[tauri::command(async)]
pub fn line_up(title: String, artist: String, list: Vec<Song>) -> Vec<Song> {
    order(&title, &artist, list)
}

#[tauri::command]
pub async fn alike(title: String, artist: String, radio: tauri::State<'_, Radio>) -> Result<Vec<Song>, ()> {
    Ok(radio.like(&title, &artist).await)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use wiremock::{Mock, MockServer, ResponseTemplate, matchers::*};

    async fn answer(server: &MockServer, route: &str, data: Value) {
        Mock::given(path(route)).respond_with(ResponseTemplate::new(200).set_body_json(json!({ "data": data }))).mount(server).await;
    }

    fn song(title: &str, artist: &str, id: u64) -> Value {
        json!({ "title": title, "artist": { "id": id, "name": artist } })
    }

    #[tokio::test]
    async fn follows_the_right_artist() {
        let server = MockServer::start().await;
        answer(&server, "/search", json!([song("Kota", "Somebody Else", 1), song("Kota", "DERE", 7)])).await;
        let radio: Vec<_> = (0..14).map(|i| song(&format!("Song {i}"), "Friend", 9)).chain([song("Kota!", "Dere", 7), song("song 3", "Other", 8)]).collect();
        answer(&server, "/artist/7/radio", json!(radio)).await;
        let found = Radio::new(server.uri()).like("Kota", "Dere").await;
        assert_eq!(found.len(), 14);
        assert_eq!(found[0], Song { id: None, title: "Song 0".into(), artist: "Friend".into() });
    }

    #[tokio::test]
    async fn asks_related_artists_when_the_radio_is_short() {
        let server = MockServer::start().await;
        answer(&server, "/search", json!([])).await;
        answer(&server, "/search/artist", json!([{ "id": 3, "name": "Oru" }])).await;
        answer(&server, "/artist/3/radio", json!([song("One", "Oru", 3)])).await;
        answer(&server, "/artist/3/related", json!([{ "id": 4, "name": "Lune" }])).await;
        answer(&server, "/artist/4/top", json!([song("Two", "Lune", 4)])).await;
        let found = Radio::new(server.uri()).like("Zero", "Oru").await;
        assert_eq!(found.iter().map(|s| s.title.as_str()).collect::<Vec<_>>(), ["One", "Two"]);
    }

    #[test]
    fn the_queue_mixes_artists_and_leaves_odd_versions_out() {
        let list = [("One", "Lune"), ("Two", "Lune"), ("Kota (Live)", "Dere"), ("Three", "Dere"), ("Four (Karaoke)", "Oru"), ("Five", "Oru"), ("one", "LUNE"), ("Six", "Oru")];
        let list = list.map(|(t, a)| Song { id: None, title: t.into(), artist: a.into() }).to_vec();
        let out = order("Kota", "Dere", list);
        assert_eq!(out.iter().map(|s| s.title.as_str()).collect::<Vec<_>>(), ["One", "Five", "Three", "Two", "Six"]);
        assert!(odd("Kota [8D audio]") && !odd("Tributes") && !odd("Unslowed"));
    }

    #[tokio::test]
    async fn stays_quiet_when_nothing_answers() {
        let server = MockServer::start().await;
        Mock::given(any()).respond_with(ResponseTemplate::new(500).set_body_string("no")).mount(&server).await;
        assert!(Radio::new(server.uri()).like("Kota", "Dere").await.is_empty());
        assert!(Radio::new("http://127.0.0.1:1".into()).like("Kota", "Dere").await.is_empty());
    }
}
