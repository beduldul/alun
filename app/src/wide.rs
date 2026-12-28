use std::{sync::atomic::{AtomicU64, Ordering}, time::{Duration, Instant}};
use tauri::{WebviewWindow, Window};

const CALM: Duration = Duration::from_millis(250);
const FRESH: u64 = 900;
const REFUSED: Duration = Duration::from_millis(800);

static ASKED: AtomicU64 = AtomicU64::new(0);
static TURNS: AtomicU64 = AtomicU64::new(0);

fn clock() -> u64 {
    use std::sync::OnceLock;
    static START: OnceLock<Instant> = OnceLock::new();
    START.get_or_init(Instant::now).elapsed().as_millis() as u64 + FRESH
}

#[derive(Debug, PartialEq)]
enum Step {
    Nothing,
    Enter,
    Again,
    Leave,
    Cover,
}

fn turned(told: bool, filled: bool) -> Step {
    match (told, filled) {
        (true, false) => Step::Again,
        (true, true) => Step::Leave,
        _ => Step::Enter,
    }
}

fn mended(told: bool, filled: bool, down: bool, wanted: bool) -> Step {
    match (told, filled || down, wanted) {
        (true, false, true) => Step::Cover,
        (true, false, false) => Step::Leave,
        _ => Step::Nothing,
    }
}

#[cfg(windows)]
mod desk {
    use windows::Win32::{Foundation::{HWND, RECT}, Graphics::Gdi::{GetMonitorInfoW, MONITOR_DEFAULTTONEAREST, MONITORINFO, MonitorFromWindow}, UI::WindowsAndMessaging::{GetWindowRect, HWND_TOP, SWP_FRAMECHANGED, SWP_NOOWNERZORDER, SetWindowPos}};

    fn screen(h: HWND) -> Option<RECT> {
        let mut info = MONITORINFO { cbSize: size_of::<MONITORINFO>() as u32, ..Default::default() };
        unsafe { GetMonitorInfoW(MonitorFromWindow(h, MONITOR_DEFAULTTONEAREST), &mut info) }.as_bool().then_some(info.rcMonitor)
    }

    pub fn filled(h: HWND) -> bool {
        let mut own = RECT::default();
        let Some(all) = screen(h).filter(|_| unsafe { GetWindowRect(h, &mut own) }.is_ok()) else { return true };
        own.left <= all.left && own.top <= all.top && own.right >= all.right && own.bottom >= all.bottom
    }

    pub fn cover(h: HWND) {
        if let Some(all) = screen(h) {
            let _ = unsafe { SetWindowPos(h, Some(HWND_TOP), all.left, all.top, all.right - all.left, all.bottom - all.top, SWP_FRAMECHANGED | SWP_NOOWNERZORDER) };
        }
    }
}

#[cfg(windows)]
fn filled(w: &Window) -> bool {
    w.hwnd().is_ok_and(|h| desk::filled(windows::Win32::Foundation::HWND(h.0)))
}

#[cfg(not(windows))]
fn filled(_: &Window) -> bool {
    true
}

fn act(w: &Window, step: Step) -> tauri::Result<()> {
    match step {
        Step::Nothing => Ok(()),
        Step::Enter => w.set_fullscreen(true),
        Step::Leave => w.set_fullscreen(false),
        Step::Again => w.set_fullscreen(false).and_then(|()| w.set_fullscreen(true)),
        Step::Cover => {
            #[cfg(windows)]
            desk::cover(windows::Win32::Foundation::HWND(w.hwnd()?.0));
            Ok(())
        }
    }
}

fn mend(w: &Window) -> tauri::Result<()> {
    let wanted = clock() - ASKED.load(Ordering::Relaxed) < FRESH;
    act(w, mended(w.is_fullscreen()?, filled(w), w.is_minimized()?, wanted))
}

pub fn watch(w: &Window) {
    if !cfg!(windows) || !w.is_fullscreen().unwrap_or(false) || filled(w) {
        return;
    }
    let w = w.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(CALM).await;
        let _ = w.clone().run_on_main_thread(move || drop(mend(&w)));
    });
}

fn insist(w: &Window, turn: u64) {
    let w = w.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(REFUSED).await;
        let again = move |w: &Window| TURNS.load(Ordering::Relaxed) == turn && w.is_fullscreen().is_ok_and(|on| !on);
        let _ = w.clone().run_on_main_thread(move || {
            if again(&w) {
                let _ = w.set_fullscreen(true);
            }
        });
    });
}

#[tauri::command]
pub async fn wide(window: WebviewWindow) -> Result<(), String> {
    let (done, wait) = tokio::sync::oneshot::channel();
    let w = window.as_ref().window();
    w.clone()
        .run_on_main_thread(move || {
            ASKED.store(clock(), Ordering::Relaxed);
            let turn = TURNS.fetch_add(1, Ordering::Relaxed) + 1;
            let step = w.is_fullscreen().map(|told| turned(told, filled(&w)));
            if let Ok(Step::Enter | Step::Again) = step {
                insist(&w, turn);
            }
            let _ = done.send(step.and_then(|step| act(&w, step)));
            watch(&w);
        })
        .map_err(|e| e.to_string())?;
    wait.await.map_err(|e| e.to_string())?.map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_press_goes_by_what_is_on_screen() {
        assert_eq!(turned(false, false), Step::Enter);
        assert_eq!(turned(true, true), Step::Leave);
        assert_eq!(turned(true, false), Step::Again);
        assert_eq!(turned(false, true), Step::Enter);
    }

    #[test]
    fn a_window_made_smaller_by_windows_has_left_full_screen() {
        assert_eq!(mended(true, false, false, false), Step::Leave);
        assert_eq!(mended(true, false, false, true), Step::Cover);
        assert_eq!(mended(true, false, true, false), Step::Nothing);
        assert_eq!(mended(true, true, false, false), Step::Nothing);
        assert_eq!(mended(false, false, false, false), Step::Nothing);
    }
}
