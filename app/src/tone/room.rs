use std::f64::consts::PI;

struct Hall {
    size: f64,
    decay: f64,
    dull: f64,
    early: f64,
    late: f64,
    cross: f64,
    wide: f64,
    even: f64,
}

const ROOMS: [Hall; 3] = [
    Hall { size: 0.72, decay: 0.42, dull: 0.46, early: 0.4, late: 0.3, cross: 0.3, wide: 0.42, even: 0.915 },
    Hall { size: 1.15, decay: 1.15, dull: 0.34, early: 0.42, late: 0.36, cross: 0.3, wide: 0.5, even: 0.885 },
    Hall { size: 1.6, decay: 2.1, dull: 0.28, early: 0.34, late: 0.38, cross: 0.3, wide: 0.58, even: 0.885 },
];

const NEAR: [(f64, f64); 12] = [
    (7.9, 0.62),
    (11.3, 0.5),
    (17.1, 0.42),
    (23.7, 0.34),
    (29.9, 0.28),
    (37.3, 0.22),
    (8.9, 0.62),
    (12.7, 0.5),
    (15.9, 0.42),
    (25.3, 0.34),
    (31.7, 0.28),
    (35.1, 0.22),
];
const LOOPS: [f64; 8] = [23.1, 27.7, 31.9, 36.1, 41.3, 47.9, 53.9, 59.3];
const BLUR: [f64; 4] = [4.1, 6.7, 4.7, 6.1];
const LAST: f64 = 1.6;
const MIX: f64 = 0.353_553_390_593_273_7;

#[derive(Default)]
struct Line {
    kept: Vec<f64>,
    at: usize,
}

impl Line {
    fn new(long: usize) -> Self {
        Self { kept: vec![0.0; long], at: 0 }
    }

    fn clear(&mut self) {
        self.kept.fill(0.0);
        self.at = 0;
    }

    fn back(&self, by: usize) -> f64 {
        let long = self.kept.len();
        self.kept[if self.at >= by { self.at - by } else { self.at + long - by }]
    }

    fn put(&mut self, x: f64) {
        self.kept[self.at] = x;
        self.at = if self.at + 1 == self.kept.len() { 0 } else { self.at + 1 };
    }

    fn haze(&mut self, x: f64) -> f64 {
        let was = self.kept[self.at];
        let new = x + 0.6 * was;
        self.put(new);
        was - 0.6 * new
    }
}

pub struct Room {
    rate: f64,
    kind: usize,
    pub to: usize,
    wet: f64,
    shade: f64,
    floor: f64,
    top: f64,
    side: Line,
    near: [Line; 2],
    loops: [Line; 8],
    blur: [Line; 4],
    late: [usize; 12],
    long: [usize; 8],
    fall: [f64; 8],
    damp: [f64; 8],
    kept: [f64; 5],
}

impl Room {
    pub fn new(rate: f64) -> Self {
        let part = |hz: f64| 1.0 - (-2.0 * PI * hz / rate).exp();
        let long = |ms: f64| (ms * LAST * rate / 1000.0) as usize + 2;
        Self {
            rate,
            kind: 0,
            to: 0,
            wet: 0.0,
            shade: part(700.0),
            floor: part(190.0),
            top: part(7000.0),
            side: Line::new(((0.00027 * rate).round() as usize).max(1)),
            near: [0, 1].map(|_| Line::new(long(37.3))),
            loops: LOOPS.map(|ms| Line::new(long(ms))),
            blur: BLUR.map(|ms| Line::new((ms * rate / 1000.0).round() as usize)),
            late: [0; 12],
            long: [0; 8],
            fall: [0.0; 8],
            damp: [0.0; 8],
            kept: [0.0; 5],
        }
    }

    pub fn kind(of: usize) -> usize {
        if of <= ROOMS.len() { of } else { 0 }
    }

    fn shape(&mut self, kind: usize) {
        self.kind = kind;
        self.side.clear();
        self.near.iter_mut().chain(&mut self.loops).chain(&mut self.blur).for_each(Line::clear);
        self.damp = [0.0; 8];
        self.kept = [0.0; 5];
        let Some(hall) = kind.checked_sub(1).and_then(|i| ROOMS.get(i)) else { return };
        let long = |ms: f64| (ms * hall.size * self.rate / 1000.0).round() as usize;
        self.late = NEAR.map(|(ms, _)| long(ms));
        self.long = LOOPS.map(long);
        self.fall = LOOPS.map(|ms| 10f64.powf(-3.0 * ms * hall.size / 1000.0 / hall.decay));
    }

    pub fn run(&mut self, left: &mut [f64], right: &mut [f64], ease: f64) {
        if self.to != self.kind && self.wet == 0.0 {
            self.shape(self.to);
            (self.kept[1], self.kept[2]) = (left[0], right[0]);
        }
        let Some(hall) = self.kind.checked_sub(1).and_then(|i| ROOMS.get(i)) else { return };
        let aim = if self.to == self.kind { 1.0 } else { 0.0 };
        let next = if (aim - self.wet).abs() < 1e-4 { aim } else { self.wet + (aim - self.wet) * ease };
        let step = (next - self.wet) / left.len() as f64;
        let mut wet = self.wet;
        for (l, r) in left.iter_mut().zip(right.iter_mut()) {
            wet += step;
            let (x, y) = (*l, *r);
            self.kept[0] += (self.side.kept[self.side.at] - self.kept[0]) * self.shade;
            self.side.put(0.5 * (x - y));
            self.kept[1] += (x - self.kept[1]) * self.floor;
            self.kept[2] += (y - self.kept[2]) * self.floor;
            let (a, b) = (x - self.kept[1], y - self.kept[2]);

            let now = self.near[0].at;
            self.near[0].kept[now] = a;
            self.near[1].kept[now] = b;
            let (mut p, mut q) = (0.0, 0.0);
            for k in 0..6 {
                p += NEAR[k].1 * self.near[k & 1].back(self.late[k]);
                q += NEAR[k + 6].1 * self.near[1 - (k & 1)].back(self.late[k + 6]);
            }
            self.near[0].put(a);
            self.near[1].put(b);
            self.kept[3] += (p - self.kept[3]) * self.top;
            self.kept[4] += (q - self.kept[4]) * self.top;

            let [one, two, three, four] = &mut self.blur;
            let (c, d) = (two.haze(one.haze(a)), four.haze(three.haze(b)));
            let mut v = [0.0; 8];
            for (k, v) in v.iter_mut().enumerate() {
                self.damp[k] += (self.loops[k].back(self.long[k]) - self.damp[k]) * (1.0 - hall.dull);
                *v = self.damp[k] * self.fall[k];
            }
            let far = [v[0] - v[1] + v[2] - v[3] + v[4] - v[5] + v[6] - v[7], v[0] + v[1] - v[2] - v[3] + v[4] + v[5] - v[6] - v[7]];
            for h in [1, 2, 4] {
                for k in (0..8).filter(|k| k & h == 0) {
                    (v[k], v[k + h]) = (v[k] + v[k + h], v[k] - v[k + h]);
                }
            }
            for (k, line) in self.loops.iter_mut().enumerate() {
                let fresh = if k & 1 == 1 { d } else { c };
                line.put(v[k] * MIX + fresh * if k & 2 == 2 { -0.5 } else { 0.5 });
            }

            let dry = 1.0 + (hall.even - 1.0) * wet;
            let over = wet * (hall.cross * self.kept[0] - hall.wide * 0.5 * (a - b));
            *l = self.kept[1] + a * dry - over + wet * (hall.early * self.kept[3] + hall.late * 0.35 * far[0]);
            *r = self.kept[2] + b * dry + over + wet * (hall.early * self.kept[4] + hall.late * 0.35 * far[1]);
        }
        self.wet = next;
        self.damp.iter_mut().chain(&mut self.kept).filter(|v| v.abs() < 1e-18).for_each(|v| *v = 0.0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn answer(kind: usize, long: usize) -> Vec<[f64; 2]> {
        let mut room = Room::new(48_000.0);
        room.to = kind;
        room.run(&mut [0.0; 48_000], &mut [0.0; 48_000], 1.0);
        let (mut l, mut r) = (vec![0.0; long], vec![0.0; long]);
        (l[0], r[0]) = (0.5, 0.5);
        l.chunks_mut(32).zip(r.chunks_mut(32)).for_each(|(l, r)| room.run(l, r, 0.02));
        l.into_iter().zip(r).map(|(l, r)| [l, r]).collect()
    }

    fn power(x: &[[f64; 2]]) -> f64 {
        x.iter().flatten().map(|v| v * v).sum()
    }

    #[test]
    fn every_room_dies_away_and_bigger_ones_later() {
        let tail = [1, 2, 3].map(|kind| {
            let x = answer(kind, 48_000 * 5);
            assert!(power(&x[48_000 * 4..]) < power(&x) * 1e-7, "{kind}");
            assert!(power(&x[200..]) < power(&x[..200]) * 0.2, "{kind}");
            power(&x[12_000..]) / power(&x)
        });
        assert!(tail[0] < tail[1] && tail[1] < tail[2], "{tail:?}");
    }

    #[test]
    fn no_room_leaves_the_song_alone() {
        let mut room = Room::new(44_100.0);
        let (mut l, mut r) = (vec![0.3; 640], vec![-0.2; 640]);
        room.run(&mut l, &mut r, 0.02);
        assert!(l.iter().all(|x| *x == 0.3) && r.iter().all(|x| *x == -0.2));
    }

    #[test]
    fn changing_rooms_makes_no_clicks() {
        let rate = 48_000.0;
        let mut room = Room::new(rate);
        let (mut last, mut top) = ([0.0; 2], 0.0f64);
        for part in 0..3000 {
            room.to = part / 700 % 4;
            let wave: Vec<f64> = (0..32).map(|i| 0.4 * (2.0 * PI * 110.0 * (part * 32 + i) as f64 / rate).sin()).collect();
            let (mut l, mut r) = (wave.clone(), wave);
            room.run(&mut l, &mut r, 0.022);
            for (l, r) in l.iter().zip(&r) {
                top = top.max((l - last[0]).abs()).max((r - last[1]).abs());
                last = [*l, *r];
            }
        }
        assert!(top < 0.4 * 2.0 * PI * 110.0 / rate * 1.6, "{top}");
    }
}
