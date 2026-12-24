//! WebKit membatasi gambar ulang di sekitar 60 fps. Di layar 120 Hz batas itu dibuka.

#[cfg(target_os = "macos")]
pub fn unlock(window: &tauri::WebviewWindow) {
    use objc2::{class, msg_send, rc::Retained, runtime::{AnyObject, Bool}, sel};
    use objc2_foundation::NSString;

    let _ = window.with_webview(|view| unsafe {
        let webview = view.inner() as *mut AnyObject;
        let config: *mut AnyObject = msg_send![webview, configuration];
        // Pemutar sematan Spotify perlu membaca loginnya sendiri dari dalam bingkai. Hanya berlaku di jendela Alun.
        let store: *mut AnyObject = msg_send![config, websiteDataStore];
        let can: Bool = msg_send![store, respondsToSelector: sel!(_setResourceLoadStatisticsEnabled:)];
        if can.as_bool() {
            let _: () = msg_send![store, _setResourceLoadStatisticsEnabled: Bool::NO];
        }
        let prefs: *mut AnyObject = msg_send![config, preferences];
        // Ini API privat, jadi kalau suatu saat hilang aplikasi tetap jalan di 60 fps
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
            if key.is_some_and(|k| k.to_string() == "PreferPageRenderingUpdatesNear60FPSEnabled") {
                let _: () = msg_send![prefs, _setEnabled: Bool::NO, forFeature: feature];
            }
        }
    });
}

#[cfg(not(target_os = "macos"))]
pub fn unlock(_: &tauri::WebviewWindow) {}
