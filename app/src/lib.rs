//! Alun: aplikasi musik untuk koleksi Spotify sendiri.

mod api;
mod auth;
#[cfg(debug_assertions)]
mod probe;
mod player;
mod shell;
mod smooth;
mod store;

use api::{Reply, Spotify};
use player::Player;
use serde_json::{Value, json};
use std::{sync::Arc, time::Duration};
use store::Store;
use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent, State, WebviewUrl, WebviewWindowBuilder, webview::PageLoadEvent, window::Color};
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Notify;

/// Login yang sedang menunggu browser. Menekan tombol login lagi membatalkan yang lama.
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

/// Jendela login milik Spotify, untuk pemutar akun gratis. Halaman ini tidak punya akses ke perintah Alun.
#[tauri::command]
async fn web_login(app: AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("signin") {
        return w.set_focus().map_err(|e| e.to_string());
    }
    let url = "https://accounts.spotify.com/login?continue=https%3A%2F%2Fopen.spotify.com%2F";
    WebviewWindowBuilder::new(&app, "signin", WebviewUrl::External(url.parse().expect("alamat login tetap")))
        .title("Log in to Spotify")
        .inner_size(480.0, 760.0)
        .on_page_load(|w, page| {
            if page.event() == PageLoadEvent::Finished && page.url().host_str() == Some("open.spotify.com") {
                let _ = w.app_handle().emit_to("main", "web-login", ());
                let _ = w.close();
            }
        })
        .build()
        .map(drop)
        .map_err(|e| e.to_string())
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

/// `false` berarti Soloist tidak tersambung, jadi tampilan memakai Web API.
#[tauri::command]
fn player_send(command: String, args: Value, player: State<'_, Arc<Player>>) -> bool {
    player.send(&command, &args)
}

fn client() -> Spotify {
    #[cfg(debug_assertions)]
    if let Ok(url) = std::env::var("ALUN_FAKE") {
        // Server Spotify tiruan untuk uji
        let saved = store::Saved { refresh: "fake".into(), client_id: "fake".into(), scope: std::env::var("ALUN_SCOPE").unwrap_or_default() };
        return Spotify::new(format!("{url}/v1"), url, Store::Memory(Some(saved).into()));
    }
    Spotify::new("https://api.spotify.com/v1".into(), "https://accounts.spotify.com".into(), Store::System)
}

pub use player::stand_guard;

fn testing() -> bool {
    cfg!(debug_assertions) && std::env::var_os("ALUN_TEST").is_some()
}

pub fn run() {
    let mut builder = tauri::Builder::default();
    // Harus paling awal: Alun kedua cukup memunculkan yang sudah terbuka. Saat uji, keduanya boleh jalan bersamaan.
    if !testing() {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| shell::show_main(app)));
    }
    builder
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|w, e| {
            // Menutup jendela utama hanya menyembunyikannya. Musik, menu bar, dan launcher tetap jalan.
            if let ("main", WindowEvent::CloseRequested { api, .. }) = (w.label(), e) {
                api.prevent_close();
                let _ = if w.is_fullscreen().unwrap_or(false) { w.set_fullscreen(false) } else { w.hide() };
            }
        })
        .manage(client())
        .manage(Waiting::default())
        .setup(|app| {
            let mut main = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Alun")
                .inner_size(1280.0, 820.0)
                .min_inner_size(760.0, 560.0)
                .background_color(Color(27, 36, 48, 255));
            #[cfg(target_os = "macos")]
            {
                main = main
                    .title_bar_style(tauri::TitleBarStyle::Overlay)
                    .hidden_title(true)
                    .traffic_light_position(tauri::LogicalPosition::new(18.0, 31.0));
            }
            #[cfg(windows)]
            {
                main = main.decorations(false).shadow(true);
            }
            #[cfg(debug_assertions)]
            if let Ok(file) = std::env::var("ALUN_TEST") {
                main = main.initialization_script_for_all_frames(std::fs::read_to_string(file)?).visible_on_all_workspaces(true).focused(false);
            }
            let main = main.build()?;
            smooth::unlock(&main);
            #[cfg(debug_assertions)]
            if std::env::var_os("ALUN_TEST").is_some() {
                probe::always_draw(&main);
            }
            #[cfg(debug_assertions)]
            if let Ok(url) = std::env::var("ALUN_BUKA") {
                let mut w = WebviewWindowBuilder::new(app, "spotify", WebviewUrl::External(url.parse()?)).inner_size(480.0, 720.0).focused(false).visible(false);
                if let Ok(file) = std::env::var("ALUN_TEST") {
                    w = w.initialization_script_for_all_frames(std::fs::read_to_string(file)?);
                }
                smooth::unlock(&w.build()?);
            }
            let handle = app.handle().clone();
            #[allow(unused_mut)]
            let mut dir = app.path().app_local_data_dir()?.join("player");
            #[cfg(debug_assertions)]
            if let Some(d) = std::env::var_os("ALUN_DATA") {
                dir = d.into();
            }
            let player = Player::new(dir, Arc::new(move |name, value| drop(handle.emit(name, value))));
            app.manage(player.clone());
            shell::setup(app.handle())?;
            tauri::async_runtime::spawn(player.watch());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            session,
            login,
            logout,
            spotify,
            token,
            web_login,
            player_status,
            player_install,
            player_key,
            player_send,
            shell::now,
            shell::mini,
            shell::launcher,
            shell::show,
            shell::shortcut,
            #[cfg(debug_assertions)]
            probe::report,
            #[cfg(debug_assertions)]
            probe::snap,
        ])
        .build(tauri::generate_context!())
        .expect("Alun tidak bisa dibuka")
        .run(|app, event| match event {
            RunEvent::Exit => tauri::async_runtime::block_on(app.state::<Arc<Player>>().halt()),
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => shell::show_main(app),
            _ => {}
        });
}
