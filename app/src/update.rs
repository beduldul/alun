use crate::{api::Spotify, player::Player, store::Saved};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{fs, io::{self, Write}, path::{Path, PathBuf}, sync::{Arc, Mutex}};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct Fresh {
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

#[tauri::command]
pub async fn update_check(app: AppHandle, fresh: State<'_, Fresh>) -> Result<Option<Value>, String> {
    if cfg!(debug_assertions) && std::env::var_os("ALUN_UPDATE").is_none() {
        return Ok(None);
    }
    let failed = |_| "Couldn’t check for updates. Check your connection and try again.".to_string();
    let Some(update) = app.updater().map_err(failed)?.check().await.map_err(failed)? else { return Ok(None) };
    let exe = std::env::current_exe().unwrap_or_default();
    let reply = json!({ "version": update.version, "notes": update.body, "stuck": stuck(&exe.to_string_lossy()) });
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
    let (mut got, mut told) = (0, 0);
    let chunk = |size: usize, total: Option<u64>| {
        got += size as u64;
        let part = total.filter(|t| *t > 0).map_or(0, |t| got * 100 / t);
        if part > told {
            told = part;
            let _ = app.emit_to("main", "update-progress", part.min(100));
        }
    };
    let bytes = update.download(chunk, || {}).await.map_err(|_| "Couldn’t download the update. Check your connection and try again.")?;
    *fresh.bytes.lock().unwrap() = Some(bytes);
    Ok(())
}

#[tauri::command]
pub async fn update_install(app: AppHandle, fresh: State<'_, Fresh>, spotify: State<'_, Spotify>, player: State<'_, Arc<Player>>) -> Result<(), String> {
    let failed = "Couldn’t install the update. Get it from GitHub instead.";
    let update = fresh.found.lock().unwrap().clone().ok_or(failed)?;
    let bytes = fresh.bytes.lock().unwrap().clone().ok_or(failed)?;
    let _rest = player.rest().await;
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
        app.restart();
    }
    if moved {
        held.put_back();
    }
    let _ = fs::remove_file(path);
    Err(failed.into())
}

#[cfg(test)]
mod tests {
    use super::*;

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
