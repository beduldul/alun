mod cloth;
mod load;
mod metal;

use crate::cover::{Covers, Look};
use cloth::{Cloth, FAST};
use load::Sharpness;
use metal::{Brush, Recipe, Scene};
pub(crate) use metal::{CGColorSpaceCreateWithName, kCGColorSpaceSRGB};
use objc2::{
    class, msg_send,
    rc::{Allocated, Retained, autoreleasepool},
    runtime::{AnyObject, Bool},
};
use objc2_foundation::{NSPoint, NSRect, NSSize, NSString};
use serde::Deserialize;
use serde_json::Value;
use std::{
    collections::HashMap,
    ffi::c_void,
    ptr::null_mut,
    sync::{
        Arc, Mutex, OnceLock, Weak,
        atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering::{Relaxed, SeqCst}},
        mpsc::{Sender, channel},
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{Manager, State, WebviewWindow};

#[repr(C)]
struct Stamp {
    version: u32,
    scale: i32,
    video: i64,
    host: u64,
}

type Beat = extern "C" fn(*mut c_void, *const Stamp, *const Stamp, u64, *mut u64, *mut c_void) -> i32;

#[link(name = "CoreVideo", kind = "framework")]
unsafe extern "C" {
    fn CVDisplayLinkCreateWithActiveCGDisplays(link: *mut *mut c_void) -> i32;
    fn CVDisplayLinkSetOutputCallback(link: *mut c_void, beat: Beat, with: *mut c_void) -> i32;
    fn CVDisplayLinkSetCurrentCGDisplay(link: *mut c_void, display: u32) -> i32;
    fn CVDisplayLinkStart(link: *mut c_void) -> i32;
    fn CVDisplayLinkStop(link: *mut c_void) -> i32;
    fn CVDisplayLinkRelease(link: *mut c_void);
}

unsafe extern "C" {
    fn mach_timebase_info(info: *mut [u32; 2]) -> i32;
    fn mach_absolute_time() -> u64;
}

fn ms(host: u64) -> f64 {
    static SCALE: OnceLock<f64> = OnceLock::new();
    host as f64
        * SCALE.get_or_init(|| {
            let mut info = [0u32; 2];
            unsafe { mach_timebase_info(&mut info) };
            info[0] as f64 / info[1] as f64 / 1e6
        })
}

fn now() -> f64 {
    ms(unsafe { mach_absolute_time() })
}

fn wall() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0.0, |d| d.as_secs_f64() * 1000.0)
}

struct Link(*mut c_void);

unsafe impl Send for Link {}
unsafe impl Sync for Link {}

impl Drop for Link {
    fn drop(&mut self) {
        unsafe {
            CVDisplayLinkStop(self.0);
            CVDisplayLinkRelease(self.0);
        }
    }
}

struct View(Retained<AnyObject>);

unsafe impl Send for View {}
unsafe impl Sync for View {}

type Mark = (String, usize, Vec<u8>);

struct Loom {
    link: OnceLock<Link>,
    place: Option<Place>,
    me: Weak<Loom>,
    cloth: Mutex<Cloth>,
    brush: Mutex<Brush>,
    layer: View,
    cost: AtomicU64,
    sharp: Mutex<Sharpness>,
    marks: Mutex<Vec<Mark>>,
    scene: Mutex<Option<Scene>>,
    gone: Mutex<Vec<String>>,
    asleep: AtomicBool,
    fresh: AtomicBool,
    idle: AtomicU32,
    drawn: Mutex<f64>,
    shown: AtomicU32,
    view: Mutex<Option<View>>,
    running: AtomicBool,
    display: AtomicU32,
    shown_on: AtomicU32,
    pace: Mutex<[f64; 2]>,
}

const LONG: u32 = 240;

#[derive(Default)]
pub struct Looms(Mutex<HashMap<(String, u32), Arc<Loom>>>);

impl Looms {
    pub fn hear(&self, low: f64, high: f64) {
        for loom in self.0.lock().unwrap().values() {
            loom.cloth.lock().unwrap().hear(low, high);
        }
    }

    fn empty(&self, window: &WebviewWindow) {
        let old: Vec<_> = self.0.lock().unwrap().extract_if(|k, _| k.0 == window.label()).collect();
        old.into_iter().for_each(|(_, loom)| take_down(window, loom, false));
    }

    pub fn forget(&self, label: &str) {
        let old: Vec<_> = self.0.lock().unwrap().extract_if(|k, _| k.0 == label).collect();
        old.into_iter().for_each(|(_, loom)| unhang(loom));
    }

    pub fn follow(&self, window: &tauri::Window) {
        let Ok(own) = window.ns_window() else { return };
        for (_, loom) in self.0.lock().unwrap().iter().filter(|(k, _)| k.0 == window.label()) {
            loom.show_on(screen(own as *mut AnyObject));
        }
    }

    fn find(&self, window: &WebviewWindow, id: u32) -> Option<Arc<Loom>> {
        self.0.lock().unwrap().get(&(window.label().to_string(), id)).cloned()
    }
}

extern "C" fn beat(_: *mut c_void, _: *const Stamp, next: *const Stamp, _: u64, _: *mut u64, with: *mut c_void) -> i32 {
    let loom = unsafe { &*(with as *const Loom) };
    autoreleasepool(|_| loom.turn(ms(unsafe { (*next).host })));
    0
}

impl Loom {
    fn turn(&self, at: f64) {
        if self.asleep.load(Relaxed) {
            return;
        }
        let step = {
            let mut pace = self.pace.lock().unwrap();
            let gap = at - pace[0];
            if (2.0..40.0).contains(&gap) {
                pace[1] += (gap - pace[1]) * 0.05;
            }
            pace[0] = at;
            pace[1]
        };
        let mut brush = self.brush.lock().unwrap();
        if let Some(scene) = self.scene.lock().unwrap().take() {
            self.cloth.lock().unwrap().grid = [scene.whole[0], scene.whole[1], scene.w as f64, scene.h as f64];
            let _ = brush.arrange(scene);
        }
        let sent = std::mem::take(&mut *self.marks.lock().unwrap());
        let sewn: Vec<String> = sent.into_iter().filter(|(key, size, pixels)| brush.stitch(key, *size, pixels)).map(|m| m.0).collect();
        let mut cloth = self.cloth.lock().unwrap();
        if !sewn.is_empty() {
            sewn.iter().for_each(|key| cloth.stitched(key, at));
            let gone = brush.unpick(|k| sewn.iter().any(|key| key == k) || cloth.keeps(k));
            gone.iter().for_each(|k| cloth.unpicked(k));
            self.gone.lock().unwrap().extend(gone);
        }
        let mut drawn = self.drawn.lock().unwrap();
        let gap = (if cloth.slow(at) { FAST * 2.0 } else { 0.0 }).max(brush.load.gap(step));
        if at - *drawn < gap - FAST * 0.5 {
            return;
        }
        let fresh = self.fresh.swap(false, Relaxed);
        if self.shown.load(Relaxed) > 3 && !fresh && cloth.settled() {
            if self.idle.fetch_add(1, Relaxed) == LONG {
                self.nudge();
            }
            return;
        }
        self.idle.store(0, Relaxed);
        *drawn = at;
        let frame = cloth.frame(at, wall() + at - now());
        drop(cloth);
        if brush.draw(at, &frame.block, frame.woven, &frame.marks) {
            self.shown.fetch_add(1, Relaxed);
        } else {
            self.fresh.store(true, Relaxed);
        }
        self.cost.store(brush.load.cost().to_bits(), Relaxed);
    }

    fn wake(&self) {
        self.fresh.store(true, Relaxed);
        if self.idle.swap(0, SeqCst) > 0 || !self.running.load(SeqCst) {
            self.nudge();
        }
    }

    fn sleep(&self, on: bool) {
        self.asleep.store(on, SeqCst);
        self.nudge();
    }

    fn nudge(&self) {
        if let Some(me) = self.me.upgrade() {
            keeper().send(Word::Mind(me)).ok();
        }
    }

    fn show_on(&self, display: u32) {
        if display != 0 && self.display.swap(display, SeqCst) != display {
            self.nudge();
        }
    }

    fn mind(&self) {
        let Some(link) = self.link.get() else { return };
        let display = self.display.load(SeqCst);
        if self.shown_on.swap(display, SeqCst) != display {
            unsafe { CVDisplayLinkSetCurrentCGDisplay(link.0, display) };
        }
        loop {
            let wanted = !self.asleep.load(SeqCst) && self.idle.load(SeqCst) < LONG;
            if self.running.load(SeqCst) == wanted {
                return;
            }
            unsafe {
                if wanted {
                    CVDisplayLinkStart(link.0);
                } else {
                    CVDisplayLinkStop(link.0);
                    self.cloth.lock().unwrap().rested();
                }
            }
            self.running.store(wanted, SeqCst);
        }
    }
}

enum Word {
    Mind(Arc<Loom>),
    End(Arc<Loom>),
}

fn keeper() -> &'static Sender<Word> {
    static KEEPER: OnceLock<Sender<Word>> = OnceLock::new();
    KEEPER.get_or_init(|| {
        let (send, receive) = channel();
        std::thread::spawn(move || {
            for word in receive {
                match word {
                    Word::Mind(loom) => loom.mind(),
                    Word::End(loom) => {
                        loom.asleep.store(true, SeqCst);
                        loom.mind();
                    }
                }
            }
        });
        send
    })
}

fn unhang(loom: Arc<Loom>) {
    unsafe {
        if let Some(v) = loom.view.lock().unwrap().take() {
            let _: () = msg_send![&v.0, removeFromSuperview];
        }
    }
    keeper().send(Word::End(loom)).ok();
}

fn clear(webview: *mut AnyObject, on: bool) {
    unsafe {
        let window: *mut AnyObject = msg_send![webview, window];
        let color: *mut AnyObject = if on { null_mut() } else { msg_send![window, backgroundColor] };
        let _: () = msg_send![webview, setUnderPageBackgroundColor: color];
    }
}

fn screen(window: *mut AnyObject) -> u32 {
    unsafe {
        let screen: *mut AnyObject = msg_send![window, screen];
        let about: *mut AnyObject = msg_send![screen, deviceDescription];
        let id: *mut AnyObject = msg_send![about, objectForKey: &*NSString::from_str("NSScreenNumber")];
        if id.is_null() { 0 } else { msg_send![id, unsignedIntValue] }
    }
}

#[derive(Clone, Copy, Deserialize)]
pub struct Place {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    round: f64,
    top: f64,
    tall: f64,
}

fn sheet(frame: NSRect, layer: Option<&AnyObject>) -> Retained<AnyObject> {
    unsafe {
        let fresh: Allocated<AnyObject> = msg_send![class!(NSView), alloc];
        let view: Retained<AnyObject> = msg_send![fresh, initWithFrame: frame];
        if let Some(layer) = layer {
            let _: () = msg_send![&view, setLayer: layer];
        }
        let _: () = msg_send![&view, setWantsLayer: Bool::YES];
        view
    }
}

fn hang(window: &WebviewWindow, loom: &Arc<Loom>, over: bool) -> Result<(), String> {
    let (tell, done) = channel();
    let mine = loom.clone();
    let act = move |view: tauri::webview::PlatformWebview| unsafe {
        let webview = view.inner() as *mut AnyObject;
        let parent: *mut AnyObject = msg_send![webview, superview];
        let frame: NSRect = msg_send![webview, frame];
        let layer = mine.layer.0.clone();
        if over {
            let _: () = msg_send![&layer, setOpacity: 0.0f32];
        }
        let back = match mine.place {
            None => {
                let back = sheet(frame, Some(&layer));
                let _: () = msg_send![&back, setAutoresizingMask: 18usize];
                clear(webview, true);
                back
            }
            Some(p) => {
                let rect = |x, y, w, h| NSRect::new(NSPoint::new(x, y), NSSize::new(w, h));
                let back = sheet(rect(p.x, frame.size.height - p.y - p.h, p.w, p.h), None);
                let edge: Retained<AnyObject> = msg_send![&back, layer];
                let _: () = msg_send![&edge, setCornerRadius: p.round];
                let _: () = msg_send![&edge, setMasksToBounds: Bool::YES];
                let _: () = msg_send![&back, addSubview: &*sheet(rect(0.0, p.h - p.top - p.tall, p.w, p.tall), Some(&layer))];
                back
            }
        };
        let _: () = msg_send![parent, addSubview: &*back, positioned: -1isize, relativeTo: webview];
        *mine.view.lock().unwrap() = Some(View(back));
        let _ = tell.send(screen(msg_send![webview, window]));
    };
    window.with_webview(act).map_err(|e| e.to_string())?;
    let screen = done.recv_timeout(Duration::from_secs(5)).map_err(|e| e.to_string())?;
    let mut link = null_mut();
    unsafe {
        if CVDisplayLinkCreateWithActiveCGDisplays(&mut link) != 0 || link.is_null() {
            return Err("no display link".into());
        }
        let _ = loom.link.set(Link(link));
        CVDisplayLinkSetOutputCallback(link, beat, Arc::as_ptr(loom) as *mut c_void);
    }
    loom.display.store(screen, SeqCst);
    loom.nudge();
    Ok(())
}

fn rise(app: &tauri::AppHandle, loom: Arc<Loom>) {
    let _ = app.run_on_main_thread(move || unsafe {
        let layer = loom.layer.0.clone();
        let fade: Retained<AnyObject> = msg_send![class!(CABasicAnimation), animationWithKeyPath: &*NSString::from_str("opacity")];
        let none: Retained<AnyObject> = msg_send![class!(NSNumber), numberWithFloat: 0.0f32];
        let curve: Retained<AnyObject> = msg_send![class!(CAMediaTimingFunction), functionWithName: &*NSString::from_str("easeOut")];
        let _: () = msg_send![&fade, setFromValue: &*none];
        let _: () = msg_send![&fade, setDuration: 0.7f64];
        let _: () = msg_send![&fade, setTimingFunction: &*curve];
        let _: () = msg_send![&layer, setOpacity: 1.0f32];
        let _: () = msg_send![&layer, addAnimation: &*fade, forKey: &*NSString::from_str("rise")];
    });
}

fn take_down(window: &WebviewWindow, loom: Arc<Loom>, last: bool) {
    loom.sleep(true);
    let _ = window.with_webview(move |view| {
        if last && loom.place.is_none() {
            clear(view.inner() as *mut AnyObject, false);
        }
        unhang(loom);
    });
}

#[tauri::command(async)]
pub fn loom_open(window: WebviewWindow, looms: State<'_, Looms>, id: u32, over: bool, place: Option<Place>, recipe: Recipe, scene: Scene, first: Value) -> Result<(), String> {
    if !over {
        looms.empty(&window);
    }
    let mut brush = autoreleasepool(|_| Brush::new(recipe))?;
    let mut cloth = Cloth::new(&first);
    cloth.grid = [scene.whole[0], scene.whole[1], scene.w as f64, scene.h as f64];
    autoreleasepool(|_| brush.arrange(scene))?;
    let loom = Arc::new_cyclic(|me| Loom {
        link: OnceLock::new(),
        place,
        me: me.clone(),
        cloth: Mutex::new(cloth),
        layer: View(brush.layer.clone()),
        cost: AtomicU64::new(0),
        sharp: Mutex::default(),
        brush: Mutex::new(brush),
        marks: Mutex::default(),
        scene: Mutex::default(),
        gone: Mutex::default(),
        asleep: AtomicBool::new(false),
        fresh: AtomicBool::new(true),
        idle: AtomicU32::new(0),
        drawn: Mutex::new(0.0),
        shown: AtomicU32::new(0),
        view: Mutex::default(),
        running: AtomicBool::new(false),
        display: AtomicU32::new(0),
        shown_on: AtomicU32::new(0),
        pace: Mutex::new([0.0, FAST]),
    });
    hang(&window, &loom, over)?;
    for _ in 0..200 {
        if loom.shown.load(Relaxed) > 1 {
            if over {
                rise(window.app_handle(), loom.clone());
            }
            looms.0.lock().unwrap().insert((window.label().into(), id), loom);
            return Ok(());
        }
        std::thread::sleep(Duration::from_millis(10));
    }
    take_down(&window, loom, !over);
    Err("nothing was drawn".into())
}

#[tauri::command]
pub fn loom_tell(window: WebviewWindow, looms: State<'_, Looms>, id: u32, notes: Vec<Value>) -> Vec<String> {
    let Some(loom) = looms.find(&window, id) else { return Vec::new() };
    let at = now();
    for m in &notes {
        if m[0] == "asleep" {
            loom.sleep(m[1] == true);
        } else {
            loom.cloth.lock().unwrap().tell(m, at);
        }
    }
    if let (true, Ok(w)) = (notes.iter().any(|m| m[0] == "away" || m[0] == "size"), window.ns_window()) {
        loom.show_on(screen(w as *mut AnyObject));
    }
    loom.wake();
    std::mem::take(&mut *loom.gone.lock().unwrap())
}

#[tauri::command]
pub fn loom_scene(window: WebviewWindow, looms: State<'_, Looms>, id: u32, scene: Scene) {
    if let Some(loom) = looms.find(&window, id) {
        *loom.scene.lock().unwrap() = Some(scene);
        loom.wake();
    }
}

#[tauri::command]
pub async fn loom_weave(window: WebviewWindow, looms: State<'_, Looms>, covers: State<'_, Covers>, id: u32, key: String, look: Look, fine: bool) -> Result<(), String> {
    let (size, dots) = covers.plate(&look, fine).await?;
    if let Some(loom) = looms.find(&window, id) {
        loom.marks.lock().unwrap().push((key, size, dots));
        loom.wake();
    }
    Ok(())
}

#[tauri::command]
pub fn loom_close(window: WebviewWindow, looms: State<'_, Looms>, id: u32) {
    let mut all = looms.0.lock().unwrap();
    if let Some(loom) = all.remove(&(window.label().into(), id)) {
        take_down(&window, loom, !all.keys().any(|k| k.0 == window.label()));
    }
}

#[tauri::command]
pub fn loom_sharp(window: WebviewWindow, looms: State<'_, Looms>, id: u32) -> Option<f64> {
    let loom = looms.find(&window, id)?;
    let load = f64::from_bits(loom.cost.load(Relaxed)) / loom.pace.lock().unwrap()[1];
    (loom.shown.load(Relaxed) > 60).then(|| loom.sharp.lock().unwrap().weigh(load))
}

#[tauri::command]
pub fn loom_info(window: WebviewWindow, looms: State<'_, Looms>, id: u32) -> Option<(u32, f64, f64)> {
    let loom = looms.find(&window, id)?;
    let cost = f64::from_bits(loom.cost.load(Relaxed));
    let step = loom.pace.lock().unwrap()[1];
    Some((loom.shown.load(Relaxed), cost, step))
}
