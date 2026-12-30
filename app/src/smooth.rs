#[cfg(target_os = "macos")]
pub fn unlock(window: &tauri::WebviewWindow) {
    use objc2::{class, msg_send, rc::Retained, runtime::{AnyObject, Bool}, sel};
    use objc2_foundation::NSString;

    let _ = window.with_webview(|view| unsafe {
        let webview = view.inner() as *mut AnyObject;
        let config: *mut AnyObject = msg_send![webview, configuration];
        let store: *mut AnyObject = msg_send![config, websiteDataStore];
        let can: Bool = msg_send![store, respondsToSelector: sel!(_setResourceLoadStatisticsEnabled:)];
        if can.as_bool() {
            let _: () = msg_send![store, _setResourceLoadStatisticsEnabled: Bool::NO];
        }
        let prefs: *mut AnyObject = msg_send![config, preferences];
        let has: Bool = msg_send![class!(WKPreferences), respondsToSelector: sel!(_features)];
        let can: Bool = msg_send![prefs, respondsToSelector: sel!(_setEnabled:forFeature:)];
        if !has.as_bool() || !can.as_bool() {
            return;
        }
        let features: *mut AnyObject = msg_send![class!(WKPreferences), _features];
        let count: usize = msg_send![features, count];
        for i in 0..count {
            let feature: *mut AnyObject = msg_send![features, objectAtIndex: i];
            let key: Option<Retained<NSString>> = msg_send![feature, key];
            if key.is_some_and(|k| ["PreferPageRenderingUpdatesNear60FPSEnabled", "ThreadedTimeBasedAnimationsEnabled"].contains(&k.to_string().as_str())) {
                let _: () = msg_send![prefs, _setEnabled: Bool::NO, forFeature: feature];
            }
        }
    });
}

#[cfg(not(target_os = "macos"))]
pub fn unlock(_: &tauri::WebviewWindow) {}

#[cfg(windows)]
pub fn rest(window: &tauri::Window) {
    use std::sync::atomic::{AtomicBool, Ordering};
    use tauri::{Emitter, Manager};
    use webview2_com::Microsoft::Web::WebView2::Win32::{COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL, ICoreWebView2_19};
    use windows::core::Interface;

    static RESTING: AtomicBool = AtomicBool::new(false);
    let down = window.is_minimized().unwrap_or(false);
    if RESTING.swap(down, Ordering::Relaxed) == down {
        return;
    }
    let _ = window.emit_to(window.label(), "rest", down);
    let Some(w) = window.get_webview_window(window.label()) else { return };
    let _ = w.with_webview(move |view| unsafe {
        if let Ok(core) = view.controller().CoreWebView2().and_then(|c| c.cast::<ICoreWebView2_19>()) {
            let _ = core.SetMemoryUsageTargetLevel(if down { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL });
        }
    });
}

#[cfg(not(windows))]
pub fn rest(_: &tauri::Window) {}

type Builder<'a> = tauri::WebviewWindowBuilder<'a, tauri::Wry, tauri::AppHandle>;

#[cfg(windows)]
pub fn tune(builder: Builder<'_>) -> Builder<'_> {
    builder
        .browser_accelerator_keys(cfg!(debug_assertions) && !crate::testing())
        .additional_browser_args("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required --enable-smooth-scrolling")
}

#[cfg(target_os = "macos")]
pub fn tune(builder: Builder<'_>) -> Builder<'_> {
    builder.background_throttling(tauri::utils::config::BackgroundThrottlingPolicy::Disabled)
}

#[cfg(not(any(windows, target_os = "macos")))]
pub fn tune(builder: Builder<'_>) -> Builder<'_> {
    builder
}
