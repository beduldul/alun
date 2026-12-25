use crate::{
    auth::{Pkce, REDIRECT},
    store::{Saved, Store},
};
use serde::Serialize;
use serde_json::Value;
use std::time::{Duration, SystemTime};
use tokio::sync::{Mutex, MutexGuard};

#[derive(Debug, Serialize)]
pub struct Reply {
    pub status: u16,
    pub body: Value,
}

impl Reply {
    fn only(status: u16) -> Self {
        Self { status, body: Value::Null }
    }
}

struct Session {
    access: String,
    until: SystemTime,
    saved: Saved,
}

pub struct Spotify {
    http: reqwest::Client,
    api: String,
    pub accounts: String,
    session: Mutex<Option<Session>>,
    store: Store,
}

pub struct Held<'a> {
    _session: MutexGuard<'a, Option<Session>>,
    store: &'a Store,
    pub saved: Option<Saved>,
}

impl Held<'_> {
    pub fn drop_login(&self) {
        self.store.clear();
    }

    pub fn put_back(&self) {
        if let Some(saved) = &self.saved {
            let _ = self.store.save(saved);
        }
    }
}

enum Renew {
    Offline,
    Refused,
}

impl Spotify {
    pub fn new(api: String, accounts: String, store: Store) -> Self {
        let http = reqwest::Client::builder().connect_timeout(Duration::from_secs(10)).timeout(Duration::from_secs(30)).build().expect("HTTP client");
        Self { http, api, accounts, session: Mutex::new(None), store }
    }

    pub async fn session(&self) -> Option<Saved> {
        let mut s = self.session.lock().await;
        if s.is_none() {
            let saved = self.store.load()?;
            *s = Some(Session { access: String::new(), until: SystemTime::UNIX_EPOCH, saved });
        }
        s.as_ref().map(|s| s.saved.clone())
    }

    pub async fn hold(&self) -> Held<'_> {
        let session = self.session.lock().await;
        let saved = session.as_ref().map(|s| s.saved.clone()).or_else(|| self.store.load());
        Held { _session: session, store: &self.store, saved }
    }

    pub fn welcome(&self, saved: &Saved) {
        self.store.clear();
        let _ = self.store.save(saved);
    }

    pub async fn exchange(&self, client_id: &str, code: &str, pkce: &Pkce) -> Result<Saved, String> {
        let form = [("grant_type", "authorization_code"), ("code", code), ("redirect_uri", REDIRECT), ("client_id", client_id), ("code_verifier", &pkce.verifier)];
        let reply = self.http.post(format!("{}/api/token", self.accounts)).form(&form).send().await.map_err(|_| "Couldn’t reach Spotify. Check your connection.")?;
        if !reply.status().is_success() {
            return Err("Spotify refused the login. Check the Client ID and redirect URI.".into());
        }
        let v: Value = reply.json().await.map_err(|_| "Spotify sent an answer Alun didn’t understand.")?;
        let (Some(access), Some(refresh)) = (v["access_token"].as_str(), v["refresh_token"].as_str()) else {
            return Err("Spotify sent an answer Alun didn’t understand.".into());
        };
        let saved = Saved { refresh: refresh.into(), client_id: client_id.into(), scope: v["scope"].as_str().unwrap_or_default().into() };
        self.store.save(&saved)?;
        *self.session.lock().await = Some(Session { access: access.into(), until: until(&v), saved: saved.clone() });
        Ok(saved)
    }

    pub async fn logout(&self) {
        *self.session.lock().await = None;
        self.store.clear();
    }

    async fn access(&self, rejected: Option<&str>) -> Result<String, Renew> {
        self.session().await;
        let mut guard = self.session.lock().await;
        let s = guard.as_mut().ok_or(Renew::Refused)?;
        if s.until > SystemTime::now() + Duration::from_secs(60) && rejected != Some(s.access.as_str()) {
            return Ok(s.access.clone());
        }
        let form = [("grant_type", "refresh_token"), ("refresh_token", s.saved.refresh.as_str()), ("client_id", s.saved.client_id.as_str())];
        let reply = self.http.post(format!("{}/api/token", self.accounts)).form(&form).send().await.map_err(|_| Renew::Offline)?;
        if matches!(reply.status().as_u16(), 400 | 401) {
            *guard = None;
            self.store.clear();
            return Err(Renew::Refused);
        }
        let v: Value = reply.error_for_status().map_err(|_| Renew::Offline)?.json().await.map_err(|_| Renew::Offline)?;
        s.access = v["access_token"].as_str().ok_or(Renew::Offline)?.into();
        s.until = until(&v);
        if let Some(r) = v["refresh_token"].as_str().filter(|r| *r != s.saved.refresh) {
            s.saved.refresh = r.into();
            let _ = self.store.save(&s.saved);
        }
        Ok(s.access.clone())
    }

    pub async fn token(&self) -> Option<String> {
        self.access(None).await.ok()
    }

    pub async fn request(&self, method: &str, path: &str, body: Option<Value>) -> Reply {
        let Ok(method) = method.parse::<reqwest::Method>() else { return Reply::only(400) };
        if !allowed(&method, path) {
            return Reply::only(400);
        }
        let mut rejected: Option<String> = None;
        let mut waits = 0;
        loop {
            let token = match self.access(rejected.as_deref()).await {
                Ok(t) => t,
                Err(Renew::Offline) => return Reply::only(0),
                Err(Renew::Refused) => return Reply::only(401),
            };
            let mut req = self.http.request(method.clone(), format!("{}{path}", self.api)).bearer_auth(&token);
            req = match &body {
                Some(b) => req.json(b),
                None if method == reqwest::Method::GET => req,
                None => req.header("Content-Length", "0"),
            };
            if method != reqwest::Method::GET {
                req = req.timeout(Duration::from_secs(12));
            }
            let Ok(reply) = req.send().await else { return Reply::only(0) };
            let status = reply.status().as_u16();
            if status == 401 && rejected.is_none() {
                rejected = Some(token);
                continue;
            }
            if status == 429 && waits < 2 {
                let wait = reply.headers().get("retry-after").and_then(|h| h.to_str().ok()?.parse().ok()).unwrap_or(1);
                if wait <= 5 {
                    waits += 1;
                    tokio::time::sleep(Duration::from_secs(wait)).await;
                    continue;
                }
            }
            if status >= 500 && method == reqwest::Method::GET && waits < 1 {
                waits += 1;
                tokio::time::sleep(Duration::from_millis(400)).await;
                continue;
            }
            let body = reply.bytes().await.ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(Value::Null);
            return Reply { status, body };
        }
    }
}

fn until(v: &Value) -> SystemTime {
    SystemTime::now() + Duration::from_secs(v["expires_in"].as_u64().unwrap_or(3600))
}

fn allowed(method: &reqwest::Method, path: &str) -> bool {
    let route = path.split('?').next().unwrap_or_default();
    matches!(method.as_str(), "GET" | "PUT" | "POST" | "DELETE")
        && route.starts_with('/')
        && !route.contains("//")
        && !route.contains("..")
        && !path.contains(|c: char| c.is_whitespace() || c.is_control() || matches!(c, '\\' | '#'))
        && !route.contains('@')
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use wiremock::{Mock, MockServer, ResponseTemplate, matchers::*};

    fn saved() -> Saved {
        Saved { refresh: "r1".into(), client_id: "c".into(), scope: "s".into() }
    }
    fn spotify(url: &str) -> Spotify {
        Spotify::new(url.into(), url.into(), Store::Memory(std::sync::Mutex::new(Some(saved()))))
    }
    async fn renews(server: &MockServer, times: u64) {
        Mock::given(method("POST")).and(path("/api/token")).and(body_string_contains("refresh_token=r1"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({"access_token": "fresh", "expires_in": 3600})).set_delay(Duration::from_millis(80)))
            .expect(times).mount(server).await;
    }

    #[tokio::test]
    async fn refreshes_once_for_many_requests() {
        let server = MockServer::start().await;
        renews(&server, 1).await;
        Mock::given(path("/me")).and(header("authorization", "Bearer fresh")).respond_with(ResponseTemplate::new(200).set_body_json(json!({"id": "me"}))).expect(8).mount(&server).await;
        let s = spotify(&server.uri());
        let all = futures_util::future::join_all((0..8).map(|_| s.request("GET", "/me", None))).await;
        assert!(all.iter().all(|r| r.status == 200 && r.body["id"] == "me"));
    }
    #[tokio::test]
    async fn retries_once_after_401() {
        let server = MockServer::start().await;
        renews(&server, 2).await;
        Mock::given(path("/me")).respond_with(ResponseTemplate::new(401)).up_to_n_times(1).mount(&server).await;
        Mock::given(path("/me")).respond_with(ResponseTemplate::new(200)).mount(&server).await;
        assert_eq!(spotify(&server.uri()).request("GET", "/me", None).await.status, 200);
    }
    #[tokio::test]
    async fn waits_after_429() {
        let server = MockServer::start().await;
        renews(&server, 1).await;
        Mock::given(path("/me")).respond_with(ResponseTemplate::new(429).insert_header("retry-after", "1")).up_to_n_times(1).mount(&server).await;
        Mock::given(path("/me")).respond_with(ResponseTemplate::new(204)).mount(&server).await;
        Mock::given(path("/slow")).respond_with(ResponseTemplate::new(429).insert_header("retry-after", "600")).expect(1).mount(&server).await;
        let s = spotify(&server.uri());
        assert_eq!(s.request("PUT", "/me", None).await.status, 204);
        assert_eq!(s.request("GET", "/slow", None).await.status, 429);
    }
    #[tokio::test]
    async fn refused_refresh_clears_session() {
        let server = MockServer::start().await;
        Mock::given(path("/api/token")).respond_with(ResponseTemplate::new(400)).mount(&server).await;
        let s = spotify(&server.uri());
        assert_eq!(s.request("GET", "/me", None).await.status, 401);
        assert_eq!(s.session().await, None);
    }
    #[tokio::test]
    async fn offline_keeps_session() {
        let s = spotify("http://127.0.0.1:9");
        assert_eq!(s.request("GET", "/me", None).await.status, 0);
        assert_eq!(s.session().await, Some(saved()));
    }
    #[tokio::test]
    async fn login_saves_session() {
        let server = MockServer::start().await;
        Mock::given(path("/api/token")).and(body_string_contains("code=abcd")).respond_with(ResponseTemplate::new(200).set_body_json(json!({"access_token": "a", "refresh_token": "r9", "scope": "x y", "expires_in": 3600}))).mount(&server).await;
        let s = Spotify::new(server.uri(), server.uri(), Store::Memory(Default::default()));
        let got = s.exchange("c", "abcd", &Pkce::new()).await.unwrap();
        assert_eq!((got.refresh.as_str(), got.scope.as_str()), ("r9", "x y"));
        assert_eq!(s.store.load(), Some(got));
        s.logout().await;
        assert_eq!(s.session().await, None);
    }
    #[test]
    fn only_spotify_paths() {
        let ok = |p| allowed(&reqwest::Method::GET, p);
        assert!(ok("/me/tracks?limit=50") && ok("/search?q=wait..%40+what") && ok("/me/library?uris=spotify%3Atrack%3A1"));
        for bad in ["me", "//evil.com", "/../x", "/a@b", "/a b", "@evil.com/", "\\evil", "/a#b"] {
            assert!(!ok(bad), "{bad}");
        }
        assert!(!allowed(&reqwest::Method::PATCH, "/me"));
    }
}
