//! Alun di luar jendela utamanya: launcher, mini player, menu bar, dan tombol media.
//! Semua isi dan aksinya tetap dimiliki jendela utama. Dari sini hanya dikirim kejadian `float-do`.

use crate::smooth;
use serde::Deserialize;
use std::{cell::RefCell, sync::Mutex, time::Duration};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
#[cfg(target_os = "macos")]
use tauri::image::Image;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// `Alt+Space` di Windows milik menu jendela sistem
const SHORTCUT: &str = if cfg!(windows) { "Alt+Shift+Space" } else { "Alt+Space" };

#[derive(Default)]
pub struct Shell {
    shortcut: Mutex<bool>,
    items: Mutex<Option<(MenuItem<tauri::Wry>, MenuItem<tauri::Wry>)>>,
}

#[derive(Deserialize)]
pub struct Now {
    title: String,
    artist: String,
    cover: Option<String>,
    seconds: f64,
    position: f64,
    playing: bool,
}

pub fn act(app: &AppHandle, act: &str) {
    let _ = app.emit_to("main", "float-do", serde_json::json!({ "act": act }));
}

pub fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Jendela melayang dibuat saat pertama dipakai, supaya Alun tetap ringan untuk yang tidak memakainya.
fn floating(app: &AppHandle, name: &str, width: f64, height: f64) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window(name) {
        return Ok(w);
    }
    #[allow(unused_mut)]
    let mut b = WebviewWindowBuilder::new(app, name, WebviewUrl::App("float.html".into()))
        .title("Alun")
        .inner_size(width, height)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .always_on_top(true)
        .visible_on_all_workspaces(true)
        .skip_taskbar(true)
        .accept_first_mouse(true)
        .visible(false);
    #[cfg(debug_assertions)]
    if let Ok(file) = std::env::var("ALUN_TEST") {
        b = b.initialization_script(std::fs::read_to_string(file)?).focused(false);
    }
    let w = b.build()?;
    smooth::unlock(&w);
    #[cfg(debug_assertions)]
    if std::env::var_os("ALUN_TEST").is_some() {
        crate::probe::always_draw(&w);
    }
    Ok(w)
}

pub fn toggle_launcher(app: &AppHandle) -> tauri::Result<()> {
    if let Some(w) = app.get_webview_window("launcher").filter(|w| w.is_visible().unwrap_or(false)) {
        return w.hide();
    }
    let w = floating(app, "launcher", 700.0, 680.0)?;
    // Muncul di layar tempat kursor berada
    let screen = app.cursor_position().ok().and_then(|p| app.monitor_from_point(p.x, p.y).ok().flatten()).or(app.primary_monitor()?);
    if let Some(m) = screen {
        let (size, at, scale) = (m.size(), m.position(), m.scale_factor());
        let x = at.x + (size.width as i32 - (700.0 * scale) as i32) / 2;
        w.set_position(PhysicalPosition::new(x, at.y + (size.height as f64 * 0.16) as i32))?;
    }
    w.show()?;
    w.set_focus()?;
    app.emit_to("launcher", "float-open", ())
}

#[tauri::command]
pub async fn launcher(app: AppHandle) -> Result<(), String> {
    toggle_launcher(&app).map_err(|e| e.to_string())
}

/// `at` adalah tempat terakhir mini player. Dipakai hanya kalau layarnya masih ada.
#[tauri::command]
pub async fn mini(app: AppHandle, on: bool, at: Option<(i32, i32)>) -> Result<(), String> {
    let run = || -> tauri::Result<()> {
        if !on {
            return app.get_webview_window("mini").map_or(Ok(()), |w| w.close());
        }
        let w = floating(&app, "mini", 392.0, 118.0)?;
        let known = match at {
            Some((x, y)) => app.monitor_from_point(x as f64 + 60.0, y as f64 + 60.0)?.map(|_| (x, y)),
            None => None,
        };
        let place = match (known, app.primary_monitor()?) {
            (Some(p), _) => Some(p),
            (None, Some(m)) => {
                let (area, s) = (m.work_area(), m.scale_factor());
                Some((area.position.x + area.size.width as i32 - (396.0 * s) as i32, area.position.y + area.size.height as i32 - (122.0 * s) as i32))
            }
            _ => None,
        };
        if let Some((x, y)) = place {
            w.set_position(PhysicalPosition::new(x, y))?;
        }
        w.show()
    };
    run().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn show(app: AppHandle) {
    show_main(&app);
}

/// Pintasan yang benar-benar terpasang, atau kosong kalau sudah dipakai aplikasi lain.
#[tauri::command]
pub fn shortcut(shell: State<'_, Shell>) -> Option<&'static str> {
    shell.shortcut.lock().unwrap().then_some(if cfg!(windows) { "Alt Shift Space" } else { "⌥Space" })
}

/// Lagu dan posisinya, untuk menu bar dan panel media sistem.
#[tauri::command]
pub fn now(app: AppHandle, now: Now) {
    let _ = app.clone().run_on_main_thread(move || {
        if let Some((title, toggle)) = &*app.state::<Shell>().items.lock().unwrap() {
            let _ = title.set_text(clip(&format!("{}, {}", now.title, now.artist)));
            let _ = toggle.set_text(if now.playing { "Pause" } else { "Play" });
        }
        media::set(&now);
    });
}

fn clip(text: &str) -> String {
    let short: String = text.chars().take(42).collect();
    if short.len() < text.len() { format!("{}…", short.trim_end()) } else { short }
}

pub fn setup(app: &AppHandle) -> tauri::Result<()> {
    app.manage(Shell::default());
    let item = |id: &str, text: &str| MenuItem::with_id(app, id, text, true, None::<&str>);
    let line = || PredefinedMenuItem::separator(app);
    let title = MenuItem::with_id(app, "title", "Nothing playing", false, None::<&str>)?;
    let toggle = item("toggle", "Play")?;
    let menu = Menu::with_items(
        app,
        &[
            &title,
            &line()?,
            &toggle,
            &item("next", "Next")?,
            &item("prev", "Previous")?,
            &line()?,
            &item("launcher", "Quick search")?,
            &item("mini", "Mini player")?,
            &item("show", "Show Alun")?,
            &line()?,
            &item("quit", "Quit Alun")?,
        ],
    )?;
    *app.state::<Shell>().items.lock().unwrap() = Some((title, toggle));
    let tray = TrayIconBuilder::with_id("alun");
    // Di macOS warnanya mengikuti menu bar
    #[cfg(target_os = "macos")]
    let tray = tray.icon_templated(Image::from_bytes(include_bytes!("../icons/tray.png"))?);
    #[cfg(not(target_os = "macos"))]
    let tray = tray.icon(app.default_window_icon().cloned().expect("ikon aplikasi"));
    tray
        .tooltip("Alun")
        .menu(&menu)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, e| match e.id().as_ref() {
            "show" => show_main(app),
            "quit" => app.exit(0),
            "launcher" => drop(toggle_launcher(app)),
            id => act(app, id),
        })
        .on_tray_icon_event(|tray, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e
                && cfg!(windows)
            {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;

    let ok = app
        .global_shortcut()
        .on_shortcut(SHORTCUT, |app, _, e| {
            if e.state == ShortcutState::Pressed {
                let _ = toggle_launcher(app);
            }
        })
        .is_ok();
    *app.state::<Shell>().shortcut.lock().unwrap() = ok;
    media::attach(app);
    Ok(())
}

/// Tombol media keyboard, Control Center, dan panel media Windows
#[cfg(any(target_os = "macos", windows))]
mod media {
    use super::*;
    use souvlaki::{MediaControlEvent as E, MediaControls, MediaMetadata, MediaPlayback, MediaPosition, PlatformConfig, SeekDirection};

    thread_local! {
        static CONTROLS: RefCell<Option<(MediaControls, String)>> = const { RefCell::new(None) };
    }

    pub fn attach(app: &AppHandle) {
        #[cfg(windows)]
        let hwnd = app.get_webview_window("main").and_then(|w| w.hwnd().ok()).map(|h| h.0 as *mut std::ffi::c_void);
        #[cfg(not(windows))]
        let hwnd = None;
        let Ok(mut c) = MediaControls::new(PlatformConfig { dbus_name: "alun", display_name: "Alun", hwnd }) else { return };
        let app = app.clone();
        let heard = c.attach(move |e| match e {
            E::Play => act(&app, "resume"),
            E::Pause | E::Stop => act(&app, "pause"),
            E::Toggle => act(&app, "toggle"),
            E::Next => act(&app, "next"),
            E::Previous => act(&app, "prev"),
            E::SetPosition(p) => act(&app, &format!("seek:{}", p.0.as_secs_f64())),
            E::SeekBy(d, by) => act(&app, &format!("nudge:{}", if d == SeekDirection::Forward { by.as_secs_f64() } else { -by.as_secs_f64() })),
            E::Raise => show_main(&app),
            E::Quit => app.exit(0),
            _ => {}
        });
        if heard.is_ok() {
            CONTROLS.set(Some((c, String::new())));
        }
    }

    pub fn set(now: &Now) {
        CONTROLS.with_borrow_mut(|c| {
            let Some((c, last)) = c else { return };
            let key = format!("{}\n{}", now.title, now.artist);
            if *last != key {
                let _ = c.set_metadata(MediaMetadata { title: Some(&now.title), artist: Some(&now.artist), album: None, cover_url: now.cover.as_deref(), duration: Some(secs(now.seconds)) });
                *last = key;
            }
            let progress = Some(MediaPosition(secs(now.position)));
            let _ = c.set_playback(if now.playing { MediaPlayback::Playing { progress } } else { MediaPlayback::Paused { progress } });
        });
    }

    fn secs(s: f64) -> Duration {
        Duration::try_from_secs_f64(s).unwrap_or_default()
    }
}
#[cfg(not(any(target_os = "macos", windows)))]
mod media {
    use super::*;
    pub fn attach(_: &AppHandle) {}
    pub fn set(_: &Now) {}
}

#[cfg(test)]
mod tests {
    use super::clip;

    #[test]
    fn judul_panjang_dipotong_rapi() {
        assert_eq!(clip("Amber, Juno"), "Amber, Juno");
        assert_eq!(clip(&"é".repeat(60)), format!("{}…", "é".repeat(42)));
    }
}
