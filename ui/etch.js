const ETCH = 176;
const carved = [];
const lookOf = c => { const b = c.base || { l: .5, c: 0, h: 0 }, turn = b.h * Math.PI / 180; return { src: c.src, hd: c.hd || null, ground: [b.l, b.c * Math.cos(turn), b.c * Math.sin(turn)] }; };
async function wrought(name, c, more = {}) {
  const core = window.__TAURI__?.core; if (!core || !c.src) throw Error('no cover'); await c.job; const look = lookOf(c), ask = look => core.invoke(name, { look, ...more });
  try { return await ask(look); } catch { await Promise.all([...new Set([c.src, c.hd])].filter(Boolean).map(s => lend(s).catch(() => {}))); }
  try { return await ask(look); } catch { return ask({ ...look, hd: null }); }
}
async function carve(c) {
  try { c.deep = new Float32Array(await wrought('cover_deep', c)); carved.push(c); if (carved.length > 6) { const old = carved.shift(); old.deep = old.carving = null; } return true; } catch { c.carving = null; return false; }
}
let warmT = 0; const soon = fine => { clearTimeout(warmT); warmT = setTimeout(() => { const c = COVERS[TRACKS[S.queue[0]]?.cover]; if (/^http/.test(c?.src) && c !== nowCover()) wrought('cover_ready', c, { fine }).catch(() => {}); }, 1800); };
const relief = (deep, u, v) => {
  const x = u * (ETCH - 1), y = v * (ETCH - 1), a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, at = (i, j) => deep[Math.min(ETCH - 1, j) * ETCH + Math.min(ETCH - 1, i)];
  return (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q;
};
async function print() {
  const on = !!S.stage && !idle(), c = nowCover(), want = on ? [S.now, isDay(), innerWidth, innerHeight].join() : ''; if (!on || !sea || silk.on) return;
  const box = sea; if (box.print === want) return; box.print = want; const late = () => box.print !== want || !box.isConnected;
  try {
    await c.job; await new Promise(r => requestAnimationFrame(r)); if (late()) return; const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); dot.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--acc'); dot.fillRect(0, 0, 1, 1);
    const size = Math.round(Math.min(1700, Math.max(innerWidth * .74, innerHeight * 1.12) * Math.min(1.5, devicePixelRatio || 1))), made = await wrought('cover_etch', c, { size, color: [...dot.getImageData(0, 0, 1, 1).data.slice(0, 3)] }); if (late()) return;
    const el = new Image(), old = [...box.querySelectorAll('.etch')]; el.className = 'etch'; el.alt = ''; el.draggable = false; el.src = URL.createObjectURL(new Blob([made], { type: 'image/png' })); try { await el.decode(); } finally { URL.revokeObjectURL(el.src); } if (late()) return;
    box.append(el); move(el, [{ opacity: 0 }, { opacity: getComputedStyle(el).opacity }], { duration: 900 }); for (const o of old) move(o, [{ opacity: getComputedStyle(o).opacity }, { opacity: 0 }], { duration: 500, fill: 'forwards' })?.finished.catch(() => {}).finally(() => o.remove()) ?? o.remove(); soon(false);
  } catch { if (box.print === want) box.print = ''; }
}
let printT = 0; addEventListener('resize', () => { clearTimeout(printT); printT = setTimeout(print, 260); });
