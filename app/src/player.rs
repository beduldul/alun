use crate::update::PATIENCE;
use futures_util::{SinkExt, StreamExt};
use serde::Serialize;
use serde_json::{Value, json};
use std::{
    path::{Path, PathBuf},
    process::Stdio,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::Command,
    sync::{Notify, mpsc},
};
use tokio_tungstenite::tungstenite::Message;

pub const DEVICE: &str = "Alun Lossless";
#[cfg(target_os = "macos")]
const ARCHIVE: &str = "https://soloist-builds.spotifycdn.com/soloist_release_osx_arm64.tar.gz";
#[cfg(windows)]
const ARCHIVE: &str = "https://soloist-builds.spotifycdn.com/soloist_release_windows_x86_64.zip";
#[cfg(not(any(target_os = "macos", windows)))]
const ARCHIVE: &str = "https://soloist-builds.spotifycdn.com/soloist_release_x86_64.tar.gz";
const EXE: &str = if cfg!(windows) { "soloist.exe" } else { "soloist" };
const EXPIRED: i32 = 10;

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Status {
    pub installed: bool,
    pub keyed: bool,
    pub running: bool,
    pub logged_in: bool,
    pub active: bool,
    pub expired: bool,
}

type Emit = Arc<dyn Fn(&str, Value) + Send + Sync>;

pub struct Player {
    dir: PathBuf,
    archive: String,
    status: Mutex<Status>,
    commands: Mutex<Option<mpsc::UnboundedSender<Value>>>,
    wake: Notify,
    stop: Notify,
    gate: tokio::sync::Mutex<()>,
    #[cfg(target_os = "macos")]
    pid: std::sync::atomic::AtomicI32,
    emit: Emit,
}

impl Player {
    pub fn new(dir: PathBuf, emit: Emit) -> Arc<Self> {
        let archive = ARCHIVE.to_owned();
        #[cfg(debug_assertions)]
        let archive = std::env::var("ALUN_SOLOIST").unwrap_or(archive);
        let p = Arc::new(Self { dir, archive, status: Default::default(), commands: Default::default(), wake: Notify::new(), stop: Notify::new(), gate: Default::default(), #[cfg(target_os = "macos")] pid: Default::default(), emit });
        let (installed, keyed) = (p.exe().is_file(), p.dir.join("keyed").is_file());
        p.set(|s| (s.installed, s.keyed) = (installed, keyed));
        p
    }

    #[cfg(target_os = "macos")]
    pub fn pid(&self) -> Option<i32> {
        Some(self.pid.load(std::sync::atomic::Ordering::Relaxed)).filter(|pid| *pid > 0)
    }

    fn exe(&self) -> PathBuf {
        self.dir.join("bin").join(EXE)
    }
    fn data(&self) -> PathBuf {
        self.dir.join("data")
    }

    pub fn status(&self) -> Status {
        self.status.lock().unwrap().clone()
    }

    fn set(&self, change: impl FnOnce(&mut Status)) {
        let mut s = self.status.lock().unwrap();
        let old = s.clone();
        change(&mut s);
        if *s != old {
            let now = json!(*s);
            drop(s);
            (self.emit)("player-status", now);
        }
    }

    pub async fn install(&self) -> Result<(), String> {
        let io = |e: std::io::Error| format!("Couldn’t save the player: {e}");
        let fresh = self.dir.join("new");
        let _ = tokio::fs::remove_dir_all(&fresh).await;
        tokio::fs::create_dir_all(&fresh).await.map_err(io)?;
        let pack = fresh.join("pack");
        let lost = "Couldn’t download the player. Check your connection and try again.";
        if let Some(path) = self.archive.strip_prefix("file://") {
            tokio::fs::copy(path, &pack).await.map_err(io)?;
        } else {
            let plain = reqwest::Client::builder().no_gzip().build().map_err(|_| lost)?;
            let reply = tokio::time::timeout(PATIENCE, plain.get(&self.archive).send()).await.map_err(|_| lost)?.and_then(|r| r.error_for_status()).map_err(|_| lost)?;
            let total = reply.content_length().unwrap_or(0);
            let (mut file, mut got, mut told) = (tokio::fs::File::create(&pack).await.map_err(io)?, 0u64, 0);
            let mut parts = reply.bytes_stream();
            while let Some(part) = tokio::time::timeout(PATIENCE, parts.next()).await.map_err(|_| lost)? {
                let part = part.map_err(|_| lost)?;
                file.write_all(&part).await.map_err(io)?;
                got += part.len() as u64;
                let percent = (got * 100).checked_div(total).unwrap_or(0);
                if percent != told {
                    told = percent;
                    (self.emit)("player-download", json!(percent));
                }
            }
            file.flush().await.map_err(io)?;
        }
        let ok = quiet(Command::new("tar").arg("-xf").arg("pack").current_dir(&fresh)).status().await.map_err(io)?.success();
        let exe = find(&fresh, EXE).filter(|_| ok).ok_or("The download looks broken. Try again.")?;
        let _gate = self.gate.lock().await;
        self.halt().await;
        let bin = self.dir.join("bin");
        let _ = tokio::fs::remove_dir_all(&bin).await;
        tokio::fs::rename(exe.parent().unwrap_or(&fresh), &bin).await.map_err(io)?;
        let _ = tokio::fs::remove_file(bin.join("pack")).await;
        let _ = tokio::fs::remove_dir_all(&fresh).await;
        self.set(|s| (s.installed, s.expired) = (true, false));
        self.wake.notify_one();
        Ok(())
    }

    pub async fn key(&self, key: &str) -> Result<(), String> {
        let key = key.trim();
        if key.is_empty() || key.len() > 4096 || !key.bytes().all(|b| b.is_ascii_graphic()) {
            return Err("That doesn’t look like a Soloist API key. Copy it again from the dashboard.".into());
        }
        let bad = "Couldn’t save the key. Try again.";
        let _gate = self.gate.lock().await;
        self.halt().await;
        tokio::fs::create_dir_all(self.data()).await.map_err(|_| bad)?;
        let mut child = quiet(Command::new(self.exe()).arg("setup-api-key").arg("--data-dir").arg(self.data())).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).kill_on_drop(true).spawn().map_err(|_| bad)?;
        let mut stdin = child.stdin.take().ok_or(bad)?;
        stdin.write_all(format!("{key}\n").as_bytes()).await.map_err(|_| bad)?;
        drop(stdin);
        let done = tokio::time::timeout(Duration::from_secs(20), child.wait()).await.map_err(|_| bad)?.map_err(|_| bad)?;
        if !done.success() {
            return Err(bad.into());
        }
        let _ = tokio::fs::write(self.dir.join("keyed"), "").await;
        self.set(|s| s.keyed = true);
        self.wake.notify_one();
        Ok(())
    }

    pub fn send(&self, command: &str, args: &Value) -> bool {
        let messages = translate(command, args);
        let link = self.commands.lock().unwrap();
        !messages.is_empty() && link.as_ref().is_some_and(|l| messages.into_iter().all(|m| l.send(m).is_ok()))
    }

    pub fn revive(&self) {
        self.stop.notify_waiters();
        self.wake.notify_one();
    }

    pub async fn rest(&self) -> Option<tokio::sync::MutexGuard<'_, ()>> {
        let gate = tokio::time::timeout(Duration::from_secs(2), self.gate.lock()).await.ok();
        self.halt().await;
        gate
    }

    async fn halt(&self) {
        for _ in 0..50 {
            if !self.status().running {
                return;
            }
            self.stop.notify_waiters();
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    }

    pub async fn watch(self: Arc<Self>) {
        let mut wait = 1;
        loop {
            let gate = self.gate.lock().await;
            let s = self.status();
            if !s.installed || !s.keyed || s.expired {
                drop(gate);
                self.wake.notified().await;
                wait = 1;
                continue;
            }
            let began = std::time::Instant::now();
            match self.run(gate).await {
                End::Expired => self.set(|s| s.expired = true),
                End::Asked => {}
                End::Died => {
                    if began.elapsed() > Duration::from_secs(60) {
                        wait = 1;
                    }
                    tokio::select! { _ = tokio::time::sleep(Duration::from_secs(wait)) => {}, _ = self.wake.notified() => {} }
                    wait = (wait * 2).min(30);
                }
            }
        }
    }

    async fn run(&self, gate: tokio::sync::MutexGuard<'_, ()>) -> End {
        let _ = tokio::fs::create_dir_all(self.data()).await;
        self.clean().await;
        for old in ["ws.addr", "ws.port"] {
            let _ = tokio::fs::remove_file(self.data().join(old)).await;
        }
        let mut cmd = Command::new(self.exe());
        cmd.args(["--device-name", DEVICE, "--ws", "127.0.0.1:0", "--initial-volume", "60", "--cache-size", "1024", "--integrator-name", "alun", "--data-dir"]).arg(self.data()).arg("--cache-dir").arg(self.dir.join("cache"));
        let Ok(mut child) = quiet(&mut cmd).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::piped()).kill_on_drop(true).spawn() else { return End::Died };
        if let Some(err) = child.stderr.take() {
            tokio::spawn(async move {
                let mut lines = BufReader::new(err).lines();
                while let Ok(Some(_)) = lines.next_line().await {}
            });
        }
        let _guard = child.id().and_then(guard);
        #[cfg(target_os = "macos")]
        self.pid.store(child.id().unwrap_or(0) as i32, std::sync::atomic::Ordering::Relaxed);
        self.set(|s| s.running = true);
        drop(gate);
        let end = tokio::select! {
            code = child.wait() => if code.ok().and_then(|c| c.code()) == Some(EXPIRED) { End::Expired } else { End::Died },
            _ = self.stop.notified() => { let _ = child.kill().await; End::Asked }
            _ = self.talk() => End::Died,
        };
        #[cfg(target_os = "macos")]
        self.pid.store(0, std::sync::atomic::Ordering::Relaxed);
        *self.commands.lock().unwrap() = None;
        self.set(|s| (s.running, s.logged_in, s.active) = (false, false, false));
        end
    }

    async fn clean(&self) {
        let Some(pid) = tokio::fs::read_to_string(self.data().join("soloist.pid")).await.ok().and_then(|p| p.trim().parse::<u32>().ok()) else { return };
        if tokio::task::spawn_blocking(move || end(pid)).await.unwrap_or(false) {
            tokio::time::sleep(Duration::from_millis(500)).await;
        }
    }

    async fn talk(&self) {
        loop {
            tokio::time::sleep(Duration::from_millis(250)).await;
            let Ok(port) = tokio::fs::read_to_string(self.data().join("ws.port")).await else { continue };
            let Ok((socket, _)) = tokio_tungstenite::connect_async(format!("ws://127.0.0.1:{}", port.trim())).await else { continue };
            let (mut out, mut inbox) = socket.split();
            let (tx, mut rx) = mpsc::unbounded_channel::<Value>();
            *self.commands.lock().unwrap() = Some(tx);
            loop {
                tokio::select! {
                    message = inbox.next() => match message {
                        Some(Ok(Message::Text(t))) => if let Ok(v) = serde_json::from_str::<Value>(&t) { self.hear(v) },
                        Some(Ok(_)) => {}
                        _ => break,
                    },
                    Some(v) = rx.recv() => if out.send(Message::text(v.to_string())).await.is_err() { break },
                }
            }
            *self.commands.lock().unwrap() = None;
        }
    }

    fn hear(&self, v: Value) {
        let active = v["is_active"].as_bool();
        match v["type"].as_str() {
            Some("auth_state") => self.set(|s| (s.logged_in, s.active) = (v["logged_in"] == true, active == Some(true))),
            Some("playback_state" | "device_changed") => self.set(|s| s.active = active.unwrap_or(s.active)),
            _ => {}
        }
        (self.emit)("player", v);
    }
}

enum End {
    Expired,
    Asked,
    Died,
}

fn guard(pid: u32) -> Option<tokio::process::Child> {
    if cfg!(test) {
        return None;
    }
    quiet(Command::new(std::env::current_exe().ok()?).arg("--guard").arg(pid.to_string())).stdin(Stdio::piped()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().ok()
}

pub fn stand_guard(pid: u32) {
    let _ = std::io::copy(&mut std::io::stdin(), &mut std::io::sink());
    end(pid);
}

fn end(pid: u32) -> bool {
    let run = |cmd: &str, args: &[&str]| {
        let mut c = std::process::Command::new(cmd);
        #[cfg(windows)]
        std::os::windows::process::CommandExt::creation_flags(&mut c, 0x0800_0000);
        c.args(args).output().map(|o| String::from_utf8_lossy(&o.stdout).into_owned()).unwrap_or_default()
    };
    let id = pid.to_string();
    if cfg!(windows) {
        run("taskkill", &["/F", "/PID", &id, "/FI", "IMAGENAME eq soloist.exe"]).contains("SUCCESS")
    } else if run("ps", &["-o", "command=", "-p", &id]).contains("soloist") {
        run("kill", &[&id]);
        true
    } else {
        false
    }
}

fn quiet(cmd: &mut Command) -> &mut Command {
    #[cfg(windows)]
    cmd.creation_flags(0x0800_0000);
    cmd
}

fn find(dir: &Path, name: &str) -> Option<PathBuf> {
    let mut later = vec![];
    for e in std::fs::read_dir(dir).ok()?.flatten() {
        let p = e.path();
        if p.is_dir() {
            later.push(p);
        } else if e.file_name() == name {
            return Some(p);
        }
    }
    later.iter().find_map(|d| find(d, name))
}

fn translate(command: &str, args: &Value) -> Vec<Value> {
    let one = |c: &str| vec![json!({ "type": "command", "command": c })];
    let with = |c: &str, k: &str, v: Value| json!({ "type": "command", "command": c, k: v });
    match command {
        "resume" => one("play"),
        "pause" => one("pause"),
        "next" => one("skip_next"),
        "prev" => one("skip_prev"),
        "activate" => one("activate"),
        "state" => one("get_state"),
        "seek" => vec![with("seek", "position_ms", args.clone())],
        "vol" => vec![with("set_volume", "volume", args.clone())],
        "shuffle" => vec![with("set_shuffle", "enabled", args.clone())],
        "repeat" => {
            let (track, context) = (json!(args == "track"), json!(args == "context"));
            let (track, context) = (with("set_repeat_track", "enabled", track), with("set_repeat_context", "enabled", context));
            if args == "track" { vec![context, track] } else { vec![track, context] }
        }
        _ => vec![],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn translates_commands() {
        let names = |a: &str| translate("repeat", &json!(a)).iter().map(|m| format!("{}={}", m["command"].as_str().unwrap(), m["enabled"])).collect::<Vec<_>>();
        assert_eq!(names("track"), ["set_repeat_context=false", "set_repeat_track=true"]);
        assert_eq!(names("context"), ["set_repeat_track=false", "set_repeat_context=true"]);
        assert_eq!(names("off"), ["set_repeat_track=false", "set_repeat_context=false"]);
        assert_eq!(translate("seek", &json!(30000)), [json!({"type": "command", "command": "seek", "position_ms": 30000})]);
        assert!(translate("erase", &Value::Null).is_empty());
    }

    #[cfg(unix)]
    mod fake_soloist {
        use super::*;
        use std::os::unix::fs::PermissionsExt;

        fn fake(run: &str) -> (tempfile::TempDir, Arc<Player>) {
            let dir = tempfile::tempdir().unwrap();
            let bin = dir.path().join("bin");
            std::fs::create_dir_all(&bin).unwrap();
            let log = dir.path().display().to_string();
            std::fs::write(bin.join("soloist"), format!("#!/bin/sh\necho \"$@\" >> '{log}/args'\nif [ \"$1\" = setup-api-key ]; then cat > '{log}/stdin'; exit 0; fi\n{run}\n")).unwrap();
            std::fs::set_permissions(bin.join("soloist"), PermissionsExt::from_mode(0o755)).unwrap();
            let p = Player::new(dir.path().into(), Arc::new(|_, _| {}));
            (dir, p)
        }
        fn starts(dir: &tempfile::TempDir) -> usize {
            std::fs::read_to_string(dir.path().join("args")).unwrap_or_default().matches("--device-name").count()
        }

        #[tokio::test]
        async fn sends_key_through_stdin() {
            let (dir, p) = fake("exit 1");
            p.key("  secret-123 ").await.unwrap();
            assert_eq!(std::fs::read_to_string(dir.path().join("stdin")).unwrap(), "secret-123\n");
            assert!(!std::fs::read_to_string(dir.path().join("args")).unwrap().contains("secret"));
            assert!(p.status().keyed);
        }
        #[tokio::test]
        async fn rejects_bad_keys() {
            let (dir, p) = fake("exit 1");
            for bad in ["", "  ", "two words", "key\u{e9}", &"x".repeat(4097)] {
                assert!(p.key(bad).await.is_err());
            }
            assert!(!dir.path().join("stdin").exists() && !p.status().keyed);
        }
        #[tokio::test]
        async fn exit_code_10_means_expired() {
            let (dir, p) = fake("exit 10");
            p.key("k").await.unwrap();
            let w = tokio::spawn(p.clone().watch());
            tokio::time::sleep(Duration::from_millis(1800)).await;
            assert!(p.status().expired);
            assert_eq!(starts(&dir), 1);
            w.abort();
        }
        #[tokio::test]
        async fn restarts_after_crash() {
            let (dir, p) = fake("exit 1");
            p.key("k").await.unwrap();
            let w = tokio::spawn(p.clone().watch());
            tokio::time::sleep(Duration::from_millis(3700)).await;
            assert_eq!(starts(&dir), 3);
            w.abort();
        }
        #[tokio::test]
        async fn new_key_replaces_running_process() {
            let (dir, p) = fake("exec sleep 30");
            p.key("a").await.unwrap();
            let w = tokio::spawn(p.clone().watch());
            tokio::time::sleep(Duration::from_millis(500)).await;
            assert!(p.status().running);
            p.key("b").await.unwrap();
            tokio::time::sleep(Duration::from_millis(600)).await;
            assert!(p.status().running && starts(&dir) == 2);
            w.abort();
        }
        #[tokio::test]
        async fn revive_restarts_a_stuck_process() {
            let (dir, p) = fake("exec sleep 30");
            p.key("k").await.unwrap();
            let w = tokio::spawn(p.clone().watch());
            tokio::time::sleep(Duration::from_millis(500)).await;
            assert!(p.status().running && starts(&dir) == 1);
            p.revive();
            tokio::time::sleep(Duration::from_millis(900)).await;
            assert!(p.status().running && starts(&dir) == 2);
            w.abort();
        }
        #[tokio::test]
        async fn stays_stopped_while_quitting() {
            let (dir, p) = fake("exec sleep 30");
            p.key("k").await.unwrap();
            let w = tokio::spawn(p.clone().watch());
            tokio::time::sleep(Duration::from_millis(500)).await;
            assert!(p.status().running);
            let rest = p.rest().await;
            tokio::time::sleep(Duration::from_millis(900)).await;
            assert!(rest.is_some() && !p.status().running && starts(&dir) == 1);
            drop(rest);
            tokio::time::sleep(Duration::from_millis(500)).await;
            assert!(p.status().running && starts(&dir) == 2);
            w.abort();
        }
        #[tokio::test]
        async fn installs_from_archive() {
            let (dir, _) = fake("exit 1");
            let pack = dir.path().join("s.tar.gz");
            assert!(std::process::Command::new("tar").arg("-czf").arg(&pack).arg("-C").arg(dir.path().join("bin")).arg("soloist").status().unwrap().success());
            let home = tempfile::tempdir().unwrap();
            let mut p = Player::new(home.path().into(), Arc::new(|_, _| {}));
            Arc::get_mut(&mut p).unwrap().archive = format!("file://{}", pack.display());
            p.install().await.unwrap();
            assert!(p.exe().is_file() && p.status().installed && !home.path().join("new").exists());
        }
    }
}
