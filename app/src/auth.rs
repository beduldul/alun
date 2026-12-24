//! Login Spotify lewat browser (PKCE, tanpa Client Secret).

use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use rand::RngCore;
use sha2::{Digest, Sha256};
use std::time::Duration;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    sync::mpsc,
};

pub const PORT: u16 = 4173;
pub const REDIRECT: &str = "http://127.0.0.1:4173/callback";
const SCOPES: &str = "streaming user-read-email user-read-private user-library-read user-library-modify playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public user-follow-read user-follow-modify user-top-read user-read-recently-played user-read-playback-position user-read-playback-state user-read-currently-playing user-modify-playback-state";

pub struct Pkce {
    pub verifier: String,
    pub challenge: String,
    pub state: String,
}

fn random(bytes: usize) -> String {
    let mut b = vec![0; bytes];
    rand::rng().fill_bytes(&mut b);
    URL_SAFE_NO_PAD.encode(b)
}

fn challenge(verifier: &str) -> String {
    URL_SAFE_NO_PAD.encode(Sha256::digest(verifier))
}

impl Pkce {
    pub fn new() -> Self {
        let verifier = random(48);
        Self { challenge: challenge(&verifier), verifier, state: random(16) }
    }
}

pub fn authorize_url(accounts: &str, client_id: &str, pkce: &Pkce) -> String {
    url::Url::parse_with_params(
        &format!("{accounts}/authorize"),
        [
            ("client_id", client_id),
            ("response_type", "code"),
            ("redirect_uri", REDIRECT),
            ("scope", SCOPES),
            ("state", &pkce.state),
            ("code_challenge_method", "S256"),
            ("code_challenge", &pkce.challenge),
        ],
    )
    .expect("alamat login tetap")
    .into()
}

pub async fn listen(port: u16) -> Result<TcpListener, String> {
    // Login sebelumnya mungkin baru saja dibatalkan dan sedang melepas port
    for _ in 0..10 {
        match TcpListener::bind(("127.0.0.1", port)).await {
            Ok(l) => return Ok(l),
            Err(_) => tokio::time::sleep(Duration::from_millis(100)).await,
        }
    }
    Err(format!("Another app is using port {port}. Close it, then try again."))
}

/// Tunggu browser kembali dengan kode login.
pub async fn wait_code(listener: TcpListener, state: &str, limit: Duration) -> Result<String, String> {
    let (tx, mut rx) = mpsc::channel(1);
    let state = state.to_owned();
    // Browser sering membuka sambungan kosong lebih dulu, jadi tiap sambungan dilayani sendiri-sendiri
    let server = tokio::spawn(async move {
        while let Ok((stream, _)) = listener.accept().await {
            let (tx, state) = (tx.clone(), state.clone());
            tokio::spawn(async move {
                if let Ok(Some(result)) = tokio::time::timeout(Duration::from_secs(10), answer(stream, &state)).await {
                    let _ = tx.send(result).await;
                }
            });
        }
    });
    let result = tokio::time::timeout(limit, rx.recv()).await;
    server.abort();
    match result {
        Ok(Some(r)) => r,
        _ => Err("The login took too long. Try again.".into()),
    }
}

async fn answer(mut stream: TcpStream, state: &str) -> Option<Result<String, String>> {
    let mut buf = Vec::new();
    let mut part = [0; 2048];
    while !buf.windows(4).any(|w| w == b"\r\n\r\n") && buf.len() < 32_768 {
        match stream.read(&mut part).await {
            Ok(0) | Err(_) => return None,
            Ok(n) => buf.extend_from_slice(&part[..n]),
        }
    }
    let head = String::from_utf8_lossy(&buf);
    let target = head.split_whitespace().nth(1).unwrap_or("/");
    let url = url::Url::parse("http://127.0.0.1").unwrap().join(target).ok();
    let Some(url) = url.filter(|u| u.path() == "/callback") else {
        let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").await;
        return None;
    };
    let get = |k: &str| url.query_pairs().find(|(n, _)| n == k).map(|(_, v)| v.into_owned());
    let result = if get("state").as_deref() != Some(state) {
        Err("That login didn’t start here. Try again.".to_owned())
    } else if get("error").is_some() {
        Err("Spotify login was cancelled.".to_owned())
    } else {
        get("code").ok_or_else(|| "Spotify didn’t finish the login. Try again.".to_owned())
    };
    let (title, text) = match &result {
        Ok(_) => ("You’re in.", "Go back to Alun. You can close this tab."),
        Err(e) => ("That didn’t work.", e.as_str()),
    };
    let page = format!("<!doctype html><meta charset=utf-8><title>Alun</title><style>body{{margin:0;height:100vh;display:grid;place-content:center;padding:0 24px;font:500 18px/1.5 system-ui;background:#ffe3d8;color:#2a1216}}h1{{font-size:64px;letter-spacing:-.045em;line-height:1;margin:0 0 12px}}</style><div><h1>{title}</h1>{text}</div>");
    let _ = stream.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{page}", page.len()).as_bytes()).await;
    let _ = stream.shutdown().await;
    Some(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    async fn visit(limit: Duration, path: &str) -> Result<String, String> {
        let l = listen(0).await.unwrap();
        let at = l.local_addr().unwrap();
        let wait = tokio::spawn(async move { wait_code(l, "abc", limit).await });
        let _idle = TcpStream::connect(at).await.unwrap(); // sambungan kosong dari browser
        for p in ["/favicon.ico", path] {
            if !p.is_empty() {
                let _ = reqwest::get(format!("http://{at}{p}")).await;
            }
        }
        wait.await.unwrap()
    }

    #[test]
    fn challenge_cocok_dengan_rfc7636() {
        assert_eq!(challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
        assert_ne!(Pkce::new().verifier, Pkce::new().verifier);
    }
    #[test]
    fn alamat_login_lengkap() {
        let u = authorize_url("https://accounts.spotify.com", "id1", &Pkce::new());
        assert!(u.starts_with("https://accounts.spotify.com/authorize?client_id=id1&"));
        assert!(u.contains("redirect_uri=http%3A%2F%2F127.0.0.1%3A4173%2Fcallback") && !u.contains("secret"));
    }
    #[tokio::test]
    async fn callback_benar() {
        assert_eq!(visit(Duration::from_secs(5), "/callback?code=xyz&state=abc").await, Ok("xyz".into()));
    }
    #[tokio::test]
    async fn callback_state_salah_ditolak() {
        assert!(visit(Duration::from_secs(5), "/callback?code=xyz&state=lain").await.unwrap_err().contains("didn’t start here"));
    }
    #[tokio::test]
    async fn callback_dibatalkan() {
        assert!(visit(Duration::from_secs(5), "/callback?error=access_denied&state=abc").await.unwrap_err().contains("cancelled"));
    }
    #[tokio::test]
    async fn callback_waktu_habis() {
        assert!(visit(Duration::from_millis(300), "").await.unwrap_err().contains("too long"));
    }
    #[tokio::test]
    async fn port_dipakai_memberi_pesan() {
        let l = listen(0).await.unwrap();
        assert!(listen(l.local_addr().unwrap().port()).await.unwrap_err().contains("Another app is using port"));
    }
}
