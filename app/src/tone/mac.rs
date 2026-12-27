use super::{
    engine::{Engine, Plan},
    ring::Ring,
};
use objc2::{class, msg_send, rc::{Allocated, Retained}, runtime::{AnyClass, AnyObject, Bool}};
use objc2_foundation::NSString;
use std::{
    cell::UnsafeCell,
    ffi::{CStr, c_char, c_void},
    ptr::{null, null_mut},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, AtomicU64, Ordering::Relaxed},
    },
};

type Id = u32;

const fn code(name: &[u8; 4]) -> u32 {
    u32::from_be_bytes(*name)
}

#[repr(C)]
struct Address {
    selector: u32,
    scope: u32,
    element: u32,
}

#[repr(C)]
struct Buffer {
    channels: u32,
    size: u32,
    data: *mut c_void,
}

#[repr(C)]
struct Buffers {
    count: u32,
    first: [Buffer; 1],
}

type Proc = unsafe extern "C" fn(Id, *const c_void, *const Buffers, *const c_void, *mut Buffers, *const c_void, *mut c_void) -> i32;
type ProcId = Option<Proc>;

#[link(name = "CoreAudio", kind = "framework")]
unsafe extern "C" {
    fn AudioObjectGetPropertyDataSize(id: Id, at: *const Address, more: u32, with: *const c_void, size: *mut u32) -> i32;
    fn AudioObjectGetPropertyData(id: Id, at: *const Address, more: u32, with: *const c_void, size: *mut u32, out: *mut c_void) -> i32;
    fn AudioHardwareCreateAggregateDevice(about: *const AnyObject, id: *mut Id) -> i32;
    fn AudioHardwareDestroyAggregateDevice(id: Id) -> i32;
    fn AudioDeviceCreateIOProcID(id: Id, proc: Proc, with: *mut c_void, out: *mut ProcId) -> i32;
    fn AudioDeviceDestroyIOProcID(id: Id, proc: ProcId) -> i32;
    fn AudioDeviceStart(id: Id, proc: ProcId) -> i32;
    fn AudioDeviceStop(id: Id, proc: ProcId) -> i32;
}

unsafe extern "C" {
    fn dlsym(from: *mut c_void, name: *const c_char) -> *mut c_void;
}

const SYSTEM: Id = 1;
const ALL: u32 = code(b"glob");
const OUT: u32 = code(b"outp");

fn read<T: Copy>(id: Id, selector: &[u8; 4], scope: u32, element: u32, start: T) -> Option<T> {
    let (mut value, mut size) = (start, size_of::<T>() as u32);
    let at = Address { selector: code(selector), scope, element };
    let done = unsafe { AudioObjectGetPropertyData(id, &at, 0, null(), &mut size, (&raw mut value).cast()) };
    (done == 0 && size as usize == size_of::<T>()).then_some(value)
}

fn text(id: Id, selector: &[u8; 4]) -> Option<Retained<NSString>> {
    let raw: *mut NSString = read(id, selector, ALL, 0, null_mut())?;
    unsafe { Retained::from_raw(raw) }
}

pub fn output() -> Option<Id> {
    read(SYSTEM, b"dOut", ALL, 0, 0u32).filter(|id| *id != 0)
}

pub fn rate(device: Id) -> Option<f64> {
    read(device, b"nsrt", ALL, 0, 0.0f64).filter(|r| (8000.0..=768_000.0).contains(r))
}

pub fn volume(device: Id) -> f64 {
    if read(device, b"mute", OUT, 0, 0u32) == Some(1) {
        return 0.0;
    }
    [0, 1].into_iter().find_map(|e| read(device, b"volm", OUT, e, 0.0f32)).map_or(1.0, f64::from)
}

pub fn heard_as(pid: i32) -> Option<Id> {
    let (mut id, mut size) = (0u32, 4u32);
    let at = Address { selector: code(b"id2p"), scope: ALL, element: 0 };
    let done = unsafe { AudioObjectGetPropertyData(SYSTEM, &at, 4, (&raw const pid).cast(), &mut size, (&raw mut id).cast()) };
    (done == 0 && id != 0).then_some(id)
}

fn channels(device: Id) -> usize {
    let at = Address { selector: code(b"slay"), scope: OUT, element: 0 };
    let mut size = 0;
    if unsafe { AudioObjectGetPropertyDataSize(device, &at, 0, null(), &mut size) } != 0 || size < 8 {
        return 0;
    }
    let mut room = vec![0u64; size as usize / 8 + 1];
    if unsafe { AudioObjectGetPropertyData(device, &at, 0, null(), &mut size, room.as_mut_ptr().cast()) } != 0 {
        return 0;
    }
    unsafe { list(room.as_ptr().cast()) }.iter().map(|b| b.channels as usize).sum()
}

unsafe fn list<'a>(all: *const Buffers) -> &'a [Buffer] {
    if all.is_null() { &[] } else { unsafe { std::slice::from_raw_parts((&raw const (*all).first).cast(), (*all).count as usize) } }
}

type Create = unsafe extern "C" fn(*mut AnyObject, *mut Id) -> i32;
type Destroy = unsafe extern "C" fn(Id) -> i32;

fn tools() -> Option<(Create, Destroy)> {
    let find = |name: &CStr| unsafe { dlsym(-2isize as *mut c_void, name.as_ptr()) };
    let (create, destroy) = (find(c"AudioHardwareCreateProcessTap"), find(c"AudioHardwareDestroyProcessTap"));
    if create.is_null() || destroy.is_null() || AnyClass::get(c"CATapDescription").is_none() {
        return None;
    }
    Some(unsafe { (std::mem::transmute::<*mut c_void, Create>(create), std::mem::transmute::<*mut c_void, Destroy>(destroy)) })
}

pub fn able() -> bool {
    tools().is_some()
}

pub struct Shared {
    engine: UnsafeCell<Engine>,
    room: UnsafeCell<Vec<[f32; 2]>>,
    fade: UnsafeCell<f32>,
    plan: Mutex<Option<Plan>>,
    live: bool,
    pair: [usize; 2],
    pub beats: AtomicU64,
    pub heard: AtomicBool,
    pub silent: AtomicU64,
    pub ring: Arc<Ring>,
}

unsafe impl Sync for Shared {}
unsafe impl Send for Shared {}

impl Shared {
    fn new(rate: f64, plan: Plan, live: bool, pair: [usize; 2], ring: Arc<Ring>) -> Self {
        Self {
            engine: Engine::new(rate, plan).into(),
            room: vec![[0.0; 2]; 16_384].into(),
            fade: 0.0.into(),
            plan: Mutex::new(None),
            live,
            pair,
            beats: AtomicU64::new(0),
            heard: AtomicBool::new(false),
            silent: AtomicU64::new(0),
            ring,
        }
    }

    unsafe fn turn(&self, input: &[Buffer], output: &[Buffer]) {
        self.beats.fetch_add(1, Relaxed);
        for b in output.iter().filter(|b| !b.data.is_null()) {
            unsafe { std::ptr::write_bytes(b.data.cast::<u8>(), 0, b.size as usize) };
        }
        let Some(tap) = input.last().filter(|b| !b.data.is_null() && b.channels > 0) else { return };
        let (engine, room, fade) = unsafe { (&mut *self.engine.get(), &mut *self.room.get(), &mut *self.fade.get()) };
        if let Ok(mut plan) = self.plan.try_lock()
            && let Some(plan) = plan.take()
        {
            engine.aim(plan);
        }
        let wide = tap.channels as usize;
        let samples = unsafe { std::slice::from_raw_parts(tap.data.cast::<f32>(), tap.size as usize / 4) };
        let count = (samples.len() / wide).min(room.len());
        let mut sound = false;
        for (frame, x) in room.iter_mut().zip(samples.chunks_exact(wide)) {
            *frame = [x[0], x[wide.min(2) - 1]];
            sound |= x[0] != 0.0 || x[wide.min(2) - 1] != 0.0;
        }
        if sound {
            self.heard.store(true, Relaxed);
            self.silent.store(0, Relaxed);
        } else {
            self.silent.fetch_add(count as u64, Relaxed);
        }
        if !self.live {
            return;
        }
        let frames = &mut room[..count];
        engine.run(frames);
        for f in frames.iter_mut() {
            *fade = (*fade + 1.0 / 480.0).min(1.0);
            *f = f.map(|x| x * *fade);
        }
        self.ring.push(frames);
        let mut base = 0;
        for b in output {
            let wide = b.channels as usize;
            if b.data.is_null() || wide == 0 {
                continue;
            }
            let out = unsafe { std::slice::from_raw_parts_mut(b.data.cast::<f32>(), b.size as usize / 4) };
            for (side, at) in self.pair.iter().enumerate() {
                if let Some(at) = at.checked_sub(base).filter(|at| *at < wide) {
                    out.chunks_exact_mut(wide).zip(frames.iter()).for_each(|(o, f)| o[at] += f[side]);
                }
            }
            base += wide;
        }
    }
}

unsafe extern "C" fn turn(_: Id, _: *const c_void, input: *const Buffers, _: *const c_void, output: *mut Buffers, _: *const c_void, with: *mut c_void) -> i32 {
    unsafe { (*with.cast::<Shared>()).turn(list(input), list(output)) };
    0
}

pub struct Tap {
    tap: Id,
    device: Id,
    proc: ProcId,
    pub shared: Arc<Shared>,
    pub rate: f64,
}

unsafe impl Send for Tap {}

fn number(value: i32) -> Retained<AnyObject> {
    unsafe { msg_send![class!(NSNumber), numberWithInt: value] }
}

fn array(items: &[Retained<AnyObject>]) -> Retained<AnyObject> {
    let all: Retained<AnyObject> = unsafe { msg_send![class!(NSMutableArray), array] };
    items.iter().for_each(|i| unsafe { msg_send![&*all, addObject: &**i] });
    all
}

fn words(items: &[(&str, &AnyObject)]) -> Retained<AnyObject> {
    let all: Retained<AnyObject> = unsafe { msg_send![class!(NSMutableDictionary), dictionary] };
    items.iter().for_each(|(key, value)| unsafe { msg_send![&*all, setObject: *value, forKey: &*NSString::from_str(key)] });
    all
}

impl Tap {
    pub fn start(sources: &[Id], speaker: Id, plan: Plan, live: bool, ring: Arc<Ring>) -> Result<Self, i32> {
        let (create, _) = tools().ok_or(-1)?;
        let uid = text(speaker, b"uid ").ok_or(-2)?;
        let mut made = Self { tap: 0, device: 0, proc: None, shared: Arc::new(Shared::new(48_000.0, plan, live, [0, 1], ring.clone())), rate: 48_000.0 };
        objc2::rc::autoreleasepool(|_| unsafe {
            let sources = array(&sources.iter().map(|id| number(*id as i32)).collect::<Vec<_>>());
            let blank: Allocated<AnyObject> = msg_send![class!(CATapDescription), alloc];
            let about: Retained<AnyObject> = msg_send![blank, initStereoMixdownOfProcesses: &*sources];
            let _: () = msg_send![&*about, setName: &*NSString::from_str("Alun EQ")];
            let _: () = msg_send![&*about, setPrivate: Bool::YES];
            let _: () = msg_send![&*about, setMuteBehavior: if live { 2isize } else { 0isize }];
            check(create(Retained::as_ptr(&about).cast_mut(), &mut made.tap))?;
            let tag: Retained<AnyObject> = msg_send![&*about, UUID];
            let tag: Retained<NSString> = msg_send![&*tag, UUIDString];
            made.gather(&uid, Some(&tag))
        })?;
        made.run(speaker, plan, live, ring)?;
        Ok(made)
    }

    fn gather(&mut self, speaker: &NSString, tap: Option<&NSString>) -> Result<(), i32> {
        let (yes, no) = (number(1), number(0));
        let name = format!("alun.eq.{}.{:x}", std::process::id(), rand::random::<u32>());
        let device = words(&[("uid", speaker), ("channels-in", &no)]);
        let taps: Vec<_> = tap.iter().map(|tag| words(&[("uid", tag), ("drift", &yes)])).collect();
        let about = words(&[
            ("name", &NSString::from_str("Alun EQ")),
            ("uid", &NSString::from_str(&name)),
            ("master", speaker),
            ("private", &yes),
            ("stacked", &no),
            ("tapautostart", &no),
            ("subdevices", &array(&[device])),
            ("taps", &array(&taps)),
        ]);
        check(unsafe { AudioHardwareCreateAggregateDevice(&*about, &mut self.device) })
    }

    fn run(&mut self, speaker: Id, plan: Plan, live: bool, ring: Arc<Ring>) -> Result<(), i32> {
        self.rate = rate(self.device).or_else(|| rate(speaker)).ok_or(-3)?;
        let most = channels(self.device).max(1);
        let pair = read(speaker, b"dch2", OUT, 0, [1u32, 2]).map(|p| p.map(|c| (c.max(1) as usize - 1).min(most - 1))).unwrap_or([0, 1.min(most - 1)]);
        self.shared = Arc::new(Shared::new(self.rate, plan, live, pair, ring));
        check(unsafe { AudioDeviceCreateIOProcID(self.device, turn, Arc::as_ptr(&self.shared).cast_mut().cast(), &mut self.proc) })?;
        check(unsafe { AudioDeviceStart(self.device, self.proc) })
    }

    pub fn aim(&self, plan: Plan) {
        *self.shared.plan.lock().unwrap() = Some(plan);
    }
}

impl Drop for Tap {
    fn drop(&mut self) {
        unsafe {
            if self.proc.is_some() {
                AudioDeviceStop(self.device, self.proc);
                AudioDeviceDestroyIOProcID(self.device, self.proc);
            }
            if self.device != 0 {
                AudioHardwareDestroyAggregateDevice(self.device);
            }
            if self.tap != 0
                && let Some((_, destroy)) = tools()
            {
                destroy(self.tap);
            }
        }
    }
}

fn check(status: i32) -> Result<(), i32> {
    if status == 0 { Ok(()) } else { Err(status) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tone::engine::{Sound, tests::alun};

    fn buffer(data: &mut [f32], channels: u32) -> Buffer {
        Buffer { channels, size: (data.len() * 4) as u32, data: data.as_mut_ptr().cast() }
    }

    #[test]
    fn this_mac_has_a_usable_output() {
        assert!(able());
        let Some(device) = output() else { return };
        assert!(rate(device).is_some() && (0.0..=1.0).contains(&volume(device)));
        assert!(heard_as(i32::MAX).is_none());
    }

    #[test]
    fn a_silent_round_trip_through_the_speaker() {
        let Some(speaker) = output() else { return };
        let ring = Arc::new(Ring::default());
        let plan = alun().plan(1.0);
        let mut tap = Tap { tap: 0, device: 0, proc: None, shared: Arc::new(Shared::new(48_000.0, plan, true, [0, 1], ring.clone())), rate: 0.0 };
        tap.gather(&text(speaker, b"uid ").unwrap(), None).unwrap();
        tap.run(speaker, plan, true, ring).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(600));
        let beats = tap.shared.beats.load(Relaxed);
        assert!(beats > 10, "{beats}");
        assert!(!tap.shared.heard.load(Relaxed));
        drop(tap);
    }

    #[test]
    fn finds_the_right_channels_on_every_kind_of_output() {
        let ring = Arc::new(Ring::default());
        let plan = Sound::default().plan(1.0);
        let mut source: Vec<f32> = (0..4096).flat_map(|i| { let x = (i as f32 * 0.05).sin() * 0.3; [x, -x] }).collect();
        for (wide, count, pair) in [(2, 1, [0, 1]), (1, 2, [0, 1]), (6, 1, [2, 3]), (1, 1, [0, 0])] {
            let shared = Shared::new(48_000.0, plan, true, pair, ring.clone());
            let mut outs = vec![vec![9.0f32; 4096 * wide]; count];
            let out: Vec<Buffer> = outs.iter_mut().map(|o| buffer(o, wide as u32)).collect();
            let mut mic = vec![0.7f32; 4096];
            unsafe { shared.turn(&[buffer(&mut mic, 1), buffer(&mut source, 2)], &out) };
            let at = |side: usize| if count == 2 { outs[side][3000] } else { outs[0][3000 * wide + pair[side]] };
            if pair[0] == pair[1] {
                assert!(at(0).abs() < 1e-6);
            } else {
                assert!((at(0) + at(1)).abs() < 1e-6 && at(0) != 0.0);
            }
            if wide == 6 {
                assert_eq!(outs[0][3000 * 6], 0.0);
            }
            assert!(shared.heard.load(Relaxed));
        }
    }

    #[test]
    fn stays_silent_until_the_song_is_really_heard() {
        let shared = Shared::new(48_000.0, Sound::default().plan(1.0), false, [0, 1], Arc::new(Ring::default()));
        let (mut quiet, mut out) = (vec![0.0f32; 1024], vec![5.0f32; 1024]);
        unsafe { shared.turn(&[buffer(&mut quiet, 2)], &[buffer(&mut out, 2)]) };
        assert!(!shared.heard.load(Relaxed) && shared.silent.load(Relaxed) == 512 && out.iter().all(|x| *x == 0.0));
        quiet[10] = 0.1;
        unsafe { shared.turn(&[buffer(&mut quiet, 2)], &[buffer(&mut out, 2)]) };
        assert!(shared.heard.load(Relaxed) && shared.silent.load(Relaxed) == 0 && out.iter().all(|x| *x == 0.0));
    }
}
