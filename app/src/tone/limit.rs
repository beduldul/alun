const TAPS: usize = 16;
const PHASES: usize = 8;
const LATE: usize = TAPS / 2;

pub struct Limiter {
    ceiling: f64,
    look: usize,
    filters: [[f64; TAPS]; PHASES],
    recent: [[f64; TAPS * 2]; 2],
    at: usize,
    loud: usize,
    line: Vec<[f64; 2]>,
    lows: std::collections::VecDeque<(u64, f64)>,
    box_: Vec<f64>,
    sum: f64,
    time: u64,
    fast: f64,
    slow: f64,
    ease: [f64; 3],
    pub open: bool,
}

impl Limiter {
    pub fn new(rate: f64, ceiling: f64) -> Self {
        let look = (rate * 0.0015).ceil() as usize;
        let ease = |seconds: f64| 1.0 - (-1.0 / (seconds * rate)).exp();
        Self {
            ceiling,
            look,
            filters: std::array::from_fn(|p| phase(p as f64 / PHASES as f64)),
            recent: [[0.0; TAPS * 2]; 2],
            at: 0,
            loud: 0,
            line: vec![[0.0; 2]; look + LATE],
            lows: std::collections::VecDeque::with_capacity(look + 4),
            box_: vec![1.0; look],
            sum: look as f64,
            time: 0,
            fast: 1.0,
            slow: 1.0,
            ease: [ease(0.07), ease(0.7), ease(0.12)],
            open: false,
        }
    }

    #[cfg(test)]
    pub fn delay(&self) -> usize {
        self.line.len()
    }

    fn peak(&mut self, frame: [f64; 2]) -> f64 {
        self.at = (self.at + TAPS - 1) % TAPS;
        for (side, x) in self.recent.iter_mut().zip(frame) {
            side[self.at] = x;
            side[self.at + TAPS] = x;
        }
        let top = frame[0].abs().max(frame[1].abs());
        self.loud = if top > self.ceiling * 0.5 { TAPS } else { self.loud.saturating_sub(1) };
        if self.loud == 0 {
            return top;
        }
        let mut most = 0.0f64;
        for side in &self.recent {
            let seen = &side[self.at..self.at + TAPS];
            for filter in &self.filters {
                most = most.max(seen.iter().zip(filter).map(|(x, c)| x * c).sum::<f64>().abs());
            }
        }
        most
    }

    pub fn run(&mut self, frame: [f64; 2]) -> [f64; 2] {
        let peak = self.peak(frame);
        let want = if peak > self.ceiling && !self.open { self.ceiling / peak } else { 1.0 };
        self.fast = if want < self.fast { want } else { self.fast + (want - self.fast) * self.ease[0] };
        self.slow += (self.fast - self.slow) * self.ease[if self.fast < self.slow { 2 } else { 1 }];
        let hold = self.fast.min(self.slow.max(self.fast * 0.7));

        while self.lows.back().is_some_and(|l| l.1 >= hold) {
            self.lows.pop_back();
        }
        self.lows.push_back((self.time, hold));
        while self.lows.front().is_some_and(|l| l.0 + self.look as u64 + 2 <= self.time) {
            self.lows.pop_front();
        }
        let low = self.lows.front().map_or(1.0, |l| l.1);

        let slot = (self.time % self.look as u64) as usize;
        self.sum += low - self.box_[slot];
        self.box_[slot] = low;
        if slot == 0 {
            self.sum = self.box_.iter().sum();
        }
        let gain = (self.sum / self.look as f64).min(1.0);

        let place = (self.time % self.line.len() as u64) as usize;
        let out = std::mem::replace(&mut self.line[place], frame);
        self.time += 1;
        [out[0] * gain, out[1] * gain]
    }
}

fn phase(at: f64) -> [f64; TAPS] {
    let mut taps: [f64; TAPS] = std::array::from_fn(|i| {
        let x = i as f64 - (LATE - 1) as f64 - at;
        let sinc = if x.abs() < 1e-9 { 1.0 } else { (std::f64::consts::PI * x).sin() / (std::f64::consts::PI * x) };
        let edge = (x / LATE as f64).clamp(-1.0, 1.0);
        sinc * bessel(6.0 * (1.0 - edge * edge).sqrt()) / bessel(6.0)
    });
    let sum: f64 = taps.iter().sum();
    taps.iter_mut().for_each(|t| *t /= sum);
    taps
}

fn bessel(x: f64) -> f64 {
    let (mut sum, mut term) = (1.0, 1.0);
    for k in 1..24 {
        term *= (x / (2.0 * k as f64)).powi(2);
        sum += term;
    }
    sum
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f64::consts::PI;

    fn finest(samples: &[f64]) -> f64 {
        let reach = 24isize;
        let mut most = 0.0f64;
        for i in reach as usize..samples.len() - reach as usize {
            for part in 0..10 {
                let at = part as f64 / 10.0;
                let mut sum = 0.0;
                for k in -reach + 1..=reach {
                    let x = k as f64 - at;
                    let sinc = if x.abs() < 1e-9 { 1.0 } else { (PI * x).sin() / (PI * x) };
                    let edge = (x / reach as f64).clamp(-1.0, 1.0);
                    sum += samples[(i as isize + k) as usize] * sinc * bessel(9.0 * (1.0 - edge * edge).sqrt()) / bessel(9.0);
                }
                most = most.max(sum.abs());
            }
        }
        most
    }

    #[test]
    fn nothing_changes_below_the_ceiling() {
        let mut limiter = Limiter::new(48_000.0, 0.944);
        let input: Vec<[f64; 2]> = (0..9600).map(|i| [0.9 * (i as f64 * 0.05).sin(), 0.7 * (i as f64 * 0.031).cos()]).collect();
        let out: Vec<_> = input.iter().map(|f| limiter.run(*f)).collect();
        assert_eq!(&out[limiter.delay()..], &input[..input.len() - limiter.delay()]);
    }

    #[test]
    fn true_peaks_stay_under_the_ceiling() {
        for rate in [44_100.0, 48_000.0, 96_000.0] {
            for hz in [55.0, 997.0, 5000.0, 11_025.0, 15_000.0] {
                let mut limiter = Limiter::new(rate, 0.944);
                let out: Vec<f64> = (0..rate as usize / 5)
                    .map(|i| {
                        let burst = if i % 4000 < 1300 { 2.2 } else { 0.4 };
                        limiter.run([burst * (2.0 * PI * hz * i as f64 / rate + 0.785).sin(); 2])[0]
                    })
                    .collect();
                let peak = finest(&out[3900..5700]);
                assert!(peak < 0.972, "{hz} Hz at {rate} reaches {peak:.3}");
            }
        }
    }

    #[test]
    fn a_steady_loud_tone_stays_clean() {
        let rate = 48_000.0;
        let mut limiter = Limiter::new(rate, 0.944);
        let out: Vec<f64> = (0..96_000).map(|i| limiter.run([1.4 * (2.0 * PI * 1000.0 * i as f64 / rate).sin(); 2])[0]).collect();
        let part = &out[48_000..];
        let level = |hz: f64| {
            let (mut re, mut im) = (0.0, 0.0);
            for (i, x) in part.iter().enumerate() {
                let w = 2.0 * PI * hz * i as f64 / rate;
                re += x * w.cos();
                im += x * w.sin();
            }
            (re * re + im * im).sqrt() / part.len() as f64
        };
        let rest: f64 = (2..10).map(|n| level(1000.0 * n as f64).powi(2)).sum::<f64>().sqrt();
        assert!(20.0 * (rest / level(1000.0)).log10() < -70.0, "{:.1} dB", 20.0 * (rest / level(1000.0)).log10());
    }
}
