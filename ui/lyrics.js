// Lirik: diambil dari LRCLIB saat diperlukan, tidak pernah disimpan ke repo.
// LRCLIB hanya memberi waktu per baris, jadi gerak per kata adalah perkiraan dari panjang kata.
const L = { id: null, state: 'none', lines: [], i: -1, timer: 0, free: 0, cache: new Map() };

// Kata-kata contoh untuk data contoh. Tulisan sendiri, bukan lirik lagu mana pun.
const DEMO = ['Streetlights fold into the water', 'I keep the evening in my coat', '', 'Every window hums a colour', 'And we go wherever it floats', 'Hold still, the tide is turning', 'It knows the long way home', '', 'Leave the door a little open', 'Let the salt air find the room', 'We were louder than the harbour', 'We were lighter than the moon', 'Hold still, the tide is turning', 'It knows the long way home'];
const demo = sec => { const n = Math.ceil(sec / 5.2); return Array.from({ length: n }, (_, i) => ({ t: 3 + i * 5.2, text: DEMO[i % DEMO.length] })); };

function parseLrc(s) {
  const o = [];
  for (const row of s.split('\n')) {
    const tags = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]; if (!tags.length) continue;
    const text = row.replace(/\[[^\]]*\]/g, '').replace(/<\d+:[\d.]+>/g, '').trim();
    for (const m of tags) o.push({ t: +m[1] * 60 + +m[2], text });
  }
  return o.sort((a, b) => a.t - b.t);
}

async function fetchLyrics(t) {
  const q = o => 'https://lrclib.net/api/' + o.path + '?' + new URLSearchParams(o.q), name = parts(t.title)[0], artist = t.a0 || t.artist.split(', ')[0];
  const get = async u => { const r = await fetch(u); if (r.status === 404) return null; if (!r.ok) throw Error(r.status); return r.json(); };
  let x = await get(q({ path: 'get', q: { track_name: t.title, artist_name: artist, album_name: t.album, duration: t.sec } }));
  if (!x?.syncedLyrics) { const near = (await get(q({ path: 'search', q: { track_name: name, artist_name: artist } })) || []).filter(y => Math.abs(y.duration - t.sec) < 4).sort((a, b) => !!b.syncedLyrics - !!a.syncedLyrics || Math.abs(a.duration - t.sec) - Math.abs(b.duration - t.sec)); x = near[0]?.syncedLyrics ? near[0] : x || near[0]; }
  if (!x) return { state: 'none', lines: [] };
  if (x.instrumental) return { state: 'instrumental', lines: [] };
  if (x.syncedLyrics) return { state: 'synced', lines: parseLrc(x.syncedLyrics) };
  return x.plainLyrics ? { state: 'plain', lines: x.plainLyrics.split('\n').map(text => ({ t: 0, text })) } : { state: 'none', lines: [] };
}

async function loadLyrics() {
  const t = TRACKS[S.now], id = S.now; if (L.id === id) return;
  clearTimeout(L.timer); Object.assign(L, { id, state: 'loading', lines: [], i: -1, free: 0 }); build();
  let got = L.cache.get(id);
  if (!got) {
    if (!S.live) got = { state: 'synced', lines: demo(t.sec), credit: 'Sample words. Connect Spotify for real lyrics.' };
    else if (t.ep) got = { state: 'none', lines: [] };
    else try { got = await fetchLyrics(t); got.credit = 'Lyrics from LRCLIB'; } catch { got = { state: 'error', lines: [] }; }
    if (got.state !== 'error') L.cache.set(id, got);
  }
  if (L.id !== id) return; // lagu sudah berganti saat menunggu
  Object.assign(L, got, { i: -1 }); if (got.state === 'synced') shape(t.sec);
  build(); peek();
}

// Hitung berapa lama tiap baris dinyanyikan dan sisipkan jeda instrumental
function shape(sec) {
  const raw = L.lines.filter((l, i, a) => l.text || i === 0 || a[i - 1].text), o = [];
  raw.forEach((l, i) => {
    const end = raw[i + 1]?.t ?? sec, gap = end - l.t;
    if (!l.text) { if (gap > 3.5) o.push({ t: l.t, end, dots: true }); return; }
    if (!o.length && l.t > 4) o.push({ t: 0, end: l.t, dots: true });
    const sing = Math.min(gap * .94, .7 + l.text.length * .105);
    o.push({ t: l.t, end, sing, text: l.text });
    if (gap - sing > 7) { o.at(-1).end = l.t + sing + .6; o.push({ t: l.t + sing + .6, end, dots: true }); }
  });
  L.lines = o;
}

function words(l) {
  const w = l.text.split(/\s+/), all = w.reduce((a, x) => a + x.length + 1.5, 0); let at = 0;
  return w.map(x => { const d = (x.length + 1.5) / all * l.sing, s = `<span class="w" style="--d:${at.toFixed(2)}s;--t:${Math.max(.18, d).toFixed(2)}s">${esc(x)}<i aria-hidden="true"><b>${esc(x)}</b></i></span>`; at += d; return s; }).join(' ');
}

function build() {
  let box = $('.lx'); const show = S.stage && S.sing && !still();
  if (show && box.firstElementChild && !box.querySelector('.lnone:empty')) {
    const old = box; box = document.createElement('div'); old.before(box); old.classList.remove('lx'); old.classList.add('lold');
    old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(0,${way * -46}px,0)` }], { duration: 420, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'both' }).finished.catch(() => {}).finally(() => old.remove());
  }
  box.className = 'lx set ' + L.state;
  const say = { loading: '', none: 'No lyrics for this song yet.', instrumental: 'This one is instrumental.', error: 'Couldn’t reach the lyrics service.' }[L.state];
  box.innerHTML = say != null ? `<p class="lnone">${say}</p>${L.state === 'error' ? '<button class="main-play" data-act="relyric">Try again</button>' : ''}`
    : L.lines.map((l, i) => l.dots ? `<div class="ln dots" data-i="${i}" style="--t:${(l.end - l.t).toFixed(2)}s"><i></i><i></i><i></i></div>` : L.state === 'plain' ? `<p class="ln">${esc(l.text) || '&nbsp;'}</p>` : `<button class="ln" data-i="${i}" data-act="line:${i}" tabindex="-1">${words(l)}</button>`).join('') + `<p class="ln credit">${L.credit || ''}</p>`;
  if (L.state === 'synced') { L.i = -1; syncLyrics(true); }
  box.offsetWidth; box.classList.remove('set'); soak();
  if (show && L.state !== 'loading') move(box, [{ opacity: 0, transform: `translate3d(0,${way * 40}px,0)` }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 120, fill: 'backwards' });
}

const now = () => S.pos - S.loff;
function syncLyrics(jump) {
  clearTimeout(L.timer); if (L.state !== 'synced') return; if (S.off) { if (L.i !== -1) { L.i = -1; light(true, -1); peek(); } return; } // cuplikan dan iklan: waktunya tidak cocok dengan lirik
  const p = now(); let i = L.lines.length - 1; while (i >= 0 && L.lines[i].t > p + .02) i--;
  if (i !== L.i || jump) { const same = i === L.i; L.i = i; light(jump, p, same); peek(); }
  $('.lx').classList.toggle('hold', !S.playing);
  const nxt = L.lines[i + 1]; if (S.playing && nxt) L.timer = setTimeout(syncLyrics, Math.max(16, (nxt.t - p) * 1000));
}

function light(jump, p) {
  if (!S.stage || !S.sing) return;
  const els = [...$('.lx').children], on = els[Math.max(0, L.i)]; if (!on) return;
  const y = $('.lyrics').clientHeight * .36 - on.offsetTop - on.offsetHeight / 2 + L.free;
  const TONE = [1, .5, .4, .31, .22, .13, .05, 0];
  els.forEach((el, j) => {
    const d = j - L.i, far = Math.abs(d), hide = far > 9 && !L.free;
    el.classList.toggle('far', hide); el.classList.toggle('on', d === 0); el.classList.toggle('past', d < 0);
    el.style.setProperty('--y', y + 'px'); if (hide) return;
    el.style.setProperty('--a', (TONE[far] ?? 0) * (d < 0 ? .7 : 1)); el.style.setProperty('--b', Math.min(3, far * .7).toFixed(1)); el.style.setProperty('--w', jump || far > 8 ? '0ms' : Math.max(0, d + 1) * 38 + 'ms');
  });
  // Mulai atau lanjutkan gerak kata tepat di posisi lagu
  if (L.i >= 0) { const l = L.lines[L.i], el = els[L.i]; el.style.setProperty('--o', (l.t - p).toFixed(3) + 's'); if (jump) { el.classList.add('rest'); el.offsetWidth; el.classList.remove('rest'); } }
}

function peek() {
  const el = $('.peek'); if (!el) return;
  const l = L.state === 'synced' ? L.lines[L.i] : null, txt = l && !l.dots ? l.text : '';
  el.classList.toggle('mute', L.state !== 'synced'); if (el.dataset.t === txt && el.firstChild) return; el.dataset.t = txt;
  const s = document.createElement('span'); s.textContent = txt || (L.state === 'synced' ? '•••' : ''); el.replaceChildren(s); move(s, [{ transform: 'translateY(80%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420 });
}

Object.assign(ACT, {
  line: i => { S.pos = L.lines[i].t + S.loff + .01; L.free = 0; $('.lyrics').classList.remove('browse'); if (!S.playing) S.playing = true; tick(true); render(); out('seek', S.pos); },
  relyric: () => { L.id = null; loadLyrics(); },
});

// Gulir untuk melihat-lihat, lalu kembali sendiri ke baris yang dinyanyikan
let backT;
$('.lyrics').addEventListener('wheel', e => {
  if (L.state !== 'synced') return; e.preventDefault();
  const h = $('.lx').scrollHeight; L.free = Math.max(-h, Math.min(h, L.free - e.deltaY)); $('.lyrics').classList.add('browse'); light(true, now());
  clearTimeout(backT); backT = setTimeout(() => { L.free = 0; $('.lyrics').classList.remove('browse'); light(false, now()); }, 2600);
}, { passive: false });
addEventListener('resize', () => syncLyrics(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncLyrics(true); });

render();
