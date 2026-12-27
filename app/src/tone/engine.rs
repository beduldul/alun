use super::{
    filter::{Band, Curve, Lane, Memory, STEP, Shape},
    limit::Limiter,
    room::Room,
};
use serde::Deserialize;

pub const MOST: usize = 10;
pub const CEILING: f64 = 0.944;

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(default)]
pub struct Sound {
    pub on: bool,
    pub bands: Vec<Band>,
    pub space: f64,
    pub room: usize,
    pub adapt: bool,
    pub full: bool,
    pub volume: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plan {
    pub bands: [Option<Band>; MOST],
    pub space: f64,
    pub room: usize,
    pub adapt: bool,
    pub quiet: f64,
    pub level: f64,
    pub open: bool,
}

impl Plan {
    pub const PLAIN: Self = Self { bands: [None; MOST], space: 0.0, room: 0, adapt: false, quiet: 0.0, level: 1.0, open: true };
}

impl Sound {
    pub fn plan(&self, system: f64) -> Plan {
        let bands: [Option<Band>; MOST] = std::array::from_fn(|i| self.bands.get(i).map(|b| b.safe()));
        let space = if self.space.is_finite() { self.space.clamp(0.0, 1.0) } else { 0.0 };
        let heard = (self.volume / 100.0 * system).clamp(0.0, 1.0);
        let quiet = if self.full && heard.is_finite() { (1.0 - heard / 0.6).clamp(0.0, 1.0) } else { 0.0 };
        Plan { bands, space, room: Room::kind(self.room), adapt: self.adapt, quiet, level: even(&bands), open: false }
    }
}

fn even(bands: &[Option<Band>; MOST]) -> f64 {
    let (mut before, mut after) = (0.0, 0.0);
    for i in 0..=30 {
        let hz = 20.0 * 1000f64.powf(i as f64 / 30.0);
        let music = (100.0 / hz).powf(0.95) / ((1.0 + (50.0 / hz).powi(4)) * (1.0 + (hz / 3000.0).powf(0.8)));
        let ear = 1.0 / (1.0 + (130.0 / hz).powf(2.4)) * (1.0 + 1.5 / (1.0 + (1500.0 / hz).powi(4)));
        let wide = (hz / 435.0).min(1.0);
        before += wide * (music * ear).powf(0.3);
        after += wide * (music * ear * bands.iter().flatten().map(|b| b.power(hz)).product::<f64>()).powf(0.3);
    }
    (before / after).powf(1.0 / 0.6).clamp(0.2, 1.42)
}

const REACH: [(f64, f64); 5] = [(40.0, 110.0), (200.0, 500.0), (500.0, 2000.0), (2000.0, 5000.0), (8000.0, 16_000.0)];
const USUAL: [f64; 5] = [8.7, 3.2, 0.0, -7.3, -18.0];
const HELP: [Band; 4] = [
    Band::new(Shape::Low, 110.0, 0.0, 0.6),
    Band::new(Shape::Bell, 320.0, 0.0, 0.6),
    Band::new(Shape::Bell, 3200.0, 0.0, 0.6),
    Band::new(Shape::High, 8500.0, 0.0, 0.6),
];

const CALM: Band = Band::new(Shape::Bell, 3400.0, 0.0, 0.75);

struct Listener {
    curves: [Curve; 5],
    memory: [Memory; 5],
    power: [f64; 5],
    quick: [f64; 2],
    heard: f64,
    lean: [f64; 4],
    soft: f64,
}

impl Listener {
    fn new(rate: f64) -> Self {
        Self { curves: REACH.map(|(low, high)| Curve::pass(low, high.min(rate * 0.45), rate)), memory: [Memory::default(); 5], power: [0.0; 5], quick: [0.0; 2], heard: 0.0, lean: [0.0; 4], soft: 0.0 }
    }

    fn hear(&mut self, left: &[f64], right: &[f64], rate: f64) {
        let mut sums = [0.0; 5];
        for (l, r) in left.iter().zip(right) {
            let x = 0.5 * (l + r);
            for ((sum, memory), curve) in sums.iter_mut().zip(&mut self.memory).zip(&self.curves) {
                *sum += memory.run(curve, x).powi(2);
            }
        }
        self.memory.iter_mut().for_each(Memory::rest);
        let part = left.len() as f64;
        for (quick, sum) in self.quick.iter_mut().zip([sums[2], sums[3]]) {
            let x = sum / part;
            *quick += (x - *quick) * (1.0 - (-part / (rate * if x > *quick { 0.012 } else { 0.11 })).exp());
        }
        if sums[2] / part < 1e-8 {
            return;
        }
        let ease = (part / (rate * (0.5 + self.heard).min(5.0))).min(1.0);
        self.heard += part / rate;
        for (p, sum) in self.power.iter_mut().zip(sums) {
            *p += (sum / part - *p) * ease;
        }
        if self.heard < 1.0 {
            return;
        }
        let db = |a: f64, b: f64| 10.0 * (a.max(1e-14) / b.max(1e-14)).log10();
        let over = db(self.quick[1], self.power[3]) - 4.0;
        let sharp = db(self.quick[1], self.quick[0]) - USUAL[3] - 4.0;
        self.soft = (over.min(sharp) * 0.6).clamp(0.0, 4.5);
        let most = 0.4 * part / rate;
        for (at, lean) in [0, 1, 3, 4].into_iter().zip(self.lean.iter_mut()) {
            let off = USUAL[at] - 10.0 * (self.power[at].max(1e-14) / self.power[2].max(1e-14)).log10();
            let want = (off.signum() * (off.abs() - 3.0).max(0.0) * 0.45).clamp(-2.5, 2.5);
            *lean += (want - *lean).clamp(-most, most);
        }
    }
}

pub struct Engine {
    rate: f64,
    ease: f64,
    plan: Plan,
    bands: [Lane; MOST],
    help: [Lane; 4],
    warm: [Lane; 2],
    listener: Listener,
    calm: Lane,
    room: Room,
    space: f64,
    side: (Curve, Memory),
    level: f64,
    limiter: Limiter,
}

impl Engine {
    pub fn new(rate: f64, plan: Plan) -> Self {
        let still = Band::new(Shape::Bell, 1000.0, 0.0, 0.7);
        let k = (-2.0 * std::f64::consts::PI * 220.0 / rate).exp();
        let side = Curve { b: [0.5 * (1.0 + k), -0.5 * (1.0 + k), 0.0], a: [-k, 0.0] };
        let mut engine = Self {
            rate,
            ease: 1.0 - (-(STEP as f64) / (rate * 0.03)).exp(),
            plan,
            bands: [Lane::new(still); MOST],
            help: HELP.map(Lane::new),
            warm: [Lane::new(Band::new(Shape::Low, 105.0, 0.0, 0.6)), Lane::new(Band::new(Shape::High, 9000.0, 0.0, 0.6))],
            listener: Listener::new(rate),
            calm: Lane::new(CALM),
            room: Room::new(rate),
            space: 0.0,
            side: (side, Memory::default()),
            level: 1.0,
            limiter: Limiter::new(rate, CEILING),
        };
        engine.aim(plan);
        engine
    }

    pub fn aim(&mut self, plan: Plan) {
        self.plan = plan;
        self.limiter.open = plan.open;
        self.room.to = plan.room;
        for (lane, band) in self.bands.iter_mut().zip(plan.bands) {
            match band {
                Some(band) => lane.aim(band),
                None => lane.hush(),
            }
        }
        self.warm[0].aim(Band::new(Shape::Low, 105.0, 5.0 * plan.quiet, 0.6));
        self.warm[1].aim(Band::new(Shape::High, 9000.0, 1.8 * plan.quiet, 0.6));
    }

    #[cfg(test)]
    pub fn delay(&self) -> usize {
        self.limiter.delay()
    }

    #[cfg(test)]
    pub fn lean(&self) -> [f64; 4] {
        self.listener.lean
    }

    pub fn run(&mut self, frames: &mut [[f32; 2]]) {
        for part in frames.chunks_mut(STEP) {
            let (mut left, mut right) = ([0.0; STEP], [0.0; STEP]);
            for (i, [l, r]) in part.iter().enumerate() {
                (left[i], right[i]) = (clean(*l), clean(*r));
            }
            self.step(&mut left[..part.len()], &mut right[..part.len()]);
            for (i, frame) in part.iter_mut().enumerate() {
                *frame = [left[i] as f32, right[i] as f32];
            }
        }
    }

    fn step(&mut self, left: &mut [f64], right: &mut [f64]) {
        if self.plan.adapt {
            self.listener.hear(left, right, self.rate);
        }
        for (i, lane) in self.help.iter_mut().enumerate() {
            lane.aim(Band { db: if self.plan.adapt { (self.listener.lean[i] * 50.0).round() / 50.0 } else { 0.0 }, ..HELP[i] });
        }
        self.calm.aim(Band { db: if self.plan.adapt { -(self.listener.soft * 20.0).round() / 20.0 } else { 0.0 }, ..CALM });
        self.calm.run(left, right, self.rate, self.ease);
        for lane in self.help.iter_mut().chain(&mut self.bands).chain(&mut self.warm) {
            lane.run(left, right, self.rate, self.ease);
        }
        self.room.run(left, right, self.ease);
        let near = |from: f64, to: f64| if (from - to).abs() < 1e-6 { to } else { from + (to - from) * self.ease };
        let (space, level) = (near(self.space, self.plan.space * 0.7), near(self.level, self.plan.level));
        let part = 1.0 / left.len() as f64;
        let by = ((space - self.space) * part, (level - self.level) * part);
        for (l, r) in left.iter_mut().zip(right.iter_mut()) {
            self.space += by.0;
            self.level += by.1;
            let wide = self.side.1.run(&self.side.0, 0.5 * (*l - *r)) * self.space;
            [*l, *r] = self.limiter.run([(*l + wide) * self.level, (*r - wide) * self.level]);
        }
        (self.space, self.level) = (space, level);
        self.side.1.rest();
    }
}

fn clean(x: f32) -> f64 {
    if x.is_finite() { x.clamp(-8.0, 8.0) as f64 } else { 0.0 }
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use std::f64::consts::PI;

    pub fn alun() -> Sound {
        let bands = vec![
            Band::new(Shape::Low, 140.0, 6.2, 0.7),
            Band::new(Shape::Bell, 400.0, -2.4, 0.75),
            Band::new(Shape::Bell, 3200.0, 2.2, 0.7),
            Band::new(Shape::High, 9000.0, 5.2, 0.65),
        ];
        Sound { on: true, bands, space: 0.35, room: 0, adapt: false, full: false, volume: 100.0 }
    }

    fn tone(hz: f64, size: f64, rate: f64, count: usize) -> Vec<[f32; 2]> {
        (0..count).map(|i| [(size * (2.0 * PI * hz * i as f64 / rate).sin()) as f32; 2]).collect()
    }

    fn level(samples: &[[f32; 2]], hz: f64, rate: f64) -> f64 {
        let (mut re, mut im) = (0.0, 0.0);
        for (i, x) in samples.iter().enumerate() {
            let w = 2.0 * PI * hz * i as f64 / rate;
            re += x[0] as f64 * w.cos();
            im += x[0] as f64 * w.sin();
        }
        2.0 * (re * re + im * im).sqrt() / samples.len() as f64
    }

    pub fn song(count: usize, tilt: f64, rate: f64) -> Vec<[f32; 2]> {
        let mut seed = 7u64;
        let mut out = vec![0.0; count];
        for i in 0..10 {
            let hz = 31.25 * 2f64.powi(i);
            let steps = (hz / 1000.0).log2();
            let db = if steps < 0.0 { -2.7 * steps.max(-4.0) } else { -4.3 * steps } + tilt * steps;
            let curve = Curve::pass(hz / 1.41, (hz * 1.41).min(rate * 0.45), rate);
            let (mut a, mut b) = (Memory::default(), Memory::default());
            let part: Vec<f64> = (0..count)
                .map(|_| {
                    seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                    b.run(&curve, a.run(&curve, (seed >> 33) as f64 / (1u64 << 30) as f64 - 1.0))
                })
                .collect();
            let size = 10f64.powf(db / 20.0) / (part.iter().map(|x| x * x).sum::<f64>() / count as f64).sqrt();
            out.iter_mut().zip(part).for_each(|(o, x)| *o += x * size);
        }
        let size = 0.05 / (out.iter().map(|x| x * x).sum::<f64>() / count as f64).sqrt();
        out.into_iter().map(|x| [(x * size) as f32; 2]).collect()
    }

    fn power(samples: &[[f32; 2]]) -> f64 {
        samples.iter().map(|x| (x[0] as f64).powi(2)).sum::<f64>() / samples.len() as f64
    }

    #[test]
    fn flat_sound_passes_through_untouched() {
        let mut engine = Engine::new(48_000.0, Sound { bands: vec![], ..alun() }.plan(1.0));
        engine.aim(Sound { space: 0.0, bands: vec![], ..alun() }.plan(1.0));
        let input = song(48_000, 0.0, 48_000.0);
        let mut out = input.clone();
        engine.run(&mut out);
        let late = engine.delay();
        let off = out[late + 24_000..].iter().zip(&input[24_000..]).map(|(a, b)| (a[0] - b[0]).abs()).fold(0.0, f32::max);
        assert!(off < 2e-7, "{off}");
    }

    #[test]
    fn switched_off_is_the_original() {
        let mut engine = Engine::new(48_000.0, alun().plan(1.0));
        engine.aim(Plan::PLAIN);
        let input = tone(90.0, 1.0, 48_000.0, 72_000);
        let mut out = input.clone();
        engine.run(&mut out);
        let late = engine.delay();
        let off = out[late + 48_000..].iter().zip(&input[48_000..]).map(|(a, b)| (a[0] - b[0]).abs()).fold(0.0, f32::max);
        assert!(off < 2e-7, "{off}");
    }

    #[test]
    fn a_pure_tone_stays_pure() {
        let rate = 48_000.0;
        let mut engine = Engine::new(rate, alun().plan(1.0));
        let mut out = tone(1000.0, 0.5, rate, 96_000);
        engine.run(&mut out);
        let part = &out[48_000..];
        let first = level(part, 1000.0, rate);
        let rest = (2..20).map(|n| level(part, 1000.0 * n as f64, rate).powi(2)).sum::<f64>().sqrt();
        let db = 20.0 * (rest / first).log10();
        assert!(db < -125.0, "{db:.1} dB of harmonics");
    }

    #[test]
    fn what_you_draw_is_what_you_hear() {
        let rate = 48_000.0;
        let sound = Sound { space: 0.0, ..alun() };
        let plan = sound.plan(1.0);
        for hz in [40.0, 100.0, 300.0, 1000.0, 3000.0, 8000.0, 16_000.0] {
            let mut out = tone(hz, 0.25, rate, 72_000);
            Engine::new(rate, plan).run(&mut out);
            let got = 20.0 * (level(&out[24_000..], hz, rate) / 0.25).log10();
            let want = sound.bands.iter().map(|b| 10.0 * b.power(hz).log10()).sum::<f64>() + 20.0 * plan.level.log10();
            assert!((got - want).abs() < 0.35, "{hz} Hz: {got:.2} dB instead of {want:.2}");
        }
    }

    #[test]
    fn on_and_off_are_equally_loud() {
        for (name, bands) in [("alun", alun().bands), ("deep", vec![Band::new(Shape::Low, 90.0, 8.0, 0.6)]), ("bright", vec![Band::new(Shape::High, 5000.0, 6.0, 0.6)])] {
            let plan = Sound { bands, space: 0.0, ..alun() }.plan(1.0);
            let weigh = |x: &[[f32; 2]]| {
                let parts = (0..27).map(|i| {
                    let hz = 50.0 * 2f64.powf(i as f64 / 3.0);
                    let curve = Curve::pass(hz / 1.12, (hz * 1.12).min(21_000.0), 48_000.0);
                    let (mut a, mut b) = (Memory::default(), Memory::default());
                    let ear = 1.0 / (1.0 + (130.0 / hz).powf(2.4)) * (1.0 + 1.5 / (1.0 + (1500.0 / hz).powi(4)));
                    let size = x.iter().map(|x| b.run(&curve, a.run(&curve, x[0] as f64)).powi(2)).sum::<f64>() / x.len() as f64;
                    (hz / 435.0).min(1.0) * (size * ear).powf(0.3)
                });
                parts.sum::<f64>().powf(1.0 / 0.3)
            };
            let input = song(240_000, 0.0, 48_000.0);
            let mut out = input.clone();
            Engine::new(48_000.0, plan).run(&mut out);
            let off = 10.0 * (weigh(&out[48_000..]) / weigh(&input[48_000..])).log10();
            assert!(off.abs() < 1.2, "{name}: {off:.2} dB");
        }
    }

    #[test]
    fn the_alun_sound_is_clearly_there() {
        let sound = alun();
        let plan = sound.plan(1.0);
        let at = |hz: f64| 10.0 * plan.bands.iter().flatten().map(|b| b.power(hz)).product::<f64>().log10() + 20.0 * plan.level.log10();
        assert!(at(80.0) > 3.0 && at(12_500.0) > 2.5 && at(400.0) < -2.0, "{:.1} {:.1} {:.1}", at(80.0), at(400.0), at(12_500.0));
        assert!((80..=12_500).step_by(20).all(|hz| at(hz as f64).abs() < 6.0));
    }

    #[test]
    fn dragging_a_point_makes_no_clicks() {
        let rate = 48_000.0;
        let mut engine = Engine::new(rate, alun().plan(1.0));
        let mut out = tone(220.0, 0.1, rate, 96_000);
        for (i, part) in out.chunks_mut(480).enumerate() {
            let mut sound = alun();
            sound.bands[0] = Band::new(Shape::Low, 60.0 + 7.0 * i as f64, ((i / 9 % 2) as f64 - 0.5) * 20.0, 0.7);
            engine.aim(sound.plan(1.0));
            engine.run(part);
        }
        let (c, mut a, mut b) = (Curve::pass(6000.0, 14_000.0, rate), Memory::default(), Memory::default());
        let top = out.iter().map(|x| b.run(&c, a.run(&c, x[0] as f64)).abs()).skip(4800).fold(0.0, f64::max);
        assert!(top < 2e-4, "{top:.6}");
    }

    #[test]
    fn a_balanced_song_is_left_alone_and_a_boomy_one_is_helped() {
        let lean = |tilt: f64| {
            let mut engine = Engine::new(48_000.0, Sound { adapt: true, bands: vec![], ..alun() }.plan(1.0));
            engine.run(&mut song(48_000 * 10, tilt, 48_000.0));
            engine.lean()
        };
        let (usual, dull, thin) = (lean(0.0), lean(-2.5), lean(2.5));
        assert!(usual.iter().all(|l| l.abs() < 0.4), "{usual:?}");
        assert!(dull[0] < -0.5 && dull[3] > 0.8, "{dull:?}");
        assert!(thin[0] > 0.8 && thin[3] < -0.8, "{thin:?}");
        assert!(dull.iter().chain(&thin).all(|l| l.abs() <= 2.5));
    }

    #[test]
    fn harsh_moments_get_softer_and_drums_stay() {
        let rate = 48_000.0;
        let run = |hz: &[f64]| {
            let mut engine = Engine::new(rate, Sound { adapt: true, bands: vec![], space: 0.0, ..alun() }.plan(1.0));
            let mut out = song(144_000, 0.0, rate);
            for (i, x) in out.iter_mut().enumerate().skip(96_000).take(24_000) {
                *x = [x[0] + 0.2 / hz.len() as f32 * hz.iter().map(|hz| (2.0 * PI * hz * i as f64 / rate).sin()).sum::<f64>() as f32; 2];
            }
            engine.run(&mut out[..110_000]);
            engine.listener.soft
        };
        assert!(run(&[3400.0]) > 3.0);
        assert!(run(&[60.0, 180.0, 700.0, 1500.0]) < 0.2);
    }

    #[test]
    fn low_volume_gets_fuller_and_full_volume_does_not() {
        let sound = Sound { full: true, volume: 20.0, ..alun() };
        assert!(sound.plan(1.0).quiet > 0.6);
        assert_eq!(Sound { volume: 100.0, ..sound.clone() }.plan(1.0).quiet, 0.0);
        assert_eq!(Sound { full: false, ..sound }.plan(0.1).quiet, 0.0);
    }

    #[test]
    fn mono_stays_centred_and_broken_input_stays_silent() {
        let mut engine = Engine::new(48_000.0, Sound { space: 1.0, ..alun() }.plan(1.0));
        let mut out = tone(500.0, 0.4, 48_000.0, 9600);
        engine.run(&mut out);
        assert!(out.iter().all(|f| (f[0] - f[1]).abs() < 1e-6));
        let mut bad = vec![[f32::NAN, f32::INFINITY]; 4800];
        engine.run(&mut bad);
        let mut after = tone(500.0, 0.4, 48_000.0, 9600);
        engine.run(&mut after);
        assert!(after.iter().flatten().all(|x| x.is_finite() && x.abs() < 1.0) && power(&after[4800..]) > 0.01);
    }
    #[test]
    fn the_web_engine_sounds_the_same() {
        let run = r#"const fs = require('fs'), T = new Function(fs.readFileSync(0, 'utf8') + ';return TUNER')(); const n = 96000, l = new Float32Array(n), r = new Float32Array(n); let s = 1;
            for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const x = s / 2147483647 - .5; l[i] = Math.sin(i * .013) * .8 + x * .5; r[i] = Math.sin(i * .0171) * .7 - x * .3; }
            const at = i => ({ on: true, space: .4, room: [1, 1, 1, 3, 3, 3, 2, 2, 0, 0][i], adapt: true, full: true, volume: 40, bands: [{ shape: 'low', hz: 80 + i * 20, db: 5 - i, q: .65 }, { shape: 'bell', hz: 900, db: -4 + i, q: 1.2 }, { shape: 'high', hz: 9000, db: 3, q: .6 }] });
            const e = new T.Engine(48000, T.plan(at(0))), a = new Float32Array(n), b = new Float32Array(n);
            for (let i = 0; i < 10; i++) { e.aim(T.plan(at(i))); const p = [i * 9600, (i + 1) * 9600]; e.run(l.subarray(...p), r.subarray(...p), a.subarray(...p), b.subarray(...p)); }
            process.stdout.write(Buffer.from(Float32Array.from({ length: n * 2 }, (_, i) => i % 2 ? b[i >> 1] : a[i >> 1]).buffer));"#;
        let Ok(mut child) = std::process::Command::new("node").args(["-e", run]).stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::piped()).spawn() else { return };
        std::io::Write::write_all(&mut child.stdin.take().unwrap(), include_bytes!("../../../ui/tonecore.js")).unwrap();
        let web = child.wait_with_output().unwrap().stdout;
        let web: Vec<f32> = web.chunks_exact(4).map(|b| f32::from_le_bytes(b.try_into().unwrap())).collect();
        assert_eq!(web.len(), 192_000);

        let mut seed = 1i64;
        let mut own: Vec<[f32; 2]> = (0..96_000)
            .map(|i| {
                seed = seed * 16_807 % 2_147_483_647;
                let (x, i) = (seed as f64 / 2_147_483_647.0 - 0.5, i as f64);
                [((i * 0.013).sin() * 0.8 + x * 0.5) as f32, ((i * 0.0171).sin() * 0.7 - x * 0.3) as f32]
            })
            .collect();
        let at = |at: usize| {
            let i = at as f64;
            let bands = vec![Band::new(Shape::Low, 80.0 + i * 20.0, 5.0 - i, 0.65), Band::new(Shape::Bell, 900.0, i - 4.0, 1.2), Band::new(Shape::High, 9000.0, 3.0, 0.6)];
            Sound { on: true, bands, space: 0.4, room: [1, 1, 1, 3, 3, 3, 2, 2, 0, 0][at], adapt: true, full: true, volume: 40.0 }.plan(1.0)
        };
        let mut engine = Engine::new(48_000.0, at(0));
        for (i, part) in own.chunks_mut(9600).enumerate() {
            engine.aim(at(i));
            engine.run(part);
        }
        let off = own.iter().flatten().zip(&web).map(|(a, b)| (a - b).abs()).fold(0.0, f32::max);
        assert!(off < 1e-5, "{off}");
    }
}
