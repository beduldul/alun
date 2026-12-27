use serde::{Deserialize, Serialize};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Shape {
    Low,
    #[default]
    Bell,
    High,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Band {
    pub shape: Shape,
    pub hz: f64,
    pub db: f64,
    pub q: f64,
}

impl Band {
    pub const fn new(shape: Shape, hz: f64, db: f64, q: f64) -> Self {
        Self { shape, hz, db, q }
    }

    pub fn safe(self) -> Self {
        let keep = |v: f64, low: f64, high: f64, other: f64| if v.is_finite() { v.clamp(low, high) } else { other };
        Self { shape: self.shape, hz: keep(self.hz, 20.0, 20_000.0, 1000.0), db: keep(self.db, -12.0, 12.0, 0.0), q: keep(self.q, 0.3, 6.0, 0.7) }
    }

    pub fn power(&self, hz: f64) -> f64 {
        let a = 10f64.powf(self.db / 40.0);
        let w = hz / self.hz;
        let square = w * w;
        let part = |two: f64, one: f64, zero: f64| (zero - two * square).powi(2) + (one * w).powi(2);
        match self.shape {
            Shape::Bell => part(1.0, a / self.q, 1.0) / part(1.0, 1.0 / (a * self.q), 1.0),
            Shape::Low => a * a * part(1.0, a.sqrt() / self.q, a) / part(a, a.sqrt() / self.q, 1.0),
            Shape::High => a * a * part(a, a.sqrt() / self.q, 1.0) / part(1.0, a.sqrt() / self.q, a),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Curve {
    pub b: [f64; 3],
    pub a: [f64; 2],
}

impl Curve {
    pub const FLAT: Self = Self { b: [1.0, 0.0, 0.0], a: [0.0, 0.0] };

    pub fn matched(band: &Band, rate: f64) -> Self {
        if band.shape == Shape::Bell && band.db < 0.0 {
            let Self { b, a } = Self::matched(&Band { db: -band.db, ..*band }, rate);
            return Self { b: [1.0 / b[0], a[0] / b[0], a[1] / b[0]], a: [b[1] / b[0], b[2] / b[0]] };
        }
        let a = 10f64.powf(band.db / 40.0);
        let w = (2.0 * PI * band.hz / rate).min(0.94 * PI);
        let (pole, q) = match band.shape {
            Shape::Bell => (w, a * band.q),
            Shape::Low => (w / a.sqrt(), band.q),
            Shape::High => ((w * a.sqrt()).min(0.98 * PI), band.q),
        };
        let damp = 0.5 / q;
        let fall = (-damp * pole).exp();
        let turn = if damp <= 1.0 { ((1.0 - damp * damp).sqrt() * pole).cos() } else { ((damp * damp - 1.0).sqrt() * pole).cosh() };
        let (a1, a2) = (-2.0 * fall * turn, fall * fall);

        let slope = (w / 2.0).sin().powi(2);
        let phi = [1.0 - slope, slope, 4.0 * (1.0 - slope) * slope];
        let den = [(1.0 + a1 + a2).powi(2), (1.0 - a1 + a2).powi(2), -4.0 * a2];
        let near = Band { hz: w * rate / (2.0 * PI), ..*band };
        let ends = [den[0] * near.power(1e-3), den[1] * near.power(rate / 2.0)];
        let here = near.power(near.hz) * (den[0] * phi[0] + den[1] * phi[1] + den[2] * phi[2]);
        let bend = (here - ends[0] * phi[0] - ends[1] * phi[1]) / phi[2];
        let (low, high) = (ends[0].sqrt(), ends[1].sqrt());
        let sum = 0.5 * (low + high);
        let b0 = 0.5 * (sum + (sum * sum + bend).max(0.0).sqrt());
        Self { b: [b0, 0.5 * (low - high), -bend / (4.0 * b0)], a: [a1, a2] }
    }

    pub fn pass(low: f64, high: f64, rate: f64) -> Self {
        let mid = (low * high).sqrt();
        let w = 2.0 * PI * mid / rate;
        let alpha = w.sin() * (high - low) / (2.0 * mid);
        let a0 = 1.0 + alpha;
        Self { b: [alpha / a0, 0.0, -alpha / a0], a: [-2.0 * w.cos() / a0, (1.0 - alpha) / a0] }
    }

    #[cfg(test)]
    pub fn power(&self, hz: f64, rate: f64) -> f64 {
        let w = 2.0 * PI * hz / rate;
        let part = |c: [f64; 3]| (c[0] + c[1] * w.cos() + c[2] * (2.0 * w).cos()).powi(2) + (c[1] * w.sin() + c[2] * (2.0 * w).sin()).powi(2);
        part(self.b) / part([1.0, self.a[0], self.a[1]])
    }
}

#[derive(Clone, Copy, Default)]
pub struct Memory([f64; 2]);

impl Memory {
    pub fn run(&mut self, c: &Curve, x: f64) -> f64 {
        let y = c.b[0] * x + self.0[0];
        self.0[0] = c.b[1] * x - c.a[0] * y + self.0[1];
        self.0[1] = c.b[2] * x - c.a[1] * y;
        y
    }

    pub fn rest(&mut self) {
        if self.0.iter().all(|v| v.abs() < 1e-18) {
            self.0 = [0.0; 2];
        }
    }
}

#[derive(Clone, Copy)]
pub struct Lane {
    now: Band,
    to: Band,
    curve: Curve,
    memory: [Memory; 2],
    awake: bool,
}

pub const STEP: usize = 32;

impl Lane {
    pub fn new(band: Band) -> Self {
        let quiet = Band { db: 0.0, ..band };
        Self { now: quiet, to: band, curve: Curve::FLAT, memory: [Memory::default(); 2], awake: false }
    }

    pub fn aim(&mut self, to: Band) {
        if !self.awake && self.now.db == 0.0 {
            self.now = Band { db: 0.0, ..to };
        }
        self.to = to;
    }

    pub fn hush(&mut self) {
        self.aim(Band { db: 0.0, ..self.to });
    }

    pub fn run(&mut self, left: &mut [f64], right: &mut [f64], rate: f64, ease: f64) {
        if self.now == self.to {
            if self.now.db == 0.0 {
                self.awake = false;
                self.memory = [Memory::default(); 2];
                return;
            }
            for (l, r) in left.iter_mut().zip(right.iter_mut()) {
                *l = self.memory[0].run(&self.curve, *l);
                *r = self.memory[1].run(&self.curve, *r);
            }
            self.memory.iter_mut().for_each(Memory::rest);
            return;
        }
        if self.now.shape != self.to.shape {
            let fade = self.now.db * (1.0 - ease);
            self.now = if fade.abs() < 0.02 { Band { db: 0.0, ..self.to } } else { Band { db: fade, ..self.now } };
        } else {
            let near = |a: f64, b: f64, close: f64| if (a - b).abs() < close { b } else { a + (b - a) * ease };
            self.now = Band {
                shape: self.to.shape,
                hz: near(self.now.hz.ln(), self.to.hz.ln(), 1e-4).exp(),
                db: near(self.now.db, self.to.db, 1e-3),
                q: near(self.now.q, self.to.q, 1e-3),
            };
            if (self.now.hz / self.to.hz - 1.0).abs() < 2e-4 {
                self.now.hz = self.to.hz;
            }
        }
        let next = Curve::matched(&self.now, rate);
        let mut c = if self.awake { self.curve } else { Curve::FLAT };
        self.awake = true;
        let part = 1.0 / left.len() as f64;
        let by = Curve { b: std::array::from_fn(|i| (next.b[i] - c.b[i]) * part), a: std::array::from_fn(|i| (next.a[i] - c.a[i]) * part) };
        for (l, r) in left.iter_mut().zip(right.iter_mut()) {
            (0..3).for_each(|i| c.b[i] += by.b[i]);
            (0..2).for_each(|i| c.a[i] += by.a[i]);
            *l = self.memory[0].run(&c, *l);
            *r = self.memory[1].run(&c, *r);
        }
        self.curve = next;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn apart(band: Band, rate: f64) -> f64 {
        let curve = Curve::matched(&band, rate);
        (0..=300)
            .map(|i| 20.0 * 1000f64.powf(i as f64 / 300.0))
            .filter(|f| *f < rate * 0.46)
            .map(|f| (10.0 * (curve.power(f, rate) / band.power(f)).log10()).abs())
            .fold(0.0, f64::max)
    }

    #[test]
    fn bands_match_the_drawn_curve_up_to_the_top_octave() {
        for rate in [44_100.0, 48_000.0, 96_000.0, 192_000.0] {
            for hz in [32.0, 90.0, 300.0, 1000.0, 3200.0, 8000.0, 12_000.0] {
                for db in [-12.0, -6.0, -2.0, 2.0, 6.0, 12.0] {
                    for shape in [Shape::Low, Shape::Bell, Shape::High] {
                        for q in if shape == Shape::Bell { [0.5, 1.0, 3.0] } else { [0.5, 0.6, 0.707] } {
                            let off = apart(Band::new(shape, hz, db, q), rate);
                            let most = if db.abs() > 6.0 { 1.6 } else { 0.7 };
                            assert!(off < most, "{shape:?} {hz} Hz {db} dB q {q} at {rate}: {off:.2} dB off");
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn bands_are_stable() {
        for rate in [44_100.0, 48_000.0, 192_000.0] {
            for i in 0..=60 {
                let hz = 20.0 * 1000f64.powf(i as f64 / 60.0);
                for db in [-12.0, 0.0, 12.0] {
                    for q in [0.3, 1.0, 6.0] {
                        for shape in [Shape::Low, Shape::Bell, Shape::High] {
                            let c = Curve::matched(&Band::new(shape, hz, db, q), rate);
                            assert!(c.b.iter().chain(&c.a).all(|v| v.is_finite()) && c.a[1] < 1.0 && c.a[0].abs() < 1.0 + c.a[1], "{shape:?} {hz} {db} {q} {c:?}");
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn broken_numbers_become_safe() {
        let band = Band::new(Shape::Bell, f64::NAN, f64::INFINITY, -4.0).safe();
        assert_eq!(band, Band::new(Shape::Bell, 1000.0, 0.0, 0.3));
    }
}
