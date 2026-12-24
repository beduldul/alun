//! Alun: aplikasi musik untuk koleksi Spotify sendiri.

mod api;
mod auth;
#[cfg(debug_assertions)]
mod probe;
mod player;
mod smooth;
mod store;

use api::{Reply, Spotify};
use player::Player;
use serde_json::{Value, json};
use std::{sync::Arc, time::Duration};
use store::Store;
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WebviewUrl, WebviewWindowBuilder, window::Color};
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
async fn logout(spotify: State<'_, Spotify>) -> Result<(), ()> {
    spotify.logout().await;
    Ok(())
}

#[tauri::command]
async fn spotify(method: String, path: String, body: Option<Value>, spotify: State<'_, Spotify>) -> Result<Reply, ()> {
    Ok(spotify.request(&method, &path, body).await)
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

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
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
                main = main.initialization_script(std::fs::read_to_string(file)?).visible_on_all_workspaces(true).focused(false);
            }
            let main = main.build()?;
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
            let player = Player::new(dir, Arc::new(move |name, value| drop(handle.emit(name, value))));
            app.manage(player.clone());
            tauri::async_runtime::spawn(player.watch());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            session,
            login,
            logout,
            spotify,
            token,
            player_status,
            player_install,
            player_key,
            player_send,
            #[cfg(debug_assertions)]
            probe::report,
            #[cfg(debug_assertions)]
            probe::snap,
        ])
        .build(tauri::generate_context!())
        .expect("Alun tidak bisa dibuka")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                tauri::async_runtime::block_on(app.state::<Arc<Player>>().halt());
            }
        });
}
