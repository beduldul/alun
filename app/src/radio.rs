use serde::Serialize;
use serde_json::Value;
use std::{collections::HashSet, time::Duration};

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Song {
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
            .filter_map(|s| Some(Song { title: s["title"].as_str()?.into(), artist: s["artist"]["name"].as_str()?.into() }))
            .filter(|s| seen.insert(plain(&s.title)))
            .collect()
    }
}

fn plain(text: &str) -> String {
    text.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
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
        assert_eq!(found[0], Song { title: "Song 0".into(), artist: "Friend".into() });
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

    #[tokio::test]
    async fn stays_quiet_when_nothing_answers() {
        let server = MockServer::start().await;
        Mock::given(any()).respond_with(ResponseTemplate::new(500).set_body_string("no")).mount(&server).await;
        assert!(Radio::new(server.uri()).like("Kota", "Dere").await.is_empty());
        assert!(Radio::new("http://127.0.0.1:1".into()).like("Kota", "Dere").await.is_empty());
    }
}
