const scene = (h, n) => {
  const o = (l, c, d = 0) => `oklch(${l} ${c} ${(h + d + 360) % 360})`, dark = n % 3 === 1, sun = [[430, 220, 118], [210, 200, 84], [330, 300, 170], [470, 330, 140], [180, 330, 128], [320, 170, 70]][n % 6];
  const sky = dark ? [o(.3, .09), o(.46, .13, 40)] : [o(.9, .07), o(.83, .12, 46)], sea = dark ? [o(.42, .13, 20), o(.33, .11), o(.24, .08)] : [o(.74, .14, 24), o(.6, .15), o(.38, .1)], ys = [[390, 470, 548], [330, 440, 550], [420, 500, 572]][n % 3], a = 34 + n * 9 % 40;
  const wave = (y, w, x, c) => `<path fill="${c}" d="M${x} ${y}q${w / 2} ${-a * 2} ${w} 0${`t${w} 0`.repeat(8)}V660H${x}z"/>`;
  const disc = dark ? `<path fill="${o(.92, .07, 40)}" d="M${sun[0]} ${sun[1] - sun[2]}a${sun[2]} ${sun[2]} 0 1 0 ${sun[2]} ${sun[2] * 1.2}a${sun[2] * .86} ${sun[2] * .86} 0 0 1 ${-sun[2]} ${-sun[2] * 1.2}z"/>` : `<circle cx="${sun[0]}" cy="${sun[1]}" r="${sun[2]}" fill="${o(.97, .05, 60)}"/>`;
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640"><defs><linearGradient id="k" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs><path fill="url(#k)" d="M0 0h640v640H0z"/>${disc}${wave(ys[0], 170, -60, sea[0])}${wave(ys[1], 215, -110, sea[1])}${wave(ys[2], 260, -40, sea[2])}</svg>`);
};
const MIX = { ids: [], hue: null, key: '' };
function makeMixes() {
  const liked = LISTS.liked?.tracks.filter(x => !TRACKS[x].gone) || [], tops = HOME.top || [], old = forgotten(), key = [liked.length, tops.length, old.length, S.recent.length > 9, Object.keys(BLOCK.songs).length + Object.keys(BLOCK.artists).length, SET.explicit, new Date().toDateString()].join();
  if (MIX.key === key) return; MIX.key = key; MIX.ids = [];
  const at = LISTS.liked.at || {}, all = uniq([...liked, ...tops, ...S.recent]).filter(playable), t = id => TRACKS[id], day = 864e5, heard = new Set([...tops, ...S.recent]);
  const add = (id, name, note, h, l, min = 8) => { if (l.length < min) return; const cid = 'mix-' + id, c = 'cv-' + cid; COVERS[c] ||= { src: scene(h, MIX.ids.length), h, c: .11, h2: (h + 40) % 360, l: .6, ok: true }; LISTS[cid] = { ...LISTS[cid], id: cid, kind: 'Mix', name, note, by: 'Alun', cover: c, tracks: l.slice(0, 60) }; MIX.ids.push(cid); };
  const seed = new Date().toDateString().length * 7 + new Date().getDate(), spin = l => l.map((x, i) => [Math.sin((i + 1) * 91.7 * seed) % 1, x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  add('lost', 'Washed ashore', 'Songs you liked long ago and haven’t played lately', 210, spin(liked.filter(x => playable(x) && !heard.has(x) && at[x] && Date.now() - new Date(at[x]) > 240 * day)));
  add('low', 'Low tide', 'Songs you used to play a lot and then forgot', 236, spin(old), 5);
  add('new', 'Fresh water', 'What you liked in the last two months', 160, liked.filter(x => playable(x) && at[x] && Date.now() - new Date(at[x]) < 60 * day));
  add('loop', 'High tide', 'Everything you keep coming back to', 30, spin(uniq([...tops.slice(0, 30), ...S.recent.slice(0, 15)]).filter(playable)));
  const by = new Map(), pile = (m, k, x) => { const l = m.get(k); l ? l.push(x) : m.set(k, [x]); }; for (const x of all) for (const a of t(x).ars || []) pile(by, a.id, x);
  [...by].filter(([, l]) => l.length >= 8).sort((a, b) => b[1].length - a[1].length).slice(0, 2).forEach(([a, l], i) => { const n = t(l[0]).ars.find(x => x.id === a).name; add('by-' + a, `All about ${n}`, `Every ${n} song in your library`, 285 + i * 50, l); });
  const tens = new Map(); for (const x of all) if (t(x).yr > 1920) pile(tens, Math.floor(t(x).yr / 10) * 10, x);
  [...tens].filter(([d, l]) => l.length >= 8 && d < 2020).sort((a, b) => b[1].length - a[1].length).slice(0, 2).forEach(([d, l], i) => add('d' + d, d < 2000 ? `The ${d % 100}s` : `The ${d}s`, `Songs in your library from ${d} to ${d + 9}`, 60 + i * 290, spin(l)));
  add('short', 'Skipping stones', 'Songs under two and a half minutes', 95, spin(all.filter(x => t(x).sec < 150 && !t(x).ep)));
  add('long', 'Deep water', 'Songs over five and a half minutes', 255, spin(all.filter(x => t(x).sec > 330 && !t(x).ep)), 6);
}
function forgotten() {
  const near = new Set([...(HOME.top || []), ...S.recent, ...(TOPS.short_term?.tracks || [])]), mid = new Set(TOPS.medium_term?.tracks.slice(0, 25)), late = Date.now() - 21 * 864e5;
  const mine = Object.values(journal().songs).filter(s => s.n > 2 && s.last < late).sort((a, b) => b.n - a.n).map(s => known(s)), theirs = TOPS.long_term && TOPS.medium_term ? TOPS.long_term.tracks.filter(id => !mid.has(id)) : [];
  return uniq([...mine, ...theirs]).filter(id => playable(id) && !near.has(id)).slice(0, 60);
}
async function lookBack() {
  const get = r => Promise.all([api(`/me/top/tracks?limit=50&time_range=${r}`), api(`/me/top/artists?limit=20&time_range=${r}`)]).then(([t, a]) => { TOPS[r] ||= { tracks: uniq(t.items.map(x => track(x))), artists: uniq(a.items.map(artistOf)) }; });
  try { for (const r of ['long_term', 'medium_term']) if (!TOPS[r] && S.live) { await get(r); await nap(400); } if (S.live && ['home', 'mixes'].includes(view().v)) settle(); } catch {}
}
const mixRow = () => { makeMixes(); return MIX.ids.length ? `<section><div class="hd"><h2>Made from your library</h2><button class="morebtn" data-act="go:mixes" data-k="mix-all">Show all</button></div><ul class="row">${MIX.ids.slice(0, 7).map(card).join('')}</ul></section>` : ''; };

const pool = () => uniq([...(LISTS.liked?.tracks || []), ...(HOME.top || []), ...S.recent]).filter(playable);
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
function inColor() {
  const gray = MIX.hue === 'gray', l = pool().map(id => [id, COVERS[TRACKS[id].cover]]).filter(([, c]) => c?.tiny && c.base);
  return (gray ? l.filter(([, c]) => c.c < .025) : l.filter(([, c]) => c.c >= .025).map(([id, c]) => [id, c, apart(c.h, MIX.hue)]).filter(x => x[2] < 26).sort((a, b) => a[2] - b[2])).map(x => x[0]).slice(0, 60);
}
function hueList() {
  const l = inColor(); LISTS['mix-color'] = { id: 'mix-color', kind: 'Mix', name: MIX.hue === 'gray' ? 'Black and white' : 'One color', note: 'Songs whose covers share a color', by: 'Alun', cover: l[0] ? TRACKS[l[0]].cover : 'none', tracks: l };
  return `<div class="hd"><p>${l.length ? many(l.length, 'song') + ' in this color' : MIX.done ? 'No covers in this color. Try another one.' : 'Looking at your covers…'}</p>${l.length ? `<span class="acts"><button class="main-play" data-act="playcolor" data-k="hue-play">${ic('play')}Play this color</button>${btn('savemix:mix-color', 'plus', 'Save as a playlist', { k: 'hue-save' })}</span>` : ''}</div><ul class="pick">${l.slice(0, 24).map(x => pick(x, 'mix-color')).join('')}</ul>`;
}
function mixPage() {
  if (!S.live) return S.loading ? `<h1>Mixes</h1>${skeleton}` : gate('Mixes', 'Log in and Alun makes mixes from the songs you like.');
  makeMixes(); if (MIX.hue == null) { const c = nowCover(); MIX.hue = c.c >= .025 ? Math.round(c.h) : 30; } glance();
  return `<h1>Mixes</h1><section class="huebox"><h2>Pick a color</h2>
    <div class="hue"><div class="hsea" aria-hidden="true"></div><input id="hue" type="range" min="0" max="359" value="${MIX.hue === 'gray' ? 0 : MIX.hue}" aria-label="Cover color" data-k="hue"><i class="float" style="${floatAt()}" aria-hidden="true"></i></div>
    <div class="chips sec">${chip('hueto:gray', 'Black and white', MIX.hue === 'gray')}${nowCover().c >= .025 && !idle() ? chip('hueto:now', 'Color of this song', false) : ''}</div><div class="huelist">${hueList()}</div></section>
  ${MIX.ids.length ? `<section><h2>Made from your library</h2><ul class="row wrap wide">${MIX.ids.map(card).join('')}</ul></section>` : '<p class="empty">Like more songs and Alun starts making mixes from them.</p>'}`;
}
const floatAt = () => MIX.hue === 'gray' ? 'left:0;opacity:0' : `left:${(MIX.hue / 359 * 100).toFixed(2)}%;--c:oklch(.7 .15 ${MIX.hue})`;
let glancing = false;
async function glance() {
  if (glancing) return; glancing = true; const sore = new Set(), more = () => uniq(pool().map(id => TRACKS[id].cover)).map(c => COVERS[c]).filter(c => c?.tiny && !c.base && !sore.has(c)).slice(0, 12); let l = more(), n = 0;
  if (!(MIX.done = !l.length)) { while (l.length && n < 400) { n += l.length; await colours(l); for (const c of l) if (!c.base) sore.add(c); if ((l = more()).length) flip('.huelist li', rehue); } MIX.done = true; flip('.huelist li', rehue); }
  glancing = false;
}
const rehue = () => { const el = $('.huelist'); if (!el) return; const t = document.createElement('template'), rest = [...document.querySelectorAll('.huebox~*')].map(e => [e, e.getBoundingClientRect().top]); t.innerHTML = hueList(); kids(el, t.content); for (const [e, y] of rest) { const d = y - e.getBoundingClientRect().top; if (Math.abs(d) > 1) move(e, [{ transform: `translate3d(0,${d}px,0)` }, { transform: 'none' }], { duration: 520, easing: RUN.easing }); } };
let hueRaf = 0;
document.addEventListener('input', e => { if (e.target.id !== 'hue') return; MIX.hue = +e.target.value; $('.hue .float').style.cssText = floatAt(); hueRaf ||= requestAnimationFrame(() => { hueRaf = 0; rehue(); document.querySelectorAll('.huebox .chip').forEach(c => c.setAttribute('aria-pressed', false)); }); });

const SHELVES = [['Pop', 'genre:pop', 350], ['Indonesian pop', 'genre:"indonesian pop"', 25], ['Hip-hop', 'genre:hip-hop', 55], ['R&B', 'genre:r&b', 300], ['Indie', 'genre:indie', 150], ['Rock', 'genre:rock', 20], ['Electronic', 'genre:electronic', 250], ['K-pop', 'genre:k-pop', 330], ['Jazz', 'genre:jazz', 75], ['Classical', 'genre:classical', 95], ['Folk', 'genre:folk', 120], ['Metal', 'genre:metal', 270], ['Soul', 'genre:soul', 40], ['City pop', 'genre:"city pop"', 200], ['Ambient', 'genre:ambient', 180], ['Reggae', 'genre:reggae', 135], ['The 2010s', 'year:2010-2019', 230], ['The 2000s', 'year:2000-2009', 310], ['The 90s', 'year:1990-1999', 60], ['The 80s', 'year:1980-1989', 285]];
const tiles = () => `<section><h2>Browse</h2><ul class="tiles">${SHELVES.map(([n, , h], i) => `<li><button data-act="tile:${i}" data-k="tile-${i}" style="--t1:oklch(.62 .15 ${h});--t2:oklch(.52 .15 ${(h + 18) % 360});--t3:oklch(.42 .12 ${(h + 30) % 360})"><i></i><i></i><span>${esc(n)}</span></button></li>`).join('')}</ul></section>`;

async function deepen() {
  for (let i = 0; i < 6 && S.live && LISTS.liked && !LISTS.liked.done && LISTS.liked.tracks.length < 350; i++) { await fill('liked', false, true); await new Promise(r => setTimeout(r, 700)); }
  if (['home', 'mixes'].includes(view().v)) settle(); lookBack();
}
PAGES.mixes = mixPage;
Object.assign(ACT, {
  hueto: v => { MIX.hue = v === 'gray' ? 'gray' : Math.round(nowCover().h); render(); const h = $('#hue'); if (h && v !== 'gray') h.value = MIX.hue; },
  playcolor: () => { const p = LISTS['mix-color']; if (p?.tracks.length) { LISTS['mix-played'] = { ...p, id: 'mix-played' }; ACT.play(p.tracks[0], 'mix-played'); } },
  tile: i => { const [name, ask] = SHELVES[i]; S.stab = 'all'; S.res = null; $('#q').blur(); go({ v: 'search', q: name, tile: ask }); remote(name, ask); },
});
