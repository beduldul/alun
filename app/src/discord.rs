use serde::Deserialize;
use serde_json::{Value, json};
use std::{io, time::Duration};
use tauri::State;
use tokio::{io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt}, sync::Mutex, time::timeout};

trait Pipe: AsyncRead + AsyncWrite + Send + Unpin {}
impl<T: AsyncRead + AsyncWrite + Send + Unpin> Pipe for T {}

const HELLO: u32 = 0;
const FRAME: u32 = 1;
const CLOSE: u32 = 2;
const PING: u32 = 3;
const PONG: u32 = 4;

#[derive(Default)]
pub struct Discord(Mutex<Option<(String, Box<dyn Pipe>)>>);

#[derive(Deserialize)]
pub struct Song {
    title: String,
    artist: String,
    album: String,
    cover: Option<String>,
    link: Option<String>,
    start: Option<u64>,
    end: Option<u64>,
}

fn fits(text: &str) -> String {
    let short: String = text.chars().take(120).collect();
    if short.chars().count() < 2 { format!("{short}\u{2800}") } else { short }
}

fn activity(song: &Song) -> Value {
    let mut out = json!({ "type": 2, "details": fits(&song.title), "state": fits(&song.artist), "instance": false });
    if let (Some(start), Some(end)) = (song.start, song.end) {
        out["timestamps"] = json!({ "start": start, "end": end });
    }
    if let Some(cover) = song.cover.as_ref().filter(|c| c.starts_with("https://") && c.len() < 256) {
        out["assets"] = json!({ "large_image": cover, "large_text": fits(&song.album) });
    }
    if let Some(link) = song.link.as_ref().filter(|l| l.starts_with("https://open.spotify.com/")) {
        out["buttons"] = json!([{ "label": "Listen on Spotify", "url": link }]);
    }
    out
}

async fn send(pipe: &mut dyn Pipe, kind: u32, body: &Value) -> io::Result<()> {
    let text = body.to_string();
    let mut frame = Vec::with_capacity(8 + text.len());
    frame.extend(kind.to_le_bytes());
    frame.extend((text.len() as u32).to_le_bytes());
    frame.extend(text.as_bytes());
    pipe.write_all(&frame).await?;
    pipe.flush().await
}

async fn hear(pipe: &mut dyn Pipe) -> io::Result<Value> {
    loop {
        let mut head = [0; 8];
        pipe.read_exact(&mut head).await?;
        let [kind, long] = [0, 4].map(|at| u32::from_le_bytes([head[at], head[at + 1], head[at + 2], head[at + 3]]));
        if long > 1 << 20 {
            return Err(io::ErrorKind::InvalidData.into());
        }
        let mut body = vec![0; long as usize];
        pipe.read_exact(&mut body).await?;
        let body = serde_json::from_slice(&body).unwrap_or_default();
        match kind {
            CLOSE => return Err(io::ErrorKind::ConnectionAborted.into()),
            PING => send(pipe, PONG, &body).await?,
            _ => return Ok(body),
        }
    }
}

#[cfg(unix)]
async fn dial() -> Option<Box<dyn Pipe>> {
    let dirs = ["XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"].into_iter().filter_map(std::env::var_os).map(std::path::PathBuf::from).chain(["/tmp".into()]);
    for dir in dirs {
        for n in 0..10 {
            if let Ok(pipe) = tokio::net::UnixStream::connect(dir.join(format!("discord-ipc-{n}"))).await {
                return Some(Box::new(pipe));
            }
        }
    }
    None
}

#[cfg(windows)]
async fn dial() -> Option<Box<dyn Pipe>> {
    (0..10).find_map(|n| tokio::net::windows::named_pipe::ClientOptions::new().open(format!(r"\\.\pipe\discord-ipc-{n}")).ok()).map(|p| Box::new(p) as Box<dyn Pipe>)
}

async fn meet(pipe: &mut dyn Pipe, id: &str) -> io::Result<()> {
    send(pipe, HELLO, &json!({ "v": 1, "client_id": id })).await?;
    let answer = hear(pipe).await?;
    if answer["evt"] == "READY" { Ok(()) } else { Err(io::ErrorKind::PermissionDenied.into()) }
}

async fn tell(pipe: &mut dyn Pipe, song: Option<&Song>) -> io::Result<()> {
    let args = json!({ "pid": std::process::id(), "activity": song.map(activity) });
    send(pipe, FRAME, &json!({ "cmd": "SET_ACTIVITY", "args": args, "nonce": rand::random::<u64>().to_string() })).await?;
    hear(pipe).await.map(drop)
}

async fn soon<T>(work: impl Future<Output = io::Result<T>>) -> io::Result<T> {
    timeout(Duration::from_secs(3), work).await.unwrap_or_else(|_| Err(io::ErrorKind::TimedOut.into()))
}

#[tauri::command]
pub async fn presence(id: String, song: Option<Song>, discord: State<'_, Discord>) -> Result<bool, ()> {
    if id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit()) {
        return Ok(false);
    }
    let mut line = discord.0.lock().await;
    for _ in 0..2 {
        if line.as_ref().is_none_or(|(known, _)| *known != id) {
            *line = None;
            if song.is_none() {
                return Ok(false);
            }
            let Some(mut pipe) = dial().await else { return Ok(false) };
            if soon(meet(&mut *pipe, &id)).await.is_err() {
                return Ok(false);
            }
            *line = Some((id.clone(), pipe));
        }
        if let Some((_, pipe)) = line.as_mut()
            && soon(tell(&mut **pipe, song.as_ref())).await.is_ok()
        {
            return Ok(true);
        }
        *line = None;
    }
    Ok(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn song() -> Song {
        Song { title: "A".into(), artist: "Oru".into(), album: "Paper Moons".into(), cover: Some("https://i.scdn.co/image/x".into()), link: Some("https://open.spotify.com/track/x".into()), start: Some(10), end: Some(20) }
    }

    #[test]
    fn a_song_becomes_a_listening_status() {
        let a = activity(&song());
        assert_eq!((&a["type"], &a["details"], &a["state"]), (&json!(2), &json!("A\u{2800}"), &json!("Oru")));
        assert_eq!(a["timestamps"], json!({ "start": 10, "end": 20 }));
        assert_eq!(a["assets"]["large_text"], "Paper Moons");
        let bare = activity(&Song { cover: Some("data:x".into()), link: Some("https://elsewhere.test".into()), start: None, ..song() });
        assert!(bare["assets"].is_null() && bare["buttons"].is_null() && bare["timestamps"].is_null());
    }

    #[tokio::test]
    async fn talks_the_way_discord_expects() {
        let (mut ours, mut theirs) = tokio::io::duplex(1 << 14);
        let server = tokio::spawn(async move {
            let hello = hear(&mut theirs).await.unwrap();
            send(&mut theirs, FRAME, &json!({ "evt": "READY" })).await.unwrap();
            send(&mut theirs, PING, &json!({ "n": 1 })).await.unwrap();
            let pong = hear(&mut theirs).await.unwrap();
            let first = hear(&mut theirs).await.unwrap();
            send(&mut theirs, FRAME, &json!({})).await.unwrap();
            (hello, pong, first)
        });
        meet(&mut ours, "123").await.unwrap();
        tell(&mut ours, Some(&song())).await.unwrap();
        let (hello, pong, first) = server.await.unwrap();
        assert_eq!(hello, json!({ "v": 1, "client_id": "123" }));
        let set = if first["cmd"].is_null() { &pong } else { &first };
        assert_eq!(set["cmd"], "SET_ACTIVITY");
        assert_eq!(set["args"]["activity"]["state"], "Oru");
    }
}
