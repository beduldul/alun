//! Alat uji, hanya ada di build debug. `ALUN_TEST=skrip.js` menjalankan skrip itu di jendela utama.

/// Tampilan mencetak hasilnya ke terminal.
#[tauri::command]
pub fn report(text: String) {
    println!("{text}");
}

/// Potret jendela sendiri. Tidak butuh izin rekam layar karena yang dipotret hanya milik Alun.
#[tauri::command]
pub fn snap(app: tauri::AppHandle, label: String, path: String) {
    #[cfg(target_os = "macos")]
    let _ = app.clone().run_on_main_thread(move || unsafe {
        use objc2::{class, encode::{Encoding, RefEncode}, ffi::NSUInteger, msg_send, runtime::{AnyObject, Bool}};
        use objc2_foundation::{NSRect, NSString};
        use tauri::Manager;
        #[repr(C)]
        struct Image([u8; 0]);
        unsafe impl RefEncode for Image {
            const ENCODING_REF: Encoding = Encoding::Pointer(&Encoding::Struct("CGImage", &[]));
        }
        #[link(name = "CoreGraphics", kind = "framework")]
        unsafe extern "C" {
            fn CGWindowListCreateImage(rect: NSRect, option: u32, window: u32, image: u32) -> *mut Image;
            static CGRectNull: NSRect;
        }
        let Some(window) = app.get_webview_window(&label) else { return };
        let id: isize = msg_send![window.ns_window().unwrap() as *mut AnyObject, windowNumber];
        let image = CGWindowListCreateImage(CGRectNull, 8, id as u32, 1 | 16);
        let rep: *mut AnyObject = msg_send![class!(NSBitmapImageRep), alloc];
        let rep: *mut AnyObject = msg_send![rep, initWithCGImage: image];
        let none: *mut AnyObject = msg_send![class!(NSDictionary), dictionary];
        let png: *mut AnyObject = msg_send![rep, representationUsingType: 4 as NSUInteger, properties: none];
        let _: Bool = msg_send![png, writeToFile: &*NSString::from_str(&path), atomically: Bool::YES];
    });
    #[cfg(not(target_os = "macos"))]
    let _ = (app, label, path);
}

/// Tetap menggambar walau jendela tertutup jendela lain atau berada di Space lain.
pub fn always_draw(window: &tauri::WebviewWindow) {
    #[cfg(target_os = "macos")]
    let _ = window.with_webview(|view| unsafe {
        use objc2::{msg_send, runtime::{AnyObject, Bool}};
        let _: () = msg_send![view.inner() as *mut AnyObject, _setWindowOcclusionDetectionEnabled: Bool::NO];
    });
    #[cfg(not(target_os = "macos"))]
    let _ = window;
}
