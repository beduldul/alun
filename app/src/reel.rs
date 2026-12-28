use serde::Deserialize;
use tauri::ipc::{InvokeBody, Request, Response};

#[derive(Debug, Deserialize)]
struct Frame(usize, f64, bool);

#[derive(Debug, Deserialize)]
struct Film {
    size: [u16; 2],
    fps: u32,
    config: usize,
    frames: Vec<Frame>,
}

#[derive(Default)]
struct Page(Vec<u8>);

impl Page {
    fn put(mut self, bytes: &[u8]) -> Self {
        self.0.extend_from_slice(bytes);
        self
    }

    fn all(self, numbers: impl IntoIterator<Item = u32>) -> Self {
        numbers.into_iter().fold(self, |page, n| page.put(&n.to_be_bytes()))
    }

    fn halves<const N: usize>(self, numbers: [u16; N]) -> Self {
        numbers.into_iter().fold(self, |page, n| page.put(&n.to_be_bytes()))
    }

    fn blank(self, many: usize) -> Self {
        self.put(&vec![0; many])
    }

    fn atom(self, kind: &str, inside: Page) -> Self {
        self.all([inside.0.len() as u32 + 8]).put(kind.as_bytes()).put(&inside.0)
    }
}

const EACH: u32 = 256;
const FLAT: [u32; 9] = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x4000_0000];

fn page() -> Page {
    Page::default()
}

fn runs(list: &[u32]) -> Vec<[u32; 2]> {
    list.chunk_by(|a, b| a == b).map(|l| [l.len() as u32, l[0]]).collect()
}

fn head(film: &Film, config: &[u8], at: u32) -> Page {
    let (scale, many) = (film.fps * EACH, film.frames.len() as u32);
    let long = many * EACH;
    let late: Vec<i64> = film.frames.iter().enumerate().map(|(i, f)| (f.1 * f64::from(scale) / 1e6 + 0.5).floor() as i64 - i as i64 * i64::from(EACH)).collect();
    let shift = -late.iter().copied().min().unwrap_or(0).min(0);
    let order: Vec<u32> = late.iter().map(|v| (v + shift) as u32).collect();
    let keys: Vec<u32> = film.frames.iter().zip(1..).filter(|(f, _)| f.2).map(|(_, i)| i).collect();
    let [w, h] = film.size;

    let color = page().put(b"nclx").halves([1, 1, 1]).put(&[0]);
    let picture = page().blank(6).halves([1]).blank(16).halves([w, h]).all([0x48_0000, 0x48_0000, 0]).halves([1]).blank(32).halves([24, 65535]).atom("avcC", page().put(config)).atom("colr", color);
    let mut table = page().atom("stsd", page().all([0, 1]).atom("avc1", picture)).atom("stts", page().all([0, 1, many, EACH]));
    if order.iter().any(|v| *v != 0) {
        let runs = runs(&order);
        table = table.atom("ctts", page().all([0, runs.len() as u32]).all(runs.into_iter().flatten()));
    }
    table = table
        .atom("stss", page().all([0, keys.len() as u32]).all(keys))
        .atom("stsc", page().all([0, 1, 1, many, 1]))
        .atom("stsz", page().all([0, 0, many]).all(film.frames.iter().map(|f| f.0 as u32)))
        .atom("stco", page().all([0, 1, at]));
    let source = page().atom("dref", page().all([0, 1]).atom("url ", page().all([1])));
    let minf = page().atom("vmhd", page().all([1]).blank(8)).atom("dinf", source).atom("stbl", table);
    let mdia = page()
        .atom("mdhd", page().all([0, 0, 0, scale, long]).halves([0x55c4, 0]))
        .atom("hdlr", page().all([0, 0]).put(b"vide").blank(12).put(b"Alun\0"))
        .atom("minf", minf);
    let trak = page()
        .atom("tkhd", page().all([3, 0, 0, 1, 0, long]).blank(16).all(FLAT).all([u32::from(w) << 16, u32::from(h) << 16]))
        .atom("edts", page().atom("elst", page().all([0, 1, long, shift as u32, 0x10000])))
        .atom("mdia", mdia);
    let mvhd = page().all([0, 0, 0, scale, long, 0x10000]).halves([0x100]).blank(10).all(FLAT).blank(24).all([2]);
    page().atom("moov", page().atom("mvhd", mvhd).atom("trak", trak))
}

fn pack(film: &Film, config: &[u8], data: &[u8]) -> Vec<u8> {
    let start = page().atom("ftyp", page().put(b"isom").all([512]).put(b"isomiso2avc1mp41"));
    let at = (start.0.len() + head(film, config, 0).0.len() + 8) as u32;
    let mut out = start.put(&head(film, config, at).0).all([data.len() as u32 + 8]).put(b"mdat").0;
    out.extend_from_slice(data);
    out
}

pub fn bind(bytes: &[u8]) -> Option<Vec<u8>> {
    let (long, rest) = bytes.split_first_chunk::<4>()?;
    let (about, rest) = rest.split_at_checked(u32::from_le_bytes(*long) as usize)?;
    let film: Film = serde_json::from_slice(about).ok()?;
    let (config, data) = rest.split_at_checked(film.config)?;
    (film.fps > 0 && !film.frames.is_empty() && film.frames.iter().map(|f| f.0).sum::<usize>() == data.len()).then(|| pack(&film, config, data))
}

#[tauri::command(async)]
pub fn film(request: Request<'_>) -> Result<Response, String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("No film".into()) };
    bind(bytes).map(Response::new).ok_or_else(|| "No film".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn reel(about: &str, rest: &[u8]) -> Vec<u8> {
        [&(about.len() as u32).to_le_bytes()[..], about.as_bytes(), rest].concat()
    }

    fn find<'a>(film: &'a [u8], kind: &str) -> &'a [u8] {
        let at = film.windows(4).position(|w| w == kind.as_bytes()).unwrap();
        let long = u32::from_be_bytes(film[at - 4..at].try_into().unwrap()) as usize;
        &film[at + 4..at - 4 + long]
    }

    #[test]
    fn frames_become_a_film() {
        let film = bind(&reel(r#"{"size":[1080,1920],"fps":60,"config":3,"frames":[[2,0,true],[1,16667,false],[4,33333,false]]}"#, b"cfgAABCCCC")).unwrap();
        assert_eq!(&film[4..12], b"ftypisom");
        assert_eq!((find(&film, "mdat"), find(&film, "avcC")), (&b"AABCCCC"[..], &b"cfg"[..]));
        let at = u32::from_be_bytes(find(&film, "stco")[8..12].try_into().unwrap()) as usize;
        assert_eq!(&film[at..], b"AABCCCC");
        assert_eq!(find(&film, "stss"), [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1]);
        assert!(!film.windows(4).any(|w| w == b"ctts"));
    }

    #[test]
    fn frames_out_of_order_keep_their_times() {
        let film = bind(&reel(r#"{"size":[64,64],"fps":60,"config":0,"frames":[[1,0,true],[1,50000,false],[1,16667,false],[1,33333,false]]}"#, b"abcd")).unwrap();
        assert_eq!(find(&film, "ctts")[4..], [3u32, 1, 256, 1, 768, 2, 0].map(u32::to_be_bytes).concat());
    }

    #[test]
    fn a_broken_reel_is_refused() {
        for (about, rest) in [("{}", &b""[..]), (r#"{"size":[1,1],"fps":60,"config":0,"frames":[[9,0,true]]}"#, b"abc"), (r#"{"size":[1,1],"fps":60,"config":0,"frames":[]}"#, b"")] {
            assert!(bind(&reel(about, rest)).is_none());
        }
        assert!(bind(&[1, 2]).is_none() && bind(&[255; 9]).is_none());
    }
}
