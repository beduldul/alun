use base64::{Engine, engine::general_purpose::STANDARD};
use rand::Rng;
use std::f64::consts::PI;
use tauri::ipc::Response;

const GLADE: [usize; 2] = [756, 924];
const SWELLS: [[[f64; 3]; 5]; 2] = [
    [[0.32, 1.0, 0.0], [-0.55, 0.64, 1.3], [0.85, 1.45, 4.1], [-1.2, 0.83, 2.2], [0.2, 1.9, 0.6]],
    [[-0.4, 1.12, 2.7], [0.62, 0.58, 5.1], [-0.9, 1.31, 0.4], [1.1, 0.77, 3.6], [-0.24, 2.1, 1.9]],
];
const SEAS: [[f64; 4]; 11] = [
    [-0.3, -0.5, 0.27, 0.8],
    [0.24, -0.46, 0.16, 0.9],
    [0.42, -0.16, 0.2, 1.0],
    [0.77, -0.31, 0.09, 1.0],
    [0.66, 0.08, 0.14, 0.8],
    [0.5, 0.28, 0.09, 0.8],
    [-0.22, 0.34, 0.2, 0.7],
    [-0.58, 0.4, 0.11, 0.9],
    [-0.64, -0.08, 0.27, 0.75],
    [-0.05, -0.78, 0.13, 0.35],
    [-0.3, 0.02, 0.15, 0.5],
];

fn unit(v: f64) -> f64 {
    v.clamp(0.0, 1.0)
}

fn soft(v: f64) -> f64 {
    v * v * (3.0 - 2.0 * v)
}

fn level(v: f64) -> u8 {
    (255.0 * v).round_ties_even() as u8
}

pub fn ripples(swells: &[[f64; 3]; 5]) -> Vec<u8> {
    let [w, h] = GLADE;
    let half = w as f64 / 2.0;
    let mut alpha = Vec::with_capacity(w * h);
    for y in 0..h {
        let t = y as f64 / h as f64;
        let tall = PI * 2.0 * 660.0 / 15.0 * (1.0 + 15.0 * t / 4.5).ln();
        let broad = PI * 2.0 / (62.0 + 182.0 * t);
        let wide = 38.0 + 224.0 * t.powf(0.75);
        let ends = (y as f64 / 36.0).min(1.0) * ((1.0 - t) * 1.7).min(1.0);
        alpha.extend((0..w).map(|x| {
            let from = x as f64 - half;
            let (at, away) = (from * broad, from / wide);
            let room = 0.7 - away * away * 1.15 - t * 0.3;
            if room <= -(swells.len() as f64) / 2.3 {
                return 0;
            }
            let n: f64 = swells.iter().map(|[a, b, c]| (a * at + b * tall + c + 0.9 * (at * 0.45 + tall * 0.21 + c * 2.0).sin()).sin()).sum();
            level(soft(unit((n / 2.3 + room) / 0.42)) * ends)
        }));
    }
    alpha
}

pub fn face(size: usize, away: f64, lean: f64) -> Vec<u8> {
    let (sx, sz) = (away.to_radians().sin(), -away.to_radians().cos());
    let (st, ct) = lean.to_radians().sin_cos();
    let px = 2.0 / size as f64;
    (0..size * size).map(|o| {
        let (x, y) = (((o % size) as f64 + 0.5) * px - 1.0, ((o / size) as f64 + 0.5) * px - 1.0);
        let r = x.hypot(y);
        if r > 1.0 {
            return 0;
        }
        let (u, v, z) = (x * ct + y * st, y * ct - x * st, (1.0 - r * r).sqrt());
        let k = unit((u * sx + z * sz + 0.04) / 0.38);
        let uu = u + 0.045 * (v * 9.0 + 1.0).sin() + 0.02 * (v * 23.0 + u * 11.0).sin();
        let vv = v + 0.045 * (u * 8.0 + 2.0).sin() + 0.02 * (u * 21.0 - v * 13.0).sin();
        let clean: f64 = SEAS.iter().map(|[cx, cy, w, h]| {
            let q = (uu - cx).hypot(vv - cy) / w;
            if q < 1.6 { 1.0 - h * 0.8 * soft(unit((1.5 - q) / 1.05)) } else { 1.0 }
        }).product();
        let glow = (u + 0.1).hypot(v - 0.68);
        let ray = (-glow * glow * 90.0).exp() * 0.2;
        let light = soft(k) * (0.74 + 0.26 * z) * (1.0 - (1.0 - clean) * 0.3 + ray);
        level((0.15 + light * 0.85).min(1.0) * ((1.0 - r) / px / 1.4).min(1.0))
    }).collect()
}

fn white(size: [usize; 2], alpha: &[u8]) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut sheet = png::Encoder::new(&mut out, size[0] as u32, size[1] as u32);
    sheet.set_color(png::ColorType::Rgba);
    sheet.set_compression(png::Compression::Fast);
    sheet.set_source_srgb(png::SrgbRenderingIntent::Perceptual);
    let mut page = sheet.write_header().map_err(|e| e.to_string())?;
    page.write_image_data(&alpha.iter().flat_map(|a| [255, 255, 255, *a]).collect::<Vec<u8>>()).map_err(|e| e.to_string())?;
    page.finish().map_err(|e| e.to_string())?;
    Ok(out)
}

pub fn hiss(rate: usize, brown: bool, mut chance: impl FnMut() -> f64) -> Vec<f32> {
    let (long, seam) = (rate * 7, rate / 4);
    let mut out = Vec::with_capacity(long * 2);
    for _ in 0..2 {
        let from = out.len();
        let mut v = 0.0;
        out.extend((0..long).map(|_| {
            let w = chance() * 2.0 - 1.0;
            v = (v + 0.02 * w) / 1.02;
            (if brown { v * 3.5 } else { w * 0.5 }) as f32
        }));
        let side = &mut out[from..];
        for i in 0..seam {
            let k = i as f64 / seam as f64;
            side[i] = (f64::from(side[i]) * k.sqrt() + f64::from(side[long - seam + i]) * (1.0 - k).sqrt()) as f32;
        }
    }
    out
}

#[tauri::command(async)]
pub fn glade(which: usize) -> Result<Response, String> {
    Ok(Response::new(white(GLADE, &ripples(SWELLS.get(which).ok_or("no such light")?))?))
}

#[tauri::command(async)]
pub fn moon(size: usize, away: f64, lean: f64) -> Result<String, String> {
    let size = size.clamp(1, 1024);
    Ok(format!("data:image/png;base64,{}", STANDARD.encode(white([size; 2], &face(size, away, lean))?)))
}

#[tauri::command(async)]
pub fn noise(rate: usize, brown: bool) -> Response {
    let mut dice = rand::rng();
    Response::new(hiss(rate.clamp(8000, 384_000), brown, || dice.random()).iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<u8>>())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(alpha: &[u8], width: usize, x: usize, y: usize) -> u8 {
        alpha[y * width + x]
    }

    #[test]
    fn light_lies_in_a_widening_path() {
        for swells in &SWELLS {
            let a = ripples(swells);
            let lit = |y: usize| (0..GLADE[0]).filter(|x| at(&a, GLADE[0], *x, y) > 0).count();
            assert_eq!(a.len(), GLADE[0] * GLADE[1]);
            assert!(lit(0) == 0 && lit(80) > 0 && lit(560) > lit(80));
            assert!(at(&a, GLADE[0], 0, 300) == 0 && a.iter().any(|v| *v > 240));
        }
    }

    #[test]
    fn the_moon_follows_its_phase() {
        let side = |away: f64| {
            let a = face(64, away, 0.0);
            [16, 48].map(|x| u32::from(at(&a, 64, x, 32)))
        };
        let [[l, r], [ll, rr], full, new] = [side(90.0), side(270.0), side(180.0), side(0.0)];
        assert!(r > l + 100 && ll > rr + 100 && full.iter().all(|v| *v > 120) && new.iter().all(|v| *v < 60));
        assert_eq!(at(&face(64, 180.0, 0.0), 64, 0, 0), 0);
    }

    #[test]
    fn pictures_open_again_unchanged() {
        let alpha = face(48, 130.0, 24.0);
        let picture = white([48; 2], &alpha).unwrap();
        let mut page = png::Decoder::new(std::io::Cursor::new(picture)).read_info().unwrap();
        let mut back = vec![0; page.output_buffer_size().unwrap()];
        page.next_frame(&mut back).unwrap();
        assert!(back.chunks(4).zip(&alpha).all(|(p, a)| p == [255, 255, 255, *a]));
        assert!(moon(48, 130.0, 24.0).unwrap().starts_with("data:image/png;base64,iVBOR"));
        assert!(glade(2).is_err());
    }

    #[test]
    fn noise_loops_without_a_seam() {
        let mut n = 0.0;
        let quiet = hiss(800, false, || { n = (n + 0.618_034) % 1.0; n });
        assert_eq!(quiet.len(), 800 * 14);
        assert!(quiet.iter().all(|v| v.abs() <= 0.75) && quiet[0] == quiet[800 * 7 - 200]);
        assert!(hiss(800, true, || 0.5).iter().all(|v| *v == 0.0));
    }
}
