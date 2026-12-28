const KIND = { Playlist: 'playlist', Album: 'album', Artist: 'artist', Podcast: 'show' };
const uriList = p => `spotify:${KIND[p.kind]}:${p.id}`;
const linkOf = (type, id) => id === 'liked' ? 'https://open.spotify.com/collection/tracks' : `https://open.spotify.com/${type}/${encodeURIComponent(id)}`;
const mine = p => !!p && p.kind === 'Playlist' && p.own && p.id !== 'liked';
const kindOf = p => p.kind === 'Album' ? { single: 'Single', compilation: 'Compilation' }[p.type] || 'Album' : p.kind;
const NUMBER = new Intl.NumberFormat('en-US'), DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), ORDER = new Intl.Collator();
const many = (n, a, b = a + 's') => `${NUMBER.format(n)} ${n === 1 ? a : b}`;
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('alun-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('alun-' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const SET = { explicit: true, more: true, still: null, ground: 'sea', rest: 5, read: true, bar: true, discord: false, words: 'off', ...store.get('set', {}) };
Object.assign(S, { qn: 0, drop: new Set(), pins: store.get('pins', []), sel: new Set(), have: new Set(SIDE), asked: new Set(), lf: '', lq: '', ls: store.get('sort', 'recent'), stab: 'all', range: 'short_term', played: [], mode: store.get('mode', 'auto'), lsize: store.get('lsize', 1) });
$('.lyrics').style.setProperty('--ls', S.lsize);

Object.assign(I, {
  more: '<circle cx="5.500" cy="12" r="1.700"/><circle cx="12" cy="12" r="1.700"/><circle cx="18.500" cy="12" r="1.700"/>',
  check: '<path class="l" d="m5 12.500 4.500 4.500L19 7.500"/>', sort: '<path class="l" d="M5 7h14M5 12h9M5 17h5"/>', trash: '<path class="l" d="M5 7h14M10 7V4.500h4V7M7 7l.800 12.500h8.400L17 7"/>',
  edit: '<path class="l" d="M5 19l1-4L16 5l3 3L9 18z"/>', link: '<path class="l" d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>',
  disc: '<circle class="l" cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/>', person: '<circle class="l" cx="12" cy="8.500" r="3.500"/><path class="l" d="M5 19.500c.800-3.600 3.500-5.500 7-5.500s6.200 1.900 7 5.500"/>',
  out: '<path class="l" d="M13 5h6v6M19 5l-8.500 8.500M17 14v5H5V7h5"/>', top: '<path class="l" d="M5 19v-6M12 19V5M19 19v-9"/>', timer: '<circle class="l" cx="12" cy="13" r="7"/><path class="l" d="M12 9.500V13l2.500 1.500M9.500 3h5"/>',
  mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="l" d="m15.500 9.500 5 5M20.500 9.500l-5 5"/>', once: '<path class="l" d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H19M16 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H5M8 21l-3-3 3-3M11 10.500l1.500-1v5"/>',
});

const NOART = COVERS.none = { src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#77736d"/><g fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.200"><path d="M10 15.500V7.500l5.500-1v8"/><circle cx="8.500" cy="15.500" r="1.500"/><circle cx="14" cy="14.500" r="1.500"/></g></svg>'), h: 80, c: .012, h2: 80 };

const artId = n => Object.values(LISTS).find(p => p.kind === 'Artist' && p.name === n)?.id;
const albId = t => t.al || Object.values(LISTS).find(p => p.kind === 'Album' && p.name === t.album)?.id;
const people = t => t.ep ? [{ id: t.al, name: t.artist, show: true }] : (t.ars || t.artist.split(', ').map(name => ({ id: artId(name), name }))).filter((a, i, all) => !all.some(b => b !== a && b.name.split(' & ').includes(a.name)));
const who = (t, tag = 'span') => people(t).map(a => a.id ? `<${tag} class="lnk" data-act="${a.show ? 'show' : 'artist'}:${a.id}">${esc(a.name)}</${tag}>` : esc(a.name)).join(', ');
const where = t => albId(t) ? `<span class="lnk" data-act="${t.ep ? 'show' : 'album'}:${albId(t)}">${esc(t.album)}</span>` : esc(t.album);

const songs = n => many(n, 'song');
const sub = p => p.kind === 'Artist' ? 'Artist' : p.kind === 'Album' ? `${kindOf(p)} by ${esc(p.by)}` : p.kind === 'Podcast' ? `Podcast by ${esc(p.by)}` : p.kind === 'Mix' ? esc(p.note) : pairOf(p) ? `${pairOf(p).match}% match` : isInvite(p) ? 'Blend invite' : p.collab ? `Collab, ${songs(p.total ?? p.tracks.length)}` : p.kind === 'Saved' ? many(p.total ?? p.tracks.length, 'episode') : p.own ? songs(p.total ?? p.tracks.length) : `By ${esc(p.by)}`;
function shelf() {
  const q = S.lq.trim().toLowerCase(), l = SIDE.filter(id => LISTS[id] && (!S.lf || LISTS[id].kind === S.lf || (S.lf === 'Podcast' && id === 'episodes')) && (!q || (LISTS[id].name + ' ' + LISTS[id].by).toLowerCase().includes(q))), at = id => { const i = S.played.indexOf(id); return i < 0 ? 999 : i; };
  if (S.ls === 'name') l.sort((a, b) => ORDER.compare(LISTS[a].name, LISTS[b].name)); else if (S.ls === 'recent') l.sort((a, b) => at(a) - at(b));
  const first = ['liked', 'episodes', ...pinsNow()].filter(x => l.includes(x)); return [...first, ...l.filter(x => !first.includes(x))];
}
const chip = (act, label, on) => `<button class="chip" data-act="${act}" data-k="${act}" aria-pressed="${!!on}">${label}</button>`;
function side() {
  const cur = view(), nav = (v, icon, label, act = `go:${v}`) => `<button data-act="${act}" data-k="n-${v}" ${cur.v === v ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}${v === 'new' && unseen() ? '<i class="dot"></i>' : ''}</span></button>`, l = shelf(), kinds = Object.keys(KIND).filter(k => SIDE.some(id => LISTS[id]?.kind === k));
  const nav3 = `<div class="nav">${nav('home', 'home', 'Home')}${nav('search', 'search', 'Search', 'focus-search')}${nav('new', 'spark', 'New releases')}${nav('mixes', 'waves', 'Mixes')}${nav('blend', 'blend', 'Blend')}${nav('top', 'top', 'Your top')}</div>`;
  if (!S.live) return `${nav3}<div class="libtools"><h2>Library</h2></div>${S.loading ? `<ul class="skel">${'<li><i></i><b></b><s></s></li>'.repeat(9)}</ul>` : `<div class="invite"><p>Your playlists, albums, artists and podcasts show up here.</p><button class="quiet" data-act="login" data-k="side-in">Log in</button></div>`}`;
  return `${nav3}
  <div class="libtools"><h2>Library</h2><span>${btn('libfind', 'search', 'Search your library', { on: !!S.lopen })}${btn('libsort', 'sort', 'Sort your library')}${btn('newin', 'plus', 'New playlist or folder')}</span></div>
  <div class="chips" role="group" aria-label="Show">${kinds.map(k => chip('lib:' + k, k + 's', S.lf === k)).join('')}</div>
  <div class="libfind" ${S.lopen ? '' : 'hidden'}><input id="lf" type="search" value="${esc(S.lq)}" placeholder="Search your library" aria-label="Search your library" autocomplete="off" spellcheck="false"></div>
  ${l.length ? libRows(l) : `<p class="empty">${S.lq ? `Nothing in your library matches “${esc(S.lq)}”.` : 'Nothing here yet.'}</p>`}`;
}

const ROW = 58, LONG = 24; let win = [0, 44], rowsNow = null;
const glimpse = () => [0, Math.max(10, Math.ceil(innerHeight / ROW) - 1)], least = () => win[1] - win[0] < 30 ? win[1] - win[0] : 30;
const when = d => { const n = (Date.now() - new Date(d)) / 864e5; return n < 1 ? 'Today' : n < 2 ? 'Yesterday' : n < 7 ? `${Math.floor(n)} days ago` : DATE.format(new Date(d)); };
function row(id, i, ctx, o) {
  const t = TRACKS[id], on = id === S.now, no = o.album ? t.no || i + 1 : i + 1;
  return `<li class="${[on && 'on', S.sel.has(id) && 'sel', (t.gone || barred(id)) && 'gone'].filter(Boolean).join(' ')}" draggable="true" data-id="${id}" data-i="${i}"><button class="tr" data-act="play:${id}:${ctx}" data-k="t-${ctx}-${id}" aria-label="Play ${esc(t.title)}, ${esc(t.artist)}"><span class="n">${on ? ic(S.playing ? 'vol' : 'pause') : `<em>${no}</em>${ic('play')}`}</span>${o.album ? '' : cov(t.cover)}<span class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${t.ex ? '<i class="ex" title="Explicit">E</i>' : ''}${t.ep ? esc(t.note || t.artist) : who(t)}</span></span>${o.album ? '' : `<span class="al">${t.ep && t.date ? when(t.date) : where(t)}</span>`}${o.from ? `<span class="al da"${o.at?.[id] ? ` title="${when(o.at[id])}"` : ''}>${esc(o.from[id] || '')}</span>` : o.at ? `<span class="al da">${o.at[id] ? when(o.at[id]) : ''}</span>` : ''}<span class="du">${mmss(t.sec)}</span></button>${btn(`like:${id}`, 'heart', S.liked.has(id) ? 'Remove from Liked songs' : 'Add to Liked songs', { on: S.liked.has(id), k: `l-${ctx}-${id}` })}${btn(`add:${id}`, 'queue', 'Add to queue', { k: `a-${ctx}-${id}`, cls: 'hov' })}${btn(`song:${id}`, 'more', `More for ${t.title}`, { k: `m-${ctx}-${id}`, cls: 'hov' })}</li>`;
}
function rowsOf(ids, ctx, o = {}) {
  const long = ids.length > LONG, a = long ? clamp(win[0], 0, Math.max(0, ids.length - least())) : 0, b = long ? Math.min(ids.length, Math.max(win[1], a + least())) : ids.length; rowsNow = { ids, ctx, o };
  return `<ol class="tracks${o.album ? ' plainrows' : ''}${o.at || o.from ? ' dated' : ''}${o.from ? ' whose' : ''}" style="padding:${a * ROW}px 0px ${(ids.length - b) * ROW}px">${ids.slice(a, b).map((id, i) => row(id, a + i, ctx, o)).join('')}</ol>`;
}
function slideRows(ol) {
  const { ids, ctx, o } = rowsNow, a = clamp(win[0], 0, Math.max(0, ids.length - least())), b = Math.min(ids.length, Math.max(win[1], a + least())), kept = [...ol.children].filter(li => { const i = +li.dataset.i, ok = i >= a && i < b && ids[i] === li.dataset.id; if (!ok) li.remove(); return ok; });
  const rows = (from, to) => ids.slice(from, to).map((id, n) => row(id, from + n, ctx, o)).join(''), first = kept.length ? +kept[0].dataset.i : b, last = kept.length ? +kept.at(-1).dataset.i + 1 : b;
  if (last - first !== kept.length) { ol.innerHTML = rows(a, b); } else { if (a < first) ol.insertAdjacentHTML('afterbegin', rows(a, first)); if (last < b) ol.insertAdjacentHTML('beforeend', rows(last, b)); }
  ol.style.padding = `${a * ROW}px 0px ${(ids.length - b) * ROW}px`;
}
async function unroll(a, b) {
  while (win[1] < b || win[0] > a) { const ol = $('.view .tracks'), at = view(); win = [Math.max(a, win[0] - 4), Math.min(b, win[1] + 4)]; if (ol) slideRows(ol); await nextFrame(); if (view() !== at) return; }
}
function rewin(force) {
  const ol = $('.view .tracks'), long = ol && rowsNow && rowsNow.ids.length > LONG, v = view(); if (!long && v.v !== 'list' && v.v !== 'search') return; const m = $('.main'), h = m.clientHeight;
  if (long) {
    const top = Math.floor((m.getBoundingClientRect().top - ol.getBoundingClientRect().top) / ROW), a = Math.max(0, top - 14), b = Math.max(0, top) + Math.ceil(h / ROW) + 16;
    if (force && a >= win[0] && b > win[1]) unroll(win[0], b); else if (force || Math.abs(a - win[0]) > 6 || Math.max(0, top - 3) < win[0] || b > win[1] + 6) { win = [a, b]; slideRows(ol); }
  }
  if (m.scrollHeight - m.scrollTop - h > 1400) return;
  if (v.v === 'list' && LISTS[v.id]?.tracks.length) fill(v.id, false, true); else if (v.v === 'search' && S.stab !== 'all') moreFound();
}
let winRaf = 0; $('.main').addEventListener('scroll', () => { winRaf ||= requestAnimationFrame(() => { winRaf = 0; rewin(); }); }, { passive: true });

const SORTS = { '': 'Playlist order', title: 'Title', artist: 'Artist', album: 'Album', added: 'Recently added', time: 'Length' };
function shownOf(p) {
  let l = p.tracks; const q = (p.q || '').trim().toLowerCase();
  if (q) l = l.filter(id => { const t = TRACKS[id]; return `${t.title} ${t.artist} ${t.album}`.toLowerCase().includes(q); });
  if (p.sort) l = [...l].sort(p.sort === 'time' ? (a, b) => TRACKS[a].sec - TRACKS[b].sec : p.sort === 'added' ? (a, b) => { const x = p.at?.[a] || '', y = p.at?.[b] || ''; return y < x ? -1 : +(y > x); } : (a, b) => ORDER.compare(TRACKS[a][p.sort], TRACKS[b][p.sort]));
  return l;
}
const ghosts = (n = 9, cls = '') => `<ol class="skel${cls}" aria-label="Loading songs">${'<li><i></i><b></b><s></s></li>'.repeat(clamp(n, 3, 12))}</ol>`, skeleton = `<ol class="skel" aria-label="Loading songs">${'<li><i></i><b></b><s></s></li>'.repeat(9)}</ol>`;
const saveBtn = p => p.id === 'liked' || !KIND[p.kind] || boss(p) ? '' : btn(`keep:${p.id}`, S.have.has(p.id) ? 'check' : 'plus', p.kind === 'Artist' || p.kind === 'Podcast' ? (S.have.has(p.id) ? 'Unfollow' : 'Follow') : S.have.has(p.id) ? 'Remove from library' : 'Add to library', { on: S.have.has(p.id), k: 'keep' });
const GROUPS = { album: 'Albums', single: 'Singles and EPs', appears_on: 'Appears on', compilation: 'Compilations' }, DISCO = {};
const disco = (aid, g) => DISCO[aid + g];

function list(id) {
  const p = LISTS[id], ids = shownOf(p), all = p.done || !p.get, here = S.ctx === id && (ids.includes(S.now) || S.remote), art = p.kind === 'Artist', album = p.kind === 'Album', pod = p.kind === 'Podcast' || p.kind === 'Saved', n = p.total ?? p.tracks.length, pair = pairOf(p), note = pair ? pairNote(p) : p.note, min = Math.round(p.tracks.reduce((a, t) => a + TRACKS[t].sec, 0) / 60);
  const by = album && p.artists ? p.artists.map(a => `<button class="lnk" data-act="artist:${a.id}">${esc(a.name)}</button>`).join(', ') : esc(p.by), long = min >= 60 ? `${Math.floor(min / 60)} hr ${min % 60} min` : `${min} min`;
  const meta = art ? 'Artist' : [p.kind === 'Saved' ? 'Saved on Spotify' : p.kind === 'Pins' ? 'Pinned by you' : pair ? 'Blend' : `${p.collab ? 'Collaborative playlist' : kindOf(p)} by ${by}`, p.date?.slice(0, 4), n && many(n, pod ? 'episode' : 'song'), all && p.tracks.length && !pod && long].filter(Boolean).join(', ');
  const head = `<header class="hero ${here && S.playing ? 'live' : ''}">${pair && !sealedOff(p) ? discs(p, pair) : rec(p.cover, here && S.playing)}<div><h1 class="fit" data-fit="${esc(p.name)}">${esc(p.name)}</h1>${note ? `<p class="note">${esc(note)}</p>` : ''}<p>${meta}</p>
    <div class="acts">${p.tracks.length || p.err || !all ? `${playBtn(here ? 'toggle' : `playlist:${id}`, here && S.playing, 'hero-play')}` : ''}${(p.tracks.length > 1 || !all && n !== 1) && !pod ? btn(here ? 'shuffle' : `mix:${id}`, 'shuffle', here ? 'Shuffle' : 'Shuffle play', { k: 'hero-mix', on: here ? S.shuffle : null }) : ''}${p.collab && boss(p) ? btn(`askin:${id}`, 'people', 'Invite people', { k: 'hero-people' }) : ''}${saveBtn(p)}${boss(p) && !pair && !isInvite(p) ? btn(`rename:${id}`, 'edit', 'Edit details', { k: 'hero-edit' }) : ''}${p.kind === 'Mix' && ids.length ? btn(`savemix:${id}`, 'plus', 'Save as a playlist', { k: 'hero-save' }) : ''}${['Mix', 'Top', 'Saved', 'Pins'].includes(p.kind) ? '' : btn(`listmenu:${id}`, 'more', 'More', { k: 'hero-more' })}${pair && palOf(id)?.me ? `<button class="quiet" data-act="copylist:${id}" data-k="hero-link">Send to ${esc(palOf(id).name)}</button>` : ''}</div></div></header>`;
  const tools = !art && n > 7 ? `<div class="ltools sec"><label class="lfind">${ic('search')}<input id="pq" type="search" value="${esc(p.q || '')}" placeholder="Search in ${esc(p.name)}" aria-label="Search in ${esc(p.name)}" autocomplete="off" spellcheck="false"></label>${btn('locate', 'target', 'Show the playing song', { k: 'locate', cls: ids.includes(S.now) ? '' : 'void' })}${pod ? '' : `<button class="sortb" data-act="listsort:${id}" data-k="listsort" aria-haspopup="true">${ic('sort')}<span>${p.sort ? SORTS[p.sort] : album ? 'Album order' : id === 'liked' ? 'Recently added' : SORTS['']}</span></button>`}</div>` : '';
  let body = ids.length ? rowsOf(art && !p.wide ? ids.slice(0, 5) : ids, id, { album, at: !art && !album && !pod && p.at, from: p.kind === 'Playlist' && fromOf(p) }) : !all ? ghosts(art ? 5 : n || 9, album ? ' plain' : '')
    : p.err ? `<p class="empty">${esc(p.err)}</p>` : p.q ? `<p class="empty">Nothing here matches “${esc(p.q)}”.</p>` : mine(p) || id === 'liked' ? `<p class="empty">No songs here yet. Search for one, then drag it to the library or right-click it.</p><button class="main-play" data-act="focus-search">Find songs</button>` : '<p class="empty">Nothing to show here.</p>';
  if (ids.length && !all) body += '<p class="empty more">Loading more…</p>';
  if (art) {
    const g = p.grp || 'album', d = disco(id, g), saved = LISTS.liked.tracks.filter(t => people(TRACKS[t]).some(a => a.id === id));
    body = `<section><h2>Popular</h2>${body}${ids.length > 5 ? `<button class="morebtn" data-act="wider:${id}" data-k="wider">${p.wide ? 'Show less' : 'Show more'}</button>` : ''}</section>
    <section><h2>Discography</h2><div class="chips sec" role="group" aria-label="Release type">${Object.entries(GROUPS).map(([k, v]) => chip(`group:${id}:${k}`, v, g === k)).join('')}</div>${d?.ids.length ? `<ul class="row wrap">${d.ids.map(card).join('')}</ul>${d.done ? '' : `<button class="morebtn" data-act="disco:${id}:${g}" data-k="dmore">Show more</button>`}` : !d?.busy && d?.failed ? `<p class="empty">Spotify isn’t answering right now.</p><button class="main-play" data-act="disco:${id}:${g}" data-k="dagain">Try again</button>` : `<p class="empty">${d?.done ? 'Nothing here.' : 'Loading…'}</p>`}</section>
    ${saved.length ? `<section><h2>Songs you like</h2><ul class="pick">${saved.slice(0, 9).map(x => pick(x, 'liked')).join('')}</ul></section>` : ''}`;
  }
  if (album) {
    const a = p.artists?.[0] || { id: artId(p.by), name: p.by }, more = (disco(a.id, 'album')?.ids || []).filter(x => x !== id).slice(0, 8);
    body += `${p.copy?.length ? `<p class="copy">${[p.date && new Date(p.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), ...p.copy].filter(Boolean).map(esc).join('<br>')}</p>` : ''}${more.length ? `<section><h2>More by ${esc(a.name)}</h2><ul class="row">${more.map(card).join('')}</ul></section>` : ''}`;
  }
  return head + tools + body;
}
const card = id => { const p = LISTS[id]; return `<li class="card" data-id="${id}"><button class="open" data-act="open:${id}" data-k="c-${id}">${cov(p.cover, 'big')}<span class="tx"><span class="nm">${esc(p.name)}</span><span class="sub">${p.kind === 'Album' ? [p.date?.slice(0, 4), esc(p.by)].filter(Boolean).join(', ') : sub(p)}</span></span></button>${btn(`playlist:${id}`, 'play', `Play ${p.name}`, { cls: 'go', k: `cp-${id}` })}</li>`; };
const pick = (id, ctx) => { const t = TRACKS[id]; return `<li class="${id === S.now ? 'on' : ''}" data-id="${id}"><button data-act="play:${id}:${ctx}" data-k="k-${ctx}-${id}">${cov(t.cover)}<span class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${who(t)}</span></span></button></li>`; };

const RANGES = { short_term: 'Last 4 weeks', medium_term: 'Last 6 months', long_term: 'Last year' }, TOPS = {};
const topOf = r => TOPS[r];
const gate = (title, text) => `<h1>${title}</h1><div class="gate"><p>${text}</p><button class="main-play" data-act="login" data-k="gate-in">Log in with Spotify</button></div>`;
function topPage() {
  if (!S.live) return S.loading ? `<h1>Your top</h1>${skeleton}` : gate('Your top', 'Log in to see the songs and artists you play most.');
  const t = topOf(S.range); if (t) LISTS['top-' + S.range] = { id: 'top-' + S.range, kind: 'Top', name: 'Your top songs', by: 'Spotify', cover: 'dawn', tracks: t.tracks };
  return `<h1>Your top</h1>${tidePage()}<div class="chips sec" role="group" aria-label="Period">${Object.entries(RANGES).map(([k, v]) => chip('range:' + k, v, S.range === k)).join('')}</div>
  ${!t ? skeleton : `${t.artists.length ? `<section><h2>Artists</h2><ul class="row">${t.artists.map(card).join('')}</ul></section>` : ''}<section><h2>Songs</h2>${t.tracks.length ? rowsOf(t.tracks, 'top-' + S.range) : `<p class="empty">${t.bad ? 'Spotify isn’t answering right now.' : 'Spotify has nothing for this period yet.'}</p>`}</section>`}`;
}

const TABS = { all: 'All', tracks: 'Songs', artists: 'Artists', albums: 'Albums', playlists: 'Playlists', shows: 'Podcasts' };
function find(q) {
  q = q.trim().toLowerCase(); if (S.res?.q === q) return S.res; if (!q) return { tracks: [], lists: [] };
  const m = s => String(s).toLowerCase().includes(q), ls = k => Object.values(LISTS).filter(p => p.kind === k && (m(p.name) || m(p.by))).map(p => p.id), r = { q, local: true, tracks: Object.values(TRACKS).filter(t => !t.gone && !t.idle && (m(t.title) || m(t.artist) || m(t.album))).map(t => t.id), artists: ls('Artist'), albums: ls('Album'), playlists: ls('Playlist'), shows: ls('Podcast') };
  const a = r.artists.find(id => m(LISTS[id].name)); r.best = a ? ['list', a] : r.tracks[0] ? ['song', r.tracks[0]] : null; r.lists = [...r.artists, ...r.albums, ...r.playlists, ...r.shows]; return r;
}
function steady(q) {
  const r = find(q), was = S.res, k = q.trim().toLowerCase(); if (!r.local || !was || !(k.startsWith(was.q) || was.q.startsWith(k))) return r;
  return was.lists.length || was.tracks.length || k.startsWith(was.q) && !r.tracks.length && !r.lists.length ? was : r;
}
function best([what, id]) {
  const song = what === 'song', o = song ? TRACKS[id] : LISTS[id];
  return `<div class="best"><button class="open" data-act="${song ? `play:${id}:search` : `open:${id}`}" data-k="best">${rec(o.cover, song && id === S.now && S.playing)}<span class="nm">${esc(song ? o.title : o.name)}</span><span class="sub">${song ? `Song by ${esc(o.artist)}` : sub(o)}</span></button></div>`;
}
function search(q) {
  if (!S.live) return S.loading ? `<h1>Search</h1>${skeleton}` : gate('Search', 'Log in to search songs, artists, albums, playlists and podcasts.');
  const past = pastPage(q);
  if (!q.trim()) return `<h1>Search</h1>${past}${HOME.rows[1][2].length ? `<section><h2>Artists you play most</h2><ul class="row wrap">${HOME.rows[1][2].map(card).join('')}</ul></section>` : ''}${tiles()}`;
  const r = steady(q), any = r.tracks.length || r.lists.length, t = r[S.stab]?.length ? S.stab : 'all';
  if (!any) return S.missed === q.trim().toLowerCase() ? `<h1>${esc(q)}</h1><p class="empty">Alun couldn’t reach Spotify.</p><button class="main-play" data-act="again:${encodeURIComponent(q)}" data-k="retry">Try again</button>` : r.local ? `<h1>${esc(q)}</h1>${skeleton}` : `<h1>Nothing for “${esc(q)}”</h1><p class="empty">Check the spelling, or try just the artist’s name.</p>`;
  const tabs = `<div class="chips sec" role="group" aria-label="Show">${Object.entries(TABS).filter(([k]) => k === 'all' || r[k].length).map(([k, v]) => chip('stab:' + k, v, t === k)).join('')}</div>`, sect = (k, ul = 'row') => r[k].length ? `<section><h2>${TABS[k]}</h2><ul class="${ul}">${r[k].slice(0, 10).map(card).join('')}</ul></section>` : '';
  if (t !== 'all' && r[t]) return `<h1>${esc(q)}</h1>${tabs}${t === 'tracks' ? rowsOf(r.tracks, 'search') : `<ul class="row wrap">${r[t].map(card).join('')}</ul>`}${r.busy ? '<p class="empty more">Loading more…</p>' : ''}`;
  return `<h1>${esc(q)}</h1>${tabs}<div class="found">${r.best ? `<section><h2>Top result</h2>${best(r.best)}</section>` : ''}${r.tracks.length ? `<section><h2>Songs</h2>${rowsOf(r.tracks.slice(0, 5), 'search', { album: false })}</section>` : ''}</div>${sect('artists')}${sect('albums')}${sect('playlists')}${sect('shows')}`;
}
const remember = () => { const q = view().v === 'search' ? view().q.trim() : $('#launch').open ? $('#lq').value.trim() : ''; if (q.length > 1) store.set('past', [q, ...store.get('past', []).filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)); };

function flip(sel, fn) {
  const close = b => b.bottom > -120 && b.top < innerHeight + 120;
  const m = new Map(), had = [...document.querySelectorAll(sel)].map(el => { const at = el.getBoundingClientRect(); m.set(el.dataset.id, at); return [el, at, el.parentElement]; }); fn();
  let n = 0; if (!still()) for (const [el, at, ul] of had) if (!el.isConnected && ul.parentElement?.isConnected && at.width && at.bottom > 0 && at.top < innerHeight && n++ < 14) fadeAway(leaveBehind(el, ul.parentElement, at, ul), { transform: 'scale(.97)' }, { duration: 170 });
  document.querySelectorAll(sel).forEach(el => { const was = m.get(el.dataset.id); if (el.closest('.going')) return; if (was && !close(was) && !close(el.getBoundingClientRect())) return; if (!was) return void (close(el.getBoundingClientRect()) && move(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360 })); const b = el.getBoundingClientRect(), x = was.left - b.left, y = clamp(was.top - b.top, -700, 700); if (Math.abs(x) + Math.abs(y) > 1) move(el, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 440 }); });
}
let enterT; const enter = () => { const v = $('.view'); v.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => v.classList.remove('enter'), 950); };

const NEED = { lib: 'user-library-modify', pl: 'playlist-modify-private', follow: 'user-follow-modify', photo: 'ugc-image-upload' };
const can = what => !!net.session()?.scope?.includes(NEED[what]);
function may(what) {
  if (!S.live || can(what)) return true;
  $('#connect').classList.remove('mine'); $('#connect').showModal(); $('#cform').hidden = false; $('#cout').hidden = true; $('#ctitle').textContent = 'Log in to Spotify'; say('Log in once more so Alun can change your library and playlists.'); return false;
}
async function commit(undo, ...calls) {
  if (!S.live) return true;
  try { for (const c of calls) await command(...c); return true; }
  catch (e) { undo?.(); render(); toast(e.status === 403 ? 'Spotify didn’t allow that change' : e.status === 429 ? 'Spotify is limiting requests. Try again in a minute.' : 'Spotify didn’t save that. Try again.'); return false; }
}
const byUris = (m, uris) => chunk(uris, 40).map(u => [m, '/me/library?' + new URLSearchParams({ uris: u.join(',') })]);

async function setLiked(ids, on) {
  if (!may('lib')) return false; const l = LISTS.liked, spots = new Map(ids.map(id => [id, l.tracks.indexOf(id)])), dates = new Map(ids.map(id => [id, l.at?.[id]])); ids = ids.filter(id => S.liked.has(id) !== on && !TRACKS[id].gone); if (!ids.length) return true;
  const mark = (id, yes, at = 0) => {
    if (S.liked.has(id) === yes) return; yes ? S.liked.add(id) : S.liked.delete(id); if (TRACKS[id].ep) return keepEpisode(id, yes); const d = yes ? 1 : -1;
    if (yes) { if (at >= 0) l.tracks.splice(at, 0, id); (l.at ||= {})[id] = dates.get(id) || new Date().toISOString(); } else l.tracks = l.tracks.filter(x => x !== id); if (l.total != null) l.total += d; if (l.off) l.off = Math.max(0, l.off + d);
  };
  ids.forEach(id => mark(id, on)); render(); return commit(() => [...ids].reverse().forEach(id => mark(id, !on, spots.get(id))), ...byUris(on ? 'PUT' : 'DELETE', ids.map(uriOf)));
}
async function setKept(id, on) {
  const p = LISTS[id]; if (!may(p.kind === 'Artist' ? 'follow' : p.kind === 'Playlist' ? 'pl' : 'lib')) return; const had = S.have.has(id), at = SIDE.indexOf(id);
  flip('.lib li', () => { if (on) { S.have.add(id); if (!SIDE.includes(id)) SIDE.splice(1, 0, id); } else { S.have.delete(id); if (SIDE.includes(id)) SIDE.splice(SIDE.indexOf(id), 1); } render(); });
  const ok = await commit(() => { had ? S.have.add(id) : S.have.delete(id); if (at < 0 && SIDE.includes(id)) SIDE.splice(SIDE.indexOf(id), 1); if (at >= 0 && !SIDE.includes(id)) SIDE.splice(at, 0, id); }, ...byUris(on ? 'PUT' : 'DELETE', [uriList(p)]));
  if (ok) toast(p.kind === 'Artist' || p.kind === 'Podcast' ? `${on ? 'Following' : 'Unfollowed'} ${p.name}` : `${p.name} ${on ? 'added to' : 'removed from'} your library`, on ? null : 'Undo', () => setKept(id, true));
}
const pulse = id => { const el = $(`.lib li[data-id="${CSS.escape(id)}"] .cov`); move(el, [{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 460 }); };
async function addTo(pid, ids) {
  ids = ids.filter(id => !TRACKS[id].gone); const p = LISTS[pid]; if (pid === 'liked') { if (await setLiked(ids, true)) { pulse(pid); toast(`Added to ${p.name}`); } return; }
  if (!may('pl')) return; if ((p.total || 0) <= 200) await fill(pid, true);
  const fresh = ids.filter(id => !p.tracks.includes(id)); if (!fresh.length) return toast(`Already in ${p.name}`);
  const had = p.total ?? p.tracks.length; if (p.done || !p.get) { p.tracks.push(...fresh); if (p.at) for (const id of fresh) p.at[id] = new Date().toISOString(); } p.total = had + fresh.length; render(); pulse(pid);
  if (await commit(() => { p.tracks = p.tracks.filter(id => !fresh.includes(id)); p.total = Math.max(0, p.total - fresh.length); }, ...chunk(fresh, 100).map(c => ['POST', `/playlists/${pid}/items`, { uris: c.map(uriOf) }]))) toast(`${fresh.length === 1 ? TRACKS[fresh[0]].title : songs(fresh.length)} added to ${p.name}`, 'Undo', () => dropFrom(pid, fresh, true));
}
async function dropFrom(pid, ids, quiet) {
  if (pid === 'liked') { if (await setLiked(ids, false) && !quiet) toast('Removed from Liked songs', 'Undo', () => setLiked(ids, true)); return; }
  if (!may('pl')) return; const p = LISTS[pid], was = [[...p.tracks], p.total, p.off], at = p.tracks.map((id, i) => [id, i]).filter(([id]) => ids.includes(id)); if (!at.length) return;
  flip('.view .tracks li', () => { p.tracks = p.tracks.filter(id => !ids.includes(id)); p.total = Math.max(0, (p.total ?? was[0].length) - at.length); if (p.off) p.off -= at.length; S.sel.clear(); render(); });
  if (!await commit(() => { [p.tracks, p.total, p.off] = was; }, ...chunk(ids, 100).map(c => ['DELETE', `/playlists/${pid}/items`, { items: c.map(id => ({ uri: uriOf(id) })) }])) || quiet) return;
  toast(`${at.length === 1 ? TRACKS[at[0][0]].title : songs(at.length)} removed`, 'Undo', async () => {
    flip('.view .tracks li', () => { [p.tracks, p.total, p.off] = was; render(); }); await commit(null, ...at.map(([id, i]) => ['POST', `/playlists/${pid}/items`, { uris: [uriOf(id)], position: i }])); });
}
async function moveIn(pid, from, to) {
  if (to === from || to === from + 1 || !may('pl')) return; const p = LISTS[pid], was = [...p.tracks];
  flip('.view .tracks li', () => { const [x] = p.tracks.splice(from, 1); p.tracks.splice(to > from ? to - 1 : to, 0, x); render(); });
  await commit(() => { p.tracks = was; }, ['PUT', `/playlists/${pid}/items`, { range_start: from, insert_before: to }]);
}

let editing = null;
function edit(id, ids, name, collab) {
  if (!may('pl')) return; const p = LISTS[id]; editing = { id, ids, collab };
  $('#ep').parentElement.hidden = !!(collab || p?.collab); $('#etitle').textContent = p ? 'Edit details' : collab ? 'New collaborative playlist' : 'New playlist'; $('#en').value = p ? p.name : name || ''; $('#ed').value = p?.note || ''; $('#ep').checked = !!p?.pub; $('#edit .main-play').textContent = p ? 'Save' : 'Create'; $('#edit').showModal(); $('#en').select();
}
$('#edit form').addEventListener('submit', async e => {
  e.preventDefault(); const name = $('#en').value.trim(), note = $('#ed').value.trim().replace(/\s*\n\s*/g, ' '), pub = $('#ep').checked, { id, ids, collab } = editing; if (!name) return; $('#edit').close();
  if (id) { const p = LISTS[id], was = [p.name, p.note, p.pub]; Object.assign(p, { name, note, pub }); render(); if (await commit(() => { [p.name, p.note, p.pub] = was; }, ['PUT', '/playlists/' + id, { name, ...(p.collab ? {} : { public: pub }), ...(note || was[1] ? { description: note } : {}) }])) toast('Changes saved'); return; }
  let nid = 'my-' + Date.now(); if (S.live) try { nid = (await command('POST', '/me/playlists', { name, description: note, ...(collab ? { public: false, collaborative: true } : { public: pub }) })).id; } catch { return toast('Spotify didn’t create the playlist. Try again.'); }
  LISTS[nid] = { id: nid, kind: 'Playlist', name, note, pub: pub && !collab, collab: !!collab, boss: true, by: S.me || 'You', own: true, cover: 'none', tracks: [], total: 0, done: true, at: {} }; S.have.add(nid);
  flip('.lib li', () => { SIDE.splice(1, 0, nid); S.lf = ''; S.lq = ''; render(); }); ids?.length ? addTo(nid, ids) : ACT.open(nid); if (collab) toast(`${name} is ready`, 'Invite people', () => ACT.askin(nid));
});
const sure = (title, text, yes, fn) => { const d = $('#sure'); $('#stitle').textContent = title; $('#stext').textContent = text; const b = $('#sure .main-play'); b.textContent = yes; b.onclick = () => { d.close(); fn(); }; d.showModal(); };
function erase(id) {
  const p = LISTS[id]; if (!may('pl')) return;
  sure(`Delete ${p.name}?`, 'It leaves your Spotify library. You can recover deleted playlists on spotify.com for 90 days.', 'Delete', async () => {
    const at = SIDE.indexOf(id); flip('.lib li', () => { if (at >= 0) SIDE.splice(at, 1); S.have.delete(id); HOME.quick = HOME.quick.filter(x => x !== id); HOME.rows[0][2] = HOME.rows[0][2].filter(x => x !== id); if (view().id === id) go({ v: 'home' }); else render(); });
    if (await commit(() => { if (at >= 0 && !SIDE.includes(id)) SIDE.splice(at, 0, id); S.have.add(id); }, ...byUris('DELETE', [uriList(p)]))) { S.hist = S.hist.filter((h, i) => h.id !== id || i === S.hi); S.hi = S.hist.length - 1; dropPast(id); render(); toast(`${p.name} deleted`); } });
}

let items = [];
const drawn = new Map(), MENUFUL = 60; let unshown = [];
const itemOf = i => {
  if (drawn.has(i)) return drawn.get(i); const x = items[i], t = document.createElement('template');
  t.innerHTML = x === '-' ? '<hr>' : x.find ? `<input class="mfind" type="search" placeholder="${x.find}" aria-label="${x.find}" autocomplete="off">` : `<button data-m="${i}"${x.on == null ? '' : ` aria-pressed="${x.on}"`}>${x.cov ? cov(x.cov) : ic(x.icon)}<span>${esc(x.label)}</span>${x.sub ? ic('fwd') : ''}</button>`;
  const el = t.content.firstChild; drawn.set(i, el); return el;
};
const moreMenu = () => $('#ctx').append(...unshown.splice(0, MENUFUL).map(itemOf)), fillMenu = l => { unshown = l; moreMenu(); };
function menu(list, at, title) {
  const m = $('#ctx'); items = list.filter(Boolean);
  drawn.clear(); m.innerHTML = title ? `<h3>${title}</h3>` : ''; m.scrollTop = 0; fillMenu(items.map((_, i) => i));
  if (!m.matches(':popover-open')) m.showPopover();
  if (at) menu.at = at; const p = menu.at, r = p.getBoundingClientRect?.(), x = r ? r.left : p[0], y = r ? r.bottom + 6 : p[1], H = m.offsetHeight;
  m.style.left = clamp(x, 8, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = (r && y + H > innerHeight - 8 ? Math.max(8, r.top - H - 6) : clamp(y, 8, Math.max(8, innerHeight - H - 8))) + 'px';
  if (title) move(m, [{ opacity: .3, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
  m.querySelector('input,button')?.focus({ preventScroll: true });
}
$('#ctx').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const x = items[b.dataset.m]; if (!x.sub) $('#ctx').hidePopover(); (x.sub || x.do)(); });
$('#ctx').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(), l = items.map((_, i) => i).filter(i => !items[i].find && (items[i] === '-' || items[i].icon === 'plus' || items[i].label.toLowerCase().includes(q))); $('#ctx').querySelectorAll('button,hr').forEach(b => b.remove()); fillMenu(l); });
$('#ctx').addEventListener('scroll', e => { const m = e.currentTarget; if (unshown.length && m.scrollTop + m.clientHeight > m.scrollHeight - 500) moreMenu(); }, { passive: true });
$('#ctx').addEventListener('keydown', e => { if (!/^Arrow(Up|Down)$/.test(e.key)) { e.stopPropagation(); if (e.key === 'Escape') $('#ctx').hidePopover(); return; } e.preventDefault(); e.stopPropagation(); const at = () => { const f = [...$('#ctx').querySelectorAll('input,button')]; return [f, f.indexOf(document.activeElement)]; }; let [f, i] = at(); if (unshown.length && (e.key === 'ArrowUp' ? i <= 0 : i === f.length - 1)) { while (unshown.length) moreMenu(); [f, i] = at(); } f[(i + (e.key === 'ArrowDown' ? 1 : f.length - 1)) % f.length]?.focus(); });

const copy = u => navigator.clipboard.writeText(u).then(() => toast('Link copied'), () => toast('Your browser blocked copying'));
const pickList = ids => menu([{ find: 'Find a playlist' }, { icon: 'plus', label: 'New playlist', do: () => edit(null, ids) }, ...SIDE.filter(id => mine(LISTS[id]) && !pairOf(LISTS[id]) && !isInvite(LISTS[id])).map(id => ({ cov: LISTS[id].cover, label: LISTS[id].name, do: () => addTo(id, ids) }))], null, 'Add to playlist');
const share = (type, id) => S.live ? [{ icon: 'link', label: 'Copy link', do: () => copy(linkOf(type, id)) }, { icon: 'out', label: 'Open in Spotify', do: () => window.open(linkOf(type, id), '_blank', 'noopener') }] : [];
function songMenu(ids, at) {
  const one = ids.length === 1, id = ids[0], t = TRACKS[id], v = view(), p = v.v === 'list' && LISTS[v.id], inside = p && (mine(p) || p.id === 'liked') && ids.every(x => p.tracks.includes(x)), all = ids.every(x => S.liked.has(x)), ppl = t.ep ? [] : people(t).filter(a => a.id);
  menu([
    one && id !== S.now && { icon: 'play', label: 'Play', do: () => ACT.play(id, 'search') }, S.free && { icon: 'next', label: 'Play next', do: () => queueUp(ids, null, true) }, { icon: 'queue', label: 'Add to queue', do: () => queueUp(ids) },
    one && id === S.now && !t.ep && { icon: 'mark', label: 'Save this moment', do: () => ACT.moment() }, one && !t.ep && !t.gone && { icon: 'waves', label: 'Songs like this', do: () => ACT.alike(id) },
    { icon: 'plus', label: 'Add to playlist', sub: () => pickList(ids) }, { icon: 'heart', label: ids.every(x => TRACKS[x].ep) ? all ? 'Remove from Your episodes' : 'Save to Your episodes' : all ? 'Remove from Liked songs' : 'Add to Liked songs', do: () => setLiked(ids, !all) },
    inside && mine(p) && { icon: 'trash', label: 'Remove from this playlist', do: () => dropFrom(p.id, ids) }, '-',
    one && ppl.length === 1 && { icon: 'person', label: 'Go to artist', do: () => visit('Artist', ppl[0].id, ppl[0].name) }, one && ppl.length > 1 && { icon: 'person', label: 'Go to artist', sub: () => menu(ppl.map(a => ({ icon: 'person', label: a.name, do: () => visit('Artist', a.id, a.name) })), null, 'Go to artist') },
    one && albId(t) && { icon: 'disc', label: t.ep ? 'Go to podcast' : 'Go to album', do: () => visit(t.ep ? 'Podcast' : 'Album', albId(t), t.album) },
    ids.every(x => !TRACKS[x].ep && !TRACKS[x].gone) && { icon: 'pin', label: ids.every(isTune) ? one ? 'Unpin song' : `Unpin ${songs(ids.length)}` : one ? 'Pin song' : `Pin ${songs(ids.length)}`, do: () => ACT.pinsong(...ids) }, one && id === S.now && { icon: 'timer', label: 'Sleep timer', sub: sleepMenu }, one && !t.gone && { icon: 'info', label: t.ep ? 'Episode details' : 'Song details', do: () => ACT.about(id) }, one && !t.gone && { icon: 'share', label: 'Share', do: () => ACT.picture(id) }, one && !t.ep && { icon: 'block', label: BLOCK.songs[id] ? 'Allow this song again' : 'Never play this song', do: () => ACT.block(id) }, ...(one && !t.gone ? share(t.ep ? 'episode' : 'track', id) : []),
  ], at);
}
function listMenu(id, at) {
  const p = LISTS[id], own = boss(p), a = p.artists?.[0], made = pairOf(p) || isInvite(p);
  menu([{ icon: 'play', label: 'Play', do: () => ACT.playlist(id) }, p.kind !== 'Podcast' && { icon: 'shuffle', label: 'Shuffle play', do: () => ACT.mix(id) },
    (p.kind === 'Album' || p.kind === 'Playlist') && S.free && { icon: 'next', label: 'Play next', do: () => ACT.queuelist(id, true) }, (p.kind === 'Album' || p.kind === 'Playlist') && { icon: 'queue', label: 'Add to queue', do: () => ACT.queuelist(id) },
    (p.kind === 'Album' || p.kind === 'Playlist') && { icon: 'plus', label: 'Add to playlist', sub: async () => { await fill(id, true); if (p.err) return toast(p.err); if ($('#ctx').matches(':popover-open')) pickList(p.tracks); } }, '-',
    !fixed(id) && !own && { icon: S.have.has(id) ? 'check' : 'plus', label: p.kind === 'Artist' || p.kind === 'Podcast' ? (S.have.has(id) ? 'Unfollow' : 'Follow') : S.have.has(id) ? 'Remove from library' : 'Add to library', do: () => setKept(id, !S.have.has(id)) },
    (S.have.has(id) || pinned(id)) && !fixed(id) && { icon: 'pin', label: pinned(id) ? 'Unpin' : 'Pin to the top', do: () => ACT.pin(id) }, S.have.has(id) && !fixed(id) && { icon: 'folder', label: 'Move to folder', sub: () => folderPick(id) }, p.kind === 'Artist' && { icon: 'block', label: BLOCK.artists[id] ? 'Allow this artist again' : 'Never play this artist', do: () => ACT.blockartist(id) },
    own && !made && p.collab && { icon: 'people', label: 'Invite people', do: () => ACT.askin(id) }, own && !made && { icon: 'people', label: p.collab ? 'Stop collaborating' : 'Make collaborative', do: () => ACT.collab(id) }, own && !made && { icon: 'edit', label: 'Edit details', do: () => edit(id) }, mine(p) && { icon: 'copies', label: 'Remove duplicates', do: () => ACT.dedupe(id) }, p.kind === 'Playlist' && { icon: 'plus', label: 'Make a copy', do: () => ACT.clone(id) }, own && palArt()[id] && !can('photo') && { icon: 'photo', label: 'Show this photo in Spotify too', do: () => sendPhoto(id, true) }, own && { icon: 'trash', label: 'Delete playlist', do: () => erase(id) }, a && { icon: 'person', label: 'Go to artist', do: () => visit('Artist', a.id, a.name) }, { icon: 'share', label: 'Share', do: () => ACT.picture(id) }, ...(KIND[p.kind] ? share(KIND[p.kind], id) : [])], at);
}
document.addEventListener('contextmenu', e => {
  const s = e.target.closest('.tracks li,.mini li,.pick li,.lib .tune,.finds .song,.cur,.np'), l = !s && e.target.closest('.lib li,.card,.quick li,.names li,.finds .list'); if (!s && !l) return; e.preventDefault();
  const r = (s || l).getBoundingClientRect(), at = [e.clientX || r.left + 60, e.clientY || r.top + 20];
  if (s) { const m = s.closest('.mom') && momentsOf().find(x => 'm' + x.at === s.dataset.id), id = m ? known(m) : s.dataset.id || S.now; if (!TRACKS[id]) return; songMenu(S.sel.has(id) ? [...S.sel] : [id], at); } else if (l.classList.contains('fold')) folderMenu(l.dataset.id, at); else if (LISTS[l.dataset.id]) listMenu(l.dataset.id, at);
});

const sleepMenu = () => menu([...[15, 30, 45, 60].map(m => ({ icon: 'timer', label: `${m} minutes`, do: () => { S.sleep = Date.now() + m * 6e4; render(); toast(`Music stops in ${m} minutes`); } })), { icon: 'disc', label: 'End of this song', do: () => { S.sleep = 'song'; render(); toast('Music stops after this song'); } }, S.sleep && { icon: 'close', label: 'Turn off', do: () => { S.sleep = null; render(); } }], null, 'Sleep timer');
function drowsy() {
  if (!S.sleep) return; const last = S.sleep === 'song', due = last ? S.pos >= TRACKS[S.now].sec - 1.5 : Date.now() >= S.sleep;
  if (due) { S.sleep = null; if (S.playing) lull(last ? 60 : 350); render(); toast('Paused by your sleep timer'); } else if (S.sleep !== 'song') { const m = Math.ceil((S.sleep - Date.now()) / 6e4); if (m !== drowsy.m) { drowsy.m = m; render(); } }
}
const sleepLeft = () => S.sleep === 'song' ? 'After this song' : `${Math.ceil((S.sleep - Date.now()) / 6e4)} min`;

let anchor = null;
document.addEventListener('click', e => {
  const li = (e.metaKey || e.ctrlKey || e.shiftKey) && e.target.closest('.tracks li'); if (!li) return; e.preventDefault(); e.stopPropagation(); const id = li.dataset.id, ids = rowsNow.ids;
  if (e.shiftKey && ids.includes(anchor)) { const [a, b] = [ids.indexOf(anchor), ids.indexOf(id)].sort((x, y) => x - y); S.sel = new Set(ids.slice(a, b + 1)); } else { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); anchor = id; }
  render();
}, true);
function selbar() {
  const n = S.sel.size, el = $('.selbar'); el.classList.toggle('on', n > 0); el.inert = !n; if (!n) return; const p = view().v === 'list' && LISTS[view().id];
  paint('.selbar', `<b>${songs(n)}</b>${btn('selpl', 'plus', 'Add to playlist')}${btn('selq', 'queue', 'Add to queue')}${btn('sellike', 'heart', 'Add to Liked songs')}${mine(p) || p?.id === 'liked' ? btn('seldrop', 'trash', `Remove from ${p.name}`) : ''}${btn('selx', 'close', 'Clear selection')}`);
}

let dt = null, dtTo = null;
const target = e => { const b = e.target.closest?.('.lib li'), p = LISTS[b?.dataset.id]; return dt && (mine(p) || p?.id === 'liked') ? [b.firstElementChild, p.id] : null; };
const undrop = () => document.querySelectorAll('.drop,.above,.below').forEach(x => x.classList.remove('drop', 'above', 'below'));
document.addEventListener('dragstart', e => { const li = e.target.closest?.('.tracks li'); if (!li) return e.preventDefault(); const id = li.dataset.id; dt = S.sel.has(id) ? [...S.sel] : [id]; dt.from = +li.dataset.i;
  const g = document.createElement('div'); g.className = 'dragchip'; g.textContent = dt.length > 1 ? songs(dt.length) : TRACKS[id].title; document.body.append(g); e.dataTransfer.setDragImage(g, 12, 18); setTimeout(() => g.remove()); e.dataTransfer.setData('text/plain', g.textContent); document.body.classList.add('dragging'); });
document.addEventListener('dragover', e => {
  if (!dt) return; undrop(); dtTo = null; const t = target(e); if (t) { e.preventDefault(); return t[0].classList.add('drop'); }
  const li = e.target.closest?.('.tracks li'), p = view().v === 'list' && LISTS[view().id]; if (!li || !mine(p) || p.sort || p.q || dt.length > 1) return;
  e.preventDefault(); const b = li.getBoundingClientRect(), low = e.clientY > b.top + b.height / 2; li.classList.add(low ? 'below' : 'above'); dtTo = +li.dataset.i + low;
});
document.addEventListener('drop', e => { if (!dt) return; const t = target(e); if (t) { e.preventDefault(); addTo(t[1], dt); S.sel.clear(); } else if (dtTo != null) { e.preventDefault(); moveIn(view().id, dt.from, dtTo); } });
document.addEventListener('dragend', () => { dt = dtTo = null; document.body.classList.remove('dragging'); undrop(); });

const KINDS = { artist: 'Artist', album: 'Album', show: 'Podcast' };
function meet(kind, id, name) { LISTS[id] ||= S.live && id ? { Artist: artistOf, Album: albumOf, Podcast: showOf }[kind]({ id, name }) && LISTS[id] : null; return LISTS[id]; }
function visit(kind, id, name) { if (meet(kind, id, name)) ACT.open(id); }
function ahead(el) {
  const b = el.closest?.('[data-act]'), [act, id] = (b?.dataset.act || '').split(':'); if (!S.live || !id) return;
  const p = KINDS[act] ? meet(KINDS[act], id, nameOf(b)) : /^(open|playlist|mix)$/.test(act) ? LISTS[id] : null; if (p?.get && !p.tracks.length && !p.busy && !p.err) fill(id);
}
let aheadT; document.addEventListener('pointerover', e => { clearTimeout(aheadT); if (e.pointerType !== 'touch') aheadT = setTimeout(() => ahead(e.target), 45); }, { passive: true });
document.addEventListener('pointerdown', e => { if (!e.button) { clearTimeout(aheadT); ahead(e.target); } }, { capture: true, passive: true });
async function foresee() {
  for (const id of uniq([...HOME.quick, ...SIDE.slice(0, 16)])) { const p = LISTS[id]; if (!S.live) return; if (!p?.get || p.tracks.length || p.done || p.kind === 'Artist' || p.kind === 'Podcast') continue; while (clock.wait || document.hidden) await new Promise(r => setTimeout(r, 400)); await fill(id); if (p.again) return; await new Promise(r => setTimeout(r, 220)); }
}
async function queueUp(ids, el, first) {
  ids = ids.filter(id => !TRACKS[id].gone); if (!ids.length) return; if (el) fly(el, ids[0]); S.queue.splice(first ? 0 : S.qn, 0, ...ids); S.qn += ids.length; S.sel.clear(); ids.forEach(id => S.drop.delete(id)); render(); toast(`${ids.length === 1 ? TRACKS[ids[0]].title : songs(ids.length)} added to queue`);
  if (!S.remote || S.own || S.free) return; for (const id of ids) await out('add', id); pullQueue();
}
function blind(id) {
  if (!S.live || !KIND[LISTS[id].kind]) return toast('Nothing to play here'); if (S.free) return toast('Spotify doesn’t share this playlist’s songs');
  S.own = false; S.radio = null; S.guess = true; S.ctx = id; S.playing = true; render(); return out('context', id);
}
const nameOf = el => el?.textContent || '';
Object.assign(ACT, {
  artist: (id, el) => visit('Artist', id, nameOf(el)), album: (id, el) => visit('Album', id, nameOf(el)), show: (id, el) => visit('Podcast', id, nameOf(el)),
  like: (id, el) => { const on = !S.liked.has(id); setLiked([id], on); if (on && el) beat(document.querySelector(`[data-k="${CSS.escape(el.dataset.k)}"]`)); },
  add: (id, el) => queueUp([id], el), keep: id => setKept(id, !S.have.has(id)), song: (id, el) => songMenu([id], el), listmenu: (id, el) => listMenu(id, el), rename: id => edit(id), newlist: () => edit(),
  playlist: async id => { const p = LISTS[id], mine = ++choice; if (S.ctx === id && S.remote) return ACT.toggle(); if (!p.tracks.length) await fill(id); if (mine !== choice) return; const l = orderOf(p); if (l.length) return ACT.play(l[S.shuffle ? Math.floor(Math.random() * l.length) : 0], id); return blind(id); },
  mix: async id => { const p = LISTS[id], mine = ++choice; if (!p.tracks.length) await fill(id); if (mine !== choice) return; const l = orderOf(p); S.shuffle = true; if (!l.length) return blind(id); const x = l[Math.floor(Math.random() * l.length)]; if (x === S.now && id === S.ctx) S.ctx = null; return ACT.play(x, id); },
  lib: k => flip('.lib li', () => { S.lf = S.lf === k ? '' : k; render(); }), libfind: () => { S.lopen = !S.lopen; S.lq = ''; render(); if (S.lopen) $('#lf').focus(); },
  libsort: el => menu([['recent', 'Recently played'], ['name', 'Name'], ['spotify', 'Spotify order']].map(([k, l]) => ({ icon: S.ls === k ? 'check' : 'sort', label: l, on: S.ls === k, do: () => flip('.lib li', () => { S.ls = k; store.set('sort', k); render(); }) })).concat('-', Object.entries(VIEWS).map(([k, [icon, label]]) => ({ icon: S.lv === k ? 'check' : icon, label, on: S.lv === k, do: () => ACT.shelfview(k) }))), el, 'Sort and view'),
  listsort: (id, el) => { const p = LISTS[id], own = p.kind === 'Album' ? 'Album order' : id === 'liked' ? 'Recently added' : SORTS['']; menu(Object.entries(SORTS).filter(([k]) => k !== 'added' || (p.at && id !== 'liked')).map(([k, l]) => ({ icon: (p.sort || '') === k ? 'check' : 'sort', label: k ? l : own, on: (p.sort || '') === k, do: async () => { flip('.view .tracks li', () => { p.sort = k; render(); }); if (k) await fill(id, true); } })), el, 'Sort by'); },
  wider: id => { LISTS[id].wide = !LISTS[id].wide; render(); }, group: (id, g) => { LISTS[id].grp = g; loadDisco(id, g); render(); }, disco: (id, g) => loadDisco(id, g, true), range: r => { S.range = r; loadTop(r); render(); },
  stab: t => { S.stab = t; $('.main').scrollTop = 0; render(); rewin(); },
  selpl: el => { menu.at = el; pickList([...S.sel]); }, selq: () => queueUp([...S.sel]), sellike: () => { setLiked([...S.sel], true); S.sel.clear(); render(); }, seldrop: () => dropFrom(view().id, [...S.sel]), selx: () => { S.sel.clear(); render(); },
  mute: () => { const v = S.vol ? 0 : S.loud || 60; if (S.vol) S.loud = S.vol; S.vol = v; render(); out('vol', v); }, sleep: el => { menu.at = el; sleepMenu(); }, shut: el => el.closest('dialog').close(),
  repeat: () => { S.repeat = { off: 'context', context: 'track', track: 'off' }[S.repeat]; if (S.repeat === 'context' && S.radio && LISTS[S.ctx]) { S.radio = null; S.queue = S.queue.slice(0, S.qn); goRound(); } render(); out('repeat', S.repeat); toast({ off: 'Repeat is off', context: 'Repeating this list', track: 'Repeating this song' }[S.repeat]); },
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'lf') { S.lq = t.value; render(); }
  if (t.id === 'pq') { const id = view().id, p = LISTS[id]; p.q = t.value; win = [0, 44]; render(); if (p.q.trim() && p.get && !p.done) { clearTimeout(t.w); t.w = setTimeout(() => fill(id, true), 300); } }
});
document.addEventListener('click', e => { if (e.target.closest('.view [data-act^=play],.view [data-act^=open],#ll [data-act]')) remember(); }, true);
