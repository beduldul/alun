const { event: { listen, emitTo }, window: W } = window.__TAURI__, win = W.getCurrentWindow(), root = document.documentElement, box = document.getElementById('line'), bar = document.getElementById('bar');
const act = a => emitTo('main', 'float-do', { act: a }), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), svg = d => `<svg viewBox="0 0 24 24">${d}</svg>`, EASE = 'cubic-bezier(.2,.8,.2,1)';
let song = { id: null, lines: [], title: '' }, beat = { pos: 0, at: Date.now(), playing: false }, shown = null, live = null, timer = 0, rest = 0, intro = 0;
const now = () => beat.pos + (beat.playing ? (Date.now() - beat.at) / 1000 : 0), calm = () => root.classList.contains('calm');
const settle = () => { let o = null; try { o = JSON.parse(localStorage.getItem('alun-set')).still; } catch {} root.classList.toggle('calm', o ?? (/Mac/.test(navigator.userAgent) && matchMedia('(prefers-reduced-motion:reduce)').matches)); };
settle(); addEventListener('storage', e => { if (e.key === 'alun-font') { wear(JSON.parse(e.newValue)); fontReady(FONT).then(() => { shown = null; turn(); }); } else settle(); }); document.addEventListener('contextmenu', e => e.preventDefault());

function draw(l) {
  const el = document.createElement('div'), words = l.ws?.length ? l.ws : l.text.split(/\s+/).map(text => ({ text })), sings = !!l.ws?.length && !calm(); el.className = 'ln one' + (sings ? '' : ' still');
  el.innerHTML = `<span class="ws">${words.map(w => `<span class="w"><u>${esc(w.text)}</u>${sings ? `<i aria-hidden="true"><b>${esc(w.text)}</b></i>` : ''}</span>`).join(' ')}</span>${l.rd ? `<span class="rd">${esc(l.rd)}</span>` : ''}`; box.append(el);
  const room = box.clientWidth, wide = Math.max(...[...el.children].map(x => x.scrollWidth), el.firstChild.getBoundingClientRect().width), k = Math.min(1, room / wide); if (k < 1) { el.style.setProperty('--fs', `${35 * Math.max(.62, k)}px`); if (k < .62) el.classList.remove('one'); }
  const notes = sings ? [...el.querySelectorAll('.w')].flatMap((w, n) => { const o = { delay: words[n].s * 1000, duration: words[n].d * 1000, fill: 'both' }, i = w.lastElementChild; return [i.animate([{ transform: 'translate3d(-100%,0,0)' }, { transform: 'none' }], o), i.firstElementChild.animate([{ transform: 'translate3d(100%,0,0)' }, { transform: 'none' }], o)]; }) : [];
  return { el, notes, from: l.s ?? l.t };
}
function keep() { if (!live) return; const at = (now() - live.from) * 1000; for (const a of live.notes) { beat.playing ? a.play() : a.pause(); a.currentTime = Math.min(Math.max(at, -1e6), a.effect.getComputedTiming().endTime); } }
function show(l, key) {
  if (shown === key) return; shown = key; const old = live; live = l ? draw(l) : null; const o = { easing: EASE, fill: 'both' };
  if (old) { old.notes.forEach(a => a.pause()); calm() ? old.el.remove() : old.el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(0,${l ? -20 : 0}px,0)` }], { ...o, duration: l ? 300 : 700, easing: 'cubic-bezier(.4,0,.8,.6)' }).finished.catch(() => {}).then(() => old.el.remove()); }
  if (live && !calm()) live.el.animate([{ opacity: 0, transform: 'translate3d(0,22px,0)' }, { opacity: 1, transform: 'none' }], { ...o, duration: 560, delay: old ? 90 : 0 });
  keep();
}
function turn() {
  clearTimeout(timer); const p = now(), l = song.lines; let i = l.length - 1; while (i >= 0 && l[i].t > p + .01) i--;
  const it = l[i], left = intro - Date.now();
  if (it?.text) show(it, `${song.id}${song.lap}:${i}`); else if (left > 0 && song.title) show({ t: 0, text: song.title, rd: song.artist }, song.id + 'title'); else show(null, null);
  const next = l[i + 1], waits = [left > 0 ? left : 1e9, next && beat.playing ? Math.max(8, (next.t - p) * 1000) : 1e9], ms = Math.min(...waits); if (ms < 1e9) timer = setTimeout(turn, ms + 4);
}
listen('float-words', ({ payload: s }) => {
  const fresh = s.id !== song.id; song = s; for (const v in s.vars) root.style.setProperty('--' + v, s.vars[v]); if (fresh) intro = Date.now() + 4200; turn();
});
listen('float-beat', ({ payload: b }) => {
  const was = beat; beat = b; clearTimeout(rest); if (was.playing !== b.playing) document.getElementById('go').innerHTML = svg(b.playing ? '<path d="M8.500 6.500v11M15.500 6.500v11"/>' : '<path d="M8 6v12l10-6z"/>');
  if (b.playing) root.classList.remove('hush'); else rest = setTimeout(() => root.classList.add('hush'), 3500); keep(); turn();
});
bar.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) act('raise'); });
let moved; win.onMoved(({ payload: p }) => { clearTimeout(moved); moved = setTimeout(() => act(`words-at:${p.x},${p.y}`), 400); });
document.getElementById('go').innerHTML = svg('<path d="M8 6v12l10-6z"/>'); fontReady(FONT).then(() => act('hello:words'));
