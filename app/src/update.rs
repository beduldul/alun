use crate::{api::Spotify, player::Player, store::Saved};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{fs, io::{self, Write}, path::{Path, PathBuf}, sync::{Arc, Mutex, OnceLock}, time::{Duration, Instant}};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

const LATEST: &str = "https://github.com/beduldul/alun/releases/latest/download/latest.json";

#[derive(Default)]
pub struct Fresh {
    eye: OnceLock<reqwest::Client>,
    found: Mutex<Option<Update>>,
    bytes: Mutex<Option<Vec<u8>>>,
}

#[derive(Debug, Default, PartialEq, Serialize, Deserialize)]
struct Carry {
    login: Option<Saved>,
    frame: Option<[f64; 4]>,
}

impl Carry {
    fn write(&self, path: &Path) -> io::Result<()> {
        let _ = fs::remove_file(path);
        let mut options = fs::OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        let mut file = options.open(path)?;
        file.write_all(&serde_json::to_vec(self)?)?;
        file.sync_all()
    }

    fn take(path: &Path) -> Option<Self> {
        let text = fs::read(path).ok()?;
        let _ = fs::remove_file(path);
        serde_json::from_slice(&text).ok()
    }
}

fn carried(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_local_data_dir().ok()?;
    fs::create_dir_all(&dir).ok()?;
    Some(dir.join("carry.json"))
}

fn frame(app: &AppHandle) -> Option<[f64; 4]> {
    let w = app.get_webview_window("main")?;
    if w.is_fullscreen().ok()? || w.is_maximized().ok()? || w.is_minimized().ok()? {
        return None;
    }
    let scale = w.scale_factor().ok()?;
    let (at, size) = (w.outer_position().ok()?.to_logical::<f64>(scale), w.inner_size().ok()?.to_logical::<f64>(scale));
    Some([at.x, at.y, size.width, size.height])
}

fn stuck(exe: &str) -> bool {
    exe.contains("/AppTranslocation/") || exe.starts_with("/Volumes/")
}

pub fn arrive(app: &AppHandle) -> Option<[f64; 4]> {
    let carry = Carry::take(&carried(app)?)?;
    if let Some(saved) = &carry.login {
        app.state::<Spotify>().welcome(saved);
    }
    carry.frame
}

pub const PATIENCE: Duration = Duration::from_secs(30);

async fn unless_stalled<T>(beat: &Mutex<Instant>, patience: Duration, work: impl Future<Output = T>) -> Option<T> {
    tokio::pin!(work);
    loop {
        let left = patience.checked_sub(beat.lock().unwrap().elapsed())?;
        tokio::select! {
            done = &mut work => return Some(done),
            _ = tokio::time::sleep(left + Duration::from_millis(10)) => {}
        }
    }
}

fn points(notes: &str) -> Vec<String> {
    let point = |line: &str| {
        let rest = line.trim_start().strip_prefix(['-', '*'])?;
        let text = rest.starts_with(char::is_whitespace).then(|| rest.trim().replace(['*', '`'], ""))?;
        (!text.is_empty()).then_some(text)
    };
    notes.lines().filter_map(point).take(8).collect()
}

fn numbers(version: &str) -> Option<[u64; 3]> {
    let mut parts = version.split('.').map(|p| p.parse().ok());
    let all = [parts.next()??, parts.next()??, parts.next()??];
    parts.next().is_none().then_some(all)
}

fn newer(place: &str, own: &str) -> Option<String> {
    let tag = place.split_once("/releases/download/v")?.1.split('/').next()?;
    (numbers(tag)? > numbers(own)?).then(|| tag.to_owned())
}

fn eye() -> reqwest::Client {
    let calm = reqwest::redirect::Policy::none();
    reqwest::Client::builder().redirect(calm).timeout(Duration::from_secs(10)).build().unwrap_or_default()
}

#[tauri::command]
pub async fn update_peek(app: AppHandle, fresh: State<'_, Fresh>) -> Result<Option<String>, ()> {
    if cfg!(debug_assertions) && std::env::var_os("ALUN_UPDATE").is_none() {
        return Ok(None);
    }
    let Ok(reply) = fresh.eye.get_or_init(eye).head(LATEST).send().await else { return Ok(None) };
    let place = reply.headers().get(reqwest::header::LOCATION).and_then(|v| v.to_str().ok()).unwrap_or_default();
    Ok(newer(place, &app.package_info().version.to_string()))
}

#[tauri::command]
pub async fn update_check(app: AppHandle, fresh: State<'_, Fresh>) -> Result<Option<Value>, String> {
    if cfg!(debug_assertions) && std::env::var_os("ALUN_UPDATE").is_none() {
        return Ok(None);
    }
    let failed = "Couldn’t check for updates. Check your connection and try again.";
    let updater = app.updater().map_err(|_| failed)?;
    let Some(update) = tokio::time::timeout(PATIENCE, updater.check()).await.map_err(|_| failed)?.map_err(|_| failed)? else { return Ok(None) };
    let exe = std::env::current_exe().unwrap_or_default();
    let reply = json!({ "version": update.version, "notes": points(update.body.as_deref().unwrap_or_default()), "stuck": stuck(&exe.to_string_lossy()) });
    let mut found = fresh.found.lock().unwrap();
    if found.as_ref().is_none_or(|f| f.version != update.version) {
        *fresh.bytes.lock().unwrap() = None;
    }
    *found = Some(update);
    Ok(Some(reply))
}

#[tauri::command]
pub async fn update_fetch(app: AppHandle, fresh: State<'_, Fresh>) -> Result<(), String> {
    if fresh.bytes.lock().unwrap().is_some() {
        return Ok(());
    }
    let Some(update) = fresh.found.lock().unwrap().clone() else { return Err("There’s no update to download.".into()) };
    let beat = Mutex::new(Instant::now());
    let (mut got, mut told) = (0, 0);
    let chunk = |size: usize, total: Option<u64>| {
        *beat.lock().unwrap() = Instant::now();
        got += size as u64;
        let part = total.filter(|t| *t > 0).map_or(0, |t| got * 100 / t);
        if part > told {
            told = part;
            let _ = app.emit_to("main", "update-progress", part.min(100));
        }
    };
    let bytes = unless_stalled(&beat, PATIENCE, update.download(chunk, || {})).await.and_then(Result::ok).ok_or("Couldn’t download the update. Check your connection and try again.")?;
    *fresh.bytes.lock().unwrap() = Some(bytes);
    Ok(())
}

#[tauri::command]
pub async fn update_install(app: AppHandle, fresh: State<'_, Fresh>, spotify: State<'_, Spotify>, player: State<'_, Arc<Player>>) -> Result<(), String> {
    let failed = "Couldn’t install the update. Get it from GitHub instead.";
    let update = fresh.found.lock().unwrap().clone().ok_or(failed)?;
    let bytes = fresh.bytes.lock().unwrap().clone().ok_or(failed)?;
    let rest = player.rest().await;
    let held = spotify.hold().await;
    let path = carried(&app).ok_or(failed)?;
    let login = held.saved.clone().filter(|_| cfg!(target_os = "macos"));
    let moved = login.is_some();
    Carry { login, frame: frame(&app) }.write(&path).map_err(|_| failed)?;
    if moved {
        held.drop_login();
    }
    let done = tauri::async_runtime::spawn_blocking(move || update.install(bytes)).await;
    if matches!(done, Ok(Ok(()))) {
        #[cfg(target_os = "macos")]
        let open = hand_over(&app).await;
        #[cfg(not(target_os = "macos"))]
        let open = false;
        drop(rest);
        std::mem::forget(held);
        if open { crate::leave(&app) } else { app.request_restart() }
        return Ok(());
    }
    if moved {
        held.put_back();
    }
    let _ = fs::remove_file(path);
    Err(failed.into())
}

#[cfg(target_os = "macos")]
pub async fn hand_over(app: &AppHandle) -> bool {
    if app.get_webview_window("main").is_none_or(|w| w.is_fullscreen().unwrap_or(true) || !w.is_visible().unwrap_or(false)) {
        return false;
    }
    let Some(sign) = carried(app).map(|path| path.with_file_name("landed")) else { return false };
    let _ = fs::remove_file(&sign);
    let Ok(program) = tauri::process::current_binary(&app.env()) else { return false };
    tauri_plugin_single_instance::destroy(app);
    let Ok(mut next) = std::process::Command::new(program).env(RELAY, &sign).spawn() else { return false };
    let start = Instant::now();
    while start.elapsed() < Duration::from_secs(12) && !sign.exists() {
        if !matches!(next.try_wait(), Ok(None)) {
            return false;
        }
        tokio::time::sleep(Duration::from_millis(30)).await;
    }
    tokio::time::sleep(Duration::from_millis(220)).await;
    let _ = fs::remove_file(sign);
    true
}

#[cfg(target_os = "macos")]
pub fn outlive() {
    use std::{os::unix::process::parent_id, process::Command, time::Duration};
    let old = parent_id();
    let id = old.to_string();
    let name = Command::new("ps").args(["-o", "comm=", "-p", &id]).output().map(|o| String::from_utf8_lossy(&o.stdout).to_lowercase()).unwrap_or_default();
    if old < 2 || !name.trim_end().ends_with("/alun") {
        return;
    }
    for _ in 0..30 {
        std::thread::sleep(Duration::from_millis(100));
        if parent_id() != old {
            return;
        }
    }
    let _ = Command::new("kill").args(["-9", &id]).status();
}

pub const RELAY: &str = "ALUN_RELAY";

pub fn relayed() -> Option<PathBuf> {
    if cfg!(target_os = "macos") { std::env::var_os(RELAY).map(PathBuf::from) } else { None }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_release_is_seen_in_the_address() {
        let place = |v: &str| format!("https://github.com/beduldul/alun/releases/download/{v}/latest.json");
        assert_eq!(newer(&place("v0.7.10"), "0.7.9").as_deref(), Some("0.7.10"));
        assert_eq!(newer(&place("v1.0.0"), "0.9.9").as_deref(), Some("1.0.0"));
        for (tag, own) in [("v0.7.8", "0.7.8"), ("v0.7.7", "0.7.8"), ("v0.8", "0.7.8"), ("nightly", "0.7.8"), ("v0.8.0-beta", "0.7.8")] {
            assert_eq!(newer(&place(tag), own), None, "{tag}");
        }
        assert_eq!(newer("", "0.7.8"), None);
    }

    #[tokio::test]
    async fn a_silent_download_is_given_up_but_a_slow_one_is_not() {
        let patience = Duration::from_millis(120);
        let beat = Mutex::new(Instant::now());
        let slow = async {
            for _ in 0..6 {
                tokio::time::sleep(Duration::from_millis(40)).await;
                *beat.lock().unwrap() = Instant::now();
            }
            7
        };
        assert_eq!(unless_stalled(&beat, patience, slow).await, Some(7));
        let start = Instant::now();
        assert_eq!(unless_stalled(&beat, patience, std::future::pending::<u8>()).await, None);
        assert!(start.elapsed() < Duration::from_secs(1));
    }

    #[test]
    fn notes_become_short_points() {
        assert_eq!(points("## New\n- Faster **now**\r\n  * `One` more\n-no\n- \nplain"), ["Faster now", "One more"]);
    }

    #[test]
    fn login_and_window_survive_the_update_once() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("carry.json");
        let login = Saved { refresh: "r".into(), client_id: "c".into(), scope: "s".into() };
        let carry = Carry { login: Some(login), frame: Some([10.0, 20.0, 1280.0, 820.0]) };
        carry.write(&path).unwrap();
        carry.write(&path).unwrap();
        #[cfg(unix)]
        assert_eq!(std::os::unix::fs::PermissionsExt::mode(&fs::metadata(&path).unwrap().permissions()) & 0o777, 0o600);
        assert_eq!(Carry::take(&path), Some(carry));
        assert!(!path.exists());
        assert_eq!(Carry::take(&path), None);
    }

    #[test]
    fn knows_when_the_app_cannot_replace_itself() {
        assert!(stuck("/private/var/folders/x/AppTranslocation/A/d/Alun.app/Contents/MacOS/alun"));
        assert!(stuck("/Volumes/Alun/Alun.app/Contents/MacOS/alun"));
        assert!(!stuck("/Applications/Alun.app/Contents/MacOS/alun"));
        assert!(!stuck(r"C:\Users\a\AppData\Local\Alun\alun.exe"));
    }
}
