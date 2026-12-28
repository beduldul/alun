const L = { id: null, state: 'none', lines: [], rows: [], i: -1, y: 0, timer: 0, free: 0, guess: false, cache: new Map(), jobs: new Map() };
const nap = ms => new Promise(r => setTimeout(r, ms));

const plainly = s => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
let sheetNo = 0;
async function fetchLyrics(t, wanted) {
  if (!TA) return { state: 'none', lines: [] };
  const job = ++sheetNo, watch = setInterval(() => { if (!wanted()) { clearInterval(watch); invoke('lyrics_drop', { job }); } }, 200);
  try { const got = await invoke('lyrics', { job, song: { title: t.title, artist: t.artist, lead: t.a0 || t.artist.split(', ')[0], album: t.album, sec: t.sec } }); got.read &&= new Map(Object.entries(got.read)); return got; } finally { clearInterval(watch); }
}
const aligned = (base, taps, sec) => invoke('lyrics_lines', { base, taps, sec });

function lyricsOf(id) {
  if (L.cache.has(id)) return L.cache.get(id);
  if (!L.jobs.has(id)) L.jobs.set(id, (async () => {
    const t = TRACKS[id]; if (t.idle || t.ep) return { state: 'none', lines: [] };
    try { const got = await fetchLyrics(t, () => id === S.now || id === S.queue[0]); got.credit = got.guess ? 'Lyrics from LRCLIB. The timing is an estimate. Click the line you hear to line it up.' : 'Lyrics from LRCLIB'; L.cache.set(id, got); if (L.cache.size > 80) L.cache.delete(L.cache.keys().next().value); return got; }
    catch { return { state: 'error', lines: [] }; } finally { L.jobs.delete(id); }
  })());
  return L.jobs.get(id);
}
async function loadLyrics() {
  const t = TRACKS[S.now], id = S.now; if (L.id === id) return; const kept = store.get('timing', {})[id] || 0; if (kept !== S.loff) { S.loff = kept; setTimeout(render); }
  clearTimeout(L.timer); clearTimeout(L.again); Object.assign(L, { id, state: 'loading', lines: [], i: -1, free: 0, guess: false, read: null }); build();
  if (!L.cache.has(id)) { await nap(L.fast ? 260 : 0); L.fast = true; clearTimeout(L.calm); L.calm = setTimeout(() => { L.fast = false; }, 2500); if (L.id !== id) return; }
  const got = await lyricsOf(id); if (L.id !== id) return;
  const taps = got.guess && store.get('taps', {})[id], lines = taps?.length && await aligned(got.lines, taps, t.sec).catch(() => null); if (L.id !== id) return;
  Object.assign(L, { guess: false }, got, { i: -1, base: got.lines, lines: lines || got.shown || got.lines });
  build(); peek();
  if (got.state === 'error') { L.tries = (L.tries || 0) + 1; if (L.tries < 5) L.again = setTimeout(() => { if (L.id === id && L.state === 'error') ACT.relyric(true); }, 6000 * L.tries); return; }
  L.tries = 0; L.again = setTimeout(() => { const n = S.queue[0]; if (L.id === id && TRACKS[n] && !L.cache.has(n)) lyricsOf(n); }, 2500);
}

const said = l => { const t = SET.read && L.read?.get(l.text); return t ? `<span class="rd">${esc(t)}</span>` : ''; };
const wordsOf = l => l.ws?.map(x => x.text) ?? l.text.split(/\s+/), leanText = l => `<span class="ws">${wordsOf(l).map(x => `<span class="w">${esc(x)}</span>`).join(' ')}${said(l)}</span>`;
const lineText = l => { const w = wordsOf(l); return `<span class="blur" aria-hidden="true">${w.map(x => `<span class="w">${esc(x)}</span>`).join(' ')}${said(l)}</span><span class="ws">${w.map(x => `<span class="w"><u>${esc(x)}</u>${l.ws ? `<i aria-hidden="true"><b>${esc(x)}</b></i>` : ''}</span>`).join(' ')}${said(l)}</span>`; };
const verseOf = (l, i) => l.dots ? `<div class="ln dots" data-i="${i}" style="--t:${(l.end - l.t).toFixed(2)}s"><i></i><i></i><i></i></div>` : `<button class="ln" data-i="${i}" data-act="line:${i}" tabindex="-1">${leanText(l)}</button>`;
const creditOf = () => `<p class="ln credit">${L.credit || ''}</p>`, rowOf = el => ({ el, sharp: null, blur: null, y: null, a: null, c: null, on: false, run: null, notes: null, shown: true });
const hushed = () => /none|instrumental|error/.test(L.state) && !idle();

function build() {
  let box = $('.lx'); const show = S.stage && S.sing && !still(), gone = L.rows, turn = L.turn = (L.turn || 0) + 1, slow = show && L.state === 'synced' && !document.hidden, from = performance.now(); L.rows = [];
  if (show && box.firstElementChild && !box.querySelector('.lnone:empty')) {
    const old = box; box = document.createElement('div'); old.before(box); old.classList.remove('lx'); old.classList.add('lold');
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(0,${way * -46}px,0)` }], { duration: 420, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'both' }).finished.catch(() => {}).finally(() => { gone.forEach(rest); old.remove(); });
  } else gone.forEach(rest);
  box.className = 'lx set ' + L.state + (L.guess ? ' guess' : ''); box.style.transform = ''; $('.app').classList.toggle('wordless', hushed());
  const say = { loading: '', none: 'No lyrics out there for this one yet.', instrumental: 'No words in this one. Just listen.', error: 'Couldn’t reach the lyrics service.' }[L.state];
  box.innerHTML = say != null ? `<p class="lnone">${say}</p>${L.state === 'error' ? '<button class="main-play" data-act="relyric">Try again</button>' : ''}`
    : slow ? '' : L.lines.map(verseOf).join('') + creditOf();
  const seat = rows => { L.rows = rows; gauge(); L.i = -1; syncLyrics(true); }, done = () => {
    window.worded?.(true); box.offsetWidth; box.classList.remove('set'); soak();
    if (show && L.state !== 'loading') move(box, [{ opacity: 0, transform: `translate3d(0,${way * 40}px,0)` }, { opacity: 1, transform: 'none' }], { duration: 620, delay: Math.max(0, 120 - performance.now() + from), fill: 'backwards' });
  };
  if (slow) { box.style.opacity = 0; syncLyrics(true); laid(box, () => L.turn === turn).then(rows => { if (!rows) return; seat(rows); box.style.opacity = ''; done(); }); return; }
  if (L.state === 'synced') seat([...box.children].map(rowOf)); done();
}
async function laid(box, ours) {
  const rows = [], put = html => { const n = box.children.length; box.insertAdjacentHTML('beforeend', html); rows.push(...[...box.children].slice(n).map(el => { el.classList.add('far'); return { ...rowOf(el), shown: false }; })); };
  for (let i = 0; i < L.lines.length; i += 9) { await nextFrame(); if (!ours()) return; put(L.lines.slice(i, i + 9).map((l, n) => verseOf(l, i + n)).join('')); }
  put(creditOf()); const near = rows.map((r, j) => [r, j]).filter(([, j]) => Math.abs(j - L.i) < 9);
  for (let i = 0; i < near.length; i += 5) { await nextFrame(); if (!ours()) return; for (const [r, j] of near.slice(i, i + 5)) wake(r, L.lines[j]); }
  await nextFrame(); return ours() && rows;
}
function wake(r, l) { if (r.sharp || !l || l.dots) return; r.el.innerHTML = lineText(l); r.sharp = r.el.querySelector('.ws'); r.blur = r.el.querySelector('.blur'); r.c = null; }
const gauge = () => { L.high = $('.lyrics').clientHeight; for (const r of L.rows) { r.h = r.el.offsetHeight; r.mid = r.el.offsetTop + r.h / 2; } };

const now = () => S.pos - S.loff;
function syncLyrics(jump) {
  const seen = S.stage && S.sing; if (seen && !L.seen) jump = true; L.seen = seen;
  clearTimeout(L.timer); if (L.state !== 'synced') return; if (S.off) { if (L.i !== -1) { L.i = -1; light(true); peek(); } return; }
  const p = now(); let i = L.lines.length - 1; while (i >= 0 && L.lines[i].go > p + .01) i--;
  if (L.i > 0 && i === L.i - 1 && L.lines[L.i].go - p < .8) i = L.i;
  if (i !== L.i || jump) { L.i = i; light(jump); peek(); }
  $('.lx').classList.toggle('hold', !S.playing); if (seen) keepTime(p);
  const nxt = L.lines[i + 1]; if (S.playing && nxt) L.timer = setTimeout(syncLyrics, Math.max(8, (nxt.go - p) * 1000));
}

const SWING = 7.6, SETTLE = .97, TURN = SWING * Math.sqrt(1 - SETTLE * SETTLE), GLIDE = 1.2;
const beat0 = () => document.timeline.currentTime / 1000;
function swing(s, t) {
  if (t < s.at && s.prev) return swing(s.prev, t);
  const d = Math.max(0, t - s.at), a = s.x - s.to, b = (s.v + SETTLE * SWING * a) / TURN, e = Math.exp(-SETTLE * SWING * d), c = Math.cos(TURN * d), n = Math.sin(TURN * d);
  return [s.to + e * (a * c + b * n), e * ((b * TURN - SETTLE * SWING * a) * c - (a * TURN + SETTLE * SWING * b) * n)];
}
const pose = y => `translate3d(0,${y.toFixed(2)}px,0)`, stay = x => ({ at: 0, x, v: 0, to: x, prev: null });
function place(r, y) { r.run?.cancel(); r.run = null; r.y = stay(y); r.el.style.transform = pose(y); }
function curve([a, u], [b, v], span) {
  const far = 3 * (b - a) / span; return Math.abs(b - a) < .05 ? 'linear' : `cubic-bezier(.3333,${(u / far).toFixed(4)},.6667,${(1 - v / far).toFixed(4)})`;
}
function aim(r, y, wait) {
  if (r.y.to === y) return;
  const t = beat0(), at = t + wait, long = wait + GLIDE, knots = [...(wait ? [0] : []), ...Array.from({ length: 13 }, (_, i) => wait + (i / 12) ** 1.4 * GLIDE)];
  const was = r.y, [x, v] = swing(was, at); if (t >= was.at) was.prev = null; r.y = { at, x, v, to: y, prev: was };
  const path = knots.map(d => swing(r.y, t + d)), last = knots.length - 1, frames = knots.map((d, i) => ({ offset: Math.min(1, d / long), transform: pose(i === last ? y : path[i][0]), easing: i === last ? 'linear' : curve(path[i], path[i + 1], knots[i + 1] - d) }));
  r.el.style.transform = pose(y); const run = r.el.animate(frames, { duration: long * 1000 }); run.startTime = t * 1000; r.run?.cancel(); r.run = run;
}

const TONE = [1, .52, .42, .32, .22, .13, .05, 0], NEAR = [1, .8, .62, .46, .3, .16, .06, 0], CLEAR = [1, .78, .5, .26, .1, 0, 0, 0];
const inSight = r => { const y = r.mid + L.y + L.free; return y > L.high * -.5 && y < L.high * 1.5; };
function unveil(ahead) {
  L.rows.forEach((r, j) => {
    const d = j - L.i, show = (d > -8 && d < 8 + ahead) || (!!L.free && inSight(r)); if (show === r.shown) return;
    r.shown = show; r.el.classList.toggle('far', !show); if (show) { place(r, L.y); r.a = 0; r.el.style.opacity = 0; } else if (r.notes) rest(r);
  });
}
function light(jump) {
  if (!S.stage || !S.sing || !L.rows.length) return;
  const on = L.rows[Math.max(0, L.i)]; if (!on) return; if (!L.high || !on.h) gauge();
  jump ||= still(); const y = L.high * .36 - on.mid, before = L.y, roof = innerWidth > 820 ? 92 : -1e9, tone = L.guess ? NEAR : TONE, box = $('.lx'); L.y = y; if (jump) box.classList.add('set');
  if (jump || L.free) unveil(0);
  L.rows.forEach((r, j) => {
    const d = j - L.i, far = Math.abs(d); if (r.on !== (d === 0)) { r.on = d === 0; r.el.classList.toggle('on', r.on); } if (!r.shown) { if (far > 7) return; r.shown = true; r.el.classList.remove('far'); place(r, before); }
    const a = (tone[far] ?? 0) * (d < 0 ? .75 * Math.min(1, Math.max(0, (r.mid + y - roof) / 70)) : 1), c = CLEAR[far] ?? 0, top = r.mid + Math.min(y, before) - r.h / 2;
    if (jump || !r.y || far > 7 || top > L.high) place(r, y); else aim(r, y, Math.min(8, Math.max(0, d + 1)) * .02);
    if (far < 9) wake(r, L.lines[j]); if (r.a !== a) { r.a = a; r.el.style.opacity = a.toFixed(3); } if (r.sharp && r.c !== c) { r.c = c; r.sharp.style.opacity = c; r.blur.style.opacity = 1 - c; }
    if (r.notes && (jump || d < 0 || d > 1)) { if (jump) rest(r); else setTimeout(() => { if (L.rows[L.i] !== r && L.rows[L.i + 1] !== r) rest(r); }, 700); }
  });
  const p = now(); if (L.i >= 0) { on.el.style.setProperty('--o', (L.lines[L.i].t - p).toFixed(3) + 's'); tune(L.i, p); }
  clearTimeout(L.soon); const next = L.i + 1; if (jump) tune(next, p); L.soon = setTimeout(() => { if (L.i + 1 !== next || !L.rows.length) return; unveil(1); if (!jump) tune(next, now()); }, 480);
  if (jump) { box.offsetWidth; box.classList.remove('set'); }
}

const WIPE = [{ transform: 'translate3d(-100%,0,0)' }, { transform: 'none' }], POUR = [{ transform: 'translate3d(100%,0,0)' }, { transform: 'none' }];
function tune(i, p) {
  const l = L.lines[i], r = L.rows[i]; if (!l?.ws || !r?.shown || r.notes || still() || !S.stage || !S.sing) return;
  r.el.classList.add('near'); r.notes = [];
  wake(r, l); r.sharp.querySelectorAll('.w').forEach((w, n) => {
    const { s, d } = l.ws[n], ink = w.lastElementChild, o = { delay: s * 1000, duration: d * 1000, fill: 'both' };
    r.notes.push(ink.animate(WIPE, o), ink.firstElementChild.animate(POUR, o));
  });
  for (const a of r.notes) { if (!S.playing) a.pause(); a.currentTime = (p - l.t) * 1000; }
}
function rest(r) { r.notes?.forEach(a => a.cancel()); r.notes = null; r.el.classList.remove('near'); }
function keepTime(p) {
  for (const i of [L.i, L.i + 1]) {
    const l = L.lines[i], r = L.rows[i], tail = r?.notes?.at(-1); if (!tail) continue;
    const at = (p - l.t) * 1000, slip = Math.abs((tail.currentTime ?? at) - Math.min(at, tail.effect.getComputedTiming().endTime)) > 70;
    for (const a of r.notes) { if (S.playing ? a.playState === 'paused' : a.playState === 'running') S.playing ? a.play() : a.pause(); if (slip) a.currentTime = at; }
  }
}

function peek() {
  const el = $('.peek'); if (!el) return;
  const timed = L.state === 'synced' && !L.guess, l = timed ? L.lines[L.i] : null, txt = l && !l.dots ? l.text : '';
  el.classList.toggle('mute', !timed); if (el.dataset.t === txt && el.firstChild) return; el.dataset.t = txt;
  const s = document.createElement('span'); s.textContent = txt || (timed ? '•••' : ''); const live = [...el.children].filter(x => !x.bye), old = live.at(-1); live.forEach(x => x !== old && x.remove()); if (old && performance.now() - old.born < 130 && !still()) { old.textContent = s.textContent; return; } s.born = performance.now();
  if (!old?.textContent || still()) { live.forEach(x => x.remove()); el.append(s); return void (txt && move(s, [{ opacity: 0, transform: 'translate3d(0,16px,0)' }, { opacity: 1, transform: 'none' }], { duration: 460 })); }
  old.bye = true; el.append(s); old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0,-12px,0)' }], { duration: 300, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' }).finished.catch(() => {}).finally(() => old.remove());
  move(s, [{ opacity: 0, transform: 'translate3d(0,14px,0)' }, { opacity: 1, transform: 'none' }], { duration: 640, delay: 170, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
}

async function lineUp(i) {
  const all = store.get('taps', {}), t = now(), mine = [...(all[L.id] || []).filter(([j, s]) => (j < i && s < t) || (j > i && s > t)), [i, t]].sort((a, b) => a[0] - b[0]); delete all[L.id]; all[L.id] = mine;
  store.set('taps', Object.fromEntries(Object.entries(all).slice(-200))); const { id } = L, lines = await aligned(L.base, mine, TRACKS[id].sec).catch(() => null); if (!lines || L.id !== id) return; L.lines = lines; L.i = i; light(false); syncLyrics(); toast('Lined up. The lyrics follow from here.');
}
const unbrowse = calmly => { const had = L.free; clearTimeout(backT); L.free = 0; $('.lyrics').classList.remove('browse'); $('.lx').style.transform = ''; if (had && calmly) move($('.lx'), [{ transform: `translate3d(0,${had}px,0)` }, { transform: 'none' }], { duration: 720, easing: 'cubic-bezier(.3,1.02,.4,1)' }); if (had) light(false); };

Object.assign(ACT, {
  line: i => { if (!L.lines[i]) return; unbrowse(true); if (L.guess) return lineUp(+i); S.pos = L.lines[i].t + S.loff + .01; if (!S.playing) S.playing = true; L.glide = true; tick(true); L.glide = false; render(); out('seek', S.pos); },
  relyric: again => { if (again !== true) L.tries = 0; L.id = null; loadLyrics(); },
});

let backT;
$('.lyrics').addEventListener('wheel', e => {
  if (L.state !== 'synced' || !L.rows.length) return; e.preventDefault(); const fresh = !L.free, end = L.rows.at(-1).mid + L.y - L.high * .5, top = L.rows[0].mid + L.y - L.high * .3;
  L.free = Math.max(-Math.max(0, end), Math.min(Math.max(0, -top), L.free - e.deltaY * (e.deltaMode ? 32 : 1))) || .01; $('.lyrics').classList.add('browse'); if (fresh) light(false); else unveil(0); $('.lx').style.transform = `translate3d(0,${L.free}px,0)`;
  clearTimeout(backT); backT = setTimeout(() => unbrowse(true), 2600);
}, { passive: false });
addEventListener('resize', () => { gauge(); syncLyrics(true); });
document.fonts.ready.then(() => { gauge(); syncLyrics(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncLyrics(true); });

render();
