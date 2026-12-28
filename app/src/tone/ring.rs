use std::{
    f64::consts::PI,
    sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering::Relaxed},
};

const SIZE: usize = 4096;
pub const BARS: usize = 48;

pub struct Ring {
    pub watched: AtomicBool,
    at: AtomicUsize,
    data: [AtomicU32; SIZE],
}

impl Default for Ring {
    fn default() -> Self {
        Self { watched: AtomicBool::new(false), at: AtomicUsize::new(0), data: std::array::from_fn(|_| AtomicU32::new(0)) }
    }
}

impl Ring {
    pub fn push(&self, frames: &[[f32; 2]]) {
        if !self.watched.load(Relaxed) {
            return;
        }
        let at = self.at.load(Relaxed);
        for (i, [l, r]) in frames.iter().enumerate() {
            self.data[(at + i) % SIZE].store((0.5 * (l + r)).to_bits(), Relaxed);
        }
        self.at.store((at + frames.len()) % SIZE, Relaxed);
    }

    pub fn clear(&self) {
        self.data.iter().for_each(|x| x.store(0, Relaxed));
    }

    pub fn bars(&self, rate: f64) -> [f32; BARS] {
        let at = self.at.load(Relaxed);
        let mut im = vec![0.0; SIZE];
        let mut re: Vec<f64> = (0..SIZE)
            .map(|i| {
                let window = 0.5 - 0.5 * (2.0 * PI * i as f64 / SIZE as f64).cos();
                f32::from_bits(self.data[(at + i) % SIZE].load(Relaxed)) as f64 * window
            })
            .collect();
        turn(&mut re, &mut im);
        let edge = |i: usize| 20.0 * 1000f64.powf(i as f64 / BARS as f64) * SIZE as f64 / rate;
        std::array::from_fn(|i| {
            let (low, high) = (edge(i), edge(i + 1).min(SIZE as f64 / 2.0 - 1.0));
            let from = low.floor().max(1.0) as usize;
            let to = (high.ceil() as usize).max(from + 1);
            let power = (from..to).map(|k| (re[k] * re[k] + im[k] * im[k]) / (SIZE * SIZE) as f64 * 16.0).fold(0.0, f64::max);
            let tilt = 3.0 * (i as f64 / BARS as f64 * 10.0 - 5.6);
            ((10.0 * power.max(1e-12).log10() + tilt + 72.0) / 66.0).clamp(0.0, 1.0) as f32
        })
    }
}

pub fn pulse(bars: &[f32; BARS], usual: &mut f64) -> [f64; 2] {
    let mean = |l: &[f32]| l.iter().map(|&v| v as f64).sum::<f64>() / l.len() as f64;
    let low = mean(&bars[..8]);
    *usual += (low - *usual) * 0.05;
    [((low - *usual) * 5.0).clamp(0.0, 1.0), (mean(&bars[26..44]) * 1.5).clamp(0.0, 1.0)]
}

fn turn(re: &mut [f64], im: &mut [f64]) {
    let n = re.len();
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut size = 2;
    while size <= n {
        let (step_re, step_im) = ((-2.0 * PI / size as f64).cos(), (-2.0 * PI / size as f64).sin());
        for start in (0..n).step_by(size) {
            let (mut wr, mut wi) = (1.0, 0.0);
            for k in start..start + size / 2 {
                let m = k + size / 2;
                let (x, y) = (re[m] * wr - im[m] * wi, re[m] * wi + im[m] * wr);
                (re[m], im[m]) = (re[k] - x, im[k] - y);
                (re[k], im[k]) = (re[k] + x, im[k] + y);
                (wr, wi) = (wr * step_re - wi * step_im, wr * step_im + wi * step_re);
            }
        }
        size *= 2;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_tone_lights_its_own_bar() {
        let ring = Ring::default();
        ring.push(&[[1.0; 2]; 64]);
        assert!(ring.bars(48_000.0).iter().all(|b| *b == 0.0));
        ring.watched.store(true, Relaxed);
        for hz in [60.0, 440.0, 5000.0] {
            let frames: Vec<[f32; 2]> = (0..SIZE).map(|i| [((2.0 * PI * hz * i as f64 / 48_000.0).sin() * 0.3) as f32; 2]).collect();
            ring.push(&frames);
            let bars = ring.bars(48_000.0);
            let top = bars.iter().enumerate().max_by(|a, b| a.1.total_cmp(b.1)).unwrap().0;
            let want = ((hz / 20.0f64).log10() / 3.0 * BARS as f64) as usize;
            assert!(top.abs_diff(want) <= 1, "{hz}: bar {top} instead of {want}");
        }
        ring.clear();
        assert!(ring.bars(48_000.0).iter().all(|b| *b == 0.0));
    }

    #[test]
    fn a_kick_is_a_pulse_and_a_steady_hum_is_not() {
        let mut usual = 0.0;
        let mut bars = [0.0; BARS];
        assert_eq!(pulse(&bars, &mut usual), [0.0, 0.0]);
        bars[..8].fill(0.5);
        assert!(pulse(&bars, &mut usual)[0] > 0.9);
        for _ in 0..200 {
            pulse(&bars, &mut usual);
        }
        assert!(pulse(&bars, &mut usual)[0] < 0.01);
        bars[26..44].fill(0.4);
        assert!((pulse(&bars, &mut usual)[1] - 0.6).abs() < 1e-6);
    }
}
