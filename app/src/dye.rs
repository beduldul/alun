use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};

type Lab = [f64; 3];
type Swatch = [f64; 4];

fn lab(p: &[u8]) -> Lab {
    let [r, g, b] = [0, 1, 2].map(|i| {
        let v = p[i] as f64 / 255.0;
        if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) }
    });
    let l = (0.4122 * r + 0.5363 * g + 0.0514 * b).cbrt();
    let m = (0.2119 * r + 0.6807 * g + 0.1074 * b).cbrt();
    let s = (0.0883 * r + 0.2817 * g + 0.63 * b).cbrt();
    [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
}

fn gap(a: &[f64], b: &[f64]) -> f64 {
    let (l, x, y) = ((a[0] - b[0]) * 0.7, a[1] - b[1], a[2] - b[2]);
    (l * l + x * x + y * y).sqrt()
}

fn blend<'a>(l: impl Iterator<Item = &'a Swatch>) -> Swatch {
    let mut sum = [0.0; 4];
    for p in l {
        (0..3).for_each(|k| sum[k] += p[k] * p[3]);
        sum[3] += p[3];
    }
    [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], sum[3]]
}

fn sort_out(pixels: &[u8]) -> Vec<Swatch> {
    let n = ((pixels.len() / 4) as f64).sqrt() as usize;
    let dots: Vec<Swatch> = (0..n * n)
        .map(|i| {
            let (x, y, [l, a, b]) = (i % n, i / n, lab(&pixels[i * 4..]));
            [l, a, b, if x.min(y).min(n - 1 - x).min(n - 1 - y) < 3 { 1.5 } else { 1.0 }]
        })
        .collect();
    let mut seeds = vec![blend(dots.iter())];
    while seeds.len() < 8 {
        let mut far = (-1.0, dots[0]);
        for p in &dots {
            let at = seeds.iter().map(|s| gap(s, p)).fold(f64::INFINITY, f64::min);
            if at > far.0 {
                far = (at, *p);
            }
        }
        seeds.push(far.1);
    }
    for _ in 0..7 {
        let mut piles = vec![Vec::new(); seeds.len()];
        for p in &dots {
            let mut best = (9.0, 0);
            for (i, s) in seeds.iter().enumerate() {
                let at = gap(s, p);
                if at < best.0 {
                    best = (at, i);
                }
            }
            piles[best.1].push(*p);
        }
        seeds = piles.iter().filter(|l| !l.is_empty()).map(|l| blend(l.iter())).collect();
    }
    seeds.sort_by(|a, b| b[3].total_cmp(&a[3]));
    let mut out: Vec<Swatch> = Vec::new();
    for s in seeds {
        match out.iter_mut().find(|o| gap(&o[..], &s) < 0.055) {
            Some(near) => *near = blend([*near, s].iter()),
            None => out.push(s),
        }
    }
    let all: f64 = out.iter().map(|s| s[3]).sum();
    out.iter_mut().for_each(|s| *s = [s[0], s[1].hypot(s[2]), (s[2].atan2(s[1]).to_degrees() + 360.0) % 360.0, s[3] / all]);
    out.sort_by(|a, b| b[3].total_cmp(&a[3]));
    out
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Shade {
    l: f64,
    c: f64,
    h: f64,
    w: f64,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Dress {
    l: f64,
    base: Shade,
    star: Shade,
    side: Shade,
    h: f64,
    c: f64,
    h2: f64,
}

fn life(s: &Swatch) -> f64 {
    let lit = if s[0] < 0.2 { 0.35 } else if s[0] > 0.95 { 0.5 } else { 1.0 };
    if s[3] < 0.012 { 0.0 } else { s[1] * s[3].powf(0.4) * lit }
}

fn choose(l: &[Swatch]) -> Dress {
    let best = |all: &[Swatch]| all.iter().copied().reduce(|a, s| if life(&s) > life(&a) { s } else { a });
    let shade = |[l, c, h, w]: Swatch| Shade { l, c, h, w };
    let turn = |a: f64, b: f64| ((a - b + 540.0) % 360.0 - 180.0).abs();
    let (base, star) = (l[0], best(l).unwrap_or(l[0]));
    let gray = star[1] < 0.032 || life(&star) < 0.011;
    let others: Vec<Swatch> = l.iter().copied().filter(|s| *s != star && s[1] > 0.035 && s[3] > 0.02 && turn(s[2], star[2]) > 26.0).collect();
    let side = if gray { base } else { best(&others).unwrap_or(star) };
    let c = if gray { star[1].min(0.012) } else { star[1].clamp(0.03, 0.12) };
    Dress { l: l.iter().map(|s| s[0] * s[3]).sum(), base: shade(base), star: shade(if gray { base } else { star }), side: shade(side), h: star[2], c, h2: side[2] }
}

fn nth(l: &[f32], at: f64) -> f64 {
    let mut l = l.to_vec();
    let k = (l.len() as f64 * at) as usize;
    match *l.select_nth_unstable_by(k, f32::total_cmp).1 {
        0.0 => 1.0,
        v => v as f64,
    }
}

fn against(labs: &[Lab], ground: Lab) -> (Vec<f32>, f64) {
    let mut o: Vec<f32> = labs.iter().map(|p| gap(&ground, p) as f32).collect();
    let peak = nth(&o, 0.985);
    let mut sum = 0.0;
    for v in &mut o {
        let deep = if peak < 0.05 { 0.0 } else { ((*v as f64 / peak - 0.07) * 1.12).clamp(0.0, 1.0) };
        *v = deep as f32;
        sum += deep;
    }
    let all = o.len() as f64;
    (o, sum / all)
}

fn chisel(sharp: &[u8], soft: &[u8], ground: Lab) -> Vec<f32> {
    let labs: Vec<Lab> = sharp.chunks_exact(4).map(lab).collect();
    let n = (labs.len() as f64).sqrt() as usize;
    let rim: Vec<Lab> = labs.iter().enumerate().filter(|(i, _)| (i % n).min(i / n).min(n - 1 - i % n).min(n - 1 - i / n) < 6).map(|(_, p)| *p).collect();
    let (mut deep, full) = against(&labs, ground);
    if full > 0.4 {
        let edge = [0, 1, 2].map(|k| {
            let mut l: Vec<f64> = rim.iter().map(|p| p[k]).collect();
            l.sort_by(f64::total_cmp);
            l[l.len() / 2]
        });
        let (other, less) = against(&labs, edge);
        if less < full {
            deep = other;
        }
    }
    let fine: Vec<f32> = labs.iter().zip(soft.chunks_exact(4)).map(|(p, f)| gap(p, &lab(f)) as f32).collect();
    let crest = nth(&fine, 0.93);
    deep.iter_mut().zip(&fine).for_each(|(d, f)| *d = (*d as f64 * (0.22 + 0.78 * (*f as f64 / crest).min(1.0))) as f32);
    deep
}

fn body<'a>(request: &'a Request<'_>) -> Result<&'a [u8], String> {
    match request.body() {
        InvokeBody::Raw(l) if l.len() >= 4 => Ok(l),
        _ => Err("no picture".into()),
    }
}

#[tauri::command(async)]
pub fn swatches(request: Request<'_>) -> Result<Dress, String> {
    Ok(choose(&sort_out(body(&request)?)))
}

#[tauri::command(async)]
pub fn carve(request: Request<'_>) -> Result<Response, String> {
    let (sharp, soft) = body(&request)?.split_at(body(&request)?.len() / 2);
    let mut ground = request.headers().get("ground").and_then(|v| v.to_str().ok()).unwrap_or_default().split(',').map(|v| v.parse().unwrap_or(0.0));
    let deep = chisel(sharp, soft, std::array::from_fn(|_| ground.next().unwrap_or(0.0)));
    Ok(Response::new(deep.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<u8>>()))
}


#[cfg(test)]
mod tests {
    use super::*;

    fn picture(n: usize, paint: impl Fn(f64, f64) -> [f64; 3]) -> Vec<u8> {
        (0..n * n).flat_map(|i| {
            let [r, g, b] = paint((i % n) as f64 / n as f64, (i / n) as f64 / n as f64);
            [(r * 255.0) as u8, (g * 255.0) as u8, (b * 255.0) as u8, 255]
        }).collect()
    }

    #[test]
    fn a_picture_of_two_colors_gives_both_with_the_larger_first() {
        let l = sort_out(&picture(36, |x, _| if x < 0.7 { [0.1, 0.1, 0.6] } else { [0.9, 0.3, 0.1] }));
        assert_eq!(l.len(), 2);
        assert!(l[0][3] > 0.6 && (l[0][2] - 265.0).abs() < 12.0, "{l:?}");
        assert!((l.iter().map(|s| s[3]).sum::<f64>() - 1.0).abs() < 1e-9);
    }

    #[test]
    fn the_liveliest_color_leads_and_gray_stays_gray() {
        let dress = choose(&sort_out(&picture(36, |x, y| if x < 0.6 { [0.1, 0.1, 0.12] } else if y < 0.5 { [0.9, 0.2, 0.1] } else { [0.1, 0.4, 0.9] })));
        assert!(dress.base.l < 0.3 && dress.star.c > 0.1 && dress.c == 0.12 && (dress.h2 - dress.h).abs() > 26.0, "{dress:?}");
        let gray = choose(&sort_out(&picture(36, |x, _| [x; 3])));
        assert!(gray.c <= 0.012 && gray.star == gray.base && gray.side == gray.base);
    }

    #[test]
    fn one_plain_color_stays_one_color() {
        assert_eq!(sort_out(&picture(36, |_, _| [0.0; 3])).len(), 1);
    }

    #[test]
    fn carving_lifts_the_subject_and_leaves_the_ground_flat() {
        let inside = |x: f64, y: f64| (x - 0.5).hypot(y - 0.5) < 0.2;
        let sharp = picture(64, |x, y| if inside(x, y) { [1.0, 0.9, 0.2] } else { [0.1, 0.1, 0.2] });
        let deep = chisel(&sharp, &picture(64, |_, _| [0.2, 0.2, 0.2]), lab(&[25, 25, 51, 255]));
        assert_eq!(deep.len(), 64 * 64);
        assert!(deep[32 * 64 + 32] > 0.9 && deep[0] < 0.01);
    }

    #[test]
    fn a_blank_picture_carves_nothing() {
        let blank = picture(16, |_, _| [0.5; 3]);
        assert!(chisel(&blank, &blank, lab(&blank)).iter().all(|&v| v == 0.0));
    }
}
