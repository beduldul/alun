#[cfg(target_os = "macos")]
mod apple;
#[cfg(not(target_os = "macos"))]
mod jpeg;

#[cfg(target_os = "macos")]
use apple::read;
#[cfg(not(target_os = "macos"))]
use jpeg::read;

use crate::dye::{self, Dress, Lab};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use std::{
    collections::VecDeque,
    fs,
    path::PathBuf,
    sync::{Arc, Mutex, atomic::{AtomicBool, Ordering::Relaxed}},
    time::Duration,
};
use tauri::{AppHandle, Manager, State, async_runtime::spawn_blocking, ipc::{InvokeBody, Request, Response}};
use tokio::sync::OnceCell;

pub const SMALL: usize = 176;
pub const LARGE: usize = 512;
const SWATCH: usize = 36;
const WIDEST: usize = 4096;
const HEAVY: usize = 8 << 20;
const KNOWN: usize = 3000;
const REST: Duration = Duration::from_secs(20);

pub struct Picture {
    size: [usize; 2],
    dots: Vec<u8>,
}

pub struct Cut {
    pub deep: Vec<f32>,
    ink: Vec<u8>,
}

#[derive(Clone, Copy, PartialEq)]
enum Way {
    Quick,
    Fine,
    Plain,
}

struct Taps {
    from: usize,
    by: Vec<f32>,
}

const EASE: [f64; 9] = [1.0, 0.9375, 0.875, 0.75, 0.5, 0.25, 0.125, 0.0625, 0.0];

fn bend(x: f64) -> f64 {
    let x = x.abs();
    match x {
        ..1.0 => (1.5 * x - 2.5) * x * x + 1.0,
        ..2.0 => ((2.5 - 0.5 * x) * x - 4.0) * x + 2.0,
        _ => 0.0,
    }
}

fn collect(from: usize, by: impl Iterator<Item = (f64, f64)>) -> Taps {
    let last = from - 1;
    let all: Vec<(usize, f64)> = by.map(|(at, v)| ((at.max(0.0) as usize).min(last), v)).collect();
    let (a, b) = all.iter().fold((last, 0), |(a, b), (i, _)| (a.min(*i), b.max(*i)));
    let sum: f64 = all.iter().map(|t| t.1).sum();
    let mut out = vec![0.0; b - a + 1];
    all.iter().for_each(|(i, v)| out[i - a] += (v / sum) as f32);
    Taps { from: a, by: out }
}

fn reach(from: usize, to: usize, way: Way) -> Vec<Taps> {
    let ratio = from as f64 / to as f64;
    let row = |i: usize| {
        let at = (i as f64 + 0.5) * ratio - 0.5;
        if way != Way::Fine || ratio <= 1.0 {
            let eighth = (at * 8.0 + 0.5).floor();
            let (low, more) = match way {
                Way::Plain => (at.floor(), at - at.floor()),
                _ => ((eighth / 8.0).floor(), 1.0 - EASE[eighth.rem_euclid(8.0) as usize]),
            };
            return collect(from, [(low, 1.0 - more), (low + 1.0, more)].into_iter());
        }
        let ratio = (from as f64 - 1.0) / (to as f64 - 1.0).max(1.0);
        let at = i as f64 * ratio;
        collect(from, ((at - ratio * 2.0).ceil() as i64..=(at + ratio * 2.0).floor() as i64).map(|j| (j as f64, bend((j as f64 - at) / ratio))))
    };
    (0..to).map(row).collect()
}

fn press<T: Copy + Into<f32>>(dots: &[T], kinds: usize, [w, h]: [usize; 2], to: usize, way: Way) -> Vec<f32> {
    let (across, down) = (reach(w, to, way), reach(h, to, way));
    let wide = to * kinds;
    let mut rows = vec![0.0f32; wide * h];
    let used: Vec<bool> = (0..h).map(|y| down.iter().any(|t| (t.from..t.from + t.by.len()).contains(&y))).collect();
    for (y, row) in rows.chunks_exact_mut(wide).enumerate().filter(|(y, _)| used[*y]) {
        let line = &dots[y * w * kinds..][..w * kinds];
        for (out, t) in row.chunks_exact_mut(kinds).zip(&across) {
            for (dot, by) in line[t.from * kinds..].chunks_exact(kinds).zip(&t.by) {
                out.iter_mut().zip(dot).for_each(|(o, d)| *o += (*d).into() * by);
            }
        }
    }
    let mut out = vec![0.0f32; wide * to];
    for (line, t) in out.chunks_exact_mut(wide).zip(&down) {
        for (i, by) in t.by.iter().enumerate() {
            line.iter_mut().zip(&rows[(t.from + i) * wide..]).for_each(|(o, d)| *o += d * by);
        }
    }
    out
}

fn bytes(l: &[f32]) -> Vec<u8> {
    l.iter().map(|v| (v + 0.5).clamp(0.0, 255.0) as u8).collect()
}

fn quick(dots: &[u8], [w, h]: [usize; 2], to: usize) -> Vec<u8> {
    let whole = |from: usize| -> Vec<bool> { reach(from, to, Way::Quick).iter().map(|t| t.by.contains(&1.0)).collect() };
    let (across, down) = (whole(w), whole(h));
    let level = |(i, v): (usize, &f32)| (v + if across[i / 3 % to] != down[i / 3 / to] { 0.5 } else { 0.001 }).clamp(0.0, 255.0) as u8;
    press(dots, 3, [w, h], to, Way::Quick).iter().enumerate().map(level).collect()
}

impl Picture {
    fn read(file: &[u8]) -> Result<Self, String> {
        read(file).and_then(|(size, dots)| Self::new(size, dots))
    }

    fn new(size: [usize; 2], dots: Vec<u8>) -> Result<Self, String> {
        if size[0] * size[1] == 0 || dots.len() != size[0] * size[1] * 3 {
            return Err("no picture".into());
        }
        Ok(Self { size, dots })
    }

    fn dress(&self) -> Dress {
        dye::dress(&quick(&self.dots, self.size, SWATCH))
    }

    fn cut(&self, ground: Lab) -> Cut {
        let ink = quick(&self.dots, self.size, SMALL);
        let tiny = bytes(&press(&ink, 3, [SMALL; 2], 9, Way::Fine));
        let soft = quick(&tiny, [9; 2], SMALL);
        Cut { deep: dye::chisel(&ink, &soft, ground), ink }
    }
}

impl Cut {
    fn plate(&self, large: Option<&Picture>, fine: bool) -> Vec<u8> {
        if !fine {
            return self.ink.chunks_exact(3).zip(&self.deep).flat_map(|(p, d)| [p[0], p[1], p[2], (d * 255.0).round_ties_even() as u8]).collect();
        }
        let color = match large {
            Some(p) => press(&p.dots, 3, p.size, LARGE, Way::Fine),
            None => press(&self.ink, 3, [SMALL; 2], LARGE, Way::Fine),
        };
        let deep = press(&self.deep, 1, [SMALL; 2], LARGE, Way::Fine);
        bytes(&color).chunks_exact(3).zip(&deep).flat_map(|(p, d)| [p[0], p[1], p[2], (d * 255.0).round_ties_even() as u8]).collect()
    }

    fn relief(&self, u: f64, v: f64) -> f64 {
        let (x, y) = (u * (SMALL - 1) as f64, v * (SMALL - 1) as f64);
        let (a, b) = (x as usize, y as usize);
        let (p, q) = (x - a as f64, y - b as f64);
        let at = |i: usize, j: usize| self.deep[j.min(SMALL - 1) * SMALL + i.min(SMALL - 1)] as f64;
        (at(a, b) * (1.0 - p) + at(a + 1, b) * p) * (1.0 - q) + (at(a, b + 1) * (1.0 - p) + at(a + 1, b + 1) * p) * q
    }

    fn etch(&self, size: usize, color: [u8; 3]) -> Vec<u8> {
        const ROWS: usize = 104;
        const NODES: usize = 230;
        let full = size as f64;
        let step = full / ROWS as f64;
        let mut cover = vec![0.0f32; size * size];
        for r in 0..ROWS {
            let v = (r as f64 + 0.5) / ROWS as f64;
            let line: Vec<[f64; 2]> = (0..=NODES)
                .map(|i| {
                    let u = i as f64 / NODES as f64;
                    let wave = (u * 15.0 + v * 9.0).sin() * step * 0.42 + (u * 6.3 - v * 14.0).sin() * step * 0.5;
                    [v * full + wave, step * (0.05 + self.relief(u, v).powf(0.85) * 0.8) / 2.0]
                })
                .collect();
            for x in 0..size {
                let at = (x as f64 + 0.5) / full * NODES as f64;
                let (i, part) = (at as usize, at.fract());
                let [mid, half] = [0, 1].map(|k| line[i][k] + (line[i + 1][k] - line[i][k]) * part);
                let (top, low) = ((mid - half).max(0.0), (mid + half).min(full));
                for y in top as usize..(low.ceil().max(0.0) as usize).min(size) {
                    let inside = low.min(y as f64 + 1.0) - top.max(y as f64);
                    cover[y * size + x] += inside.max(0.0) as f32;
                }
            }
        }
        let ink = press(&self.ink, 3, [SMALL; 2], size, Way::Plain);
        let mut out = vec![0u8; size * size * 4];
        for (i, (dot, on)) in out.chunks_exact_mut(4).zip(&cover).enumerate() {
            if *on <= 0.0 {
                continue;
            }
            let far = ((i % size) as f64 + 0.5 - full * 0.5).hypot((i / size) as f64 + 0.5 - full * 0.46) / full;
            let k = ((far - 0.16) / 0.36).clamp(0.0, 1.0);
            let fade = if k < 0.55 { 1.0 - k / 0.55 * (68.0 / 255.0) } else { (1.0 - k) / 0.45 * (187.0 / 255.0) };
            let alpha = (on.min(1.0) as f64 * fade * 255.0).round() as u8;
            if alpha > 0 {
                let [r, g, b] = [0, 1, 2].map(|k| ((color[k] as f32 + ink[i * 3 + k]) / 2.0).round() as u8);
                dot.copy_from_slice(&[r, g, b, alpha]);
            }
        }
        out
    }
}

type Shelf<T> = Mutex<VecDeque<(String, Arc<OnceCell<Arc<T>>>)>>;

fn place<T>(shelf: &Shelf<T>, key: &str, room: usize) -> Arc<OnceCell<Arc<T>>> {
    let mut shelf = shelf.lock().unwrap();
    let one = shelf.iter().position(|(k, _)| k == key).and_then(|i| shelf.remove(i)).unwrap_or_else(|| (key.into(), Arc::default()));
    let cell = one.1.clone();
    shelf.push_back(one);
    while shelf.len() > room {
        shelf.pop_front();
    }
    cell
}

#[derive(Default, Serialize, Deserialize)]
struct Known {
    v: u32,
    seen: IndexMap<String, Dress>,
}

const RULES: u32 = 1;

struct Inner {
    http: reqwest::Client,
    pictures: Shelf<Picture>,
    cuts: Shelf<Cut>,
    known: Mutex<Known>,
    fresh: AtomicBool,
    file: PathBuf,
}

#[derive(Clone)]
pub struct Covers(Arc<Inner>);

#[derive(Clone, Deserialize)]
pub struct Look {
    src: String,
    hd: Option<String>,
    ground: Lab,
}

fn welcome(url: &str) -> bool {
    url.starts_with("https://") || cfg!(debug_assertions) && url.starts_with("http://127.0.0.1:")
}

async fn work<T: Send + 'static>(job: impl FnOnce() -> T + Send + 'static) -> Result<T, String> {
    spawn_blocking(job).await.map_err(|e| e.to_string())
}

impl Covers {
    pub fn new(file: PathBuf) -> Self {
        let known = fs::read(&file).ok().and_then(|l| serde_json::from_slice::<Known>(&l).ok()).filter(|k| k.v == RULES).unwrap_or(Known { v: RULES, ..Default::default() });
        let http = reqwest::Client::builder().connect_timeout(Duration::from_secs(8)).timeout(Duration::from_secs(20)).pool_idle_timeout(Duration::from_secs(90)).build().expect("HTTP client");
        Self(Arc::new(Inner { http, pictures: Mutex::default(), cuts: Mutex::default(), known: Mutex::new(known), fresh: AtomicBool::new(false), file }))
    }

    async fn fetch(&self, url: &str) -> Result<Picture, String> {
        if !welcome(url) {
            return Err("not a web picture".into());
        }
        let mut reply = self.0.http.get(url).send().await.and_then(|r| r.error_for_status()).map_err(|e| e.without_url().to_string())?;
        let mut file = Vec::with_capacity(reply.content_length().unwrap_or(0).min(HEAVY as u64) as usize);
        while let Some(part) = reply.chunk().await.map_err(|e| e.without_url().to_string())? {
            file.extend_from_slice(&part);
            if file.len() > HEAVY {
                return Err("too large".into());
            }
        }
        work(move || Picture::read(&file)).await?
    }

    async fn picture(&self, url: &str) -> Result<Arc<Picture>, String> {
        place(&self.0.pictures, url, 4).get_or_try_init(|| async { self.fetch(url).await.map(Arc::new) }).await.cloned()
    }

    pub async fn cut(&self, look: &Look) -> Result<Arc<Cut>, String> {
        let (key, ground) = (format!("{:?} {}", look.ground, look.src), look.ground);
        let make = || async {
            let picture = self.picture(&look.src).await?;
            work(move || Arc::new(picture.cut(ground))).await
        };
        place(&self.0.cuts, &key, 6).get_or_try_init(make).await.cloned()
    }

    pub async fn plate(&self, look: &Look, fine: bool) -> Result<(usize, Vec<u8>), String> {
        let large = async {
            match look.hd.as_deref().filter(|_| fine) {
                Some(hd) => self.picture(hd).await.map(Some),
                None => Ok(None),
            }
        };
        let (cut, large) = tokio::join!(self.cut(look), large);
        let (cut, large) = (cut?, large?);
        let dots = work(move || cut.plate(large.as_deref(), fine)).await?;
        Ok((if fine { LARGE } else { SMALL }, dots))
    }

    async fn dress(&self, url: &str) -> Result<Dress, String> {
        if let Some(d) = self.0.known.lock().unwrap().seen.get(url) {
            return Ok(d.clone());
        }
        let ready = self.0.pictures.lock().unwrap().iter().find(|(k, _)| k == url).and_then(|(_, c)| c.get().cloned());
        let picture = match ready {
            Some(p) => p,
            None => Arc::new(self.fetch(url).await?),
        };
        let dress = work(move || picture.dress()).await?;
        self.0.known.lock().unwrap().seen.insert(url.into(), dress.clone());
        if !self.0.fresh.swap(true, Relaxed) {
            let me = self.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(REST).await;
                let _ = work(move || me.write()).await;
            });
        }
        Ok(dress)
    }

    pub fn write(&self) {
        if !self.0.fresh.swap(false, Relaxed) {
            return;
        }
        let text = {
            let mut known = self.0.known.lock().unwrap();
            let extra = known.seen.len().saturating_sub(KNOWN);
            known.seen.drain(..extra);
            serde_json::to_vec(&*known)
        };
        let fresh = self.0.file.with_extension("new");
        let keep = |text: Vec<u8>| -> std::io::Result<()> {
            fs::create_dir_all(self.0.file.parent().unwrap_or(&self.0.file))?;
            fs::write(&fresh, text)?;
            fs::rename(&fresh, &self.0.file)
        };
        let _ = text.map(keep);
    }

    fn lend(&self, url: &str, picture: Picture) {
        let cell = place(&self.0.pictures, url, 4);
        let _ = cell.set(Arc::new(picture));
    }
}

fn png(size: usize, dots: &[u8]) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    let mut sheet = png::Encoder::new(&mut out, size as u32, size as u32);
    sheet.set_color(png::ColorType::Rgba);
    sheet.set_compression(png::Compression::Fast);
    sheet.set_source_srgb(png::SrgbRenderingIntent::Perceptual);
    let mut page = sheet.write_header().map_err(|e| e.to_string())?;
    page.write_image_data(dots).map_err(|e| e.to_string())?;
    page.finish().map_err(|e| e.to_string())?;
    Ok(out)
}

#[tauri::command]
pub async fn cover_dress(srcs: Vec<String>, covers: State<'_, Covers>) -> Result<Vec<Option<Dress>>, ()> {
    Ok(futures_util::future::join_all(srcs.iter().map(|s| covers.dress(s))).await.into_iter().map(Result::ok).collect())
}

#[tauri::command]
pub async fn cover_ready(look: Look, fine: bool, covers: State<'_, Covers>) -> Result<(), String> {
    let large = async {
        if let Some(hd) = look.hd.as_deref().filter(|_| fine) {
            let _ = covers.picture(hd).await;
        }
    };
    tokio::join!(covers.cut(&look), large).0.map(drop)
}

#[tauri::command]
pub async fn cover_deep(look: Look, covers: State<'_, Covers>) -> Result<Response, String> {
    let cut = covers.cut(&look).await?;
    Ok(Response::new(cut.deep.iter().flat_map(|v| v.to_le_bytes()).collect::<Vec<u8>>()))
}

#[tauri::command]
pub async fn cover_plate(look: Look, fine: bool, covers: State<'_, Covers>) -> Result<Response, String> {
    covers.plate(&look, fine).await.map(|(_, dots)| Response::new(dots))
}

#[tauri::command]
pub async fn cover_etch(look: Look, size: usize, color: [u8; 3], covers: State<'_, Covers>) -> Result<Response, String> {
    let (cut, size) = (covers.cut(&look).await?, size.clamp(64, 2048));
    work(move || png(size, &cut.etch(size, color))).await?.map(Response::new)
}

#[tauri::command]
pub fn cover_lend(app: AppHandle, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(dots) = request.body() else { return Err("no picture".into()) };
    let read = |n: &str| request.headers().get(n).and_then(|v| v.to_str().ok()).unwrap_or_default();
    let [w, h] = ["w", "h"].map(|n| read(n).parse().unwrap_or(0));
    let url = url::form_urlencoded::parse(format!("s={}", read("src")).as_bytes()).next().map(|(_, v)| v.into_owned()).unwrap_or_default();
    let picture = Picture::new([w, h], dots.chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect())?;
    app.state::<Covers>().lend(&url, picture);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use wiremock::{Mock, MockServer, ResponseTemplate, matchers::path};

    fn picture(n: usize, paint: impl Fn(f64, f64) -> [f64; 3]) -> Picture {
        let dots = (0..n * n).flat_map(|i| paint((i % n) as f64 / n as f64, (i / n) as f64 / n as f64).map(|v| (v * 255.0) as u8)).collect();
        Picture::new([n, n], dots).unwrap()
    }

    fn sun() -> Picture {
        picture(300, |x, y| if (x - 0.5).hypot(y - 0.5) < 0.2 { [1.0, 0.9, 0.2] } else { [0.1, 0.1, 0.2] })
    }

    const NIGHT: Lab = [0.23, 0.005, -0.045];

    #[test]
    fn a_plain_picture_stays_plain_at_every_size() {
        let p = picture(300, |_, _| [0.5, 0.2, 0.8]);
        for to in [36, 176, 512, 9] {
            assert!(bytes(&press(&p.dots, 3, p.size, to, Way::Fine)).chunks_exact(3).all(|c| c == [127, 51, 204]));
            assert!(quick(&p.dots, p.size, to).chunks_exact(3).all(|c| c == [127, 51, 204]));
        }
    }

    #[test]
    fn a_tall_picture_is_pressed_to_a_square() {
        let dots = (0..20 * 40).flat_map(|i| [if i / 20 < 20 { 0u8 } else { 255 }; 3]).collect();
        let p = Picture::new([20, 40], dots).unwrap();
        let l = press(&p.dots, 3, p.size, 10, Way::Fine);
        assert_eq!(l.len(), 300);
        assert!(l[0] < 1.0 && l[299] > 254.0);
    }

    #[test]
    fn a_carving_lifts_the_subject() {
        let cut = sun().cut(NIGHT);
        assert!(cut.deep[88 * SMALL + 88] > 0.2 && cut.deep[0] < 0.01);
        assert_eq!(cut.plate(None, false).len(), SMALL * SMALL * 4);
        let fine = cut.plate(Some(&sun()), true);
        assert_eq!(fine.len(), LARGE * LARGE * 4);
        assert_eq!(&fine[(256 * LARGE + 256) * 4..][..3], &[255, 229, 51]);
        assert!(fine[3] < 3);
    }

    #[test]
    fn an_engraving_has_lines_that_fade_at_the_edge() {
        let art = sun().cut(NIGHT).etch(400, [200, 100, 50]);
        let at = |x: usize, y: usize| art[(y * 400 + x) * 4 + 3];
        assert_eq!(art.len(), 400 * 400 * 4);
        assert!((0..400).all(|i| at(i, 399) == 0) && at(0, 0) == 0 && at(399, 0) == 0);
        let middle: Vec<u8> = (150..220).map(|y| at(200, y)).collect();
        assert!(middle.iter().max() > middle.iter().min());
        assert!(png(400, &art).unwrap().starts_with(b"\x89PNG"));
    }

    #[test]
    fn every_kind_of_photo_is_read() {
        let files: [(&[u8], [i32; 3], [i32; 3]); 3] = [
            (include_bytes!("../../tests/sun.jpg"), [250, 220, 60], [30, 40, 90]),
            (include_bytes!("../../tests/sun-slow.jpg"), [250, 220, 60], [30, 40, 90]),
            (include_bytes!("../../tests/sun-gray.jpg"), [211; 3], [43; 3]),
        ];
        for (file, middle, corner) in files {
            let p = Picture::read(file).unwrap();
            assert_eq!(p.size, [64, 64]);
            let near = |x: usize, y: usize, want: [i32; 3]| p.dots[(y * 64 + x) * 3..][..3].iter().zip(want).all(|(a, b)| (*a as i32 - b).abs() < 14);
            assert!(near(32, 32, middle) && near(2, 2, corner) && near(61, 61, corner), "{:?} {:?}", &p.dots[..3], &p.dots[(32 * 64 + 32) * 3..][..3]);
        }
    }

    #[test]
    fn broken_files_are_refused() {
        assert!(Picture::read(b"").is_err());
        assert!(Picture::read(b"<html>not a picture</html>").is_err());
        assert!(Picture::read(&[0xff, 0xd8, 0xff, 0xe0, 0, 16]).is_err());
        assert!(Picture::new([4, 4], vec![0; 5]).is_err());
    }

    #[tokio::test]
    async fn only_web_pictures_are_fetched_and_a_lent_one_is_used() {
        let dir = tempfile::tempdir().unwrap();
        let covers = Covers::new(dir.path().join("covers.json"));
        assert!(covers.dress("file:///etc/passwd").await.is_err());
        assert!(covers.dress("data:image/png;base64,AA").await.is_err());
        covers.lend("data:sun", sun());
        assert!(covers.dress("data:sun").await.is_ok());
        let look = Look { src: "data:sun".into(), hd: None, ground: NIGHT };
        assert_eq!(covers.plate(&look, true).await.unwrap().0, LARGE);
    }

    #[tokio::test]
    async fn known_colors_are_kept_for_next_time() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("deep/covers.json");
        let covers = Covers::new(file.clone());
        covers.lend("a", sun());
        let first = covers.dress("a").await.unwrap();
        covers.write();
        let again = Covers::new(file.clone());
        let same = |d: &Dress| serde_json::to_value(d).unwrap()["h"].as_f64().unwrap();
        assert!((same(&again.dress("a").await.unwrap()) - same(&first)).abs() < 1e-9);
        fs::write(&file, "{broken").unwrap();
        assert!(Covers::new(file).dress("a").await.is_err());
    }

    #[tokio::test]
    async fn a_failed_picture_is_tried_again() {
        let net = MockServer::start().await;
        Mock::given(path("/a")).respond_with(ResponseTemplate::new(500)).expect(2).mount(&net).await;
        let dir = tempfile::tempdir().unwrap();
        let covers = Covers::new(dir.path().join("covers.json"));
        let url = format!("{}/a", net.uri());
        assert!(covers.picture(&url).await.is_err());
        assert!(covers.picture(&url).await.is_err());
    }

    #[test]
    fn the_shelf_keeps_the_latest() {
        let shelf: Shelf<u8> = Mutex::default();
        for k in ["a", "b", "c", "a", "d"] {
            place(&shelf, k, 3);
        }
        assert_eq!(shelf.lock().unwrap().iter().map(|(k, _)| k.as_str()).collect::<Vec<_>>(), ["c", "a", "d"]);
    }
}
