#[cfg(any(target_os = "macos", test))]
mod engine;
#[cfg(any(target_os = "macos", test))]
mod filter;
#[cfg(any(target_os = "macos", test))]
mod limit;
#[cfg(target_os = "macos")]
mod mac;
#[cfg(any(target_os = "macos", test))]
mod ring;
#[cfg(any(target_os = "macos", test))]
mod room;
#[cfg(any(target_os = "macos", test))]
mod watch;

#[cfg(target_os = "macos")]
pub use keep::*;

#[cfg(target_os = "macos")]
mod keep {
    use super::{
        engine::{Plan, Sound},
        mac::{self, Tap},
        ring::{Ring, pulse},
        watch::{Move, Signs, Stage, breather, next},
    };
    use crate::player::Player;
    use serde::Deserialize;
    use std::{
        sync::{
            Arc, Mutex,
            atomic::Ordering::Relaxed,
            mpsc::{Receiver, RecvTimeoutError, Sender, channel},
        },
        time::{Duration, Instant},
    };
    use tauri::{AppHandle, Emitter, Manager, State};

    #[derive(Deserialize)]
    pub struct Wish {
        sound: Sound,
        playing: bool,
        proven: bool,
    }

    enum Word {
        Wish(Wish),
        Page(i32),
        Watch { on: bool, pulse: bool },
    }

    pub struct Tone(Mutex<Sender<Word>>);

    impl Tone {
        pub fn start(app: &AppHandle) -> Self {
            let (send, receive) = channel();
            let (app, back) = (app.clone(), send.clone());
            std::thread::Builder::new().name("alun-eq".into()).spawn(move || Keeper::new(app, back).keep(receive)).expect("a thread for the sound");
            Self(send.into())
        }

        fn say(&self, word: Word) {
            let _ = self.0.lock().unwrap().send(word);
        }
    }

    #[tauri::command]
    pub fn tone_set(wish: Wish, tone: State<'_, Tone>) {
        tone.say(Word::Wish(wish));
    }

    #[tauri::command]
    pub fn tone_watch(on: bool, pulse: bool, tone: State<'_, Tone>) {
        tone.say(Word::Watch { on, pulse });
    }

    struct Keeper {
        app: AppHandle,
        back: Sender<Word>,
        wish: Option<Wish>,
        page: Option<i32>,
        ring: Arc<Ring>,
        stage: Stage,
        tap: Option<Tap>,
        at: Option<(u32, Option<f64>, Vec<u32>)>,
        beats: (u64, Instant),
        known: bool,
        off: Instant,
        asked: Option<Instant>,
        failed: Option<Instant>,
        starts: (u32, Instant),
        began: Instant,
        plan: Option<Plan>,
        told: &'static str,
        drawn: Instant,
        seen: bool,
        pulse: bool,
        usual: f64,
    }

    impl Keeper {
        fn new(app: AppHandle, back: Sender<Word>) -> Self {
            let now = Instant::now();
            Self {
                app,
                back,
                wish: None,
                page: None,
                ring: Default::default(),
                stage: Stage::Rest,
                tap: None,
                at: None,
                beats: (0, now),
                known: false,
                off: now,
                asked: None,
                failed: None,
                starts: (0, now),
                began: now,
                plan: None,
                told: "",
                drawn: now,
                seen: false,
                pulse: false,
                usual: 0.0,
            }
        }

        fn keep(mut self, receive: Receiver<Word>) {
            loop {
                let busy = self.stage != Stage::Rest || self.wish.as_ref().is_some_and(|w| w.sound.on && w.playing);
                let pause = Duration::from_millis(match self.stage {
                    Stage::Live if self.ring.watched.load(Relaxed) => 33,
                    Stage::Live => 200,
                    _ => 100,
                });
                let word = if busy { receive.recv_timeout(pause) } else { receive.recv().map_err(|_| RecvTimeoutError::Disconnected) };
                match word {
                    Ok(word) => {
                        self.hear(word);
                        while let Ok(word) = receive.try_recv() {
                            self.hear(word);
                        }
                    }
                    Err(RecvTimeoutError::Timeout) => {}
                    Err(RecvTimeoutError::Disconnected) => return,
                }
                self.turn();
            }
        }

        fn hear(&mut self, word: Word) {
            match word {
                Word::Wish(wish) => {
                    if self.wish.as_ref().is_some_and(|w| w.sound.on) && !wish.sound.on {
                        self.off = Instant::now();
                    }
                    self.wish = Some(wish);
                }
                Word::Page(pid) => self.page = Some(pid),
                Word::Watch { on, pulse } => {
                    if !self.ring.watched.load(Relaxed) {
                        self.ring.clear();
                    }
                    self.ring.watched.store(on || pulse, Relaxed);
                    (self.seen, self.pulse) = (on, pulse);
                }
            }
        }

        fn ask(&mut self) {
            if self.asked.is_some_and(|at| at.elapsed() < Duration::from_secs(if self.page.is_some() { 5 } else { 1 })) {
                return;
            }
            self.asked = Some(Instant::now());
            let Some(w) = self.app.get_webview_window("main") else { return };
            let back = self.back.clone();
            let _ = w.with_webview(move |view| unsafe {
                use objc2::{msg_send, runtime::{AnyObject, Bool}, sel};
                let view = view.inner() as *mut AnyObject;
                let can: Bool = msg_send![view, respondsToSelector: sel!(_gpuProcessIdentifier)];
                if can.as_bool() {
                    let pid: i32 = msg_send![view, _gpuProcessIdentifier];
                    let _ = back.send(Word::Page(pid));
                }
            });
        }

        fn turn(&mut self) {
            let Some((wanted, playing, proven)) = self.wish.as_ref().map(|w| (w.sound.on, w.playing, w.proven)) else { return };
            if !mac::able() {
                return self.tell(if wanted { "old" } else { "off" });
            }
            if wanted && playing {
                self.ask();
            }
            let speaker = mac::output();
            let player = self.app.state::<Arc<Player>>().pid();
            let mut sources: Vec<u32> = [self.page, player].into_iter().flatten().filter(|pid| *pid > 0).filter_map(mac::heard_as).collect();
            sources.sort_unstable();
            let here = speaker.filter(|_| !sources.is_empty()).map(|s| (s, mac::rate(s), sources));

            let beats = self.tap.as_ref().map_or(0, |t| t.shared.beats.load(Relaxed));
            if beats != self.beats.0 {
                self.beats = (beats, Instant::now());
            }
            let silent = self.tap.as_ref().map_or(0.0, |t| t.shared.silent.load(Relaxed) as f64 / t.rate);
            self.known |= self.tap.as_ref().is_some_and(|t| t.shared.heard.load(Relaxed));
            let signs = Signs {
                wanted,
                playing,
                proven: proven || self.known,
                ready: here.is_some(),
                moved: here.is_some() && self.at != here,
                stuck: self.stage != Stage::Rest && self.beats.1.elapsed() > Duration::from_millis(1500),
                heard: self.known,
                silent: Duration::from_secs_f64(silent),
                off: if wanted { Duration::ZERO } else { self.off.elapsed() },
            };
            match next(self.stage, signs) {
                Move::Stay => {}
                Move::Stop => self.rest(),
                Move::Start(_) if self.failed.is_some_and(|at| at.elapsed() < Duration::from_secs(3)) => {}
                Move::Start(_) if self.starts.1.elapsed() < breather(self.starts.0) => {
                    if self.stage != Stage::Rest {
                        self.rest();
                    }
                }
                Move::Start(stage) => self.begin(stage, here),
            }
            self.tune();
            self.draw();
            let waited = self.began.elapsed() > Duration::from_secs(5);
            self.tell(match self.stage {
                _ if !wanted => "off",
                _ if self.failed.is_some() => "device",
                Stage::Live => "live",
                Stage::Listen if playing && !self.known && waited => "blocked",
                Stage::Listen => "listening",
                Stage::Rest => "ready",
            });
        }

        fn rest(&mut self) {
            self.tap = None;
            self.at = None;
            self.stage = Stage::Rest;
            self.ring.clear();
        }

        fn begin(&mut self, stage: Stage, here: Option<(u32, Option<f64>, Vec<u32>)>) {
            let fresh = self.stage == Stage::Rest;
            self.rest();
            if crate::testing() {
                return;
            }
            let (Some(here), Some(plan)) = (here, self.wanted()) else { return };
            let calm = self.starts.1.elapsed() > Duration::from_secs(60);
            self.starts = (if calm { 1 } else { self.starts.0 + 1 }, Instant::now());
            match Tap::start(&here.2, here.0, plan, stage == Stage::Live, self.ring.clone()) {
                Ok(tap) => {
                    self.tap = Some(tap);
                    self.at = Some(here);
                    self.stage = stage;
                    self.plan = Some(plan);
                    self.beats = (0, Instant::now());
                    self.failed = None;
                    if fresh {
                        self.began = Instant::now();
                    }
                }
                Err(_) => self.failed = Some(Instant::now()),
            }
        }

        fn wanted(&self) -> Option<Plan> {
            let sound = &self.wish.as_ref()?.sound;
            if !sound.on {
                return Some(Plan::PLAIN);
            }
            Some(sound.plan(if sound.full { mac::output().map_or(1.0, mac::volume) } else { 1.0 }))
        }

        fn tune(&mut self) {
            let plan = self.wanted();
            if let (Some(tap), Some(plan)) = (&self.tap, plan)
                && self.plan != Some(plan)
            {
                tap.aim(plan);
                self.plan = Some(plan);
            }
        }

        fn draw(&mut self) {
            if self.stage != Stage::Live || !self.ring.watched.load(Relaxed) || self.drawn.elapsed() < Duration::from_millis(30) {
                return;
            }
            self.drawn = Instant::now();
            if let Some(tap) = &self.tap {
                let bars = self.ring.bars(tap.rate);
                if self.pulse {
                    let [low, high] = pulse(&bars, &mut self.usual);
                    self.app.state::<crate::loom::Looms>().hear(low, high);
                }
                if self.seen {
                    let _ = self.app.emit_to("main", "tone-bars", bars.to_vec());
                }
            }
        }

        fn tell(&mut self, state: &'static str) {
            if self.told != state {
                self.told = state;
                let _ = self.app.emit_to("main", "tone", state);
            }
        }
    }
}
