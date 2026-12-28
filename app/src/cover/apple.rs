use crate::loom::{CGColorSpaceCreateWithName, kCGColorSpaceSRGB};
use std::{ffi::c_void, ptr::null};

type Ref = *const c_void;

#[repr(C)]
struct Frame([f64; 4]);

#[link(name = "ImageIO", kind = "framework")]
unsafe extern "C" {
    fn CGImageSourceCreateWithData(data: Ref, how: Ref) -> Ref;
    fn CGImageSourceCreateImageAtIndex(source: Ref, at: usize, how: Ref) -> Ref;
}

#[link(name = "CoreFoundation", kind = "framework")]
unsafe extern "C" {
    fn CFDataCreate(own: Ref, bytes: *const u8, long: isize) -> Ref;
    fn CFRelease(it: Ref);
}

#[link(name = "CoreGraphics", kind = "framework")]
unsafe extern "C" {
    fn CGImageGetWidth(image: Ref) -> usize;
    fn CGImageGetHeight(image: Ref) -> usize;
    fn CGBitmapContextCreate(dots: *mut u8, w: usize, h: usize, bits: usize, row: usize, space: Ref, kind: u32) -> Ref;
    fn CGContextDrawImage(page: Ref, at: Frame, image: Ref);
}

struct Held(Ref);

impl Held {
    fn new(it: Ref) -> Result<Self, String> {
        if it.is_null() { Err("no picture".into()) } else { Ok(Self(it)) }
    }
}

impl Drop for Held {
    fn drop(&mut self) {
        unsafe { CFRelease(self.0) };
    }
}

const OPAQUE: u32 = 5;

pub fn read(file: &[u8]) -> Result<([usize; 2], Vec<u8>), String> {
    unsafe {
        let data = Held::new(CFDataCreate(null(), file.as_ptr(), file.len() as isize))?;
        let source = Held::new(CGImageSourceCreateWithData(data.0, null()))?;
        let image = Held::new(CGImageSourceCreateImageAtIndex(source.0, 0, null()))?;
        let [w, h] = [CGImageGetWidth(image.0), CGImageGetHeight(image.0)];
        if w == 0 || h == 0 || w > super::WIDEST || h > super::WIDEST {
            return Err("odd size".into());
        }
        let space = Held::new(CGColorSpaceCreateWithName(kCGColorSpaceSRGB) as Ref)?;
        let mut dots = vec![0u8; w * h * 4];
        let page = Held::new(CGBitmapContextCreate(dots.as_mut_ptr(), w, h, 8, w * 4, space.0, OPAQUE))?;
        CGContextDrawImage(page.0, Frame([0.0, 0.0, w as f64, h as f64]), image.0);
        drop(page);
        Ok(([w, h], dots.chunks_exact(4).flat_map(|p| [p[0], p[1], p[2]]).collect()))
    }
}
