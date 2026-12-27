const REEL = (() => {
  const FPS = 60, CODECS = ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a'], unit = v => Math.max(0, Math.min(1, v)), soft = t => 1 - (1 - unit(t)) ** 3, calmly = t => { const k = unit(t); return k * k * k * (k * (k * 6 - 15) + 10); }, faint = (color, a) => color.replace(')', ` / ${a})`);
  const blank = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }), wipe = cv => { if (cv) cv.width = cv.height = 0; };
  function timing(times) {
    if (!times?.length) return { spans: [], long: 8 };
    const first = times[0].t, raw = times.map(l => { const long = Math.min(Math.max(.4, l.gap), Math.max(.9, l.sing || l.text.length * .085)); return [l.t - first, l.t - first + long]; }), k = Math.min(1, 26 / raw.at(-1)[1]), spans = raw.map(([a, b]) => [1.3 + a * k, 1.3 + b * k]); return { spans, long: Math.max(6.5, spans.at(-1)[1] + 1.7) };
  }
  function open(look, o, times, scale, from) {
    const { W, H, still, rows, disc, spin, tools } = CARD.film(look, o, scale), cloth = from?.cloth || silk.film(o.c, o.tone, W, H, look === 'etch' ? .42 : 0); if (!cloth) return null; cloth.fit(scale); const { spans, long } = timing(o.show === 'words' ? times : null);
    let press = null, turning = null; if (disc) { press = blank(disc.R * 2 * scale, disc.R * 2 * scale); const x = press.getContext('2d'); x.scale(scale, scale); tools.grooves(x, disc.R, disc.R, disc.R, true); }
    if (spin) { turning = blank(spin.R * 2 * scale, spin.R * 2 * scale); const x = turning.getContext('2d'); x.scale(scale, scale); x.translate(spin.R, spin.R); spin.paint(x); }
    const measure = still.getContext('2d'); for (const r of rows) { tools.type(measure, r.z); r.w = measure.measureText(r.s).width; }
    for (let n = 0; n < spans.length; n++) { const mine = rows.filter(r => r.n === n), all = mine.reduce((a, r) => a + r.w, 0), [a, b] = spans[n]; let at = a; for (const r of mine) { r.a = at; at += (b - a) * r.w / all; r.b = at; } }
    function paint(x, t) {
      const come = calmly(t / 1.1); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(cloth.at(t), 0, 0, x.canvas.width, x.canvas.height); const z = x.canvas.width / W; x.setTransform(z, 0, 0, z, 0, (1 - come) * 22 * z);
      if (disc && t > .8) { const out = calmly((t - .8) / 1.9), cx = disc.cx - disc.R * .62 * (1 - out), { cy, R } = disc; tools.shadow({ ...o, x, s: z }, cx, cy, R, out); x.save(); x.translate(cx, cy); x.rotate(t * 1.745); x.drawImage(press, -R, -R, R * 2, R * 2); x.restore(); tools.shine({ ...o, x }, cx, cy, R, -.7 + Math.sin(t * .8) * .05); }
      x.globalAlpha = come; x.drawImage(still, 0, 0, W, H);
      if (spin) { x.save(); x.translate(spin.cx, spin.cy); x.rotate(t * 1.05 - 1.2); x.drawImage(turning, -spin.R, -spin.R, spin.R * 2, spin.R * 2); x.restore(); }
      x.textBaseline = 'alphabetic'; x.fontKerning = 'normal';
      for (const r of rows) {
        tools.type(x, r.z); const k = r.b == null ? 1 : unit((t - r.a) / (r.b - r.a)), dim = o.tone === 'day' ? .3 : .34; if (k >= 1) x.fillStyle = r.color; else if (k <= 0) x.fillStyle = faint(r.color, dim); else { const rtl = tools.leftward(r.s), edge = Math.min(.45, r.z * 1.5 / r.w), from = rtl ? W - r.left : r.left, g = x.createLinearGradient(from, 0, from + (rtl ? -r.w : r.w), 0), at = k * (1 + edge); g.addColorStop(unit(at - edge), r.color); g.addColorStop(unit(at), faint(r.color, dim)); x.fillStyle = g; }
        tools.put({ x, W }, r.s, r.left, r.y);
      }
      x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0);
    }
    return { W, H, long, paint, cloth, end(keep) { if (keep) cloth.fit(keep); else cloth.end(); [still, press, turning].forEach(wipe); } };
  }

  const num = (v, n = 4) => { const o = new Uint8Array(n); for (let i = n; i--;) { o[i] = v & 255; v = Math.floor(v / 256); } return o; }, name = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const join = parts => { const flat = parts.flat(9).map(p => typeof p === 'number' ? num(p) : typeof p === 'string' ? name(p) : p), o = new Uint8Array(flat.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of flat) { o.set(p, at); at += p.length; } return o; };
  const atom = (kind, ...parts) => { const body = join(parts); return join([body.length + 8, kind, body]); }, runs = l => { const o = []; for (const v of l) o.at(-1)?.[1] === v ? o.at(-1)[0]++ : o.push([1, v]); return o; };
  function pack(frames, config, W, H, fps) {
    const each = 256, scale = fps * each, many = frames.length, long = many * each, late = frames.map((f, i) => Math.round(f.at * scale / 1e6) - i * each), shift = Math.max(0, ...late.map(v => -v)), order = late.map(v => v + shift), one = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000], keys = frames.flatMap((f, i) => f.key ? [i + 1] : []), size = frames.reduce((a, f) => a + f.data.length, 0);
    const picture = atom('avc1', new Uint8Array(6), num(1, 2), new Uint8Array(16), num(W, 2), num(H, 2), 0x480000, 0x480000, 0, num(1, 2), new Uint8Array(32), num(24, 2), num(65535, 2), atom('avcC', config), atom('colr', 'nclx', num(1, 2), num(1, 2), num(1, 2), num(0, 1)));
    const head = at => atom('moov', atom('mvhd', 0, 0, 0, scale, long, 0x10000, num(0x100, 2), new Uint8Array(10), one, new Uint8Array(24), 2), atom('trak', atom('tkhd', 3, 0, 0, 1, 0, long, new Uint8Array(16), one, W * 65536, H * 65536), atom('edts', atom('elst', 0, 1, long, shift, 0x10000)), atom('mdia', atom('mdhd', 0, 0, 0, scale, long, num(0x55c4, 2), num(0, 2)), atom('hdlr', 0, 0, 'vide', new Uint8Array(12), 'Alun\0'), atom('minf', atom('vmhd', 1, new Uint8Array(8)), atom('dinf', atom('dref', 0, 1, atom('url ', 1))),
      atom('stbl', atom('stsd', 0, 1, picture), atom('stts', 0, 1, many, each), order.some(Boolean) ? atom('ctts', 0, runs(order).length, runs(order)) : [], atom('stss', 0, keys.length, keys), atom('stsc', 0, 1, 1, many, 1), atom('stsz', 0, 0, many, frames.map(f => f.data.length)), atom('stco', 0, 1, at))))));
    const start = atom('ftyp', 'isom', 512, 'isomiso2avc1mp41'); return new Blob([start, head(start.length + head(0).length + 8), num(size + 8), name('mdat'), ...frames.map(f => f.data)], { type: 'video/mp4' });
  }
  const setup = (codec, W, H) => ({ codec, width: W, height: H, bitrate: 11e6 * W * H / 2073600, framerate: FPS, latencyMode: 'quality', avc: { format: 'avc' } });
  let known = null; const able = () => known ??= (async () => { if (!window.VideoEncoder || !window.VideoFrame) return null; for (const c of CODECS) if (await VideoEncoder.isConfigSupported(setup(c, 1080, 1920)).then(r => r.supported, () => false)) return c; return null; })();
  async function film(reel, tell, going) {
    const codec = await able(); if (!codec) throw Error('no encoder'); const { W, H } = reel, cv = blank(W, H), x = cv.getContext('2d', { alpha: false }), many = Math.round(reel.long * FPS), frames = []; let config = null, broke = null; x.imageSmoothingQuality = 'high';
    const enc = new VideoEncoder({ output: (c, m) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); frames.push({ data, at: c.timestamp, key: c.type === 'key' }); const d = m?.decoderConfig?.description; if (d) config = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); }, error: e => { broke = e; } });
    try {
      enc.configure(setup(codec, W, H));
      for (let i = 0; i < many; i++) {
        if (!going()) return null; if (broke) throw broke; reel.paint(x, i / FPS); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 120 === 0 }); f.close(); tell((i + 1) / many, cv);
        do await new Promise(ok => setTimeout(ok)); while (enc.encodeQueueSize > 4 && !broke && going());
      }
      await enc.flush(); if (broke || !config || frames.length !== many) throw broke || Error('no video'); return pack(frames, config, W, H, FPS);
    } finally { if (enc.state !== 'closed') enc.close(); wipe(cv); }
  }
  return { open, film, able, timing };
})();
