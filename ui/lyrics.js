const L = { id: null, state: 'none', lines: [], rows: [], i: -1, y: 0, timer: 0, free: 0, guess: false, cache: new Map(), jobs: new Map() };
const nap = ms => new Promise(r => setTimeout(r, ms));

function parseLrc(s) {
  const o = [];
  for (const row of s.split('\n')) {
    const tags = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]; if (!tags.length) continue;
    const text = row.replace(/\[[^\]]*\]/g, '').replace(/<\d+:[\d.]+>/g, '').trim();
    for (const m of tags) o.push({ t: +m[1] * 60 + +m[2], text });
  }
  return o.sort((a, b) => a.t - b.t);
}

const bare = v => { v = v.trim(); if (v[0] === "'") return v.slice(1, -1).replace(/''/g, "'"); if (v[0] !== '"') return v; try { return JSON.parse(v); } catch { return v.slice(1, -1); } };
function parseWords(s) {
  const o = []; let on = false, line = null, word = null;
  for (const row of s.split('\n')) {
    if (/^[a-z]/.test(row)) { on = row.startsWith('lines:'); continue; }
    const m = on && row.match(/^( *)(- )?(text|start_ms|end_ms): ?(.*)$/); if (!m) continue;
    const [, pad, dash, key, v] = m;
    if (dash) { if (pad) line?.words.push(word = { text: bare(v) }); else { o.push(line = { text: bare(v).trim(), words: [] }); word = null; } }
    else if (key !== 'text') { const at = pad.length > 2 ? word : line; if (at) at[key === 'start_ms' ? 't' : 'end'] = v / 1000; }
  }
  for (const l of o) {
    const w = []; let glue = false;
    for (const x of l.words) { const text = x.text.trim(), last = w.at(-1); if (!text || !(x.t >= (last?.t ?? 0))) { glue = false; continue; } if (last) last.end = Math.min(last.end ?? x.t, x.t); if (glue && !/^\s/.test(x.text) && !/[\u3000-\u9fff\uac00-\ud7ff]/.test(text)) { last.text += text; last.end = x.end; } else w.push({ ...x, text }); glue = !/\s$/.test(x.text); }
    l.words = w; if (w.length) w.at(-1).end = Math.max(w.at(-1).t + .2, l.end ?? w.at(-1).t + .5);
  }
  return o.filter(l => l.t >= 0).sort((a, b) => a.t - b.t);
}

const plainly = s => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
async function askLyrics(path, q, wanted) {
  for (let n = 0; ; n++) {
    if (!wanted()) throw Error('skipped');
    const r = await fetch(`https://lrclib.net/api/${path}?${new URLSearchParams(q)}`); if (r.ok) return r.json(); if (r.status === 404) return null;
    if (n > 4 || (r.status !== 429 && r.status < 500)) throw Error(r.status);
    await nap(((+r.headers.get('retry-after') || 1) + n * .7) * 1000);
  }
}
async function fetchLyrics(t, wanted) {
  const name = parts(t.title)[0], core = name.replace(/\s*[([].*?[)\]]/g, '').trim() || name, artist = t.a0 || t.artist.split(', ')[0], all = t.artist.split(', ').map(plainly).filter(Boolean), key = plainly(core);
  const kin = x => { const by = plainly(`${x.artistName}${x.trackName}`), n = plainly(x.trackName || ''); return all.some(a => by.includes(a)) && (n.includes(key) || (n && key.includes(n))); };
  const off = x => Math.abs((x.duration || t.sec) - t.sec), rank = x => { const d = off(x); return x.hasWordSync && x.lyricsfile && d <= 2.5 ? d * .01 : x.syncedLyrics && d <= 3 ? 1 + d : x.instrumental && d <= 3 ? 9 : x.syncedLyrics && d <= 45 ? 10 + d * .1 : x.plainLyrics ? 20 + d * .1 : x.syncedLyrics ? 40 + d * .1 : 99; };
  const found = [], add = x => found.push(...[x].flat().filter(Boolean)), best = () => found.sort((a, b) => rank(a) - rank(b))[0];
  const got = await askLyrics('get', { track_name: t.title, artist_name: artist, album_name: t.album, duration: Math.round(t.sec) }, wanted); add(got);
  if (!got?.hasWordSync) add((await askLyrics('search', { track_name: core, artist_name: artist }, wanted) ?? []));
  if (!found.length || rank(best()) > 5) { const more = await askLyrics('search', { q: `${core} ${artist}` }, wanted); add(Array.isArray(more) ? more.filter(kin) : []); }
  const x = best(), r = x ? rank(x) : 99; if (!x || r === 99) return { state: 'none', lines: [] };
  if (r === 9) return { state: 'instrumental', lines: [] };
  if (r < 1) { const lines = parseWords(x.lyricsfile); if (lines.length) return { state: 'synced', lines }; }
  if (x.syncedLyrics && off(x) <= 3) return { state: 'synced', lines: parseLrc(x.syncedLyrics) };
  const lines = x.syncedLyrics ? parseLrc(x.syncedLyrics).filter(l => l.text) : pace(x.plainLyrics, t.sec);
  return lines.length ? { state: 'synced', guess: true, lines } : { state: 'none', lines: [] };
}

function pace(s, sec) {
  const rows = s.split('\n').map(x => x.trim()), o = []; let gap = false, sum = 0;
  for (const text of rows) { if (!text || /^[[(][^\])]*[\])]$/.test(text) && /verse|chorus|bridge|intro|outro|hook|refrain/i.test(text)) { gap = o.length > 0; continue; } const lead = gap ? 80 : 0, long = 30 + Math.min(60, text.length); gap = false; sum += lead + long; o.push({ text, lead, long }); }
  let at = Math.min(24, sec * .07); const k = Math.min(.3, (sec - Math.min(14, sec * .08) - at) / sum);
  return o.map(({ text, lead, long }) => { const t = at + lead * k; at = t + long * k; return { t, text }; });
}
function retime(base, taps, sec) {
  if (!taps.length) return base.map(l => ({ ...l }));
  const b = base.map(l => l.t), [i0, t0] = taps[0], [iz, tz] = taps.at(-1), room = Math.max(2, sec - 3 - tz), need = b.at(-1) - b[iz], k = need > room ? room / need : 1;
  return base.map((l, i) => { if (i <= i0) return { ...l, t: Math.max(0, b[i0] ? Math.max(t0 - (b[i0] - b[i]), t0 * b[i] / b[i0] * .5) : t0) }; if (i >= iz) return { ...l, t: tz + (b[i] - b[iz]) * k }; const n = taps.findIndex(x => x[0] > i), [ia, ta] = taps[n - 1], [ib, tb] = taps[n]; return { ...l, t: ta + (tb - ta) * (b[i] - b[ia]) / (b[ib] - b[ia] || 1) }; });
}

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
  clearTimeout(L.timer); clearTimeout(L.again); Object.assign(L, { id, state: 'loading', lines: [], i: -1, free: 0, guess: false }); build();
  if (!L.cache.has(id)) { await nap(L.fast ? 260 : 0); L.fast = true; clearTimeout(L.calm); L.calm = setTimeout(() => { L.fast = false; }, 2500); if (L.id !== id) return; }
  const got = await lyricsOf(id); if (L.id !== id) return;
  Object.assign(L, { guess: false }, got, { i: -1 }); if (L.guess) { L.base = got.lines; L.lines = retime(L.base, store.get('taps', {})[id] || [], t.sec); } if (got.state === 'synced') shape(t.sec);
  build(); peek();
  if (got.state === 'error') { L.tries = (L.tries || 0) + 1; if (L.tries < 5) L.again = setTimeout(() => { if (L.id === id && L.state === 'error') ACT.relyric(true); }, 6000 * L.tries); return; }
  L.tries = 0; L.again = setTimeout(() => { const n = S.queue[0]; if (L.id === id && TRACKS[n] && !L.cache.has(n)) lyricsOf(n); }, 2500);
}

function shape(sec) {
  const raw = L.lines.filter((l, i, a) => l.text || i === 0 || a[i - 1].text), o = [];
  raw.forEach((l, i) => {
    const end = raw[i + 1]?.t ?? sec, gap = Math.max(.1, end - l.t), before = o.at(-1);
    if (L.guess) return o.push({ t: l.t, go: l.t, end, text: l.text });
    if (!l.text) { if (gap > 3.5) o.push({ t: l.t, go: l.t, end, dots: true }); return; }
    if (!o.length && l.t > 4) o.push({ t: 0, go: 0, end: l.t, dots: true });
    const timed = l.words?.length, sing = timed ? l.words.at(-1).end - l.t : Math.min(gap * .94, .7 + l.text.length * .105), last = o.at(-1), free = last ? l.t - (last.dots ? 0 : last.t + last.sing) : 0;
    o.push({ t: l.t, go: l.t - Math.min(.26, Math.max(.06, free)), end, sing, text: l.text, ws: timed ? l.words.map(w => ({ text: w.text, s: w.t - l.t, d: Math.max(.12, w.end - w.t) })) : spread(l.text, sing) });
    if (gap - sing > 7) { o.at(-1).end = l.t + sing + .6; o.push({ t: l.t + sing + .6, go: l.t + sing + .6, end, dots: true }); }
  });
  L.lines = o;
}
function spread(text, sing) {
  const w = text.split(/\s+/), all = w.reduce((a, x) => a + x.length + 1.5, 0); let at = 0;
  return w.map(x => { const d = (x.length + 1.5) / all * sing, o = { text: x, s: at, d: Math.max(.18, d) }; at += d; return o; });
}

const wordsOf = l => l.ws?.map(x => x.text) ?? l.text.split(/\s+/), leanText = l => `<span class="ws">${wordsOf(l).map(x => `<span class="w">${esc(x)}</span>`).join(' ')}</span>`;
const lineText = l => { const w = wordsOf(l); return `<span class="blur" aria-hidden="true">${w.map(x => `<span class="w">${esc(x)}</span>`).join(' ')}</span><span class="ws">${w.map(x => `<span class="w"><u>${esc(x)}</u>${l.ws ? `<i aria-hidden="true"><b>${esc(x)}</b></i>` : ''}</span>`).join(' ')}</span>`; };
const hushed = () => /none|instrumental|error/.test(L.state) && !idle();

function build() {
  let box = $('.lx'); const show = S.stage && S.sing && !still(), gone = L.rows; L.rows = [];
  if (show && box.firstElementChild && !box.querySelector('.lnone:empty')) {
    const old = box; box = document.createElement('div'); old.before(box); old.classList.remove('lx'); old.classList.add('lold');
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(0,${way * -46}px,0)` }], { duration: 420, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'both' }).finished.catch(() => {}).finally(() => { gone.forEach(rest); old.remove(); });
  } else gone.forEach(rest);
  box.className = 'lx set ' + L.state + (L.guess ? ' guess' : ''); box.style.transform = ''; $('.app').classList.toggle('wordless', hushed());
  const say = { loading: '', none: 'No lyrics out there for this one yet.', instrumental: 'No words in this one. Just listen.', error: 'Couldn’t reach the lyrics service.' }[L.state];
  box.innerHTML = say != null ? `<p class="lnone">${say}</p>${L.state === 'error' ? '<button class="main-play" data-act="relyric">Try again</button>' : ''}`
    : L.lines.map((l, i) => l.dots ? `<div class="ln dots" data-i="${i}" style="--t:${(l.end - l.t).toFixed(2)}s"><i></i><i></i><i></i></div>` : `<button class="ln" data-i="${i}" data-act="line:${i}" tabindex="-1">${leanText(l)}</button>`).join('') + `<p class="ln credit">${L.credit || ''}</p>`;
  if (L.state === 'synced') { L.rows = [...box.children].map(el => ({ el, sharp: null, blur: null, y: null, k: null, a: null, c: null, on: false, run: null, notes: null, shown: true })); gauge(); L.i = -1; syncLyrics(true); }
  box.offsetWidth; box.classList.remove('set'); soak();
  if (show && L.state !== 'loading') move(box, [{ opacity: 0, transform: `translate3d(0,${way * 40}px,0)` }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 120, fill: 'backwards' });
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

const SWING = 9.6, SETTLE = .87, TURN = SWING * Math.sqrt(1 - SETTLE * SETTLE), REST = .94;
const beat0 = () => document.timeline.currentTime / 1000;
function swing(s, t) {
  if (t < s.at && s.prev) return swing(s.prev, t);
  const d = Math.max(0, t - s.at), a = s.x - s.to, b = (s.v + SETTLE * SWING * a) / TURN, e = Math.exp(-SETTLE * SWING * d), c = Math.cos(TURN * d), n = Math.sin(TURN * d);
  return [s.to + e * (a * c + b * n), e * ((b * TURN - SETTLE * SWING * a) * c - (a * TURN + SETTLE * SWING * b) * n)];
}
const pose = (y, k) => `translate3d(0,${y.toFixed(2)}px,0) scale(${k.toFixed(4)})`, stay = x => ({ at: 0, x, v: 0, to: x, prev: null });
function place(r, y, k) { r.run?.cancel(); r.run = null; r.y = stay(y); r.k = stay(k); r.el.style.transform = pose(y, k); }
function curve([a, u], [b, v], span) {
  const far = 3 * (b - a) / span; return Math.abs(b - a) < .05 ? 'linear' : `cubic-bezier(.3333,${(u / far).toFixed(4)},.6667,${(1 - v / far).toFixed(4)})`;
}
function aim(r, y, k, wait) {
  if (r.y.to === y && r.k.to === k) return;
  const t = beat0(), at = t + wait, long = wait + .98, knots = [...(wait ? [0] : []), ...Array.from({ length: 11 }, (_, i) => wait + (i / 10) ** 1.45 * .98)];
  for (const [key, to] of [['y', y], ['k', k]]) { const was = r[key], [x, v] = swing(was, at); if (t >= was.at) was.prev = null; r[key] = { at, x, v, to, prev: was }; }
  const path = knots.map(d => swing(r.y, t + d)), last = knots.length - 1, frames = knots.map((d, i) => ({ offset: Math.min(1, d / long), transform: i === last ? pose(y, k) : pose(path[i][0], swing(r.k, t + d)[0]), easing: i === last ? 'linear' : curve(path[i], path[i + 1], knots[i + 1] - d) }));
  r.el.style.transform = pose(y, k); const run = r.el.animate(frames, { duration: long * 1000 }); run.startTime = t * 1000; r.run?.cancel(); r.run = run;
}

const TONE = [1, .52, .42, .32, .22, .13, .05, 0], NEAR = [1, .8, .62, .46, .3, .16, .06, 0], CLEAR = [1, .78, .5, .26, .1, 0, 0, 0];
function light(jump) {
  if (!S.stage || !S.sing || !L.rows.length) return;
  const on = L.rows[Math.max(0, L.i)]; if (!on) return; if (!L.high || !on.h) gauge();
  jump ||= still(); const y = L.high * .36 - on.mid, before = L.y, roof = innerWidth > 820 ? 92 : -1e9, tone = L.guess ? NEAR : TONE, box = $('.lx'); L.y = y; if (jump) box.classList.add('set');
  const reveal = ahead => L.rows.forEach((r, j) => {
    const d = j - L.i, show = !!L.free || (d > -8 && d < 8 + ahead); if (show === r.shown) return;
    r.shown = show; r.el.classList.toggle('far', !show); if (show) { place(r, L.y, REST); r.a = 0; r.el.style.opacity = 0; } else if (r.notes) rest(r);
  });
  if (jump || L.free) reveal(0);
  L.rows.forEach((r, j) => {
    const d = j - L.i, far = Math.abs(d); if (r.on !== (d === 0)) { r.on = d === 0; r.el.classList.toggle('on', r.on); } if (!r.shown) { if (far > 7) return; r.shown = true; r.el.classList.remove('far'); place(r, before, REST); }
    const k = d === 0 ? 1 : REST, a = (tone[far] ?? 0) * (d < 0 ? .75 * Math.min(1, Math.max(0, (r.mid + y - roof) / 70)) : 1), c = CLEAR[far] ?? 0, top = r.mid + Math.min(y, before) - r.h / 2;
    if (jump || !r.y || far > 7 || top > L.high) place(r, y, k); else aim(r, y, k, Math.min(8, Math.max(0, d + 1)) * .034);
    if (far < 9) wake(r, L.lines[j]); if (r.a !== a) { r.a = a; r.el.style.opacity = a.toFixed(3); } if (r.sharp && r.c !== c) { r.c = c; r.sharp.style.opacity = c; r.blur.style.opacity = 1 - c; }
    if (r.notes && (jump || d < 0 || d > 1)) { if (jump) rest(r); else setTimeout(() => { if (L.rows[L.i] !== r && L.rows[L.i + 1] !== r) rest(r); }, 700); }
  });
  const p = now(); if (L.i >= 0) { on.el.style.setProperty('--o', (L.lines[L.i].t - p).toFixed(3) + 's'); tune(L.i, p); }
  clearTimeout(L.soon); const next = L.i + 1; if (jump) tune(next, p); L.soon = setTimeout(() => { if (L.i + 1 !== next || !L.rows.length) return; reveal(1); if (!jump) tune(next, now()); }, 480);
  if (jump) { box.offsetWidth; box.classList.remove('set'); }
}

const WIPE = [{ transform: 'translate3d(-100%,0,0)' }, { transform: 'none' }], POUR = [{ transform: 'translate3d(100%,0,0)' }, { transform: 'none' }], LIFT = [{ transform: 'none' }, { transform: 'translate3d(0,-.045em,0)' }], BLOOM = [{ transform: 'none' }, { transform: 'translate3d(0,-.06em,0) scale(1.055)', offset: .6 }, { transform: 'translate3d(0,-.045em,0)' }];
function tune(i, p) {
  const l = L.lines[i], r = L.rows[i]; if (!l?.ws || !r?.shown || r.notes || still() || !S.stage || !S.sing) return;
  r.el.classList.add('near'); r.notes = [];
  wake(r, l); [...r.sharp.children].forEach((w, n) => {
    const { s, d } = l.ws[n], ink = w.lastElementChild, o = { delay: s * 1000, duration: d * 1000, fill: 'both' }, held = d > .95;
    r.notes.push(ink.animate(WIPE, o), ink.firstElementChild.animate(POUR, o), w.animate(held ? BLOOM : LIFT, { ...o, duration: Math.max(held ? d + .3 : .5, d) * 1000, easing: held ? 'ease-in-out' : 'cubic-bezier(.3,0,.3,1)' }));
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
  old.bye = true; el.append(s); old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0,-14px,0)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).finally(() => old.remove());
  move(s, [{ opacity: 0, transform: 'translate3d(0,16px,0)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 130, fill: 'backwards' });
}

function lineUp(i) {
  const all = store.get('taps', {}), t = now(), mine = [...(all[L.id] || []).filter(([j, s]) => (j < i && s < t) || (j > i && s > t)), [i, t]].sort((a, b) => a[0] - b[0]); delete all[L.id]; all[L.id] = mine;
  store.set('taps', Object.fromEntries(Object.entries(all).slice(-200))); L.lines = retime(L.base, mine, TRACKS[L.id].sec); shape(TRACKS[L.id].sec); L.i = i; light(false); syncLyrics(); toast('Lined up. The lyrics follow from here.');
}
const unbrowse = calmly => { const had = L.free; clearTimeout(backT); L.free = 0; $('.lyrics').classList.remove('browse'); $('.lx').style.transform = ''; if (had && calmly) move($('.lx'), [{ transform: `translate3d(0,${had}px,0)` }, { transform: 'none' }], { duration: 720, easing: 'cubic-bezier(.3,1.02,.4,1)' }); if (had) light(false); };

Object.assign(ACT, {
  line: i => { if (!L.lines[i]) return; unbrowse(true); if (L.guess) return lineUp(+i); S.pos = L.lines[i].t + S.loff + .01; if (!S.playing) S.playing = true; L.glide = true; tick(true); L.glide = false; render(); out('seek', S.pos); },
  relyric: again => { if (again !== true) L.tries = 0; L.id = null; loadLyrics(); },
});

let backT;
$('.lyrics').addEventListener('wheel', e => {
  if (L.state !== 'synced') return; e.preventDefault(); const fresh = !L.free, end = L.rows.at(-1).mid + L.y - L.high * .5, top = L.rows[0].mid + L.y - L.high * .3;
  L.free = Math.max(-Math.max(0, end), Math.min(Math.max(0, -top), L.free - e.deltaY * (e.deltaMode ? 32 : 1))) || .01; $('.lyrics').classList.add('browse'); if (fresh) light(false); $('.lx').style.transform = `translate3d(0,${L.free}px,0)`;
  clearTimeout(backT); backT = setTimeout(() => unbrowse(true), 2600);
}, { passive: false });
addEventListener('resize', () => { gauge(); syncLyrics(true); });
document.fonts.ready.then(() => { gauge(); syncLyrics(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncLyrics(true); });

render();
