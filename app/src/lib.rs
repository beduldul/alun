mod api;
mod auth;
mod cover;
mod discord;
mod dye;
mod journal;
mod latin;
#[cfg(target_os = "macos")]
mod loom;
mod lyrics;
mod names;
mod net;
mod paint;
mod pair;
mod parcel;
#[cfg(debug_assertions)]
mod probe;
mod player;
mod radio;
mod reading;
mod reel;
mod seek;
mod shell;
mod smooth;
mod store;
#[cfg(windows)]
mod taskbar;
mod tone;
mod update;
mod wide;

use api::{Reply, Spotify};
use player::Player;
use serde_json::{Value, json};
use std::{sync::{Arc, atomic::{AtomicBool, Ordering}}, time::Duration};
use store::Store;
use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent, State, WebviewUrl, WebviewWindowBuilder, webview::PageLoadEvent, window::Color};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Notify;

#[derive(Default)]
struct Waiting(Notify);

#[tauri::command]
async fn session(spotify: State<'_, Spotify>) -> Result<Option<Value>, ()> {
    Ok(spotify.session().await.map(|s| json!({ "scope": s.scope })))
}

#[tauri::command]
async fn login(app: AppHandle, client_id: String, spotify: State<'_, Spotify>, waiting: State<'_, Waiting>) -> Result<Value, String> {
    waiting.0.notify_waiters();
    let pkce = auth::Pkce::new();
    let listener = auth::listen(auth::PORT).await?;
    app.opener().open_url(auth::authorize_url(&spotify.accounts, &client_id, &pkce), None::<&str>).map_err(|_| "Couldn’t open your browser.")?;
    let code = tokio::select! {
        code = auth::wait_code(listener, &pkce.state, Duration::from_secs(300)) => code?,
        _ = waiting.0.notified() => return Err(String::new()),
    };
    let saved = spotify.exchange(&client_id, &code, &pkce).await?;
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_focus();
    }
    Ok(json!({ "scope": saved.scope }))
}

#[tauri::command]
async fn logout(app: AppHandle, spotify: State<'_, Spotify>) -> Result<(), ()> {
    spotify.logout().await;
    if let Some(w) = app.get_webview_window("main") {
        for c in w.cookies().unwrap_or_default().into_iter().filter(|c| c.domain().is_some_and(|d| d.trim_start_matches('.').ends_with("spotify.com"))) {
            let _ = w.delete_cookie(c);
        }
    }
    Ok(())
}

#[tauri::command]
async fn spotify(method: String, path: String, body: Option<Value>, spotify: State<'_, Spotify>) -> Result<Reply, ()> {
    Ok(spotify.request(&method, &path, body).await)
}

#[tauri::command]
async fn web_login(app: AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("signin") {
        return w.set_focus().map_err(|e| e.to_string());
    }
    let url = "https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F";
    let signin = WebviewWindowBuilder::new(&app, "signin", WebviewUrl::External(url.parse().expect("valid login address")))
        .title("Log in to Spotify")
        .inner_size(480.0, 760.0)
        .on_page_load(|w, page| {
            if page.event() == PageLoadEvent::Finished && page.url().host_str() == Some("open.spotify.com") {
                let _ = w.app_handle().emit_to("main", "web-login", ());
                let _ = w.close();
            }
        });
    smooth::tune(signin).build().map(drop).map_err(|e| e.to_string())
}

#[tauri::command]
async fn token(spotify: State<'_, Spotify>) -> Result<Option<String>, ()> {
    Ok(spotify.token().await)
}

#[tauri::command]
fn player_status(player: State<'_, Arc<Player>>) -> player::Status {
    player.status()
}

#[tauri::command]
async fn player_install(player: State<'_, Arc<Player>>) -> Result<(), String> {
    player.install().await
}

#[tauri::command]
async fn player_key(key: String, player: State<'_, Arc<Player>>) -> Result<(), String> {
    player.key(&key).await
}

#[tauri::command]
fn player_send(command: String, args: Value, player: State<'_, Arc<Player>>) -> bool {
    player.send(&command, &args)
}

#[tauri::command]
fn reconnect(spotify: State<'_, Spotify>) {
    spotify.reconnect();
}

#[tauri::command]
fn player_revive(player: State<'_, Arc<Player>>) {
    player.revive();
}

fn lyric_shelf() -> String {
    #[cfg(debug_assertions)]
    if let Ok(url) = std::env::var("ALUN_LYRICS") {
        return url;
    }
    "https://lrclib.net/api".into()
}

fn client(service: String) -> Spotify {
    #[cfg(debug_assertions)]
    if let Ok(url) = std::env::var("ALUN_FAKE") {
        let saved = store::Saved { refresh: "fake".into(), client_id: "fake".into(), scope: std::env::var("ALUN_SCOPE").unwrap_or_default() };
        let store = if real_store() { Store::System(service) } else { Store::Memory(Some(saved.clone()).into()) };
        if store.load().is_none() {
            let _ = store.save(&saved);
        }
        return Spotify::new(format!("{url}/v1"), url, store);
    }
    #[cfg(debug_assertions)]
    let store = if testing() { Store::Memory(None.into()) } else { Store::System(service) };
    #[cfg(not(debug_assertions))]
    let store = Store::System(service);
    Spotify::new("https://api.spotify.com/v1".into(), "https://accounts.spotify.com".into(), store)
}

#[tauri::command]
fn startup(app: AppHandle, on: Option<bool>) -> Result<bool, String> {
    let agent = app.autolaunch();
    match on {
        Some(true) => agent.enable().map_err(|e| e.to_string())?,
        Some(false) => agent.disable().map_err(|e| e.to_string())?,
        None => {}
    }
    agent.is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_picture(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("No picture".into()) };
    let kind = match bytes.get(..8) {
        Some(b"\x89PNG\r\n\x1a\n") => "png",
        Some([_, _, _, _, b'f', b't', b'y', b'p']) => "mp4",
        _ => return Err("Not a picture".into()),
    };
    let quiet = request.headers().get("quiet").is_some_and(|q| !q.is_empty());
    let asked = request.headers().get("name").and_then(|n| n.to_str().ok()).unwrap_or_default();
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let file = free_name(&dir, &picture_name(asked), kind);
    tokio::fs::write(&file, bytes).await.map_err(|e| e.to_string())?;
    if !testing() && !quiet {
        let _ = app.opener().reveal_item_in_dir(&file);
    }
    Ok(())
}

fn picture_name(asked: &str) -> String {
    let text: String = url::form_urlencoded::parse(format!("n={asked}").as_bytes()).next().map(|(_, v)| v.into_owned()).unwrap_or_default();
    let stem: String = text.trim_end_matches(".png").trim_end_matches(".mp4").chars().filter(|c| c.is_alphanumeric() || *c == ' ').take(80).collect();
    if stem.trim().is_empty() { "Alun".into() } else { stem.trim().into() }
}

fn free_name(dir: &std::path::Path, stem: &str, kind: &str) -> std::path::PathBuf {
    let first = dir.join(format!("{stem}.{kind}"));
    if !first.exists() {
        return first;
    }
    (2..).map(|n| dir.join(format!("{stem} {n}.{kind}"))).find(|p| !p.exists()).expect("a free file name")
}

pub use player::stand_guard;

static SHOWN: AtomicBool = AtomicBool::new(false);
static WIDE: AtomicBool = AtomicBool::new(false);

fn appear(app: &AppHandle, color: Option<[u8; 3]>) {
    let Some(w) = app.get_webview_window("main").filter(|_| !SHOWN.swap(true, Ordering::Relaxed)) else { return };
    if let Some([r, g, b]) = color {
        let _ = w.as_ref().window_ref().set_background_color(Some(Color(r, g, b, 255)));
    }
    if WIDE.load(Ordering::Relaxed) {
        let _ = w.maximize();
    }
    let relay = update::relayed().is_some();
    if relay {
        clear(&w, 0.0);
    }
    let _ = w.show();
    if relay {
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_millis(1500)).await;
            landed(app);
        });
    }
    if !testing() {
        let _ = w.set_focus();
    }
}

fn roomy(w: &tauri::Window) {
    let on = |state: tauri::Result<bool>| state.unwrap_or(true);
    if !WIDE.load(Ordering::Relaxed) || !SHOWN.load(Ordering::Relaxed) || on(w.is_maximized()) || on(w.is_minimized()) || on(w.is_fullscreen()) || !on(w.is_visible()) {
        return;
    }
    WIDE.store(false, Ordering::Relaxed);
    let Ok(Some(m)) = w.current_monitor() else { return };
    let (work, scale) = (m.work_area(), m.scale_factor());
    let (at, size) = (work.position.to_logical::<f64>(scale), work.size.to_logical::<f64>(scale));
    let [x, y, width, height] = fit([at.x, at.y, size.width, size.height]);
    let _ = w.set_size(tauri::LogicalSize::new(width, height));
    let _ = w.set_position(tauri::LogicalPosition::new(x, y));
}

fn clear(w: &tauri::WebviewWindow, amount: f64) {
    #[cfg(target_os = "macos")]
    let _ = w.clone().run_on_main_thread({
        let w = w.clone();
        move || unsafe {
            if let Ok(window) = w.ns_window() {
                let _: () = objc2::msg_send![window as *mut objc2::runtime::AnyObject, setAlphaValue: amount];
            }
        }
    });
    #[cfg(not(target_os = "macos"))]
    let _ = (w, amount);
}

#[tauri::command]
fn landed(app: AppHandle) {
    static ONCE: AtomicBool = AtomicBool::new(false);
    let Some(sign) = update::relayed().filter(|_| !ONCE.swap(true, Ordering::Relaxed)) else { return };
    if let Some(w) = app.get_webview_window("main") {
        clear(&w, 1.0);
    }
    let _ = std::fs::write(sign, "");
    #[cfg(target_os = "macos")]
    std::thread::spawn(update::outlive);
}

#[tauri::command]
fn ready(app: AppHandle, color: [u8; 3]) {
    appear(&app, Some(color));
}

fn settle(player: Arc<Player>) {
    let (done, wait) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        if let Ok(own) = tokio::runtime::Builder::new_current_thread().enable_time().build() {
            std::mem::forget(own.block_on(player.rest()));
        }
        let _ = done.send(());
    });
    let _ = wait.recv_timeout(Duration::from_millis(1500));
}

pub(crate) fn leave(app: &AppHandle) {
    must_end();
    for w in app.webview_windows().into_values() {
        let _ = w.hide();
    }
    app.exit(0);
}

pub(crate) fn must_end() {
    unsafe extern "C" {
        fn _exit(code: i32) -> !;
    }
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(5));
        unsafe { _exit(0) }
    });
}

fn testing() -> bool {
    cfg!(debug_assertions) && std::env::var_os("ALUN_TEST").is_some()
}

fn real_store() -> bool {
    cfg!(debug_assertions) && std::env::var_os("ALUN_STORE").is_some()
}

fn fit([x, y, width, height]: [f64; 4]) -> [f64; 4] {
    let (w, h) = ((width - 32.0).min(1280.0), (height - 32.0).min(820.0));
    [x + (width - w) / 2.0, y + (height - h) / 2.0, w, h]
}

pub fn run() {
    let context = tauri::generate_context!();
    let service = context.config().identifier.clone();
    let mut builder = tauri::Builder::default();
    if !testing() || real_store() {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _| {
            shell::show_main(app);
            parcel::knock(app, args);
        }));
    }
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|w, e| {
            #[cfg(target_os = "macos")]
            if let Some(looms) = w.try_state::<loom::Looms>() {
                match e {
                    WindowEvent::Destroyed => looms.forget(w.label()),
                    WindowEvent::Moved(_) | WindowEvent::Focused(true) => looms.follow(w),
                    _ => {}
                }
            }
            if let ("main", WindowEvent::Resized(_)) = (w.label(), e) {
                roomy(w);
                smooth::rest(w);
                wide::watch(w);
            }
            if let ("main", WindowEvent::CloseRequested { api, .. }) = (w.label(), e) {
                if !cfg!(target_os = "macos") {
                    return leave(w.app_handle());
                }
                api.prevent_close();
                let _ = if w.is_fullscreen().unwrap_or(false) { w.set_fullscreen(false) } else { w.hide() };
            }
        })
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(client(service))
        .manage(update::Fresh::default())
        .manage(Waiting::default())
        .manage(discord::Discord::default())
        .manage(radio::Radio::new("https://api.deezer.com".into()))
        .manage(lyrics::Lyrics::new(lyric_shelf()))
        .manage(seek::Hurry::default())
        .manage(parcel::Door::default())
        .setup(|app| {
            let area = app.primary_monitor()?.map(|m| {
                let (work, scale) = (m.work_area(), m.scale_factor());
                let (at, size) = (work.position.to_logical::<f64>(scale), work.size.to_logical::<f64>(scale));
                [at.x, at.y, size.width, size.height]
            });
            let area = area.unwrap_or([0.0, 0.0, 1440.0, 900.0]);
            let [width, height] = [area[2], area[3]].map(|side| side - 32.0);
            let least = [width.min(900.0), height.min(620.0)];
            let frame = update::arrive(app.handle());
            WIDE.store(cfg!(windows) && frame.is_none(), Ordering::Relaxed);
            let [x, y, width, height] = frame.unwrap_or(if cfg!(windows) { area } else { fit(area) });
            let mut main = WebviewWindowBuilder::new(app.handle(), "main", WebviewUrl::App("index.html".into()))
                .title("Alun")
                .inner_size(width, height)
                .position(x, y)
                .min_inner_size(least[0], least[1])
                .visible(false)
                .initialization_script_for_all_frames(include_str!("frame.js"))
                .background_color(Color(27, 36, 48, 255));
            if update::relayed().is_some() {
                main = main.initialization_script("window.relay = true");
            }
            #[cfg(target_os = "macos")]
            {
                main = main
                    .title_bar_style(tauri::TitleBarStyle::Overlay)
                    .hidden_title(true)
                    .traffic_light_position(tauri::LogicalPosition::new(18.0, 31.0));
            }
            #[cfg(windows)]
            {
                let core = serde_json::to_string(include_str!("../../ui/tonecore.js"))?;
                main = main.initialization_script_for_all_frames(format!("{}({core});", include_str!("tone/frame.js").trim_end()));
                main = main.decorations(false).shadow(true);
            }
            #[cfg(debug_assertions)]
            if let Ok(file) = std::env::var("ALUN_TEST") {
                main = main.initialization_script_for_all_frames(std::fs::read_to_string(file)?).visible_on_all_workspaces(true).focused(false);
            }
            let main = smooth::tune(main).build()?;
            smooth::unlock(&main);
            #[cfg(debug_assertions)]
            if std::env::var_os("ALUN_TEST").is_some() {
                probe::always_draw(&main);
            }
            let handle = app.handle().clone();
            #[allow(unused_mut)]
            let mut dir = app.path().app_local_data_dir()?.join("player");
            #[cfg(debug_assertions)]
            if let Some(d) = std::env::var_os("ALUN_DATA") {
                dir = d.into();
            }
            app.manage(cover::Covers::new(if testing() { dir.join("covers.json") } else { dir.with_file_name("covers.json") }));
            app.manage(journal::Journal::new(if testing() { dir.join("journal") } else { dir.with_file_name("journal") }));
            let player = Player::new(dir, Arc::new(move |name, value| drop(handle.emit(name, value))));
            app.manage(player.clone());
            #[cfg(target_os = "macos")]
            app.manage(loom::Looms::default());
            #[cfg(target_os = "macos")]
            app.manage(tone::Tone::start(app.handle()));
            shell::setup(app.handle())?;
            if frame.is_none() {
                parcel::keep(app.handle(), std::env::args());
            }
            let late = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(4)).await;
                appear(&late, None);
            });
            tauri::async_runtime::spawn(player.watch());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ready,
            wide::wide,
            parcel::seal,
            parcel::unseal,
            parcel::handed,
            parcel::face,
            session,
            login,
            logout,
            landed,
            startup,
            save_picture,
            spotify,
            token,
            web_login,
            player_status,
            player_install,
            player_key,
            player_send,
            player_revive,
            reconnect,
            cover::cover_dress,
            cover::cover_ready,
            cover::cover_deep,
            cover::cover_plate,
            cover::cover_etch,
            cover::cover_lend,
            paint::glade,
            paint::moon,
            paint::noise,
            reel::film,
            radio::alike,
            radio::line_up,
            pair::weld,
            pair::mixed,
            pair::doubles,
            lyrics::lyrics,
            lyrics::lyrics_drop,
            lyrics::lyrics_lines,
            journal::journal_open,
            journal::journal_hear,
            journal::journal_clear,
            seek::find_song,
            seek::near_songs,
            seek::find_albums,
            seek::library_has,
            seek::new_albums,
            seek::news_hurry,
            #[cfg(target_os = "macos")]
            loom::loom_open,
            #[cfg(target_os = "macos")]
            loom::loom_tell,
            #[cfg(target_os = "macos")]
            loom::loom_scene,
            #[cfg(target_os = "macos")]
            loom::loom_weave,
            #[cfg(target_os = "macos")]
            loom::loom_close,
            #[cfg(target_os = "macos")]
            loom::loom_info,
            #[cfg(target_os = "macos")]
            loom::loom_sharp,
            #[cfg(target_os = "macos")]
            tone::tone_set,
            #[cfg(target_os = "macos")]
            tone::tone_watch,
            discord::presence,
            shell::now,
            shell::mini,
            shell::words,
            shell::launcher,
            shell::show,
            shell::bind,
            update::update_peek,
            update::update_check,
            update::update_fetch,
            update::update_install,
            #[cfg(debug_assertions)]
            probe::report,
            #[cfg(debug_assertions)]
            probe::snap,
        ])
        .build(context)
        .expect("Alun could not start")
        .run(|app, event| match event {
            RunEvent::Exit => {
                must_end();
                app.state::<journal::Journal>().write();
                app.state::<cover::Covers>().write();
                settle(app.state::<Arc<Player>>().inner().clone());
            }
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => shell::show_main(app),
            #[cfg(target_os = "macos")]
            RunEvent::Opened { urls } => {
                if SHOWN.load(Ordering::Relaxed) {
                    shell::show_main(app);
                }
                parcel::knock(app, urls.iter().map(|u| u.as_str()));
            }
            _ => {}
        });
}

#[cfg(test)]
mod tests {
    use super::{fit, free_name, picture_name, player::Player, settle};
    use std::{sync::Arc, time::{Duration, Instant}};

    #[test]
    fn closing_never_waits_for_a_blocked_worker() {
        let dir = tempfile::tempdir().unwrap();
        let player = Player::new(dir.path().into(), Arc::new(|_, _| {}));
        let busy = tokio::runtime::Builder::new_multi_thread().worker_threads(1).enable_all().build().unwrap();
        let _held = busy.block_on(player.rest());
        busy.spawn(async { std::thread::sleep(Duration::from_secs(6)) });
        std::thread::sleep(Duration::from_millis(200));
        let start = Instant::now();
        settle(player.clone());
        assert!(start.elapsed() < Duration::from_secs(3));
        busy.shutdown_background();
    }

    #[test]
    fn window_keeps_its_size_on_a_large_screen() {
        assert_eq!(fit([0.0, 25.0, 1920.0, 1055.0]), [320.0, 142.5, 1280.0, 820.0]);
    }

    #[test]
    fn window_stays_above_the_taskbar_on_a_small_screen() {
        let [x, y, w, h] = fit([0.0, 0.0, 1024.0, 720.0]);
        assert!(x >= 0.0 && y >= 0.0 && x + w <= 1024.0 && y + h <= 720.0);
    }

    #[test]
    fn pictures_get_safe_and_new_names() {
        assert_eq!(picture_name("Paper%20Moons%20by%20Oru.png"), "Paper Moons by Oru");
        assert_eq!(picture_name("..%2F..%2Fetc%2Fpasswd"), "etcpasswd");
        assert_eq!(picture_name("Paper%20Moons.mp4"), "Paper Moons");
        assert_eq!(picture_name(""), "Alun");
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("Alun.png"), b"").unwrap();
        assert_eq!(free_name(dir.path(), "Alun", "png"), dir.path().join("Alun 2.png"));
        assert_eq!(free_name(dir.path(), "Alun", "mp4"), dir.path().join("Alun.mp4"));
    }
}
