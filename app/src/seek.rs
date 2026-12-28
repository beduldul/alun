use crate::{api::Spotify, names};
use futures_util::{StreamExt, future::join_all, stream};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{collections::{HashMap, HashSet}, sync::{Mutex, atomic::{AtomicBool, AtomicU32, Ordering}}, time::{Duration, SystemTime}};
use tauri::State;

fn query(pairs: &[(&str, &str)]) -> String {
    url::form_urlencoded::Serializer::new(String::new()).extend_pairs(pairs).finish()
}

fn list(v: &mut Value) -> Vec<Value> {
    match v.take() {
        Value::Array(l) => l.into_iter().filter(|x| !x.is_null()).collect(),
        _ => Vec::new(),
    }
}

fn text(v: &Value) -> &str {
    v.as_str().unwrap_or_default()
}

fn has(artists: &Value, id: &str) -> bool {
    artists.as_array().is_some_and(|l| l.iter().any(|a| a["id"] == id))
}

async fn get(spotify: &Spotify, path: &str) -> Result<Value, u16> {
    let reply = spotify.request("GET", path, None).await;
    if (200..300).contains(&reply.status) { Ok(reply.body) } else { Err(reply.status) }
}

async fn search(spotify: &Spotify, kind: &str, wanted: &str, limit: &str, offset: Option<&str>) -> Result<Vec<Value>, u16> {
    let mut pairs = vec![("q", wanted), ("type", kind), ("limit", limit)];
    pairs.extend(offset.map(|o| ("offset", o)));
    let mut body = get(spotify, &format!("/search?{}", query(&pairs))).await?;
    Ok(list(&mut body[format!("{kind}s")]["items"]))
}

async fn songs_by(spotify: &Spotify, name: &str) -> Vec<Value> {
    search(spotify, "track", &format!("artist:\"{name}\""), "10", None).await.unwrap_or_default()
}

#[tauri::command]
pub async fn find_song(title: String, artist: String, spotify: State<'_, Spotify>) -> Result<Option<Value>, u16> {
    locate(&spotify, &title, &artist).await
}

pub async fn locate(spotify: &Spotify, title: &str, artist: &str) -> Result<Option<Value>, u16> {
    let bare = |t: &str| t.replace('"', "");
    let wanted = format!("track:\"{}\" artist:\"{}\"", bare(names::name(title)), bare(artist));
    let (core, by) = (names::core(title), names::plain(artist));
    let hits = search(spotify, "track", &wanted, "5", None).await?;
    let fits = |t: &Value| names::core(text(&t["name"])) == core && t["artists"].as_array().is_some_and(|l| l.iter().any(|a| names::plain(text(&a["name"])) == by));
    Ok(hits.into_iter().find(fits))
}

#[derive(Debug, Clone, Deserialize)]
pub struct Singer {
    id: String,
    name: String,
}

#[tauri::command]
pub async fn near_songs(id: String, singers: Vec<Singer>, spotify: State<'_, Spotify>) -> Result<Vec<Value>, ()> {
    Ok(near(&spotify, &id, &singers).await)
}

pub async fn near(spotify: &Spotify, id: &str, singers: &[Singer]) -> Vec<Value> {
    let Some(first) = singers.first() else { return Vec::new() };
    let mut all = songs_by(spotify, &first.name).await;
    let mut friends: Vec<Singer> = Vec::new();
    for friend in all.iter().filter_map(|t| t["artists"].as_array()).flatten() {
        let (id, name) = (text(&friend["id"]), text(&friend["name"]));
        if singers.iter().any(|s| s.id == id) {
            continue;
        }
        match friends.iter_mut().find(|f| f.id == id) {
            Some(known) => known.name = name.into(),
            None => friends.push(Singer { id: id.into(), name: name.into() }),
        }
    }
    all.extend(join_all(friends.iter().take(4).map(|f| songs_by(spotify, &f.name))).await.into_iter().flatten());
    let mut seen = HashSet::from([id.to_string()]);
    all.retain(|t| t["id"].as_str().is_some_and(|i| seen.insert(i.into())));
    all
}

#[tauri::command]
pub async fn find_albums(id: String, name: String, group: String, spotify: State<'_, Spotify>) -> Result<Vec<Value>, ()> {
    Ok(albums(&spotify, &id, &name, &group).await)
}

pub async fn albums(spotify: &Spotify, id: &str, name: &str, group: &str) -> Vec<Value> {
    let guest = group == "appears_on";
    let wanted = format!("artist:\"{name}\"");
    let pages = join_all(["0", "10", "20"].map(|offset| search(spotify, if guest { "track" } else { "album" }, &wanted, "10", Some(offset)))).await;
    let mut found: Vec<Value> = pages.into_iter().flat_map(Result::unwrap_or_default).filter_map(|mut x| {
        if !has(&x["artists"], id) {
            return None;
        }
        if guest {
            let album = x["album"].take();
            return (!has(&album["artists"], id)).then_some(album);
        }
        (x["album_type"] == group).then_some(x)
    }).collect();
    found.sort_by(|a, b| text(&b["release_date"]).cmp(text(&a["release_date"])));
    found
}

#[tauri::command]
pub async fn library_has(uris: Vec<String>, spotify: State<'_, Spotify>) -> Result<Vec<Option<bool>>, ()> {
    Ok(owned(&spotify, &uris).await)
}

pub async fn owned(spotify: &Spotify, uris: &[String]) -> Vec<Option<bool>> {
    stream::iter(uris.chunks(40).map(<[String]>::to_vec))
        .map(|part| async move {
            let got = get(spotify, &format!("/me/library/contains?{}", query(&[("uris", &part.join(","))]))).await;
            let known = got.ok().map(|v| v.as_array().cloned().unwrap_or_default());
            (0..part.len()).map(|i| known.as_ref().map(|l| l.get(i) == Some(&Value::Bool(true)))).collect::<Vec<_>>()
        })
        .buffered(3)
        .concat()
        .await
}

#[derive(Default)]
pub struct Hurry(AtomicBool);

#[derive(Debug, Default, Serialize)]
pub struct News {
    list: Vec<Value>,
    bad: bool,
}

const DAY: f64 = 86_400.0;

fn day_of(date: &str) -> Option<f64> {
    let mut parts = date.splitn(3, '-').map(|p| p.parse::<i64>().ok());
    let year = parts.next()??;
    let month = parts.next().unwrap_or(Some(1)).filter(|m| (1..=12).contains(m))?;
    let day = parts.next().unwrap_or(Some(1)).filter(|d| (1..=31).contains(d))?;
    let (y, m) = if month > 2 { (year, month - 3) } else { (year - 1, month + 9) };
    let era = y.div_euclid(400);
    let part = y - era * 400;
    Some((era * 146_097 + part * 365 + part / 4 - part / 100 + (153 * m + 2) / 5 + day - 1 - 719_468) as f64)
}

fn lean(a: &Value) -> Value {
    let artists: Vec<Value> = a["artists"].as_array().into_iter().flatten().map(|x| json!({ "id": x["id"], "name": x["name"] })).collect();
    json!({ "id": a["id"], "name": a["name"], "album_type": a["album_type"], "release_date": a["release_date"], "total_tracks": a["total_tracks"], "images": a["images"], "artists": artists })
}

fn newest(found: Vec<Value>, today: f64) -> Vec<Value> {
    let mut list: Vec<Value> = found.into_iter().filter(|a| day_of(text(&a["release_date"])).is_some_and(|d| today - d < 200.0)).collect();
    list.sort_by(|a, b| text(&b["release_date"]).cmp(text(&a["release_date"])));
    let mut seen = HashSet::new();
    list.retain(|a| seen.insert(format!("{}{}", text(&a["name"]), text(&a["artists"][0]["name"])).to_lowercase()));
    list.truncate(80);
    list
}

#[tauri::command]
pub async fn new_albums(who: Vec<String>, kept: Vec<Value>, hurry: bool, haste: State<'_, Hurry>, spotify: State<'_, Spotify>) -> Result<News, ()> {
    haste.0.store(hurry, Ordering::Relaxed);
    let today = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap_or_default().as_secs_f64() / DAY;
    Ok(gather(&spotify, who, kept, &haste, today).await)
}

#[tauri::command]
pub fn news_hurry(haste: State<'_, Hurry>) {
    haste.0.store(true, Ordering::Relaxed);
}

pub async fn gather(spotify: &Spotify, who: Vec<String>, kept: Vec<Value>, haste: &Hurry, today: f64) -> News {
    let ours: HashSet<&str> = who.iter().map(String::as_str).collect();
    let kept = kept.into_iter().filter(|a| a["artists"].as_array().is_some_and(|l| l.iter().any(|x| x["id"].as_str().is_some_and(|i| ours.contains(i)))));
    let found = Mutex::new((Vec::new(), HashMap::new()));
    let add = |a: Value| {
        let (list, at) = &mut *found.lock().unwrap();
        match at.get(text(&a["id"])) {
            Some(&i) => list[i] = a,
            None => {
                at.insert(text(&a["id"]).to_string(), list.len());
                list.push(a);
            }
        }
    };
    kept.for_each(add);
    let (queue, bad) = (Mutex::new(who.iter()), AtomicU32::new(0));
    let ask = |id: &str, groups: &str, limit: &str| {
        let path = format!("/artists/{id}/albums?{}", query(&[("include_groups", groups), ("limit", limit)]));
        async move { get(spotify, &path).await }
    };
    let lane = |n: u64| {
        let (queue, bad, add, ask) = (&queue, &bad, &add, &ask);
        async move {
            while bad.load(Ordering::Relaxed) < 3 {
                let Some(id) = queue.lock().unwrap().next() else { return };
                let asked = async {
                    let mut body = ask(id, "album,single", "10").await?;
                    let more = !body["next"].is_null();
                    let items = list(&mut body["items"]);
                    let single = items.iter().any(|a| a["album_type"] == "single");
                    items.iter().map(lean).for_each(add);
                    if more && !single {
                        list(&mut ask(id, "single", "5").await?["items"]).iter().map(lean).for_each(add);
                    }
                    Ok::<(), u16>(())
                };
                match asked.await {
                    Err(0 | 401 | 429) => bad.store(9, Ordering::Relaxed),
                    Err(_) => drop(bad.fetch_add(1, Ordering::Relaxed)),
                    Ok(()) => {}
                }
                let calm = 1500 + n * 400;
                let mut waited = 0;
                while waited < if haste.0.load(Ordering::Relaxed) { 120 } else { calm } {
                    tokio::time::sleep(Duration::from_millis(60)).await;
                    waited += 60;
                }
            }
        }
    };
    join_all([0, 1, 2].map(lane)).await;
    News { list: newest(found.into_inner().unwrap().0, today), bad: bad.into_inner() > 0 }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::{Saved, Store};
    use wiremock::{Mock, MockServer, ResponseTemplate, matchers::*};

    async fn shop() -> (MockServer, Spotify) {
        let server = MockServer::start().await;
        Mock::given(path("/api/token")).respond_with(ResponseTemplate::new(200).set_body_json(json!({"access_token": "t", "expires_in": 3600}))).mount(&server).await;
        let saved = Saved { refresh: "r".into(), client_id: "c".into(), scope: String::new() };
        let spotify = Spotify::new(server.uri(), server.uri(), Store::Memory(Mutex::new(Some(saved))));
        (server, spotify)
    }

    fn found(kind: &str, items: Value) -> ResponseTemplate {
        ResponseTemplate::new(200).set_body_json(json!({ kind: { "items": items } }))
    }

    fn song(id: &str, name: &str, artists: &[&str]) -> Value {
        json!({ "id": id, "name": name, "artists": artists.iter().map(|a| json!({ "id": a, "name": a.to_uppercase() })).collect::<Vec<_>>() })
    }

    #[tokio::test]
    async fn the_right_song_is_found_by_title_and_artist() {
        let (server, spotify) = shop().await;
        let wanted = "track:\"Blue\" artist:\"AB\"";
        Mock::given(path("/search")).and(query_param("q", wanted)).respond_with(found("tracks", json!([null, song("1", "Blue", &["cd"]), song("2", "Blue (Live)", &["ab"])]))).mount(&server).await;
        assert_eq!(locate(&spotify, "Blue (feat. X)", "\"AB\"").await.unwrap().unwrap()["id"], "2");
        assert!(locate(&spotify, "Else", "AB").await.is_err());
    }

    #[tokio::test]
    async fn neighbors_come_from_the_artist_and_friends() {
        let (server, spotify) = shop().await;
        Mock::given(query_param("q", "artist:\"A\"")).respond_with(found("tracks", json!([song("1", "One", &["a", "b"]), song("2", "Two", &["a"])]))).mount(&server).await;
        Mock::given(query_param("q", "artist:\"B\"")).respond_with(found("tracks", json!([song("1", "One", &["a", "b"]), song("3", "Three", &["b"])]))).mount(&server).await;
        let singers = [Singer { id: "a".into(), name: "A".into() }];
        let ids: Vec<Value> = near(&spotify, "2", &singers).await.iter().map(|t| t["id"].clone()).collect();
        assert_eq!(ids, ["1", "3"]);
        assert!(near(&spotify, "2", &[]).await.is_empty());
    }

    #[tokio::test]
    async fn guest_albums_leave_out_the_artists_own() {
        let (server, spotify) = shop().await;
        let on = |id: &str, by: &str, date: &str| json!({ "id": id, "name": id, "artists": [{ "id": "a" }], "album": { "id": id, "release_date": date, "artists": [{ "id": by }] } });
        Mock::given(query_param("offset", "0")).respond_with(found("tracks", json!([on("own", "a", "2024"), on("old", "b", "2020"), on("new", "b", "2025-01")]))).mount(&server).await;
        let ids: Vec<Value> = albums(&spotify, "a", "A", "appears_on").await.iter().map(|t| t["id"].clone()).collect();
        assert_eq!(ids, ["new", "old"]);
    }

    #[tokio::test]
    async fn unanswered_songs_stay_unknown() {
        let (server, spotify) = shop().await;
        let uris: Vec<String> = (0..45).map(|i| format!("u{i}")).collect();
        Mock::given(query_param("uris", uris[..40].join(","))).respond_with(ResponseTemplate::new(200).set_body_json(json!(vec![true; 40]))).mount(&server).await;
        let got = owned(&spotify, &uris).await;
        assert!(got.len() == 45 && got[..40].iter().all(|v| *v == Some(true)) && got[40..].iter().all(Option::is_none));
    }

    #[tokio::test]
    async fn new_albums_keep_the_old_ones_when_spotify_is_tired() {
        let (server, spotify) = shop().await;
        Mock::given(path("/artists/a/albums")).respond_with(ResponseTemplate::new(429).insert_header("retry-after", "600")).mount(&server).await;
        let kept = |id: &str, by: &str| json!({ "id": id, "name": id, "release_date": "2026-12-01", "artists": [{ "id": by, "name": by }] });
        let news = gather(&spotify, vec!["a".into(), "b".into()], vec![kept("1", "a"), kept("2", "z")], &Hurry(AtomicBool::new(true)), day_of("2026-12-28").unwrap()).await;
        assert!(news.bad && news.list.len() == 1 && news.list[0]["id"] == "1");
    }

    #[test]
    fn dates_count_in_days() {
        assert_eq!(day_of("1970-01-01"), Some(0.0));
        assert_eq!((day_of("2024-03-01"), day_of("2024-02")), (Some(19783.0), Some(19754.0)));
        assert!(day_of("").is_none() && day_of("2024-13-01").is_none() && day_of("soon").is_none());
    }
}
