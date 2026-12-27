use crate::smooth;
use serde::Deserialize;
use std::{cell::RefCell, sync::Mutex, time::Duration};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
#[cfg(target_os = "macos")]
use tauri::image::Image;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const WORDS: (f64, f64) = (980.0, 148.0);

#[derive(Default)]
pub struct Shell {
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
    shared: bool,
    #[cfg(target_os = "macos")]
    named: bool,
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

fn floating(app: &AppHandle, name: &str, width: f64, height: f64) -> tauri::Result<WebviewWindow> {
    if let Some(w) = app.get_webview_window(name) {
        return Ok(w);
    }
    #[allow(unused_mut)]
    let mut b = WebviewWindowBuilder::new(app, name, WebviewUrl::App(if name == "words" { "words.html" } else { "float.html" }.into()))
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
    let w = smooth::tune(b).build()?;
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
pub async fn words(app: AppHandle, on: bool, locked: bool, at: Option<(i32, i32)>) -> Result<(), String> {
    let run = || -> tauri::Result<()> {
        if !on {
            return app.get_webview_window("words").map_or(Ok(()), |w| w.close());
        }
        let known = app.get_webview_window("words");
        let fresh = known.is_none();
        let w = floating(&app, "words", WORDS.0, WORDS.1)?;
        w.set_ignore_cursor_events(locked)?;
        if !fresh {
            return Ok(());
        }
        let kept = match at {
            Some((x, y)) => app.monitor_from_point(x as f64 + 200.0, y as f64 + 60.0)?.map(|_| (x, y)),
            None => None,
        };
        let place = kept.or(app.primary_monitor()?.map(|m| {
            let (area, s) = (m.work_area(), m.scale_factor());
            let (width, height) = ((WORDS.0 * s) as i32, ((WORDS.1 + 18.0) * s) as i32);
            (area.position.x + (area.size.width as i32 - width) / 2, area.position.y + area.size.height as i32 - height)
        }));
        if let Some((x, y)) = place {
            w.set_position(PhysicalPosition::new(x, y))?;
        }
        let front = app.get_webview_window("main").filter(|m| m.is_focused().unwrap_or(false));
        w.show()?;
        front.map_or(Ok(()), |m| m.set_focus())
    };
    run().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn show(app: AppHandle) {
    show_main(&app);
}

#[tauri::command]
pub fn bind(app: AppHandle, keys: Vec<(String, String)>) -> Vec<String> {
    let all = app.global_shortcut();
    let _ = all.unregister_all();
    let set = |(id, key): (String, String)| {
        let name = id.clone();
        let heard = all.on_shortcut(key.as_str(), move |app, _, e| {
            if e.state != ShortcutState::Pressed {
                return;
            }
            match name.as_str() {
                "launcher" => drop(toggle_launcher(app)),
                "raise" => show_main(app),
                id => act(app, id),
            }
        });
        heard.is_err().then_some(id)
    };
    keys.into_iter().filter_map(set).collect()
}

#[tauri::command]
pub fn now(app: AppHandle, now: Now) {
    let _ = app.clone().run_on_main_thread(move || {
        if let Some((title, toggle)) = &*app.state::<Shell>().items.lock().unwrap() {
            let _ = title.set_text(clip(&format!("{}, {}", now.title, now.artist), 42));
            let _ = toggle.set_text(if now.playing { "Pause" } else { "Play" });
        }
        #[cfg(target_os = "macos")]
        name_bar(&app, now.named.then(|| clip(&now.title, 30)));
        #[cfg(windows)]
        crate::taskbar::set(now.playing);
        if now.shared { media::set(&now) } else { media::clear() }
    });
}

fn clip(text: &str, most: usize) -> String {
    let short: String = text.chars().take(most).collect();
    if short.len() < text.len() { format!("{}…", short.trim_end()) } else { short }
}

#[cfg(target_os = "macos")]
fn name_bar(app: &AppHandle, name: Option<String>) {
    thread_local! {
        static LAST: RefCell<Option<String>> = const { RefCell::new(None) };
    }
    if LAST.with_borrow(|last| *last == name) {
        return;
    }
    if let Some(tray) = app.tray_by_id("alun") {
        let _ = tray.set_title(Some(name.as_deref().unwrap_or_default()));
    }
    LAST.set(name);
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
            &item("words", "Desktop lyrics")?,
            &item("show", "Show Alun")?,
            &line()?,
            &item("quit", "Quit Alun")?,
        ],
    )?;
    *app.state::<Shell>().items.lock().unwrap() = Some((title, toggle));
    let tray = TrayIconBuilder::with_id("alun");
    #[cfg(target_os = "macos")]
    let tray = tray.icon_templated(Image::from_bytes(include_bytes!("../icons/tray.png"))?);
    #[cfg(not(target_os = "macos"))]
    let tray = tray.icon(app.default_window_icon().cloned().expect("app icon"));
    tray
        .tooltip("Alun")
        .menu(&menu)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, e| match e.id().as_ref() {
            "show" => show_main(app),
            "quit" => crate::leave(app),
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
    #[cfg(windows)]
    crate::taskbar::attach(app);
    media::attach(app);
    Ok(())
}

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
            E::Quit => crate::leave(&app),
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

    pub fn clear() {
        CONTROLS.with_borrow_mut(|c| {
            let Some((c, last)) = c else { return };
            if std::mem::take(last).is_empty() {
                return;
            }
            let _ = c.set_playback(MediaPlayback::Stopped);
            #[cfg(target_os = "macos")]
            unsafe {
                use objc2::{class, msg_send, runtime::AnyObject};
                let center: *mut AnyObject = msg_send![class!(MPNowPlayingInfoCenter), defaultCenter];
                let _: () = msg_send![center, setNowPlayingInfo: std::ptr::null_mut::<AnyObject>()];
            }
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
    pub fn clear() {}
}

#[cfg(test)]
mod tests {
    use super::clip;

    #[test]
    fn shortens_long_titles() {
        assert_eq!(clip("Amber, Juno", 42), "Amber, Juno");
        assert_eq!(clip(&"é".repeat(60), 42), format!("{}…", "é".repeat(42)));
    }
}
