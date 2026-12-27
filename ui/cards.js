const CARD = {
  sizes: { story: ['Story', 1080, 1920], post: ['Post', 1080, 1350], square: ['Square', 1080, 1080] },
  octo: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  repo: 'beduldul/alun',
};
(() => {
  const PAD = 84, SMALL = 38;
  const thin = (color, a) => color.replace(')', ` / ${a})`);
  const type = (x, z, wide = true, weight = 780) => { x.font = `${weight} ${z}px ${family(cardFace(wide))}, "Mona Sans"`; x.letterSpacing = `${(-z * (weight > 700 ? Math.min(.038, .008 + z * .0003) : .006)).toFixed(2)}px`; };
  const wide = (x, s) => x.measureText(s).width;
  const bits = text => text.trim().match(/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff][\u3001\u3002\uff01\uff0c\uff1f\u30fc\u3041\u3043\u3045\u3047\u3049\u3063\u3083\u3085\u3087\u30a1\u30a3\u30a5\u30a7\u30a9\u30c3\u30e3\u30e5\u30e7]*\s*|[^\s\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]+\s*/gu) || [text];
  const leftward = s => /[\u0590-\u08ff\ufb1d-\ufefc]/.test(s), joined = /[\u0590-\u109f\u1780-\u17ff\ufb1d-\ufefc]/;
  const letters = s => joined.test(s) ? s.match(/\S+|\s+/g) : Intl.Segmenter ? [...new Intl.Segmenter().segment(s)].map(g => g.segment) : [...s];
  function rowsFor(x, lines, max) {
    const o = []; lines.forEach((text, n) => { let s = ''; for (const w of bits(text)) { if (s && wide(x, (s + w).trimEnd()) > max) { o.push([s.trimEnd(), n]); s = w; } else s += w; } o.push([s.trimEnd(), n]); }); return o;
  }
  const put = (k, s, left, y) => { const { x, W } = k, turn = leftward(s); if (turn) { x.textAlign = 'right'; x.direction = 'rtl'; } x.fillText(s, turn ? W - PAD : left, y); x.textAlign = 'left'; x.direction = 'ltr'; };
  function even(x, lines, max, rows) {
    const o = []; lines.forEach((text, n) => { const count = rows.filter(r => r[1] === n).length; let low = max * .45, high = max; for (let i = 0; i < 9 && count > 1; i++) { const mid = (low + high) / 2, t = rowsFor(x, [text], mid); if (t.length <= count && t.every(r => wide(x, r[0]) <= mid)) high = mid; else low = mid; } o.push(...rowsFor(x, [text], high).map(r => [r[0], n])); }); return o;
  }
  function fitted(x, lines, max, high, from, least = 34) {
    for (let z = from; ; z -= z > 90 ? 4 : 2) { type(x, z); const rows = rowsFor(x, lines, max), gaps = lines.length - 1, tall = rows.length * z * 1.02 + gaps * z * .26; if (z <= least || (tall <= high && rows.every(r => wide(x, r[0]) <= max))) return { z, rows: even(x, lines, max, rows), tall }; }
  }
  function write(k, f, left, top, colors = [k.p.ink]) {
    const { x } = k; type(x, f.z); let y = top + f.z * .82, was = 0;
    for (const [s, n] of f.rows) { if (n !== was) { y += f.z * .26; was = n; } x.fillStyle = colors[n % colors.length]; put(k, s, left, y); y += f.z * 1.02; }
    return y - f.z * .82;
  }
  const short = (x, s, max) => { if (wide(x, s) <= max) return s; while (s.length > 2 && wide(x, s + '…') > max) s = s.slice(0, -1).trimEnd(); return s + '…'; };
  const crest = (x, W, y, long, high, off) => { x.beginPath(); x.moveTo(off, y); for (let i = 0, p = off; p < W + long; i++, p += long) x.quadraticCurveTo(p + long / 2, y + (i % 2 ? high : -high), p + long, y); };
  const swell = (k, y, long, high, off, color) => { if (k.cloth) return; const { x, W, H } = k; crest(x, W, y, long, high, off); x.lineTo(W + 9, H + 9); x.lineTo(-9, H + 9); x.closePath(); x.fillStyle = color; x.fill(); };
  function sky(k) {
    const { x, W, H, p } = k; if (k.cloth) return x.drawImage(k.cloth, 0, 0, W, H); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, p.sky); g.addColorStop(.62, p.field); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (const [c, gx, gy, r] of [[p.glow, W, 0, H * .62], [p.mist, 0, H * .8, W]]) { const l = x.createRadialGradient(gx, gy, 0, gx, gy, r); l.addColorStop(0, c); l.addColorStop(1, thin(c, 0)); x.fillStyle = l; x.fillRect(0, 0, W, H); }
  }
  const ground = k => { if (k.cloth) return k.x.drawImage(k.cloth, 0, 0, k.W, k.H); k.x.fillStyle = k.p.field; k.x.fillRect(0, 0, k.W, k.H); };
  function mirror(k, y0, reach, shade) {
    if (k.cloth) return; const { x, W, H, s, p } = k, glass = Object.assign(document.createElement('canvas'), { width: x.canvas.width, height: Math.ceil(y0 * s) + 1 }); glass.getContext('2d').drawImage(x.canvas, 0, 0); x.save(); x.beginPath(); x.rect(0, y0, W, H - y0); x.clip(); x.fillStyle = p.sea2; x.fillRect(0, y0, W, H - y0);
    for (let y = y0, n = 0; y < H; n++) {
      const far = (y - y0) / (H - y0), high = 5 + far * 25, from = y0 - (y - y0) * reach - high, sway = Math.sin(n * 1.7) * (4 + far * 46) + Math.sin(n * .61) * far * 30, w = W * (1 + far * .1);
      if (from < 0) break; x.globalAlpha = (1 - far * .62) * (n % 2 ? .92 : .62); x.drawImage(glass, 0, from * s, W * s, high * s, sway - (w - W) / 2, y, w, high + .6); y += high;
    }
    glass.width = glass.height = 0; x.globalAlpha = 1; const g = x.createLinearGradient(0, y0, 0, H); g.addColorStop(0, thin(p.sea1, shade[0])); g.addColorStop(1, thin(p.sea2, shade[1])); x.fillStyle = g; x.fillRect(0, y0, W, H - y0); x.restore();
  }
  function art(k, X, Y, z, round = 0) {
    const { x } = k; x.save(); x.beginPath(); x.roundRect(X, Y, z, z, round); x.clip(); if (k.art) x.drawImage(k.art, X, Y, z, z); else { x.fillStyle = k.p.sea2; x.fillRect(X, Y, z, z); } x.restore();
  }
  const foot = k => k.H - (k.H > 1800 ? 210 : 88);
  const head = k => k.H > 1800 ? 214 : 88;
  function sealOn(k, color = k.p.ink) {
    if (k.show === 'picture') return 0; const { x, W } = k, y = foot(k); x.save(); x.fillStyle = x.strokeStyle = color; type(x, 40); const w = wide(x, 'Alun'), at = W - PAD - w; x.fillText('Alun', at, y);
    x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(at - 62, y - 13); x.quadraticCurveTo(at - 50, y - 29, at - 38, y - 13); x.quadraticCurveTo(at - 26, y + 3, at - 14, y - 13); x.stroke(); let left = w + 66;
    if (k.octo) { type(x, 28, false, 600); const g = wide(x, CARD.repo); x.globalAlpha = .85; x.fillText(CARD.repo, W - PAD - g, y - 60); x.translate(W - PAD - g - 42, y - 84); x.scale(1.3, 1.3); x.fill(new Path2D(CARD.octo)); left = Math.max(left, g + 46); }
    x.restore(); return left + 40;
  }
  function names(k, color = k.p.ink, left = PAD) {
    const { x, W } = k, room = W - left - PAD - sealOn(k, color), y = foot(k); x.fillStyle = color; if (k.show !== 'song') { type(x, 42); x.fillText(short(x, k.title, room), left, y - 47); } type(x, k.show === 'song' ? 40 : 32, false, 600); x.globalAlpha = .85; x.fillText(short(x, k.by, room), left, y); x.globalAlpha = 1;
  }
  function lead(k, top, high, big, max = k.W - PAD * 2) {
    if (k.show === 'picture') return top; const { x } = k, song = k.show === 'song', f = fitted(x, song ? [k.title] : k.words, max, song ? high - 70 : high, big), end = write(k, f, PAD, top);
    if (song) { type(x, 40, false, 620); x.fillStyle = k.p.soft; put(k, short(x, k.by, max), PAD, end + 40); return end + 70; } return end;
  }

  const lying = (k, X, Y, z) => { const { x, s, p } = k; for (const [blur, down, dark] of [[120, 54, .5], [26, 8, .34]]) { x.save(); x.shadowColor = `rgba(0,0,0,${k.light ? dark * .5 : dark})`; x.shadowBlur = blur * s; x.shadowOffsetX = down * .3 * s; x.shadowOffsetY = down * s; x.fillStyle = p.sea2; x.beginPath(); x.roundRect(X, Y, z, z, 10); x.fill(); x.restore(); } art(k, X, Y, z, 10); };
  const vinyl = (k, cx, cy, R) => {
    const { x, s, p } = k; x.save(); x.shadowColor = 'rgba(0,0,0,.42)'; x.shadowBlur = 70 * s; x.shadowOffsetY = 26 * s; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = '#131418'; x.fill(); x.restore();
    for (let r = R * .985, n = 0; r > R * .38; r -= 5, n++) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.strokeStyle = n % 9 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.11)'; x.lineWidth = 1.5; x.stroke(); }
    const g = x.createConicGradient(-.7, cx, cy); for (const [at, a] of [[0, 0], [.06, .26], [.13, 0], [.5, 0], [.56, .18], [.63, 0], [1, 0]]) g.addColorStop(at, thin(p.acc, a)); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = g; x.fill();
  };

  CARD.looks = {
    silk: ['Silk', k => {
      const { x, W, H, p } = k, bare = k.show === 'picture', song = k.show === 'song'; sky(k); const tall = H > 1800, z = bare ? Math.min(W, H) * .6 : tall ? song ? 640 : 500 : H > 1200 ? song ? 560 : 400 : song ? 400 : 300, R = z * .47, push = R * .62;
      if (bare) { const X = (W - z - push) / 2, Y = (H - z) / 2; vinyl(k, X + z - R + push, Y + z / 2, R); return lying(k, X, Y, z); }
      const top = head(k); vinyl(k, PAD + z - R + push, top + z / 2, R); lying(k, PAD, top, z); const from = top + z + (tall ? 84 : 54), low = foot(k) - (song ? 80 : 150); lead(k, from, low - from, song ? 190 : tall ? 118 : 96); if (song) sealOn(k); else names(k);
    }],
    moon: ['Moonrise', k => {
      const { x, W, H, p } = k, bare = k.show === 'picture', song = k.show === 'song', level = H * (bare ? .6 : song ? .66 : .7), R = bare ? Math.min(W * .4, H * .27) : song ? Math.min(W * .34, H * .22) : Math.min(W * .29, H * .165), cx = bare ? W / 2 : W - PAD - R, cy = level - R * .62; sky(k);
      const halo = x.createRadialGradient(cx, cy, R * .8, cx, cy, R * 2.3); halo.addColorStop(0, thin(p.acc, .38)); halo.addColorStop(1, thin(p.acc, 0)); x.fillStyle = halo; x.fillRect(0, 0, W, H);
      art(k, cx - R, cy - R, R * 2, R); mirror(k, level, 1.05, [.16, .72]);
      x.save(); x.beginPath(); x.rect(0, 0, W, level); x.clip(); x.restore(); swell(k, level + (H - level) * .56, 420, 30, -130, thin(p.sea1, .72)); swell(k, level + (H - level) * .7, 560, 36, -360, p.sea2);
      lead(k, head(k), cy - R - head(k) - 34, song ? 190 : 118); if (song) sealOn(k); else if (!bare) names(k);
    }],
    record: ['Record', k => {
      const { x, W, H, p } = k, bare = k.show === 'picture'; sky(k); const end = bare ? 0 : lead(k, head(k), H * (H > 1800 ? .4 : .42), k.show === 'song' ? 190 : 122);
      const free = foot(k) - 150 - end - 40, dry = k.cloth && !bare, R = bare ? Math.min(W, H) * .44 : dry ? Math.min(W * .62, free / 2) : Math.min(W * .68, foot(k) - (H > 1800 ? 330 : 250) - end - 26), cy = bare ? H / 2 : dry ? end + 40 + free / 2 : foot(k) - (H > 1800 ? 330 : 250), cx = bare ? W / 2 : W - R * (dry ? .72 : .6); x.save(); x.shadowColor = 'rgba(0,0,0,.42)'; x.shadowBlur = 90 * k.s; x.shadowOffsetY = 34 * k.s; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = '#15161a'; x.fill(); x.restore();
      for (let r = R * .985, n = 0; r > R * .4; r -= 5.5, n++) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.strokeStyle = n % 9 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.12)'; x.lineWidth = 1.6; x.stroke(); }
      const g = x.createConicGradient(-.9, cx, cy); for (const [at, a] of [[0, 0], [.07, .3], [.14, 0], [.5, 0], [.57, .22], [.64, 0], [1, 0]]) g.addColorStop(at, thin(p.acc, a)); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.arc(cx, cy, R * .4, 0, 7, true); x.fillStyle = g; x.fill();
      if (!bare) { const say = `${k.title}   ${k.by}   `, ring = letters(say), z = R * .062, r = R * .845; type(x, z, true, 700); x.letterSpacing = '0px'; const one = wide(x, say), full = Math.PI * 2 * r, times = Math.max(1, Math.round(full / one)), stretch = full / (one * times); x.fillStyle = 'rgba(255,255,255,.86)'; x.textAlign = 'center'; let a = -2.5; x.save(); x.beginPath(); x.arc(cx, cy, r + z * 1.25, 0, 7); x.arc(cx, cy, r - z * .75, 0, 7, true); x.fillStyle = '#15161a'; x.fill(); x.restore();
        for (let n = 0; n < times; n++) for (const ch of ring) { const w = wide(x, ch) * stretch / r; a += w / 2; x.save(); x.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 0); x.restore(); a += w / 2; } x.textAlign = 'left'; }
      const q = R * .37; art(k, cx - q, cy - q, q * 2, q); x.beginPath(); x.arc(cx, cy, R * .03, 0, 7); x.fillStyle = p.field; x.fill();
      if (!bare) { swell(k, foot(k) - 130, 460, 30, -210, p.sea2); if (k.show === 'song') sealOn(k); else names(k); }
    }],
    words: ['Words', k => {
      const { x, W, H, p } = k, max = W - PAD * 2, top = head(k), low = foot(k) - 210, src = k.show === 'words' ? k.words : [k.title]; ground(k); type(x, 100);
      const cut = (line, n) => { const full = wide(x, line) / n, o = []; let s = ''; for (const q of bits(line)) { if (s && o.length < n - 1 && wide(x, (s + q).trimEnd()) > full * 1.12) { o.push(s.trimEnd()); s = q; } else s += q; } return [...o, s.trimEnd()]; };
      let best = null; const most = 330, gap = 26, plans = src.map(l => Array.from({ length: Math.min(7, bits(l).length) }, (_, i) => cut(l, i + 1).map(s => [s, Math.min(most, 100 * max / wide(x, s))]))), tall = rows => rows.reduce((a, [, z]) => a + z * .93, 0);
      const walk = (n, rows, high) => { if (high > low - top) return; if (n === plans.length) { const z = rows.map(r => r[1]), score = high * (Math.min(...z) / Math.max(...z)) ** .7; if (!best || score > best.score) best = { rows, high, score }; return; } for (const plan of plans[n]) walk(n + 1, [...rows, ...plan.map(r => [...r, n])], high + tall(plan) + (n ? gap : 0)); }; walk(0, [], 0);
      if (best) { let y = top + Math.max(0, (low - top - best.high) * .42), was = 0; for (const [s, z, n] of best.rows) { if (n !== was) { y += gap; was = n; } type(x, z); y += z * .93; x.fillStyle = n % 2 ? p.acc : p.ink; put(k, s, PAD - z * .035, y - z * .17); } }
      else write(k, fitted(x, src, max, low - top, 120, 26), PAD, top, [p.ink, p.acc]);
      swell(k, foot(k) - 150, 400, 26, -160, p.sea1); swell(k, foot(k) - 122, 540, 32, -330, p.sea2); art(k, PAD, foot(k) - 92, 100, 12); names(k, p.ink, PAD + 126);
    }],
    etch: ['Engraving', k => {
      const { x, W, H, p, s, c } = k, bare = k.show === 'picture'; ground(k); const l = Object.assign(document.createElement('canvas'), { width: Math.round(W * s), height: Math.round(H * s) }), y = l.getContext('2d'); y.scale(s, s);
      const f = bare ? null : k.show === 'words' ? fitted(x, k.words, W - PAD * 2, H > 1800 ? 420 : 300, 92, 30) : fitted(x, [k.title], W - PAD * 2, 250, 150), at = bare ? H : foot(k) - 150 - f.tall, dry = k.cloth && !bare;
      const side = dry ? Math.min(W * .94, at - 70 - (H > 1800 ? 190 : 40)) : W * .94, X = (W - side) / 2, need = bare ? 0 : k.show === 'song' ? 300 : 430, Y = bare ? (H - side) / 2 : H > 1800 ? 190 : dry ? 40 : Math.min(40, H - side - need), step = s < .4 ? 22 : 13, N = s < .4 ? 90 : 240; y.beginPath();
      for (let v = -10; v < H + 10; v += step) {
        const up = [], down = []; for (let i = 0; i <= N; i++) { const u = i / N, px = u * W, a = (px - X) / side, b = (v - Y) / side, edge = Math.min(1, Math.max(0, Math.min(a, 1 - a, b, 1 - b) * 6)), d = c?.deep && edge > 0 ? relief(c.deep, a, b) ** .8 * edge : 0, t = step * (.07 + d * .84) / 2, w = v + Math.sin(u * 13 + v * .009) * step * .55 + Math.sin(u * 5.2 - v * .013) * step * .8; up.push([px, w - t]); down.push([px, w + t]); }
        up.forEach(([a, b], i) => i ? y.lineTo(a, b) : y.moveTo(a, b)); for (let i = N; i >= 0; i--) y.lineTo(down[i][0], down[i][1]); y.closePath();
      }
      y.fillStyle = p.acc; y.fill(); y.globalCompositeOperation = 'source-atop'; y.globalAlpha = .5; if (k.art) y.drawImage(k.art, X, Y, side, side); y.globalAlpha = 1; if (dry) { y.globalCompositeOperation = 'destination-in'; const g = y.createLinearGradient(0, at - 150, 0, at - 30); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); y.fillStyle = g; y.fillRect(0, 0, W, H); } x.drawImage(l, 0, 0, W, H); l.width = l.height = 0; if (bare) return;
      const top = at - 90; swell(k, top, 520, 34, -240, p.sea1); swell(k, top + 34, 640, 40, -420, p.sea2); write(k, f, PAD, at); names(k);
    }],
    cover: ['Cover', k => {
      const { x, W, H, p } = k, bare = k.show === 'picture'; if (bare && W === H) return art(k, 0, 0, W); ground(k); const f = bare ? null : k.show === 'words' ? fitted(x, k.words, W - PAD * 2, H > 1800 ? 520 : 330, 100, 30) : fitted(x, [k.title], W - PAD * 2, 300, 170), need = bare ? 0 : f.tall + 190 + H - foot(k), level = Math.min(W, H - need), at = bare ? H : foot(k) - 140 - f.tall;
      if (k.cloth) { const z = bare ? W : Math.min(W, at - 74); if (z > W - 60) { x.save(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 70 * k.s; x.shadowOffsetY = 22 * k.s; const Y = bare ? (H - W) / 2 : 0; x.fillStyle = p.sea2; x.fillRect(-90, Y, W + 180, W); x.restore(); art(k, 0, Y, W); } else lying(k, PAD, Math.min(PAD, (at - z) / 2 + 10), z - 24); if (bare) return; write(k, f, PAD, at); return names(k); }
      if (H > 1800) { x.save(); if (k.art) x.drawImage(k.art, 0, 0, W, W); x.restore(); } else art(k, 0, 0, W); mirror(k, level, 1, bare ? [.08, .5] : [.2, .82]); if (bare) return;
      swell(k, at - 62, 480, 30, -170, thin(p.sea1, .8)); swell(k, at - 34, 620, 36, -400, p.sea2); write(k, f, PAD, at); names(k);
    }],
  };
  const vivid = c => { const a = c.star || { c: c.c, h: c.h }, b = c.side || a, o = (l, s, m) => `oklch(${l} ${Math.min(m, s.c * 1.7).toFixed(4)} ${s.h.toFixed(1)})`; return { sky: o(.66, b, .16), field: o(.6, a, .17), glow: o(.74, b, .15), mist: o(.55, a, .17), sea1: o(.53, a, .16), sea2: o(.46, a, .15), deep: o(.4, a, .13), ink: o(.985, a, .012), soft: o(.92, a, .04), acc: o(.9, a, .09), tone: o(.9, b, .1) }; };
  CARD.tone = (c, tone) => tone === 'bold' ? vivid(c) : palette(c, tone === 'day');
  CARD.draw = (look, o, scale = 1) => {
    const [, W, H] = CARD.sizes[o.size], cv = Object.assign(document.createElement('canvas'), { width: Math.round(W * scale), height: Math.round(H * scale) }), x = cv.getContext('2d'); x.scale(scale, scale); x.textBaseline = 'alphabetic'; x.imageSmoothingQuality = 'high'; x.fontKerning = 'normal';
    const cloth = o.silk || look === 'silk' ? silk.shoot(o.c, o.tone, W, H, scale) : null; CARD.looks[look][1]({ ...o, cloth, light: o.tone === 'day', x, W, H, s: scale }); return cv;
  };
})();
