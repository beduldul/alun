window.METAL = (() => {
  const SHIM = `#include <metal_stdlib>
using namespace metal;
typedef float2 vec2;typedef float3 vec3;typedef float4 vec4;typedef int2 ivec2;typedef uint2 uvec2;typedef float2x2 mat2;
struct Loom{vec4 uFr[3];vec4 uRing[3];vec4 uTone[20];vec4 uPh;vec4 uBed;vec4 uTouch;vec4 uKeys;vec4 uGeo;vec4 uDim;vec4 uSet;vec4 uCap;vec4 uMark;vec4 uWove;vec4 uPlay;};
struct Tex{texture2d<float> t;sampler s;};
static vec4 texture(Tex x,vec2 u){return x.t.sample(x.s,u);}
static vec4 textureLod(Tex x,vec2 u,float l){return x.t.sample(x.s,u,level(l));}
static vec4 textureGrad(Tex x,vec2 u,vec2 a,vec2 b){return x.t.sample(x.s,u,gradient2d(a,b));}
static vec4 texelFetch(Tex x,ivec2 c,int l){return x.t.read(uvec2(c),uint(l));}
static ivec2 textureSize(Tex x,int l){return ivec2(x.t.get_width(uint(l)),x.t.get_height(uint(l)));}
#define atan atan2
#define dFdx dfdx
#define dFdy dfdy
${['Fr', 'Ring', 'Tone', 'Ph', 'Bed', 'Touch', 'Keys', 'Geo', 'Dim', 'Set', 'Cap', 'Mark', 'Wove', 'Play'].map(n => `#define u${n} loom.u${n}`).join('\n')}
`;
  const SHAPE = { float: '.x', vec2: '.xy', vec3: '.xyz', vec4: '' }, list = s => s.split(',').map(x => x.trim());
  function part(src, stage) {
    const texs = [], nums = [], spans = []; let body = src.replace(/#version[^\n]*\n/g, '').replace(/precision highp \w+;/g, '').replace(/layout\(std140\) uniform Loom\{[^}]*\};/, '').replace(/#define VERT\n/, m => stage === 'vert' ? m : '');
    body = body.replace(/uniform (?:highp )?sampler2D ([^;]+);/g, (_, l) => { texs.push(...list(l)); return `Tex ${l};`; }).replace(/uniform (float|vec[234]) ([^;]+);/g, (_, t, l) => { list(l).forEach(n => nums.push([n, t])); return ''; }).replace(/out vec4 o;/, 'vec4 o;');
    body = body.replace(stage === 'vert' ? /\bout (float|vec[234]) ([^;()]+);/g : /\bin (float|vec[234]) ([^;()]+);/g, (_, t, l) => { list(l).forEach(n => spans.push([n, t])); return `${t} ${l};`; });
    body = body.replace(/void main\(\)/, 'void run()').replace(/\b(float|int)\[(\d+)\]\(([^()]*)\)/g, 'array<$1,$2>{$3}'); return { body, texs, nums, spans };
  }
  const slots = (texs, k) => texs.map((_, i) => `,texture2d<float> t${i} [[texture(${i})]],sampler s${i} [[sampler(${i})]]`).join(''), given = texs => texs.map((n, i) => `c.${n}=Tex{t${i},s${i}};`).join('');
  function forge(src, vert) {
    const f = part(src, 'frag'), v = vert && part(vert, 'vert'), nums = [...f.nums, ...(v ? v.nums : [])].filter(([n], i, l) => l.findIndex(x => x[0] === n) === i), span = `struct Span{float4 at [[position]];${f.spans.map(([n, t]) => `${t} ${n};`).join('')}};\n`;
    const room = `struct Nums{vec4 n[${nums.length + 1}];};\n${nums.map(([n, t], i) => `#define ${n} nums.n[${i + 1}]${SHAPE[t]}`).join('\n')}\n`, frame = (name, own, body) => `struct ${name}{constant Loom& loom;constant Nums& nums;${own}\n${body}\n${name}(constant Loom& l,constant Nums& n):loom(l),nums(n){}};\n`, bound = 'constant Loom& loom [[buffer(0)]],constant Nums& nums [[buffer(1)]]';
    const look = `${SHIM}${room}${span}${frame('Look', 'vec4 gl_FragCoord;', f.body)}fragment float4 paint(Span in [[stage_in]],${bound}${slots(f.texs)}){Look c(loom,nums);c.gl_FragCoord=in.at;if(nums.n[0].x>0.)c.gl_FragCoord.y=nums.n[0].x-in.at.y;${given(f.texs)}${f.spans.map(([n]) => `c.${n}=in.${n};`).join('')}c.run();return c.o;}`;
    const bodyV = v ? `${SHIM}${room}${span}${frame('Bend', 'int gl_VertexID;int gl_InstanceID;vec4 gl_Position;', v.body)}vertex Span shape(uint id [[vertex_id]],uint no [[instance_id]],${bound}${slots(v.texs)}){Bend c(loom,nums);c.gl_VertexID=int(id);c.gl_InstanceID=int(no);${given(v.texs)}c.run();Span x;x.at=vec4(c.gl_Position.x,-c.gl_Position.y,(c.gl_Position.z+c.gl_Position.w)*.5,c.gl_Position.w);${f.spans.map(([n]) => `x.${n}=c.${n};`).join('')}return x;}`
      : `${SHIM}struct Span{float4 at [[position]];};vertex Span shape(uint i [[vertex_id]]){Span x;x.at=vec4(vec2((i<<1)&2,i&2)*2.-1.,0,1);return x;}`;
    return { look, bend: bodyV, texs: f.texs, bent: v ? v.texs : [], nums: nums.map(n => n[0]) };
  }
  function tape(kind) {
    const progs = [], texs = new Map(), size = { width: 2, height: 2 }, pair = [{ t: -1 }, { t: -2 }]; let id = 0, passes = [], cur = null, wiped = false, adds = false, layered = false, range = [0, 1], read = 0, into = 0, net = null, whole = [2, 2];
    const put = more => { passes.push({ ...cur, n: 3, inst: 1, clear: wiped, add: adds, ...more }); wiped = false; };
    const gl = {
      canvas: size, R16F: 'r16', R32F: 'r32', RG16F: 'rg16', RGBA16F: 'rgba16', RGBA32F: 'rgba32', R11F_G11F_B10F: 'rg11b10', DEPTH_COMPONENT24: 'depth', NEAREST: 0, LINEAR: 1, CLAMP_TO_EDGE: 0, REPEAT: 1, COLOR_BUFFER_BIT: 1, DEPTH_BUFFER_BIT: 2, BLEND: 'blend', DEPTH_TEST: 'depth', READ_FRAMEBUFFER: 'read', DRAW_FRAMEBUFFER: 'draw',
      createFramebuffer: () => ++id, createRenderbuffer: () => ({}), createBuffer: () => ({}), getInternalformatParameter: () => [4],
      bindFramebuffer(way, f) { if (way === 'read') read = f; else into = f; }, enable(k) { if (k === 'blend') adds = true; else layered = true; }, disable(k) { if (k === 'blend') adds = false; else layered = false; }, clear(bits) { if (bits & 1) wiped = true; }, depthRange(a, b) { range = [a, b]; },
      bufferData(_, l) { net = Array.from(l); }, drawArraysInstanced(_, at, n, inst) { put({ n, inst, strip: true }); }, drawElements(_, n) { put({ n, net: true, depth: range }); }, blitFramebuffer() { for (const p of passes) if (p.to === read) Object.assign(p, { to: into, soft: true }); },
    };
    for (const k of ['clearColor', 'clearDepth', 'blendFunc', 'bindBuffer', 'bindRenderbuffer', 'renderbufferStorageMultisample', 'framebufferRenderbuffer', 'deleteFramebuffer', 'deleteRenderbuffer']) gl[k] = () => {};
    const kit = { gl, pair,
      prog(pre, frag, vert) { if (frag == null) [pre, frag] = ['', pre]; const head = `${pre}${GROUNDS.head}`; return kit.add(`${head}out vec4 o;\n${frag}`, vert && `${pre}#define VERT\n${GROUNDS.head}${vert}`); }, add(frag, vert) { progs.push(forge(frag, vert)); return progs.length - 1; },
      tex(w, h, kind = 'rgba16', how = 1, wrap = 0) { const t = ++id; texs.set(t, { id: t, w, h, kind, how, wrap }); return { t, f: t, w, h }; }, drop(t) { if (t) texs.delete(t.t); },
      use(p, to, maps = {}, nums = {}) { const { texs: own, bent, nums: want } = progs[p], w = to ? to.w : size.width, h = to ? to.h : size.height, at = n => n === 'uWa' ? -1 : n === 'uWb' ? -2 : maps[n]?.t ?? 0, fill = v => [...v, 0, 0, 0, 0].slice(0, 4); cur = { p, to: to ? to.f : 0, w, h, tex: own.map(at), bent: bent.map(at), nums: want.flatMap(n => fill(n === 'uAt' ? [w, h] : [].concat(nums[n] ?? 0))) }; },
      pass(...a) { kit.use(...a); put(); }, get wide() { return Math.max(size.width, size.height); }, box(big) { const r = size.width / size.height; return r > 1 ? [big, Math.max(2, Math.round(big / r))] : [Math.max(2, Math.round(big * r)), big]; },
    };
    const satin = () => { const [fold, slope, shade, look] = [SATIN().fold, SATIN().slope, SATIN().shade, SATIN().look].map(f => kit.add(f)); let high, map, dim; return {
      size() { [high, map, dim].forEach(kit.drop); const { width: w, height: h } = size, r = w / h, big = Math.min(1024, Math.max(512, Math.round(Math.max(w, h) / 3))), a = r > 1 ? big : Math.round(big * r), b = r > 1 ? Math.round(big / r) : big; whole = [a, b]; high = kit.tex(a, b, 'r32', 0); map = kit.tex(a, b); dim = kit.tex(a >> 1, b >> 1, 'rg16'); },
      draw() { kit.pass(fold, high); kit.pass(slope, map, { uZ: high }); kit.pass(shade, dim, { uH: map }); kit.pass(look, null, { uH: map, uS: dim }); } }; };
    const craft = GROUNDS[kind]?.make, cloth = craft ? craft(kit) : satin(), start = passes, take = weave => { passes = []; cloth.draw(weave); return passes; };
    return { kind, progs, get net() { return net; }, start, scene(w, h) { size.width = w; size.height = h; if (craft) whole = [w, h]; cloth.size?.(); kit.pair = [{ t: -1 }, { t: -2 }]; const first = take(true), woven = take(true), bare = take(false); return { w, h, whole, texs: [...texs.values()], mark: first.slice(0, first.length - woven.length), woven, bare }; } };
  }
  const core = window.__TAURI__?.core, able = !!core && /Mac/.test(navigator.userAgent); let poured = 0;
  async function pour(first, { over = false, place = null, gone } = {}) {
    const id = ++poured, plan = tape(first.kind), tags = new Map(), fit = Math.min(first.full || 1, first.dots); let notes = [], sent = 0, sized = 0, ended = false, side = [first.w, first.h], scale = 1, easy = 0, wait = 1, weighT = 0;
    const tag = k => { if (!tags.has(k)) tags.set(k, `m${tags.size}`); return tags.get(k); }, scene = (w, h) => plan.scene(...[w, h].map(v => Math.max(2, Math.round(v * fit * scale)))), again = () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(() => !ended && core.invoke('loom_scene', { id, scene: scene(...side) }).catch(() => {})); };
    const flush = () => { sent = 0; core.invoke('loom_tell', { id, notes: notes.splice(0) }).then(l => { for (const [k, t] of tags) if (l.includes(t)) gone?.(k); }, () => {}); };
    const tell = (k, ...v) => {
      if (ended) return; if (k === 'mark') return void core.invoke('loom_mark', v[1], { headers: { id: `${id}`, key: tag(v[0]), size: `${v[2]}` } }).catch(() => {});
      if (k === 'dye') v[2] = tag(v[2]); if (k === 'wave') v[6] = tag(v[6]); if (k === 'size') { side = v.slice(0, 2); again(); }
      notes.push([k, ...v.map(x => x instanceof Float32Array ? Array.from(x) : x)]); sent ||= setTimeout(flush);
    };
    const info = () => core.invoke('loom_info', { id }), weigh = async () => {
      const r = !document.hidden && await info().catch(() => null), was = scale; if (ended) return; if (r && r[0] > 60) { const load = r[1] / r[2]; if (load > .6) { easy = 0; wait = Math.min(30, wait * 2); scale = Math.max(.45, scale * Math.sqrt(.42 / load)); } else if (load < .2 && scale < 1 && ++easy > wait) { easy = 0; scale = Math.min(1, scale * 1.2); } }
      if (scale !== was) again(); weighT = setTimeout(weigh, 5000);
    };
    await core.invoke('loom_open', { id, over, place, recipe: { progs: plan.progs.map(({ look, bend }) => ({ look, bend })), net: plan.net, start: plan.start }, scene: scene(first.w, first.h), first: { ...first, tones: Array.from(first.tones), mark: tag(first.mark) } });
    weighT = setTimeout(weigh, 1500); return { tell, over, info, stop() { if (ended) return; ended = true; clearTimeout(sent); clearTimeout(weighT); core.invoke('loom_close', { id }).catch(() => {}); } };
  }
  return { forge, tape, able, pour };
})();
