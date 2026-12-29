use std::collections::VecDeque;

const SPAN: f64 = 2000.0;
const FEW: usize = 5;

#[derive(Default)]
pub struct Load(VecDeque<(f64, f64)>);

impl Load {
    pub fn add(&mut self, at: f64, took: f64) {
        if took.is_finite() && took >= 0.0 {
            self.0.push_back((at, took));
        }
        while self.0.front().is_some_and(|s| at - s.0 > SPAN) {
            self.0.pop_front();
        }
    }

    pub fn cost(&self) -> f64 {
        if self.0.len() < FEW { 0.0 } else { self.0.iter().map(|s| s.1).fold(f64::INFINITY, f64::min) }
    }

    pub fn gap(&self, step: f64) -> f64 {
        let work = self.cost() * 1.6;
        if work > step { work.min(250.0) } else { 0.0 }
    }
}

const HEAVY: f64 = 0.6;
const GOAL: f64 = 0.42;
const ROUGHEST: f64 = 0.45;

pub struct Sharpness {
    scale: f64,
    easy: u32,
    hard: u32,
    wait: u32,
}

impl Default for Sharpness {
    fn default() -> Self {
        Self { scale: 1.0, easy: 0, hard: 0, wait: 1 }
    }
}

impl Sharpness {
    pub fn weigh(&mut self, load: f64) -> f64 {
        if load > HEAVY {
            self.easy = 0;
            self.hard += 1;
            if load > 1.0 || self.hard > 1 {
                self.hard = 0;
                self.wait = (self.wait * 2).min(30);
                self.scale = (self.scale * (GOAL / load).sqrt()).max(ROUGHEST);
            }
            return self.scale;
        }
        self.hard = 0;
        let next = (self.scale * 1.2).min(1.0);
        if self.scale < 1.0 && load * (next / self.scale).powi(2) < GOAL {
            self.easy += 1;
            if self.easy > self.wait {
                self.easy = 0;
                self.scale = next;
            }
        }
        self.scale
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_busy_moment_keeps_the_picture_sharp() {
        let mut s = Sharpness::default();
        for _ in 0..20 {
            assert_eq!(s.weigh(0.8), 1.0);
            assert_eq!(s.weigh(0.2), 1.0);
        }
    }

    #[test]
    fn a_weak_computer_gets_a_lighter_picture_and_keeps_it() {
        let mut s = Sharpness::default();
        let load = |scale: f64| 0.9 * scale * scale;
        for _ in 0..3 {
            s.weigh(load(s.scale));
        }
        let settled = s.scale;
        assert!(settled < 0.72 && load(settled) < HEAVY);
        assert!((0..500).all(|_| s.weigh(load(s.scale)) == settled));
        for _ in 0..50 {
            s.weigh(5.0);
        }
        assert_eq!(s.scale, ROUGHEST);
    }

    #[test]
    fn full_sharpness_always_returns() {
        let mut s = Sharpness::default();
        s.weigh(1.6);
        assert!(s.scale < 0.6);
        for _ in 0..60 {
            s.weigh(0.3 * s.scale * s.scale);
        }
        assert_eq!(s.scale, 1.0);
    }

    const STEP: f64 = 1000.0 / 120.0;

    fn fed(costs: impl Iterator<Item = f64>) -> Load {
        let mut load = Load::default();
        costs.enumerate().for_each(|(i, c)| load.add(i as f64 * STEP, c));
        load
    }

    #[test]
    fn a_short_rush_never_slows_the_picture() {
        let mut load = fed((0..240).map(|_| 1.5));
        for i in 240..400 {
            load.add(i as f64 * STEP, 40.0);
            assert_eq!(load.gap(STEP), 0.0);
        }
        load.add(400.0 * STEP, 2e6);
        assert_eq!(load.gap(STEP), 0.0);
        load.add(401.0 * STEP, 1.5);
        assert_eq!(load.cost(), 1.5);
    }

    #[test]
    fn a_weak_computer_is_still_given_room() {
        let load = fed((0..300).map(|i| 12.0 + (i % 3) as f64));
        assert_eq!(load.cost(), 12.0);
        assert!((load.gap(STEP) - 19.2).abs() < 1e-9);
        assert_eq!(fed((0..300).map(|_| 900.0)).gap(STEP), 250.0);
    }

    #[test]
    fn nothing_is_judged_from_the_first_frames() {
        assert_eq!(fed([90.0, 80.0, 70.0].into_iter()).gap(STEP), 0.0);
        let mut load = fed((0..240).map(|_| 60.0));
        load.add(9e5, 60.0);
        assert_eq!(load.gap(STEP), 0.0);
        load.add(9e5, f64::NAN);
        assert_eq!(load.cost(), 0.0);
    }
}
