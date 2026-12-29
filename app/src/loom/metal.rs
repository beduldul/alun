use super::load::Load;
use objc2::{
    encode::{Encode, Encoding},
    msg_send,
    rc::Retained,
    runtime::{AnyObject, Bool},
};
use objc2_foundation::{NSSize, NSString};
use serde::Deserialize;
use std::{
    collections::HashMap,
    ffi::c_void,
    ptr::{null, null_mut},
};

type Obj = Retained<AnyObject>;

#[repr(C)]
#[derive(Clone, Copy)]
struct Window {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    near: f64,
    far: f64,
}

unsafe impl Encode for Window {
    const ENCODING: Encoding = Encoding::Struct("?", &[f64::ENCODING; 6]);
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Clear([f64; 4]);

unsafe impl Encode for Clear {
    const ENCODING: Encoding = Encoding::Struct("?", &[f64::ENCODING; 4]);
}

#[repr(C)]
#[derive(Clone, Copy)]
struct Region([usize; 6]);

const CORNER: Encoding = Encoding::Struct("?", &[usize::ENCODING; 3]);

unsafe impl Encode for Region {
    const ENCODING: Encoding = Encoding::Struct("?", &[CORNER, CORNER]);
}

#[link(name = "Metal", kind = "framework")]
unsafe extern "C" {
    fn MTLCreateSystemDefaultDevice() -> *mut AnyObject;
}

#[link(name = "QuartzCore", kind = "framework")]
unsafe extern "C" {}

#[link(name = "CoreGraphics", kind = "framework")]
unsafe extern "C" {
    pub(crate) static kCGColorSpaceSRGB: *const c_void;
    pub(crate) fn CGColorSpaceCreateWithName(name: *const c_void) -> *mut Space;
    fn CGColorSpaceRelease(space: *mut Space);
}

#[repr(C)]
pub(crate) struct Space([u8; 0]);

unsafe impl objc2::encode::RefEncode for Space {
    const ENCODING_REF: Encoding = Encoding::Pointer(&Encoding::Struct("CGColorSpace", &[]));
}

#[derive(Deserialize)]
pub struct Recipe {
    progs: Vec<Prog>,
    net: Option<Vec<u16>>,
    start: Vec<Pass>,
}

#[derive(Deserialize)]
struct Prog {
    look: String,
    bend: String,
}

#[derive(Deserialize)]
pub struct Scene {
    pub w: usize,
    pub h: usize,
    pub whole: [f64; 2],
    texs: Vec<Sheet>,
    mark: Vec<Pass>,
    woven: Vec<Pass>,
    bare: Vec<Pass>,
}

#[derive(Deserialize)]
struct Sheet {
    id: i32,
    w: usize,
    h: usize,
    kind: String,
    how: usize,
    wrap: usize,
}

#[derive(Deserialize)]
struct Pass {
    p: usize,
    to: i32,
    w: usize,
    h: usize,
    tex: Vec<i32>,
    bent: Vec<i32>,
    nums: Vec<f32>,
    n: usize,
    inst: usize,
    #[serde(default)]
    clear: bool,
    #[serde(default)]
    add: bool,
    #[serde(default)]
    strip: bool,
    #[serde(default)]
    net: bool,
    #[serde(default)]
    soft: bool,
    depth: Option<[f64; 2]>,
}

struct Plane {
    tex: Obj,
    format: usize,
    how: usize,
}

struct Shapes {
    bend: Obj,
    look: Obj,
}

const SCREEN: usize = 80;
const DEPTH: usize = 252;
const FINE: usize = 4;

pub struct Brush {
    device: Obj,
    queue: Obj,
    pub layer: Obj,
    shapes: Vec<Shapes>,
    pipes: HashMap<(usize, usize, bool, bool), Obj>,
    planes: HashMap<i32, Plane>,
    marks: HashMap<String, Obj>,
    pair: [String; 2],
    samplers: [Obj; 3],
    blank: Obj,
    net: Option<Obj>,
    deep: Obj,
    soft: Option<(usize, usize, usize, Obj, Obj)>,
    start: Vec<Pass>,
    scene: Option<Scene>,
    flying: Vec<Obj>,
    pub load: Load,
}

unsafe impl Send for Brush {}

fn format(kind: &str) -> usize {
    match kind {
        "r16" => 25,
        "r32" => 55,
        "rg16" => 65,
        "rg11b10" => 92,
        "rgba32" => 125,
        _ => 115,
    }
}

fn some(made: Option<Obj>) -> Option<Obj> {
    made
}

unsafe fn fresh(class: &'static std::ffi::CStr) -> Option<Obj> {
    let class = objc2::runtime::AnyClass::get(class)?;
    unsafe { msg_send![class, new] }
}

impl Brush {
    pub fn new(recipe: Recipe) -> Result<Self, String> {
        unsafe {
            let device = Retained::from_raw(MTLCreateSystemDefaultDevice()).ok_or("no graphics device")?;
            let queue: Obj = some(msg_send![&device, newCommandQueue]).ok_or("no queue")?;
            let layer = fresh(c"CAMetalLayer").ok_or("no layer")?;
            let space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
            let _: () = msg_send![&layer, setDevice: &*device];
            let _: () = msg_send![&layer, setPixelFormat: SCREEN];
            let _: () = msg_send![&layer, setFramebufferOnly: Bool::YES];
            let _: () = msg_send![&layer, setOpaque: Bool::YES];
            let _: () = msg_send![&layer, setColorspace: space];
            CGColorSpaceRelease(space);
            let mut shapes = Vec::new();
            for p in &recipe.progs {
                shapes.push(Shapes { bend: Self::compile(&device, &p.bend, "shape")?, look: Self::compile(&device, &p.look, "paint")? });
            }
            let samplers = [Self::sampler(&device, 0, 0)?, Self::sampler(&device, 1, 0)?, Self::sampler(&device, 1, 1)?];
            let blank = Self::plane(&device, 1, 1, 70, 1)?;
            let _: () = msg_send![&blank, replaceRegion: Region([0, 0, 0, 1, 1, 1]), mipmapLevel: 0usize, withBytes: [0u8; 4].as_ptr() as *const c_void, bytesPerRow: 4usize];
            let net = match &recipe.net {
                Some(l) => some(msg_send![&device, newBufferWithBytes: l.as_ptr() as *const c_void, length: l.len() * 2, options: 0usize]),
                None => None,
            };
            let how = fresh(c"MTLDepthStencilDescriptor").ok_or("no depth")?;
            let _: () = msg_send![&how, setDepthCompareFunction: 1usize];
            let _: () = msg_send![&how, setDepthWriteEnabled: Bool::YES];
            let deep: Obj = some(msg_send![&device, newDepthStencilStateWithDescriptor: &*how]).ok_or("no depth")?;
            Ok(Self { device, queue, layer, shapes, pipes: HashMap::new(), planes: HashMap::new(), marks: HashMap::new(), pair: Default::default(), samplers, blank, net, deep, soft: None, start: recipe.start, scene: None, flying: Vec::new(), load: Load::default() })
        }
    }

    unsafe fn compile(device: &AnyObject, source: &str, name: &str) -> Result<Obj, String> {
        unsafe {
            let mut error: *mut AnyObject = null_mut();
            let library: Option<Obj> = msg_send![device, newLibraryWithSource: &*NSString::from_str(source), options: null::<AnyObject>(), error: &mut error];
            let Some(library) = library else {
                let why: Option<Retained<NSString>> = msg_send![error, localizedDescription];
                return Err(why.map(|w| w.to_string()).unwrap_or_default());
            };
            some(msg_send![&library, newFunctionWithName: &*NSString::from_str(name)]).ok_or_else(|| name.into())
        }
    }

    unsafe fn sampler(device: &AnyObject, how: usize, wrap: usize) -> Result<Obj, String> {
        unsafe {
            let d = fresh(c"MTLSamplerDescriptor").ok_or("no sampler")?;
            let _: () = msg_send![&d, setMinFilter: how];
            let _: () = msg_send![&d, setMagFilter: how];
            let _: () = msg_send![&d, setMipFilter: how * 2];
            let _: () = msg_send![&d, setSAddressMode: wrap * 2];
            let _: () = msg_send![&d, setTAddressMode: wrap * 2];
            some(msg_send![device, newSamplerStateWithDescriptor: &*d]).ok_or_else(|| "no sampler".into())
        }
    }

    unsafe fn plane(device: &AnyObject, w: usize, h: usize, format: usize, usage: usize) -> Result<Obj, String> {
        unsafe {
            let d = fresh(c"MTLTextureDescriptor").ok_or("no texture")?;
            let _: () = msg_send![&d, setPixelFormat: format];
            let _: () = msg_send![&d, setWidth: w];
            let _: () = msg_send![&d, setHeight: h];
            let _: () = msg_send![&d, setUsage: usage];
            if usage & 1 == 0 {
                let _: () = msg_send![&d, setTextureType: 4usize];
                let _: () = msg_send![&d, setSampleCount: FINE];
                let _: () = msg_send![&d, setStorageMode: 3usize];
            } else if usage & 4 != 0 {
                let _: () = msg_send![&d, setStorageMode: 2usize];
            } else {
                let levels = w.max(h).ilog2() as usize + 1;
                let _: () = msg_send![&d, setMipmapLevelCount: levels];
            }
            some(msg_send![device, newTextureWithDescriptor: &*d]).ok_or_else(|| "no texture".into())
        }
    }

    pub fn arrange(&mut self, scene: Scene) -> Result<(), String> {
        self.planes.retain(|id, _| scene.texs.iter().any(|t| t.id == *id));
        for t in &scene.texs {
            if !self.planes.contains_key(&t.id) {
                let format = format(&t.kind);
                self.planes.insert(t.id, Plane { tex: unsafe { Self::plane(&self.device, t.w, t.h, format, 5)? }, format, how: t.how + t.how * t.wrap });
            }
        }
        unsafe {
            let _: () = msg_send![&self.layer, setDrawableSize: NSSize::new(scene.w as f64, scene.h as f64)];
            let _: () = msg_send![objc2::class!(CATransaction), flush];
        }
        self.pair = Default::default();
        self.soft = None;
        for p in self.start.iter().chain(&scene.mark).chain(&scene.woven) {
            unsafe { Self::pipe(&self.device, &self.shapes, &mut self.pipes, &self.planes, p)? };
        }
        self.scene = Some(scene);
        Ok(())
    }

    unsafe fn pipe<'a>(device: &AnyObject, shapes: &[Shapes], pipes: &'a mut HashMap<(usize, usize, bool, bool), Obj>, planes: &HashMap<i32, Plane>, p: &Pass) -> Result<&'a Obj, String> {
        let format = planes.get(&p.to).map_or(SCREEN, |t| t.format);
        let key = (p.p, format, p.soft, p.add);
        if !pipes.contains_key(&key) {
            let made: Obj = unsafe {
                let d = fresh(c"MTLRenderPipelineDescriptor").ok_or("no pipeline")?;
                let _: () = msg_send![&d, setVertexFunction: &*shapes[p.p].bend];
                let _: () = msg_send![&d, setFragmentFunction: &*shapes[p.p].look];
                let colors: *mut AnyObject = msg_send![&d, colorAttachments];
                let color: *mut AnyObject = msg_send![colors, objectAtIndexedSubscript: 0usize];
                let _: () = msg_send![color, setPixelFormat: format];
                if p.add {
                    let _: () = msg_send![color, setBlendingEnabled: Bool::YES];
                    let _: () = msg_send![color, setDestinationRGBBlendFactor: 1usize];
                    let _: () = msg_send![color, setDestinationAlphaBlendFactor: 1usize];
                }
                if p.soft {
                    let _: () = msg_send![&d, setRasterSampleCount: FINE];
                    let _: () = msg_send![&d, setDepthAttachmentPixelFormat: DEPTH];
                }
                let mut error: *mut AnyObject = null_mut();
                let made: Option<Obj> = msg_send![device, newRenderPipelineStateWithDescriptor: &*d, error: &mut error];
                made.ok_or_else(|| {
                    let why: Option<Retained<NSString>> = msg_send![error, localizedDescription];
                    why.map(|w| w.to_string()).unwrap_or_default()
                })?
            };
            pipes.insert(key, made);
        }
        Ok(&pipes[&key])
    }

    pub fn stitch(&mut self, key: &str, size: usize, pixels: &[u8]) -> bool {
        if self.marks.contains_key(key) || pixels.len() < size * size * 4 {
            return false;
        }
        unsafe {
            let Ok(tex) = Self::plane(&self.device, size, size, 71, 1) else { return false };
            let _: () = msg_send![&tex, replaceRegion: Region([0, 0, 0, size, size, 1]), mipmapLevel: 0usize, withBytes: pixels.as_ptr() as *const c_void, bytesPerRow: size * 4];
            let cmd: Option<Obj> = msg_send![&self.queue, commandBuffer];
            let Some(cmd) = cmd else { return false };
            let blit: Option<Obj> = msg_send![&cmd, blitCommandEncoder];
            let Some(blit) = blit else { return false };
            let _: () = msg_send![&blit, generateMipmapsForTexture: &*tex];
            let _: () = msg_send![&blit, endEncoding];
            let _: () = msg_send![&cmd, commit];
            self.marks.insert(key.into(), tex);
        }
        true
    }

    pub fn unpick(&mut self, keep: impl Fn(&str) -> bool) -> Vec<String> {
        let mut gone = Vec::new();
        while self.marks.len() > 4 {
            let Some(key) = self.marks.keys().find(|k| !keep(k)).cloned() else { break };
            self.marks.remove(&key);
            gone.push(key);
        }
        gone
    }

    fn softness(&mut self, w: usize, h: usize, format: usize) -> Option<()> {
        if self.soft.as_ref().is_none_or(|s| (s.0, s.1, s.2) != (w, h, format)) {
            let (color, depth) = unsafe { (Self::plane(&self.device, w, h, format, 4).ok()?, Self::plane(&self.device, w, h, DEPTH, 4).ok()?) };
            self.soft = Some((w, h, format, color, depth));
        }
        Some(())
    }

    pub fn draw(&mut self, at: f64, block: &[f32; super::cloth::BLOCK], woven: bool, marks: &[String; 2]) -> bool {
        self.land(at);
        if self.flying.len() > 1 {
            return false;
        }
        let Some(scene) = self.scene.take() else { return false };
        let start = std::mem::take(&mut self.start);
        let done = unsafe { self.paint(&scene, &start, block, woven, marks) }.is_some();
        if !done {
            self.start = start;
            self.pair = Default::default();
        }
        self.scene = Some(scene);
        done
    }

    fn land(&mut self, at: f64) {
        let load = &mut self.load;
        self.flying.retain(|frame| unsafe {
            let status: usize = msg_send![frame, status];
            if status == 4 {
                let (from, to): (f64, f64) = (msg_send![frame, GPUStartTime], msg_send![frame, GPUEndTime]);
                load.add(at, (to - from) * 1000.0);
            }
            status < 4
        });
    }

    unsafe fn paint(&mut self, scene: &Scene, start: &[Pass], block: &[f32; super::cloth::BLOCK], woven: bool, marks: &[String; 2]) -> Option<()> {
        unsafe {
            let cmd: Obj = some(msg_send![&self.queue, commandBuffer])?;
            let have = marks.clone().map(|k| if self.marks.contains_key(&k) { k } else { String::new() });
            let fresh_marks = woven && have != self.pair;
            if fresh_marks {
                self.pair = have.clone();
            }
            let ground = |m: &HashMap<String, Obj>, i: usize| m.get(&have[i]).cloned().unwrap_or_else(|| self.blank.clone());
            let art = [ground(&self.marks, 0), ground(&self.marks, 1)];
            let stitch: &[Pass] = if fresh_marks { &scene.mark } else { &[] };
            let list: Vec<&Pass> = start.iter().chain(stitch).chain(if woven { &scene.woven } else { &scene.bare }).collect();
            let mut at = 0;
            let mut shown = None;
            while at < list.len() {
                let to = list[at].to;
                let upto = at + list[at..].iter().take_while(|p| p.to == to).count();
                let target = match self.planes.get(&to) {
                    Some(p) => (p.tex.clone(), p.format),
                    None => {
                        let drawable: Obj = some(msg_send![&self.layer, nextDrawable])?;
                        let tex: Obj = some(msg_send![&drawable, texture])?;
                        shown = Some(drawable);
                        (tex, SCREEN)
                    }
                };
                self.group(&cmd, &list[at..upto], &target.0, target.1, block, &art)?;
                at = upto;
            }
            let drawable = shown?;
            let _: () = msg_send![&cmd, presentDrawable: &*drawable];
            let _: () = msg_send![&cmd, commit];
            self.flying.push(cmd);
            Some(())
        }
    }

    unsafe fn group(&mut self, cmd: &AnyObject, list: &[&Pass], target: &AnyObject, format: usize, block: &[f32], art: &[Obj; 2]) -> Option<()> {
        unsafe {
            let (first, soft) = (list[0], list[0].soft);
            let way: Obj = some(msg_send![objc2::runtime::AnyClass::get(c"MTLRenderPassDescriptor")?, renderPassDescriptor])?;
            let colors: *mut AnyObject = msg_send![&way, colorAttachments];
            let color: *mut AnyObject = msg_send![colors, objectAtIndexedSubscript: 0usize];
            let _: () = msg_send![color, setLoadAction: if first.clear { 2usize } else { 0 }];
            let _: () = msg_send![color, setClearColor: Clear([0.0, 0.0, 0.0, 1.0])];
            if soft {
                self.softness(first.w, first.h, format)?;
                let (_, _, _, fine, depth) = self.soft.as_ref()?;
                let _: () = msg_send![color, setTexture: &**fine];
                let _: () = msg_send![color, setResolveTexture: target];
                let _: () = msg_send![color, setStoreAction: 2usize];
                let far: *mut AnyObject = msg_send![&way, depthAttachment];
                let _: () = msg_send![far, setTexture: &**depth];
                let _: () = msg_send![far, setLoadAction: 2usize];
                let _: () = msg_send![far, setClearDepth: 1.0f64];
                let _: () = msg_send![far, setStoreAction: 0usize];
            } else {
                let _: () = msg_send![color, setTexture: target];
                let _: () = msg_send![color, setStoreAction: 1usize];
            }
            let pen: Obj = some(msg_send![cmd, renderCommandEncoderWithDescriptor: &*way])?;
            let bytes = block.as_ptr() as *const c_void;
            let _: () = msg_send![&pen, setVertexBytes: bytes, length: block.len() * 4, atIndex: 0usize];
            let _: () = msg_send![&pen, setFragmentBytes: bytes, length: block.len() * 4, atIndex: 0usize];
            for p in list {
                let pipe = Self::pipe(&self.device, &self.shapes, &mut self.pipes, &self.planes, p).ok()?;
                let _: () = msg_send![&pen, setRenderPipelineState: &**pipe];
                if let Some([near, far]) = p.depth {
                    let _: () = msg_send![&pen, setDepthStencilState: &*self.deep];
                    let _: () = msg_send![&pen, setViewport: Window { x: 0.0, y: 0.0, w: p.w as f64, h: p.h as f64, near, far }];
                }
                let mut nums = vec![if p.to == 0 { p.h as f32 } else { 0.0 }, 0.0, 0.0, 0.0];
                nums.extend(&p.nums);
                let (bytes, length) = (nums.as_ptr() as *const c_void, nums.len() * 4);
                let _: () = msg_send![&pen, setVertexBytes: bytes, length: length, atIndex: 1usize];
                let _: () = msg_send![&pen, setFragmentBytes: bytes, length: length, atIndex: 1usize];
                let pick = |id: i32| match id {
                    -1 => (&art[0], 1),
                    -2 => (&art[1], 1),
                    id => self.planes.get(&id).map_or((&self.blank, 1), |t| (&t.tex, t.how)),
                };
                for (i, id) in p.tex.iter().enumerate() {
                    let (tex, how) = pick(*id);
                    let _: () = msg_send![&pen, setFragmentTexture: &**tex, atIndex: i];
                    let _: () = msg_send![&pen, setFragmentSamplerState: &*self.samplers[how], atIndex: i];
                }
                for (i, id) in p.bent.iter().enumerate() {
                    let (tex, how) = pick(*id);
                    let _: () = msg_send![&pen, setVertexTexture: &**tex, atIndex: i];
                    let _: () = msg_send![&pen, setVertexSamplerState: &*self.samplers[how], atIndex: i];
                }
                if p.net {
                    let net = self.net.as_ref()?;
                    let _: () = msg_send![&pen, drawIndexedPrimitives: 3usize, indexCount: p.n, indexType: 0usize, indexBuffer: &**net, indexBufferOffset: 0usize];
                } else {
                    let _: () = msg_send![&pen, drawPrimitives: if p.strip { 4usize } else { 3 }, vertexStart: 0usize, vertexCount: p.n, instanceCount: p.inst];
                }
            }
            let _: () = msg_send![&pen, endEncoding];
            Some(())
        }
    }
}
