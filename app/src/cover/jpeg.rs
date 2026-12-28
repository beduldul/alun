use std::io::Cursor;
use zune_jpeg::{JpegDecoder, zune_core::{colorspace::ColorSpace, options::DecoderOptions}};

pub fn read(file: &[u8]) -> Result<([usize; 2], Vec<u8>), String> {
    let how = DecoderOptions::default().jpeg_set_out_colorspace(ColorSpace::RGB).set_max_width(super::WIDEST).set_max_height(super::WIDEST);
    let mut jpeg = JpegDecoder::new_with_options(Cursor::new(file), how);
    let dots = jpeg.decode().map_err(|e| format!("{e:?}"))?;
    let (w, h) = jpeg.dimensions().ok_or("no size")?;
    if jpeg.icc_profile().is_some_and(|p| !p.windows(4).any(|l| l == b"sRGB")) {
        return Err("other colors".into());
    }
    Ok(([w, h], dots))
}
