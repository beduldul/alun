use serde_json::Value;
use std::{collections::HashMap, f64::consts::PI};

pub const BLOCK: usize = 148;
pub const FAST: f64 = 1000.0 / 120.0;
const EASY: [&str; 10] = ["calm", "amp", "lift", "high", "low", "calm2", "high2", "low2", "weave", "bed"];
const CALM: usize = 0;
const AMP: usize = 1;
const LIFT: usize = 2;
const HIGH: usize = 3;
const LOW: usize = 4;
const CALM2: usize = 5;
const HIGH2: usize = 6;
const LOW2: usize = 7;
const WEAVE: usize = 8;
const BED: usize = 9;
const SWEEP: f64 = 0.82;
const EYE: f64 = 4.11;
const LENS: f64 = 0.2493;
const DAWN: f64 = 40.0;
const DUSK: f64 = 3600.0;
const LATE: f64 = 120.0;

type Tones = [f64; 15];

struct Front {
    tones: Tones,
    lift: f64,
    aim: (Tones, f64),
    way: f64,
    at: f64,
    dur: f64,
    phase: f64,
    mark: String,
}

struct Ring {
    x: f64,
    y: f64,
    age: f64,
}

#[derive(Default)]
struct Touch {
    x: f64,
    y: f64,
    z: f64,
    tx: f64,
    ty: f64,
    to: f64,
}

#[derive(Default)]
struct Music {
    low: f64,
    high: f64,
    to_low: f64,
    to_high: f64,
    swell: f64,
    drift: f64,
}

pub struct Cloth {
    craft: bool,
    size: [f64; 2],
    pub grid: [f64; 4],
    quiet: bool,
    away: bool,
    time: f64,
    tide: [f64; 2],
    last: Option<f64>,
    busy: f64,
    view: [f64; 10],
    want: [f64; 10],
    pace: [f64; 2],
    base: Tones,
    aim: Tones,
    fronts: Vec<Front>,
    next: Option<Front>,
    clock: f64,
    rings: Vec<Ring>,
    spin: f64,
    kick: f64,
    music: Music,
    touch: Touch,
    light: [f64; 2],
    bed: [f64; 3],
    nest: [f64; 3],
    mark: String,
    was: String,
    born: HashMap<String, f64>,
}

pub struct Frame {
    pub block: [f32; BLOCK],
    pub woven: bool,
    pub marks: [String; 2],
}

fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

fn near(a: f64, b: f64, dt: f64, by: f64) -> f64 {
    a + (b - a) * (1.0 - (-dt / by).exp())
}

fn ease(t: f64) -> f64 {
    let t = t.clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

fn glide(t: f64) -> f64 {
    let (s, o) = (t * t * (3.0 - 2.0 * t), 1.0 - (1.0 - t).powi(3));
    s + (o - s) * t
}

pub fn path(k: f64) -> f64 {
    1.72 * (2.0 * glide(k) - 1.0) + 0.85 * ease((k - 0.7) / 0.3) - 0.4 * ease(1.0 - k / 0.2)
}

fn num(v: &Value) -> f64 {
    v.as_f64().unwrap_or_default()
}

fn tones(v: &Value) -> Tones {
    std::array::from_fn(|i| num(&v[i]))
}

fn text(v: &Value) -> String {
    v.as_str().unwrap_or_default().into()
}

fn read(into: &mut [f64; 10], from: &Value) {
    for (i, k) in EASY.iter().enumerate() {
        if let Some(v) = from[*k].as_f64() {
            into[i] = v;
        }
    }
    for (day, night) in [(CALM2, CALM), (HIGH2, HIGH), (LOW2, LOW)] {
        if from[EASY[night]].is_number() && !from[EASY[day]].is_number() {
            into[day] = num(&from[EASY[night]]);
        }
    }
}

impl Cloth {
    pub fn new(first: &Value) -> Self {
        let mut view = [0.0; 10];
        read(&mut view, first);
        view[BED] = 0.0;
        let own = tones(&first["tones"]);
        let pace = num(&first["pace"]);
        Self {
            craft: first["kind"] != "silk",
            size: [num(&first["w"]).max(1.0), num(&first["h"]).max(1.0)],
            grid: [1.0; 4],
            quiet: first["quiet"] == true,
            away: false,
            time: DAWN,
            tide: [1.0; 2],
            last: None,
            busy: 0.0,
            view,
            want: view,
            pace: [pace, pace],
            base: own,
            aim: own,
            fronts: Vec::new(),
            next: None,
            clock: f64::INFINITY,
            rings: Vec::new(),
            spin: 0.0,
            kick: 0.0,
            music: Music::default(),
            touch: Touch::default(),
            light: [0.0; 2],
            bed: [0.0, 0.0, 0.3],
            nest: [0.0, 0.0, 0.3],
            mark: text(&first["mark"]),
            was: String::new(),
            born: HashMap::new(),
        }
    }

    pub fn slow(&self, now: f64) -> bool {
        self.busy <= now && (self.away || self.pace[1] < 0.4 && self.pace[0] < 0.4)
    }

    pub fn settled(&self) -> bool {
        self.quiet && self.fronts.is_empty() && self.next.is_none() && self.kick < 0.01 && (0..10).all(|i| (self.view[i] - self.want[i]).abs() < 0.001) && (0..15).all(|i| (self.base[i] - self.aim[i]).abs() < 1e-4)
    }

    pub fn keeps(&self, key: &str) -> bool {
        key == self.mark || key == self.was || self.fronts.iter().chain(&self.next).any(|f| f.mark == key)
    }

    pub fn stitched(&mut self, key: &str, now: f64) {
        self.born.insert(key.into(), now);
        self.hurry(now, 1000.0);
    }

    pub fn unpicked(&mut self, key: &str) {
        self.born.remove(key);
    }

    pub fn rested(&mut self) {
        self.last = None;
    }

    fn hurry(&mut self, now: f64, ms: f64) {
        self.busy = self.busy.max(now + ms);
    }

    fn world(&self, x: f64, y: f64, z: f64) -> [f64; 2] {
        let ([w, h], v) = (self.size, (EYE - z) * LENS);
        [(x / w * 2.0 - 1.0) * w / h * v, (1.0 - y / h * 2.0) * v]
    }

    fn wear(&mut self, f: Front) {
        self.base = f.tones;
        self.view[LIFT] = f.lift;
        (self.aim, self.want[LIFT]) = f.aim;
        self.was = f.mark;
    }

    fn start(&mut self, f: Front, now: f64) {
        if !self.quiet {
            self.kick = 4.6;
        }
        if self.fronts.is_empty() {
            self.was = self.mark.clone();
        }
        self.hurry(now, f.dur + 400.0);
        self.fronts.push(f);
    }

    pub fn meet(&mut self, theirs: f64, now: f64) {
        self.clock = self.clock.min(now - theirs);
    }

    pub fn hear(&mut self, low: f64, high: f64) {
        self.music.to_low = low;
        self.music.to_high = high;
    }

    pub fn tell(&mut self, m: &Value, now: f64) {
        let v = |i: usize| num(&m[i]);
        match m[0].as_str().unwrap_or_default() {
            "size" => {
                self.size = [v(1).max(1.0), v(2).max(1.0)];
                self.hurry(now, 400.0);
            }
            "quiet" => {
                self.quiet = m[1] == true;
                self.hurry(now, 400.0);
            }
            "away" => self.away = m[1] == true,
            "dye" => {
                let (aim, mark) = ((tones(&m[1]), v(2)), text(&m[3]));
                if let Some(f) = self.next.as_mut().or(self.fronts.last_mut()) {
                    (f.aim, f.mark) = (aim, mark);
                } else {
                    (self.aim, self.want[LIFT]) = aim;
                    self.mark = mark;
                }
                self.hurry(now, 500.0);
            }
            "view" => {
                read(&mut self.want, &m[1]);
                if let Some(p) = m[1]["pace"].as_f64() {
                    self.pace[1] = p;
                }
                self.hurry(now, 700.0);
            }
            "wave" => {
                let aim = (tones(&m[1]), v(2));
                let f = Front { tones: aim.0, lift: aim.1, aim, way: v(3), at: (v(4) + self.clock).max(now - LATE), dur: v(5), phase: v(6), mark: text(&m[7]) };
                if self.fronts.len() < 3 {
                    self.start(f, now);
                } else {
                    self.next = Some(f);
                }
            }
            "bed" => {
                if v(3) > 0.0 {
                    let deep = self.depth();
                    let [a, b] = self.world(v(1), v(2), deep);
                    self.nest = [a, b, v(3) / self.size[1] * (EYE - deep) * LENS];
                    if self.view[BED] < 0.02 {
                        self.bed = self.nest;
                    }
                    self.want[BED] = 1.0;
                } else {
                    self.want[BED] = 0.0;
                }
                self.hurry(now, 900.0);
            }
            "move" => {
                let [a, b] = self.world(v(1), v(2), 0.0);
                let d = (a - self.touch.tx).hypot(b - self.touch.ty);
                (self.touch.tx, self.touch.ty) = (a, b);
                self.touch.to = (self.touch.to + d * 0.9).min(0.8);
                self.hurry(now, 500.0);
            }
            "ripple" => {
                let [x, y] = self.world(v(1), v(2), 0.0);
                self.rings.push(Ring { x, y, age: 0.0 });
                if self.rings.len() > 3 {
                    self.rings.remove(0);
                }
                self.kick = self.kick.max(1.4);
                self.hurry(now, 1600.0);
            }
            "beat" => self.hear(v(1), v(2)),
            _ => {}
        }
    }

    fn depth(&self) -> f64 {
        if self.craft { 0.0 } else { 0.3 }
    }

    fn lamp(&self, v: f64) -> [f64; 4] {
        [v, mix(self.view[CALM], self.view[CALM2], v), mix(self.view[HIGH], self.view[HIGH2], v), mix(self.view[LOW], self.view[LOW2], v)]
    }

    fn shown(&self, key: &str, now: f64) -> f64 {
        self.born.get(key).map_or(0.0, |at| if self.quiet { 1.0 } else { ((now - at) / 900.0).clamp(0.0, 1.0) })
    }

    fn flow(&mut self, dt: f64, g: f64) {
        for i in 0..10 {
            self.view[i] = near(self.view[i], self.want[i], g, if i == BED { 170.0 } else { 300.0 });
        }
        for i in 0..3 {
            self.bed[i] = near(self.bed[i], self.nest[i], g, 150.0);
        }
        self.pace[0] = near(self.pace[0], self.pace[1], g, 900.0);
        if self.time > DUSK {
            self.tide[1] = -1.0;
        } else if self.time < DAWN {
            self.tide[1] = 1.0;
        }
        self.tide[0] = near(self.tide[0], self.tide[1], dt, 2500.0);
        if !self.quiet {
            self.time += dt / 1000.0 * self.pace[0] * self.tide[0];
        }
        for i in 0..15 {
            self.base[i] = near(self.base[i], self.aim[i], g, 240.0);
        }
        for f in &mut self.fronts {
            f.lift = near(f.lift, f.aim.1, g, 300.0);
            for i in 0..15 {
                f.tones[i] = near(f.tones[i], f.aim.0[i], g, 240.0);
            }
        }
        let t = &mut self.touch;
        (t.x, t.y, t.z) = (near(t.x, t.tx, g, 110.0), near(t.y, t.ty, g, 110.0), near(t.z, t.to, g, 320.0));
        t.to *= (-dt / 700.0).exp();
        self.light = [near(self.light[0], t.tx * 0.1, g, 500.0), near(self.light[1], t.ty * 0.1, g, 500.0)];
        if !self.craft {
            return;
        }
        let m = &mut self.music;
        let follow = |v: f64, to: f64| near(v, to, dt, if to > v { 85.0 } else { 360.0 });
        if self.quiet {
            *m = Music::default();
        } else {
            (m.low, m.high) = (follow(m.low, m.to_low), follow(m.high, m.to_high));
            m.drift += (12.0 * (m.low - m.swell) - 7.0 * m.drift) * dt / 1000.0;
            m.swell += m.drift * dt / 1000.0;
        }
        m.to_low *= (-dt / 160.0).exp();
        m.to_high *= (-dt / 160.0).exp();
        self.kick *= (-dt / 520.0).exp();
        if !self.quiet {
            self.spin = (self.spin + dt / 1000.0 * (0.42 * ((self.pace[0] - 0.35) / 0.65).clamp(0.0, 1.0) + self.kick)) % (PI * 200.0);
        }
    }

    pub fn frame(&mut self, now: f64) -> Frame {
        let dt = self.last.map_or(16.0, |l| now - l).clamp(1.0, 60.0);
        self.last = Some(now);
        self.flow(dt, if self.quiet { 1e9 } else { dt });
        if let Some(i) = (0..self.fronts.len()).rev().find(|&i| self.fronts[i].at + self.fronts[i].dur < now || self.quiet) {
            let f = self.fronts.drain(..=i).next_back().expect("a finished sweep");
            let last = f.mark.clone();
            self.wear(f);
            if self.fronts.is_empty() {
                self.mark = last;
            }
            if let Some(f) = self.next.take() {
                self.start(Front { at: now, ..f }, now);
            }
        }
        let mut d = [0.0f64; BLOCK];
        let mut top = 0.0f64;
        let mut phase = [0.0; 3];
        let mut dyes = [self.base; 4];
        for i in 0..3 {
            let sweep = self.fronts.get(i).map(|f| {
                let k = ((now - f.at) / f.dur).clamp(0.0, 1.0);
                let swell = (k * PI).sin().max(0.0);
                let lift = if k > 0.0 && k < 1.0 { SWEEP * swell.powf(0.35) * ease(swell / 0.2) } else { 0.0 };
                phase[i] = f.phase + (now - f.at) / 1000.0;
                dyes[i + 1] = f.tones;
                top = top.max(lift);
                [0.0, f.way, path(k), lift]
            });
            d[i * 4..i * 4 + 4].copy_from_slice(&sweep.unwrap_or([0.0, 1.0, -99.0, 0.0]));
        }
        self.rings.retain_mut(|r| {
            r.age += dt / 1000.0;
            r.age <= 2.4
        });
        for (i, r) in self.rings.iter().enumerate() {
            d[12 + i * 4..16 + i * 4].copy_from_slice(&[r.x, r.y, 0.05 + r.age * 1.2, 0.075 * (-r.age * 1.8).exp() * (r.age * 9.0).min(1.0)]);
        }
        for i in 0..20 {
            d[24 + i * 4..27 + i * 4].copy_from_slice(&dyes[i / 5][i % 5 * 3..i % 5 * 3 + 3]);
        }
        let lamp = self.lamp(self.view[LIFT]);
        for i in 0..3 {
            let l = self.fronts.get(i).map_or(lamp, |f| self.lamp(f.lift));
            for j in 0..4 {
                d[47 + i * 20 + j * 4] = l[j] - lamp[j];
            }
        }
        let ([w, h], time, view) = (self.size, self.time, self.view);
        let key = [-0.55 + 0.07 * (time * 0.35).sin() + self.light[0], 0.62 + self.light[1], 0.62];
        let long = (key[0] * key[0] + key[1] * key[1] + key[2] * key[2]).sqrt();
        let (ratio, wide, deep) = (w / h, (w * 0.74).max(h * 1.12), self.depth() / 3.0);
        let [mx, my] = self.world(w * 1.07 - wide / 2.0, h * 0.46, deep);
        let (one, two) = match self.fronts.last() {
            Some(f) => (self.was.clone(), f.mark.clone()),
            None => (self.mark.clone(), self.mark.clone()),
        };
        let born = [self.shown(&one, now), self.shown(&two, now)];
        let woven = view[WEAVE] > 0.004;
        let some = |v: f64| if v > 0.004 { v } else { 0.0 };
        let rest = [
            [phase[0], phase[1], phase[2], time],
            [self.bed[0], self.bed[1], self.bed[2], some(view[BED])],
            [self.touch.x, self.touch.y, if self.quiet { 0.0 } else { self.touch.z }, 0.0],
            [key[0] / long, key[1] / long, key[2] / long, self.light[0]],
            [ratio * 1.12 + 0.12, 1.18, time * 0.03, time * 0.012],
            self.grid,
            [view[AMP], 0.18 + view[AMP] * 1.75 + top * 1.15, lamp[0], lamp[1]],
            [lamp[2], lamp[3], 9.0, 0.0],
            [mx, my, wide / h * (EYE - deep) * LENS, 0.0],
            [if born[0] > 0.0 || born[1] > 0.0 { some(view[WEAVE]) } else { 0.0 }, born[0], born[1], self.fronts.len() as f64],
            [self.spin, self.music.low, self.music.high, self.music.swell],
        ];
        for (i, v) in rest.iter().enumerate() {
            d[104 + i * 4..108 + i * 4].copy_from_slice(v);
        }
        Frame { block: d.map(|v| v as f32), woven, marks: [one, two] }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const STEP: f64 = FAST;

    fn cloth(quiet: bool) -> Cloth {
        let mut c = Cloth::new(&json!({ "kind": "mercury", "w": 1280, "h": 800, "quiet": quiet, "pace": 1, "tones": vec![0.2; 15], "calm": 0.1, "amp": 0.4, "lift": 0, "high": 0.3, "low": 0.1, "weave": 0, "mark": "one" }));
        c.meet(0.0, 0.0);
        c
    }

    fn run(c: &mut Cloth, from: f64, frames: usize) -> Frame {
        (0..frames).map(|i| c.frame(from + i as f64 * STEP)).last().unwrap()
    }

    #[test]
    fn a_calm_cloth_settles_and_wakes() {
        let mut c = cloth(true);
        run(&mut c, 0.0, 3);
        assert!(c.settled());
        c.tell(&json!(["view", { "amp": 0.9 }]), 100.0);
        assert!(!c.settled());
        run(&mut c, 100.0, 3);
        assert!(c.settled());
        assert!(!cloth(false).settled());
    }

    #[test]
    fn a_new_song_sweeps_across_and_leaves_its_colors() {
        let mut c = cloth(false);
        run(&mut c, 0.0, 10);
        c.tell(&json!(["wave", vec![0.8; 15], 1, 1, 100.0, 1600.0, 0, "two"]), 100.0);
        assert!(c.keeps("one") && c.keeps("two"));
        let half = run(&mut c, 100.0, 100);
        assert_eq!(half.marks, ["one", "two"]);
        assert!(half.block[3] > 0.5);
        let after = run(&mut c, 100.0 + 100.0 * STEP, 110);
        assert_eq!(after.marks, ["two", "two"]);
        assert!((after.block[24] - 0.8).abs() < 1e-6);
        assert_eq!(after.block[3], 0.0);
    }

    #[test]
    fn colors_never_jump_between_frames() {
        let mut c = cloth(false);
        let mut last = run(&mut c, 0.0, 10).block;
        c.tell(&json!(["dye", vec![0.9; 15], 1, "two"]), 10.0 * STEP);
        c.tell(&json!(["view", { "calm": 0.5, "high": 0.9, "low": 0.6 }]), 10.0 * STEP);
        for i in 0..200 {
            let now = c.frame((10 + i) as f64 * STEP).block;
            assert!((24..27).all(|k| (now[k] - last[k]).abs() < 0.03));
            assert!((130..134).all(|k| (now[k] - last[k]).abs() < 0.03));
            last = now;
        }
        assert!((last[24] - 0.9).abs() < 0.01);
    }

    fn seen(f: &Frame, x: f32) -> f32 {
        (0..f.block[143] as usize).fold(f.block[24], |tone, i| {
            let edge = f.block[i * 4 + 1] * x - f.block[i * 4 + 2];
            let k = ((0.11 - edge) / 0.22).clamp(0.0, 1.0);
            tone + (f.block[24 + (i + 1) * 20] - tone) * k * k * (3.0 - 2.0 * k)
        })
    }

    #[test]
    fn many_songs_in_a_row_never_cut_a_wave_short() {
        let mut c = cloth(false);
        let across = |f: Frame| [-0.9, 0.0, 0.9].map(|x| seen(&f, x));
        let (mut at, mut last) = (0.0, across(run(&mut c, 0.0, 2)));
        for i in 0..260 + 8 * 24 {
            if i % 24 == 0 && i / 24 < 8 {
                c.tell(&json!(["wave", vec![0.9 - 0.1 * (i / 24) as f64; 15], 0, 1, at, 1500.0, 0, format!("m{}", i / 24)]), at);
            }
            at += STEP;
            let now = across(c.frame(at));
            assert!((0..3).all(|k| (now[k] - last[k]).abs() < 0.25), "{i}: {last:?} to {now:?}");
            assert!(c.fronts.len() <= 3);
            last = now;
        }
        run(&mut c, at, 200);
        assert_eq!(run(&mut c, at + 200.0 * STEP, 1).marks, ["m7", "m7"]);
        assert!((c.base[0] - 0.2).abs() < 1e-6);
    }

    #[test]
    fn a_wave_is_whole_whatever_the_page_clock_says() {
        for behind in [0.0, 36e5, -36e5] {
            let mut c = cloth(false);
            c.clock = f64::INFINITY;
            c.meet(5.0 - behind, 9.0);
            c.meet(1000.0 - behind, 1001.0);
            run(&mut c, 990.0, 1);
            c.tell(&json!(["wave", vec![0.8; 15], 0, 1, 1020.0 - behind, 1500.0, 0, "two"]), 1002.0);
            let half = run(&mut c, 1002.0, 90);
            assert!(half.block[3] > 0.5, "{behind}");
            assert_eq!(half.marks, ["one", "two"]);
        }
    }

    #[test]
    fn a_wave_that_arrives_late_still_starts_at_the_edge() {
        let mut c = cloth(false);
        run(&mut c, 0.0, 2);
        c.tell(&json!(["wave", vec![0.8; 15], 0, 1, 20.0, 1500.0, 0, "two"]), 3000.0);
        let first = c.frame(3000.0);
        assert!((seen(&first, 0.0) - 0.2).abs() < 1e-6 && first.block[143] == 1.0);
    }

    #[test]
    fn colors_that_come_late_do_not_cut_a_wave() {
        let mut c = cloth(false);
        run(&mut c, 0.0, 2);
        c.tell(&json!(["wave", vec![0.5; 15], 0, 1, 0.0, 1500.0, 0, "two"]), 0.0);
        let mut last = seen(&run(&mut c, 0.0, 90), 0.0);
        c.tell(&json!(["dye", vec![0.9; 15], 0, "three"]), 90.0 * STEP);
        for i in 90..400 {
            let now = seen(&c.frame(i as f64 * STEP), 0.0);
            assert!((now - last).abs() < 0.05, "{last} to {now}");
            last = now;
        }
        assert!((last - 0.9).abs() < 0.01 && c.mark == "three");
    }

    #[test]
    fn music_is_felt_and_fades() {
        let mut c = cloth(false);
        c.hear(1.0, 1.0);
        let loud = run(&mut c, 0.0, 12).block;
        assert!(loud[145] > 0.3 && loud[146] > 0.3);
        let still = run(&mut c, 12.0 * STEP, 600).block;
        assert!(still[145] < 0.01 && still[146] < 0.01 && still[147].abs() < 0.01);
    }

    #[test]
    fn hours_on_screen_stay_as_smooth_as_the_first_minute() {
        let mut c = cloth(false);
        c.time = DUSK - 5.0;
        let (mut last, mut far, mut back) = (run(&mut c, 0.0, 2).block[107], 0.0f32, false);
        for i in 0..6000 {
            let now = c.frame((2 + i) as f64 * STEP).block[107];
            let step = now - last;
            assert!(step.abs() < 0.0089, "{step}");
            far = far.max(now);
            back |= step < -0.008;
            last = now;
        }
        assert!(back && far < DUSK as f32 + 5.0);
        (c.time, c.tide) = (DAWN + 1.0, [-1.0; 2]);
        run(&mut c, 6e4, 3000);
        assert!(c.tide[0] > 0.99 && c.time > DAWN - 5.0);
    }

    #[test]
    fn a_long_sleep_does_not_leap() {
        let mut c = cloth(false);
        let before = run(&mut c, 0.0, 20).block[107];
        let after = c.frame(6e6).block[107];
        assert!(after - before < 0.07);
    }
}
