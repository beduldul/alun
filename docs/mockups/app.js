// Mockup sekali pakai: satu DOM, tiga arah tampilan lewat [data-arah] di CSS.
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const wide = () => innerWidth >= 1120;

const ARAH = {
  glass: 'Floating glass over the colours of the song.',
  noir: 'All black. The covers do the talking. Swipe or use the arrow keys.',
  deck: 'A turntable you can touch. Drag the arm to seek, turn the knob for volume.',
  gallery: 'Your music hung on a quiet wall.',
  sleeve: 'An open record sleeve: the song on the left, your library on the right.',
  studio: 'Compact and fast. Everything you open becomes a tab.',
  tide: 'The whole window takes its colour from the song. Try changing tracks.',
  daylight: 'Light, quiet, close to a native Mac app. The player floats.',
  stacks: 'Your library is a stack of tape spines. Open one and it slides out.',
};

const S = {
  arah: ARAH[location.hash.slice(1)] ? location.hash.slice(1) : 'glass',
  now: 't1', playing: true, pos: 42, queue: ['t2', 't3', 't4', 't5', 't6', 't7'], recent: ['t9', 't8', 't10'],
  liked: new Set(LISTS.liked.tracks), hist: [{ v: 'home' }], hi: 0, filter: 'All',
  tab: 'queue', panel: false, car: 0, tabs: [], shuffle: false, repeat: false, vol: 70, device: 'This Mac',
};
const view = () => S.hist[S.hi];

const I = {
  play: '<path d="M7 4.5v15l12.5-7.5z"/>', pause: '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/>',
  next: '<path d="M5 5v14l10-7zM16.5 5h2.7v14h-2.7z"/>', prev: '<path d="M19 5v14L9 12zM4.8 5h2.7v14H4.8z"/>',
  shuffle: '<path class="l" d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c2 0 3.300-1.600 4.400-3.500M13.600 9.500C14.600 8 15.800 7 17.500 7H21M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500"/>',
  repeat: '<path class="l" d="M4 12V9.500A2.500 2.500 0 0 1 6.500 7H20M17.500 4.500 20 7l-2.500 2.500M20 12v2.500a2.500 2.500 0 0 1-2.500 2.500H4M6.500 14.500 4 17l2.500 2.500"/>',
  heart: '<path class="l" d="M12 20C5 15 3.500 11.500 4.200 8.500 5.100 5 10 4.300 12 8c2-3.700 6.900-3 7.800.500.700 3-.800 6.500-7.800 11.500z"/>',
  search: '<circle class="l" cx="10.500" cy="10.500" r="6"/><path class="l" d="m15 15 5 5"/>',
  back: '<path class="l" d="m14.500 5-7 7 7 7"/>', fwd: '<path class="l" d="m9.500 5 7 7-7 7"/>',
  home: '<path class="l" d="M4 11 12 4l8 7v9h-5.500v-5.500h-5V20H4z"/>',
  queue: '<path class="l" d="M4 6h16M4 11h16M4 16h9M17 14v6l4-3z"/>',
  device: '<rect class="l" x="7" y="3" width="10" height="18" rx="2.500"/><path class="l" d="M11 17.500h2"/>',
  mac: '<rect class="l" x="5" y="5" width="14" height="10" rx="1.500"/><path class="l" d="M2.500 18.500h19"/>',
  vol: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="l" d="M15 9a4 4 0 0 1 0 6M17.500 6.500a8 8 0 0 1 0 11"/>',
  expand: '<path class="l" d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  mini: '<rect class="l" x="3" y="5" width="18" height="14" rx="2.500"/><rect x="12" y="11.500" width="6.500" height="5" rx="1"/>',
  close: '<path class="l" d="m6 6 12 12M18 6 6 18"/>',
};
const dev = d => d === 'This Mac' ? 'mac' : 'device';
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const btn = (act, icon, label, o = {}) => `<button class="ib ${o.cls || ''}" data-act="${act}" data-k="${o.k || act}" aria-label="${esc(label)}" title="${esc(label)}"${o.on == null ? '' : ` aria-pressed="${o.on}"`}${o.off ? ' disabled' : ''}>${ic(icon)}</button>`;
const cov = (c, cls = '') => `<img class="cov ${cls}" src="${esc(COVERS[c].src)}" alt="" draggable="false">`;

// Piringan digambar sendiri dan keluar dari balik cover. Covernya tidak disentuh.
const rec = (c, on) => `<div class="rec ${on ? 'out' : ''}"><i class="disc"><b></b></i>${cov(c, 'big')}</div>`;
const WAVE = `<svg class="wave" viewBox="0 0 1200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 6${'q6-7 12 0t12 0'.repeat(50)}"/></svg>`;

/* ---------- bagian jendela ---------- */
function side() {
  const cur = view();
  return `<div class="nav">
    <button data-act="go:home" data-k="n-home" ${cur.v === 'home' ? 'aria-current="page"' : ''}>${ic('home')}<span>Home</span></button>
    <button data-act="focus-search" data-k="n-search" ${cur.v === 'search' ? 'aria-current="page"' : ''}>${ic('search')}<span>Search</span></button>
  </div>
  <h2>Library</h2>
  <ul class="lib">${SIDE.map((id, i) => { const p = LISTS[id], c = COVERS[p.cover];
    return `<li style="--h:${c.h};--c:${c.c};--i:${[0, 5, 2, 7, 1, 4, 6, 3][i % 8]}"><button data-act="open:${id}" data-k="s-${id}" title="${esc(p.name)}" ${cur.id === id ? 'aria-current="page"' : ''}>${cov(p.cover)}<span class="nm">${esc(p.name)}</span><span class="sub">${sub(p)}</span></button></li>`; }).join('')}</ul>`;
}

const songs = n => `${n} ${n === 1 ? 'song' : 'songs'}`;
const sub = p => p.kind === 'Artist' ? 'Artist' : p.kind === 'Album' ? `Album by ${esc(p.by)}` : p.own ? songs(p.id === 'liked' ? p.total ?? S.liked.size : p.total ?? p.tracks.length) : `By ${esc(p.by)}`;
// "Song (feat. X)" -> judul besar + keterangan kecil
const parts = t => { const m = t.match(/^(.+?)\s*[([]((?:feat|ft|with)\b.*?)[)\]]/i) || t.match(/^(.+?) - (.+)$/); return m ? [m[1], m[2]] : [t, '']; };
const big = (t, tag = 'h1') => { const [a, f] = parts(t); return `<${tag} class="fit" data-fit="${esc(a)}" aria-label="${esc(t)}">${esc(a)}</${tag}>${f ? `<p class="feat">${esc(f)}</p>` : ''}`; };
const card = id => { const p = LISTS[id]; return `<li class="card"><button class="open" data-act="open:${id}" data-k="c-${id}">${cov(p.cover, 'big')}<span class="nm">${esc(p.name)}</span><span class="sub">${p.kind === 'Album' ? esc(p.by) : sub(p)}</span></button></li>`; };

function home() {
  if (HOMES[S.arah] && S.filter === 'All') return HOMES[S.arah]();
  const f = S.filter, show = k => f === 'All' || f === k;
  const t = TRACKS[S.now], [rec1, artists, albums] = HOME.rows.map(r => r[2]);
  return `<div class="chips" role="group" aria-label="Filter">${[['All', 'All'], ['Playlist', 'Playlists'], ['Artist', 'Artists'], ['Album', 'Albums']].map(([x, n]) => `<button data-act="filter:${x}" data-k="f-${x}" aria-pressed="${f === x}">${n}</button>`).join('')}</div>
  ${f === 'All' ? `<section class="lead">${rec(t.cover, S.playing)}<div class="words">${big(t.title)}<p class="by">${esc(t.artist)}</p></div></section>` : ''}
  <ul class="quick">${HOME.quick.filter(id => show(LISTS[id].kind)).map(id => { const p = LISTS[id]; return `<li><button data-act="open:${id}" data-k="q-${id}">${cov(p.cover)}<span class="nm">${esc(p.name)}</span></button></li>`; }).join('')}</ul>
  ${show('Playlist') ? `<section><h2>Recently played</h2><ul class="recent">${rec1.map(card).join('')}</ul></section>` : ''}
  ${show('Artist') ? `<section><h2>Artists you play most</h2><ul class="names">${artists.map(id => `<li><button data-act="open:${id}" data-k="c-${id}">${esc(LISTS[id].name)}</button></li>`).join('')}</ul></section>` : ''}
  ${show('Album') ? `<section><h2>Saved albums</h2><ul class="row albums">${albums.map(id => { const c = COVERS[LISTS[id].cover]; return card(id).replace('<li class="card"', `<li class="card" style="--h:${c.h};--c:${c.c}"`); }).join('')}</ul></section>` : ''}`;
}

const rowsOf = (ids, ctx) => `<ol class="tracks">${ids.map((id, i) => { const t = TRACKS[id], on = id === S.now;
  return `<li class="${on ? 'on' : ''}" draggable="true" data-id="${id}"><button class="tr" data-act="play:${id}:${ctx}" data-k="t-${ctx}-${id}" aria-label="Play ${esc(t.title)}, ${esc(t.artist)}"><span class="n">${on ? ic(S.playing ? 'vol' : 'pause') : i + 1}</span>${cov(t.cover)}<span class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${esc(t.artist)}</span></span><span class="al">${esc(t.album)}</span><span class="du">${mmss(t.sec)}</span></button>${btn(`like:${id}`, 'heart', S.liked.has(id) ? 'Remove from Liked songs' : 'Add to Liked songs', { on: S.liked.has(id), k: `l-${ctx}-${id}` })}${btn(`add:${id}`, 'queue', 'Add to queue', { k: `a-${ctx}-${id}` })}</li>`; }).join('')}</ol>`;

function list(id) {
  const p = LISTS[id], c = COVERS[p.cover], ids = id === 'liked' ? Object.keys(TRACKS).filter(t => S.liked.has(t)) : p.tracks;
  const total = ids.reduce((a, t) => a + TRACKS[t].sec, 0), here = ids.includes(S.now) && S.ctx === id;
  return `<header class="hero ${here && S.playing ? 'live' : ''}">${rec(p.cover, here && S.playing)}<div><h1 class="fit" data-fit="${esc(p.name)}">${esc(p.name)}</h1>
    <p>${p.kind === 'Artist' ? 'Popular songs' : `${p.kind} by ${esc(p.by)}`}${ids.length ? `, ${songs(p.total ?? ids.length)}${(p.total ?? ids.length) > ids.length ? '' : `, ${Math.round(total / 60)} min`}` : ''}</p>
    <div class="acts">${ids.length ? `<button class="main-play" data-act="${here ? 'toggle' : `play:${ids[0]}:${id}`}" data-k="hero-play">${ic(here && S.playing ? 'pause' : 'play')}${here && S.playing ? 'Pause' : 'Play'}</button>` : ''}<span class="ext">Open in Spotify</span></div></div></header>
  ${ids.length ? rowsOf(ids, id) : p.load && !p.done ? '<p class="empty">Loading songs…</p>' : p.own ? '<p class="empty">No songs here yet.</p>' : `<p class="empty">Spotify only shares the track list with this playlist’s owner. You can still play it.</p>`}`;
}

const find = q => { q = q.trim().toLowerCase(); if (S.res && S.res.q === q) return S.res; const m = s => s.toLowerCase().includes(q);
  return q ? { tracks: Object.values(TRACKS).filter(t => m(t.title) || m(t.artist) || m(t.album)).map(t => t.id), lists: Object.values(LISTS).filter(p => m(p.name) || m(p.by)).map(p => p.id) } : { tracks: [], lists: [] }; };

function search(q) {
  const r = find(q);
  if (!q.trim()) return `<h1>Search</h1><p class="empty">Songs, artists, albums and playlists.</p><ul class="row wrap">${HOME.rows[1][2].map(card).join('')}</ul>`;
  if (!r.tracks.length && !r.lists.length) return `<h1>Nothing for “${esc(q)}”</h1><p class="empty">Check the spelling, or try just the artist’s name.</p>`;
  return `<h1>${esc(q)}</h1>${r.tracks.length ? `<section><h2>Songs</h2>${rowsOf(r.tracks.slice(0, 10), 'cari')}</section>` : ''}${r.lists.length ? `<section><h2>Artists, albums and playlists</h2><ul class="row wrap">${r.lists.map(card).join('')}</ul></section>` : ''}`;
}

function panel() {
  const t = TRACKS[S.now], ids = S.tab === 'queue' ? S.queue : S.recent;
  return `<div class="tabs"><button data-act="tab:queue" data-k="tab-q" aria-pressed="${S.tab === 'queue'}">Queue</button><button data-act="tab:recent" data-k="tab-r" aria-pressed="${S.tab === 'recent'}">Recent</button>${btn('panel', 'close', 'Close', { k: 'panel-x' })}</div>
  <div class="scroll">${S.tab === 'queue' ? `<h3>Playing</h3><div class="np">${cov(t.cover)}<div class="ti words"><span class="nm">${esc(t.title)}</span><span class="sub">${esc(t.artist)}</span></div></div><h3>Next up</h3>` : ''}
  ${ids.length ? `<ul class="mini ${S.tab === 'queue' ? 'q' : ''}">${ids.map((id, i) => { const x = TRACKS[id]; return `<li data-id="${id}"><button data-act="${S.tab === 'queue' ? `jump:${i}` : `play:${id}:recent`}" data-k="p-${i}-${id}">${cov(x.cover)}<span class="ti"><span class="nm">${esc(x.title)}</span><span class="sub">${esc(x.artist)}</span></span></button></li>`; }).join('')}</ul>` : '<p class="empty">Nothing queued. Right-click a song to add it.</p>'}</div>`;
}

function stage() {
  const t = TRACKS[S.now];
  const nx = S.queue.slice(0, 3);
  return `${btn('stage', 'close', 'Close', { k: 'stage-x' })}<div class="upper">${rec(t.cover, S.playing)}<div class="next">${nx.length ? `<h3>Next up</h3><ul>${nx.map((id, i) => `<li><button data-act="jump:${i}" data-k="st-${i}"><span class="nm">${esc(parts(TRACKS[id].title)[0])}</span><span class="sub">${esc(TRACKS[id].artist)}</span></button></li>`).join('')}</ul>` : ''}</div></div><div class="words">${big(t.title)}<p class="by">${esc(t.artist)}</p></div>`;
}
const mini = () => { const t = TRACKS[S.now]; return `${cov(t.cover)}<div class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${esc(t.artist)}</span></div>${btn('toggle', S.playing ? 'pause' : 'play', S.playing ? 'Pause' : 'Play', { k: 'm-toggle' })}${btn('next', 'next', 'Next', { k: 'm-next' })}${btn('mini', 'close', 'Close mini player', { k: 'm-x' })}`; };

function player() {
  const t = TRACKS[S.now];
  return `<div class="cur"><button class="up" data-act="stage" data-k="stage" aria-label="Expand" title="Expand" aria-expanded="${!!S.stage}">${cov(t.cover)}</button><div class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${esc(t.artist)}</span></div>${btn(`like:${S.now}`, 'heart', S.liked.has(S.now) ? 'Remove from Liked songs' : 'Add to Liked songs', { on: S.liked.has(S.now), k: 'like-now' })}</div>
  <div class="ctl"><div class="bs">${btn('shuffle', 'shuffle', 'Shuffle', { on: S.shuffle })}${btn('prev', 'prev', 'Previous')}${btn('toggle', S.playing ? 'pause' : 'play', S.playing ? 'Pause' : 'Play', { cls: 'pp' })}${btn('next', 'next', 'Next')}${btn('repeat', 'repeat', 'Repeat song', { on: S.repeat })}</div>
  <div class="seek"><span id="pos">${mmss(S.pos)}</span><div class="track" style="--p:${S.pos / t.sec * 100}%"><span class="wv">${WAVE}</span><input id="seek" type="range" min="0" max="${t.sec}" value="${S.pos}" aria-label="Seek" data-k="seek"></div><span>${mmss(t.sec)}</span></div></div>
  <div class="ext2"><button class="dev" data-act="devices" data-k="devices" aria-haspopup="true">${ic(dev(S.device))}<span>${S.device}</span></button>${btn('mini', 'mini', 'Mini player', { on: !!S.mini, k: 'mini-btn' })}${btn('panel', 'queue', 'Queue', { on: S.panel, k: 'panel-btn' })}<span class="vol">${ic('vol')}<input id="vol" type="range" min="0" max="100" value="${S.vol}" aria-label="Volume" data-k="vol" style="--p:${S.vol}%"></span></div>`;
}

/* ---------- gambar ulang ---------- */
// Ubah hanya bagian yang berbeda, supaya animasi dan fokus tidak terputus.
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === 'INPUT' && !a.matches(':active')) a.value = b.getAttribute('value') ?? '';
  kids(a, b);
}
function kids(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => x[i] ? morph(x[i], n) : a.append(n));
  x.slice(y.length).forEach(n => n.remove());
}
const paint = (sel, html) => { const t = document.createElement('template'); t.innerHTML = html; kids($(sel), t.content); };

const calm = matchMedia('(prefers-reduced-motion:reduce)');
const EASE = 'cubic-bezier(.23,1,.32,1)';
const move = (el, frames, o) => calm.matches || !el ? null : el.animate(frames, { duration: 260, easing: EASE, ...o });

// Antrean: baris meluncur dari posisi lama ke posisi baru
const places = () => { const seen = {}, m = new Map(); document.querySelectorAll('.mini.q li').forEach(li => { const k = li.dataset.id + '#' + (seen[li.dataset.id] = (seen[li.dataset.id] || 0) + 1); m.set(k, [li, li.getBoundingClientRect().top]); }); return m; };

// Warna lagu baru menyebar dari titik yang kamu klik
let at = null, ground = '';
function flood(color) {
  const app = $('.app'), done = () => document.documentElement.style.setProperty('--ground', color);
  if (!ground || S.arah !== 'tide' || calm.matches) return done();
  const b = app.getBoundingClientRect(), [x, y] = at && performance.now() - at[2] < 600 ? [at[0] - b.left, at[1] - b.top] : [b.width / 2, b.height];
  const rad = Math.hypot(Math.max(x, b.width - x), Math.max(y, b.height - y)), f = document.createElement('i');
  f.className = 'flood'; f.style.cssText = `left:${x - rad}px;top:${y - rad}px;width:${rad * 2}px;height:${rad * 2}px;background:${color}`;
  app.prepend(f);
  f.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 900, easing: 'cubic-bezier(.3,.7,.2,1)' }).onfinish = () => { done(); f.remove(); };
}
// Judul mengisi lebar yang ada, satu atau dua baris, mana yang lebih besar
const ruler = document.createElement('span'); ruler.className = 'ruler'; document.body.append(ruler);
const sizes = new Map();
function measure(txt) { const k = S.arah + txt; if (!sizes.has(k)) { ruler.textContent = txt; sizes.set(k, ruler.offsetWidth / 100); } return sizes.get(k); }
function fit() {
  document.querySelectorAll('.fit').forEach(el => {
    const W = el.clientWidth, H = parseFloat(getComputedStyle(el).getPropertyValue('--max')) || 120, txt = el.dataset.fit, w = txt.split(' ');
    if (!W) return;
    let best = [Math.min(H, W / measure(txt)), [txt]];
    for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], z = Math.min(H * .74, W / Math.max(...l.map(measure))); if (z > best[0] * 1.12) best = [z, l]; }
    el.style.fontSize = Math.floor(best[0] * .985) + 'px'; el.replaceChildren(...best[1].map(x => { const b = document.createElement('span'); b.textContent = x + ' '; return b; }));
  });
}
document.fonts.ready.then(() => { sizes.clear(); fit(); });
document.fonts.addEventListener('loadingdone', () => { sizes.clear(); fit(); }); // huruf arah lain baru dimuat saat dipakai
new ResizeObserver(fit).observe($('.main'));
let lastView = '', lastNow = S.now, lastHi = 0, way = 1;
function render() {
  const key = document.activeElement?.dataset?.k, v = view(), sig = JSON.stringify([v.v, v.id]), app = $('.app'), before = places();
  const c = COVERS[TRACKS[S.now].cover], st = document.documentElement.style, k = c.c;
  const set = (n, l, ch, h) => st.setProperty(n, `oklch(${l} ${ch} ${h})`);
  const g = `oklch(.31 ${k * .82} ${c.h})`; if (g !== ground) { flood(g); ground = g; }
  set('--deep', .255, k * .72, c.h); set('--lift', .385, k * .85, c.h);
  set('--tone', .86, .11, c.h2); set('--strong', .5, Math.min(.15, k * 1.35 + .02), c.h); set('--wash', .955, k * .22, c.h);
  set('--vivid', .47, Math.min(.14, k * 1.3 + .015), c.h); set('--second', .5, Math.min(.13, k * 1.2 + .02), c.h2); set('--night', .17, k * .45, c.h);
  document.documentElement.dataset.arah = S.arah;
  app.classList.toggle('has-panel', S.panel); app.classList.toggle('staged', !!S.stage); app.classList.toggle('playing', S.playing);
  app.dataset.view = v.v; paint('.topnav', topnav());
  paint('.side', side());
  const html = v.v === 'home' ? home() : v.v === 'lib' ? library() : v.v === 'search' ? search(v.q) : list(v.id);
  if (sig !== lastView) {
    $('.view').innerHTML = html; $('.main').scrollTop = 0;
    if (lastView) move($('.view'), [{ opacity: 0, transform: `translateX(${S.hi < lastHi ? -22 : 22}px)` }, { opacity: 1, transform: 'none' }]);
    lastView = sig; lastHi = S.hi;
  } else paint('.view', html);
  paint('.panel', panel()); $('.panel').inert = !S.panel || S.stage;
  paint('.stage', stage()); $('.stage').inert = !S.stage;
  ['.top', '.side', '.main'].forEach(x => $(x).inert = S.stage);
  fit();
  paint('.player', player()); paint('.minip', mini()); $('.minip').hidden = !S.mini;
  for (const [id, [li, top]] of places()) if (before.has(id)) { const d = before.get(id)[1] - top; if (Math.abs(d) > 1) move(li, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320 }); }
  if (S.now !== lastNow) {
    lastNow = S.now;
    document.querySelectorAll('.cur .ti,.np .words,.lead .words,.stage .words,.minip .ti').forEach(el => move(el, [{ opacity: 0, transform: `translateX(${way * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 380 }));
  }
  const me = $('.me'); me.className = S.live ? 'me' : 'me join'; me.textContent = S.live ? S.me[0].toUpperCase() : 'Connect Spotify'; me.title = S.live ? S.me : 'Connect Spotify';
  $('.src').textContent = S.live ? 'Music data from Spotify.' : 'Sample library. Connect Spotify to see your own music and covers.';
  $('#cform').hidden = !!S.live; $('#cout').hidden = !S.live;
  $('#back').disabled = S.hi === 0; $('#fwd').disabled = S.hi === S.hist.length - 1;
  if (document.activeElement !== $('#q')) $('#q').value = v.v === 'search' ? v.q : '';
  document.querySelectorAll('.pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.arah === S.arah));
  $('.pick p').textContent = ARAH[S.arah];
  if (key && document.activeElement === document.body) document.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}
function go(v) { S.hist = [...S.hist.slice(0, S.hi + 1), v]; S.hi++; if (!wide()) S.panel = false; render(); }

function play(id, ctx) {
  if (id !== S.now) S.recent = [S.now, ...S.recent.filter(x => x !== S.now && x !== id)].slice(0, 12);
  if (ctx && LISTS[ctx]) { const l = ctx === 'liked' ? Object.keys(TRACKS).filter(t => S.liked.has(t)) : LISTS[ctx].tracks, i = l.indexOf(id); S.queue = [...l.slice(i + 1), ...l.slice(0, i)]; }
  S.queue = S.queue.filter(x => x !== id);
  if (ctx) { S.ctx = ctx; way = 1; }
  Object.assign(S, { now: id, pos: 0, playing: true }); render();
}
function next() { way = 1; if (!S.queue.length) { S.playing = false; S.pos = 0; return render(); }
  const i = S.shuffle ? Math.floor(Math.random() * S.queue.length) : 0, [id] = S.queue.splice(i, 1); play(id); }
function prev() { way = -1; if (S.pos > 3 || !S.recent.length) { S.pos = 0; return render(); }
  const id = S.recent.shift(); S.queue.unshift(S.now); Object.assign(S, { now: id, pos: 0, playing: true }); render(); }

let toastT; const toast = m => { const t = $('.toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800); };

const ACT = {
  car: i => { S.car = clamp(+i, 0, carousel().length - 1); render(); },
  begin: async id => { if (S.live && typeof fill === 'function') await fill(id); const t = id === 'liked' ? [...S.liked] : LISTS[id].tracks; t.length ? play(t[0], id) : ACT.open(id); },
  shut: id => { S.tabs = S.tabs.filter(x => x !== id); view().id === id ? go({ v: 'home' }) : render(); },
  go: v => go({ v }), open: id => { $('#launch').close(); S.tabs = uniqTabs(id); go({ v: 'list', id }); if (S.live) fill(id); }, filter: f => { S.filter = f; render(); },
  play: (id, ctx) => { $('#launch').close(); play(id, ctx); }, toggle: () => { S.playing = !S.playing; render(); }, next, prev,
  jump: i => { const [id] = S.queue.splice(+i, 1); play(id); },
  shuffle: () => { S.shuffle = !S.shuffle; render(); }, repeat: () => { S.repeat = !S.repeat; render(); },
  like: (id, el) => { S.liked.has(id) ? S.liked.delete(id) : S.liked.add(id); render(); if (S.liked.has(id)) beat(el); },
  stage: () => { S.stage = !S.stage; render(); $(S.stage ? '[data-k="stage-x"]' : '[data-k="stage"]').focus({ preventScroll: true }); },
  mini: () => { S.mini = !S.mini; render(); if (S.mini) { corner(1, 1, true); move($('.minip'), [{ opacity: 0, scale: .92 }, { opacity: 1, scale: 1 }]); } },
  add: id => { S.queue.push(id); render(); toast(`${TRACKS[id].title} added to queue`); },
  tab: t => { S.tab = t; render(); }, panel: () => { S.panel = !S.panel; render(); if (!S.panel) $('[data-k="panel-btn"]').focus(); },
  back: () => { S.hi--; render(); }, fwd: () => { S.hi++; render(); },
  'focus-search': () => { if (view().v !== 'search') go({ v: 'search', q: '' }); $('#q').focus(); },
  devices: () => { const d = $('#devices'); if (d.matches(':popover-open')) return d.hidePopover();
    d.innerHTML = `<h3>Play on</h3>${DEVICES.map(x => `<button data-act="device:${x}" aria-pressed="${x === S.device}">${ic(dev(x))}${x}</button>`).join('')}`;
    const r = $('.dev').getBoundingClientRect(); d.showPopover(); d.style.left = `${Math.max(8, Math.min(innerWidth - d.offsetWidth - 8, r.left))}px`; d.style.top = `${r.top - d.offsetHeight - 10}px`; d.querySelector('button').focus(); },
  device: d => { S.device = d; $('#devices').hidePopover(); render(); $('.dev').focus(); toast(`Playing on ${d}`); },
  launch: () => openLaunch(),
};

/* ---------- launcher ---------- */
let sel = 0;
ACT.connect = () => { $('#connect').showModal(); };
ACT.leave = () => { sessionStorage.clear(); location.replace('/' + location.hash); };
function openLaunch() { $('#lq').value = ''; sel = 0; launchList(); $('#launch').showModal(); $('#lq').focus(); }
function launchList() {
  const q = $('#lq').value, r = q.trim() ? find(q) : { tracks: S.recent.slice(0, 3), lists: HOME.quick.slice(0, 3) };
  const it = [...r.tracks.slice(0, 5).map(id => [`play:${id}:cari`, TRACKS[id].cover, TRACKS[id].title, TRACKS[id].artist]), ...r.lists.slice(0, 4).map(id => [`open:${id}`, LISTS[id].cover, LISTS[id].name, LISTS[id].kind])];
  sel = Math.max(0, Math.min(sel, it.length - 1));
  $('#ll').innerHTML = it.map(([a, c, n, s], i) => `<li><button tabindex="-1" data-act="${a}" class="${i === sel ? 'sel' : ''}">${cov(c)}<span class="nm">${esc(n)}</span><span class="sub">${esc(s)}</span></button></li>`).join('') || '<li class="empty">No matches.</li>';
}

/* ---------- interaksi tambahan ---------- */
let noClick = false;
const swallow = () => { noClick = true; setTimeout(() => noClick = false); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
addEventListener('pointerdown', e => { at = [e.clientX, e.clientY, performance.now()]; }, true);
addEventListener('click', e => { if (e.clientX || e.clientY) at = [e.clientX, e.clientY, performance.now()]; }, true);

function beat(el) {
  if (calm.matches || !el?.isConnected) return;
  move(el.querySelector('svg'), [{ scale: .7 }, { scale: 1.32, offset: .45 }, { scale: 1 }], { duration: 420 });
}

// Seret untuk mengurutkan antrean (atau Option + panah)
const reorder = (i, to) => { S.queue.splice(to, 0, ...S.queue.splice(i, 1)); render(); };
let dq = null;
document.addEventListener('pointerdown', e => { const li = e.target.closest('.mini.q li'); if (li && !e.button) dq = { li, y: e.clientY, all: [...li.parentElement.children], i: [...li.parentElement.children].indexOf(li), h: li.offsetHeight }; });
document.addEventListener('pointermove', e => {
  if (!dq) return; const dy = e.clientY - dq.y;
  if (!dq.on) { if (Math.abs(dy) < 6) return; dq.on = true; dq.li.classList.add('drag'); dq.li.parentElement.classList.add('sorting'); dq.li.setPointerCapture(e.pointerId); }
  dq.to = clamp(dq.i + Math.round(dy / dq.h), 0, dq.all.length - 1);
  dq.all.forEach((x, j) => { x.style.transform = j === dq.i ? `translateY(${dy}px)` : j > dq.i && j <= dq.to ? `translateY(${-dq.h}px)` : j < dq.i && j >= dq.to ? `translateY(${dq.h}px)` : ''; });
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, e => { const d = dq; dq = null; if (!d?.on) return; swallow(); reorder(d.i, ev === 'pointerup' ? d.to : d.i); });

// Seret lagu ke playlist di kiri
let dt = null;
const target = e => { const b = e.target.closest?.('.lib button'), id = b?.dataset.act.slice(5), p = LISTS[id]; return dt && p?.own && p.kind === 'Playlist' ? [b, id] : null; };
document.addEventListener('dragstart', e => { const li = e.target.closest?.('.tracks li'); if (!li) return e.preventDefault(); dt = li.dataset.id; e.dataTransfer.setData('text/plain', TRACKS[dt].title); document.body.classList.add('dragging'); });
document.addEventListener('dragover', e => { document.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); const t = target(e); if (t) { e.preventDefault(); t[0].classList.add('drop'); } });
document.addEventListener('drop', e => { const t = target(e); if (!t) return; e.preventDefault(); const p = LISTS[t[1]];
  if (t[1] === 'liked') S.liked.add(dt); else if (!p.tracks.includes(dt)) p.tracks.push(dt); else { toast(`${TRACKS[dt].title} is already in ${p.name}`); return; }
  render(); toast(`${TRACKS[dt].title} added to ${p.name}`); });
document.addEventListener('dragend', () => { dt = null; document.body.classList.remove('dragging'); document.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); });

// Klik kanan pada lagu
document.addEventListener('contextmenu', e => {
  const li = e.target.closest('.tracks li,.mini li'); if (!li) return; e.preventDefault();
  const id = li.dataset.id, t = TRACKS[id], ar = Object.values(LISTS).find(p => p.kind === 'Artist' && t.artist.split(', ').includes(p.name)), m = $('#ctx');
  m.innerHTML = `<button data-act="play:${id}:cari">${ic('play')}Play</button><button data-act="add:${id}">${ic('queue')}Add to queue</button><button data-act="like:${id}">${ic('heart')}${S.liked.has(id) ? 'Remove from Liked songs' : 'Add to Liked songs'}</button>${ar ? `<button data-act="open:${ar.id}">${ic('fwd')}Go to ${esc(ar.name)}</button>` : ''}`;
  m.showPopover(); const r = li.getBoundingClientRect(), x = e.clientX || r.left + 60, y = e.clientY || r.top + 20;
  m.style.left = clamp(x, 8, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = clamp(y, 8, innerHeight - m.offsetHeight - 8) + 'px'; m.querySelector('button').focus();
});

// Mini player: lempar, lalu menempel ke sudut terdekat dari arah lemparan
const mp = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0 };
const put = () => { $('.minip').style.transform = `translate(${mp.x}px,${mp.y}px)`; };
function corner(cx, cy, jump) {
  const m = $('.minip'), g = 18; mp.cx = cx; mp.cy = cy;
  mp.tx = cx ? innerWidth - m.offsetWidth - g : g; mp.ty = cy ? innerHeight - m.offsetHeight - 118 : 62;
  if (jump || calm.matches) { mp.x = mp.tx; mp.y = mp.ty; return put(); }
  let t0 = performance.now(); cancelAnimationFrame(mp.raf);
  (function step(t) { const dt = Math.min(.032, Math.max(0, (t - t0) / 1000)); t0 = t;
    for (const [p, v, to] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { mp[v] += (-260 * (mp[p] - mp[to]) - 26 * mp[v]) * dt; mp[p] += mp[v] * dt; }
    put(); if (Math.hypot(mp.x - mp.tx, mp.y - mp.ty) > .4 || Math.hypot(mp.vx, mp.vy) > 8) mp.raf = requestAnimationFrame(step); else { mp.x = mp.tx; mp.y = mp.ty; put(); } })(t0);
}
{ const m = $('.minip'); let g = null;
  m.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; cancelAnimationFrame(mp.raf); m.setPointerCapture(e.pointerId); g = { dx: e.clientX - mp.x, dy: e.clientY - mp.y, h: [[e.clientX, e.clientY, e.timeStamp]] }; });
  m.addEventListener('pointermove', e => { if (!g) return; mp.x = e.clientX - g.dx; mp.y = e.clientY - g.dy; g.h.push([e.clientX, e.clientY, e.timeStamp]); g.h = g.h.filter(p => e.timeStamp - p[2] < 90); put(); });
  const end = e => { if (!g) return; const a = g.h[0], b = g.h.at(-1), d = (b[2] - a[2]) / 1000; g = null; mp.vx = d > 0 ? (b[0] - a[0]) / d : 0; mp.vy = d > 0 ? (b[1] - a[1]) / d : 0;
    const px = mp.x + m.offsetWidth / 2 + mp.vx * .2, py = mp.y + m.offsetHeight / 2 + mp.vy * .2; corner(+(px > innerWidth / 2), +(py > innerHeight / 2)); };
  m.addEventListener('pointerup', end); m.addEventListener('pointercancel', end); }

// Gulir di atas volume
document.addEventListener('wheel', e => { if (!e.target.closest('.vol')) return; e.preventDefault(); S.vol = clamp(S.vol - Math.sign(e.deltaY) * 3, 0, 100); const v = $('#vol'); v.value = S.vol; v.style.setProperty('--p', S.vol + '%'); }, { passive: false });

// Ringan: semua animasi berulang berhenti saat jendela tidak terlihat
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('asleep', document.hidden));

/* ---------- kejadian ---------- */
document.addEventListener('click', e => {
  const p = e.target.closest('[data-arah]:not(html)'); if (p) { S.arah = p.dataset.arah; S.panel = PANEL.has(S.arah) && wide(); S.stage = false; history.replaceState(0, '', '#' + S.arah); return render(); }
  const b = e.target.closest('[data-act]'); if (!b) { if (e.target.nodeName === 'DIALOG') e.target.close(); return; }
  if (noClick) return;
  if (b.closest('#ctx')) $('#ctx').hidePopover();
  const [a, ...r] = b.dataset.act.split(':'); ACT[a](...r, b);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q' || t.id === 'lq') remote(t.value);
  if (t.id === 'q') { view().v === 'search' ? (view().q = t.value, render()) : go({ v: 'search', q: t.value }); }
  if (t.id === 'lq') { sel = 0; launchList(); }
  if (t.id === 'seek') { S.pos = +t.value; tick(true); }
  if (t.id === 'vol') { S.vol = +t.value; t.style.setProperty('--p', S.vol + '%'); }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey && e.key.toLowerCase() === 'k') || (e.altKey && e.code === 'Space')) { e.preventDefault(); return $('#launch').open ? $('#launch').close() : openLaunch(); }
  if ($('#connect').open) return;
  if ($('#launch').open) {
    const n = $('#ll').querySelectorAll('button').length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % (n || 1); launchList(); }
    if (e.key === 'Enter') { e.preventDefault(); $('#ll .sel')?.click(); }
    return;
  }
  if (knobKey(e)) return;
  if (S.arah === 'noir' && view().v === 'home' && !S.stage && !e.target.closest('input') && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); return ACT.car(S.car + (e.key === 'ArrowLeft' ? -1 : 1)); }
  if (e.key === 'Escape' && S.stage) return ACT.stage();
  const li = e.altKey && e.target.closest?.('.mini.q li');
  if (li && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const i = [...li.parentElement.children].indexOf(li), to = i + (e.key === 'ArrowUp' ? -1 : 1); if (S.queue[to]) { reorder(i, to); $('.mini.q').children[to].firstChild.focus(); } return; }
  if (e.code === 'Space' && !e.target.closest('input,button')) { e.preventDefault(); ACT.toggle(); }
});
let wasWide = wide(); S.panel = PANEL.has(S.arah) && wasWide;
addEventListener('resize', () => { if (S.mini) corner(mp.cx, mp.cy, true); if (wide() !== wasWide) { wasWide = wide(); S.panel = PANEL.has(S.arah) && wasWide; render(); } });

function tick(only) {
  const t = TRACKS[S.now], s = $('#seek');
  if (!only && S.playing && !s.matches(':active')) S.pos += .5;
  if (S.pos >= t.sec) { S.pos = 0; if (!S.repeat) return next(); }
  if (!only) s.value = S.pos;
  s.parentElement.style.setProperty('--p', S.pos / t.sec * 100 + '%'); $('#pos').textContent = mmss(S.pos);
  const arm = $('.arm'); if (arm) armAt(arm);
}
window.addEventListener('load', render);
setInterval(() => { if (S.playing) tick(); }, 500);
$('#back').innerHTML = ic('back'); $('#fwd').innerHTML = ic('fwd'); $('.find').insertAdjacentHTML('afterbegin', ic('search'));
render();
