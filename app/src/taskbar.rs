use crate::shell::act;
use std::{cell::RefCell, sync::OnceLock};
use tauri::{AppHandle, Manager};
use windows::{
    Win32::{
        Foundation::{HWND, LPARAM, LRESULT, WPARAM},
        System::Com::{CLSCTX_INPROC_SERVER, CoCreateInstance},
        UI::{
            Shell::{DefSubclassProc, ITaskbarList3, SetWindowSubclass, THB_FLAGS, THB_ICON, THB_TOOLTIP, THBF_DISABLED, THBF_ENABLED, THBN_CLICKED, THUMBBUTTON, TaskbarList},
            WindowsAndMessaging::{CreateIcon, HICON, RegisterWindowMessageW, WM_COMMAND},
        },
    },
    core::w,
};

const SIDE: i32 = 32;
const FIRST: u32 = 7100;
const ACTS: [&str; 3] = ["prev", "toggle", "next"];

struct Bar {
    app: AppHandle,
    window: HWND,
    list: Option<ITaskbarList3>,
    icons: [HICON; 4],
    playing: bool,
    ready: bool,
}

thread_local! {
    static BAR: RefCell<Option<Bar>> = const { RefCell::new(None) };
}

fn held<T>(run: impl FnOnce(&mut Bar) -> T) -> Option<T> {
    BAR.with(|b| b.try_borrow_mut().ok()?.as_mut().map(run))
}

fn born() -> u32 {
    static MESSAGE: OnceLock<u32> = OnceLock::new();
    *MESSAGE.get_or_init(|| unsafe { RegisterWindowMessageW(w!("TaskbarButtonCreated")) })
}

fn bar(x: f32, from: f32, to: f32) -> bool {
    x >= from && x <= to
}

fn wedge(x: f32, y: f32, from: f32, to: f32) -> bool {
    let along = (x - from) / (to - from);
    (0.0..=1.0).contains(&along) && (y - 16.0).abs() <= 9.0 * (1.0 - along)
}

fn inside(shape: usize, x: f32, y: f32) -> bool {
    let tall = (y - 16.0).abs() <= 9.0;
    match shape {
        0 => tall && bar(x, 7.0, 10.0) || wedge(x, y, 25.0, 11.0),
        1 => wedge(x, y, 9.0, 25.0),
        2 => tall && (bar(x, 9.0, 13.5) || bar(x, 18.5, 23.0)),
        _ => tall && bar(x, 22.0, 25.0) || wedge(x, y, 7.0, 21.0),
    }
}

fn icon(shape: usize) -> HICON {
    let mut colors = Vec::with_capacity((SIDE * SIDE * 4) as usize);
    for row in 0..SIDE {
        for column in 0..SIDE {
            let hits = (0..16).filter(|i| inside(shape, column as f32 + (i % 4) as f32 / 4.0 + 0.125, row as f32 + (i / 4) as f32 / 4.0 + 0.125)).count();
            let alpha = (hits * 255 / 16) as u8;
            colors.extend([255, 255, 255, alpha]);
        }
    }
    let mask = [0u8; (SIDE * SIDE / 8) as usize];
    unsafe { CreateIcon(None, SIDE, SIDE, 1, 32, mask.as_ptr(), colors.as_ptr()) }.unwrap_or_default()
}

fn button(at: usize, icon: HICON, name: &str) -> THUMBBUTTON {
    let mut tip = [0u16; 260];
    for (to, from) in tip.iter_mut().zip(name.encode_utf16()) {
        *to = from;
    }
    THUMBBUTTON {
        dwMask: THB_ICON | THB_TOOLTIP | THB_FLAGS,
        iId: FIRST + at as u32,
        iBitmap: 0,
        hIcon: icon,
        szTip: tip,
        dwFlags: if icon.is_invalid() { THBF_DISABLED } else { THBF_ENABLED },
    }
}

impl Bar {
    fn buttons(&self) -> [THUMBBUTTON; 3] {
        let [prev, play, pause, next] = self.icons;
        let middle = if self.playing { (pause, "Pause") } else { (play, "Play") };
        [button(0, prev, "Previous"), button(1, middle.0, middle.1), button(2, next, "Next")]
    }

    fn add(&mut self) {
        unsafe {
            if self.list.is_none() {
                let made: windows::core::Result<ITaskbarList3> = CoCreateInstance(&TaskbarList, None, CLSCTX_INPROC_SERVER);
                self.list = made.ok().filter(|l| l.HrInit().is_ok());
            }
            let Some(list) = &self.list else { return };
            self.ready = list.ThumbBarAddButtons(self.window, &self.buttons()).is_ok();
        }
    }
}

unsafe extern "system" fn hear(window: HWND, message: u32, wide: WPARAM, long: LPARAM, _: usize, _: usize) -> LRESULT {
    if message == born() {
        held(Bar::add);
    }
    if message == WM_COMMAND && (wide.0 >> 16) as u32 & 0xffff == THBN_CLICKED {
        let at = (wide.0 as u32 & 0xffff).wrapping_sub(FIRST) as usize;
        if let Some(name) = ACTS.get(at) {
            if let Some(app) = held(|b| b.app.clone()) {
                act(&app, name);
            }
            return LRESULT(0);
        }
    }
    unsafe { DefSubclassProc(window, message, wide, long) }
}

pub fn attach(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main").and_then(|w| w.hwnd().ok()) else { return };
    BAR.set(Some(Bar { app: app.clone(), window, list: None, icons: [0, 1, 2, 3].map(icon), playing: false, ready: false }));
    unsafe {
        let _ = SetWindowSubclass(window, Some(hear), 7100, 0);
    }
}

pub fn set(playing: bool) {
    held(|b| {
        if b.playing == playing {
            return;
        }
        b.playing = playing;
        if let Some(list) = b.list.as_ref().filter(|_| b.ready) {
            unsafe {
                let _ = list.ThumbBarUpdateButtons(b.window, &b.buttons());
            }
        }
    });
}
