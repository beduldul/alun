const ETCH = 176;
const carved = [];
function chisel(d, f, ground) {
  const lab = Array.from({ length: ETCH * ETCH }, (_, i) => toLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
  const against = g => { const o = Float32Array.from(lab, p => gap(g, p)), peak = Float32Array.from(o).sort()[Math.floor(o.length * .985)] || 1; let sum = 0; for (let i = 0; i < o.length; i++) sum += o[i] = peak < .05 ? 0 : Math.min(1, Math.max(0, o[i] / peak - .07) * 1.12); return [o, sum / o.length]; };
  const rim = lab.filter((_, i) => { const a = i % ETCH, b = i / ETCH | 0; return Math.min(a, b, ETCH - 1 - a, ETCH - 1 - b) < 6; }), edge = [0, 1, 2].map(k => rim.map(p => p[k]).sort((a, b) => a - b)[rim.length >> 1]);
  let [deep, full] = against(ground); if (full > .4) { const [other, less] = against(edge); if (less < full) deep = other; }
  const fine = Float32Array.from(lab, (p, i) => gap(p, toLab(f[i * 4], f[i * 4 + 1], f[i * 4 + 2]))), crest = Float32Array.from(fine).sort()[Math.floor(fine.length * .93)] || 1; for (let i = 0; i < deep.length; i++) deep[i] *= .22 + .78 * Math.min(1, fine[i] / crest); return deep;
}
async function carve(c) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = c.src;
  try {
    await Promise.all([img.decode(), c.job]); const sheet = n => Object.assign(document.createElement('canvas'), { width: n, height: n }), x = sheet(ETCH).getContext('2d', { willReadFrequently: true }), wide = sheet(9), y = wide.getContext('2d'), z = sheet(ETCH).getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, ETCH, ETCH); y.imageSmoothingQuality = z.imageSmoothingQuality = 'high'; y.drawImage(x.canvas, 0, 0, 9, 9); z.drawImage(wide, 0, 0, ETCH, ETCH);
    const [d, f] = [x, z].map(p => p.getImageData(0, 0, ETCH, ETCH).data), base = c.base || { l: .5, c: 0, h: 0 }, turn = base.h * Math.PI / 180, ground = [base.l, base.c * Math.cos(turn), base.c * Math.sin(turn)], both = new Uint8Array(d.length * 2); both.set(d); both.set(f, d.length);
    const made = await crafted('carve', both, { ground: ground.join() }); c.deep = made ? new Float32Array(made) : chisel(d, f, ground); c.ink = x.canvas; carved.push(c); if (carved.length > 6) { const old = carved.shift(); old.deep = old.ink = old.carving = null; } return true;
  } catch { c.carving = null; return false; }
}
const relief = (deep, u, v) => {
  const x = u * (ETCH - 1), y = v * (ETCH - 1), a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, at = (i, j) => deep[Math.min(ETCH - 1, j) * ETCH + Math.min(ETCH - 1, i)];
  return (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q;
};
function engrave(cv, c, day) {
  const size = Math.round(Math.min(1700, Math.max(innerWidth * .74, innerHeight * 1.12) * Math.min(1.5, devicePixelRatio || 1))), x = cv.getContext('2d'), rows = 104, step = size / rows, N = 230; cv.width = cv.height = size; x.beginPath();
  for (let r = 0; r < rows; r++) {
    const top = [], low = [], v = (r + .5) / rows;
    for (let i = 0; i <= N; i++) { const u = i / N, wave = Math.sin(u * 15 + v * 9) * step * .42 + Math.sin(u * 6.3 - v * 14) * step * .5, t = step * (.05 + relief(c.deep, u, v) ** .85 * .8) / 2, y = v * size + wave; top.push([u * size, y - t]); low.push([u * size, y + t]); }
    top.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); for (let i = N; i >= 0; i--) x.lineTo(low[i][0], low[i][1]); x.closePath();
  }
  x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--acc'); x.fill(); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = .5; x.imageSmoothingQuality = 'high'; x.drawImage(c.ink, 0, 0, size, size);
  x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; const fade = x.createRadialGradient(size * .5, size * .46, size * .16, size * .5, size * .46, size * .52); fade.addColorStop(0, '#000'); fade.addColorStop(.55, '#000b'); fade.addColorStop(1, '#0000'); x.fillStyle = fade; x.fillRect(0, 0, size, size);
}
const drop = cv => { cv.remove(); cv.width = cv.height = 0; };
async function print() {
  const on = !!S.stage && !idle(), c = nowCover(), want = on ? [S.now, isDay(), innerWidth, innerHeight].join() : ''; if (!on || !sea || silk.on) return;
  const box = sea; if (box.print === want) return; box.print = want; const cut = c.deep || await (c.carving ||= carve(c)); if (!cut || box.print !== want) return;
  await new Promise(r => requestAnimationFrame(r)); if (box.print !== want || !box.isConnected) return; const cv = document.createElement('canvas'), old = box.querySelector('.etch'); cv.className = 'etch'; engrave(cv, c, isDay()); box.append(cv);
  move(cv, [{ opacity: 0 }, { opacity: getComputedStyle(cv).opacity }], { duration: 900 }); if (old) move(old, [{ opacity: getComputedStyle(old).opacity }, { opacity: 0 }], { duration: 500, fill: 'forwards' })?.finished.catch(() => {}).finally(() => drop(old)) ?? drop(old);
  const next = TRACKS[S.queue[0]] && COVERS[TRACKS[S.queue[0]].cover]; if (next && !next.deep) setTimeout(() => { next.carving ||= carve(next); }, 1800);
}
let printT = 0; addEventListener('resize', () => { clearTimeout(printT); printT = setTimeout(print, 260); });
