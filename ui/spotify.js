const SCOPES = 'streaming user-read-email user-read-private user-library-read playlist-read-private playlist-read-collaborative user-top-read user-read-recently-played user-read-playback-state user-read-currently-playing user-modify-playback-state user-library-modify playlist-modify-private playlist-modify-public user-follow-read user-follow-modify user-read-playback-position';
const REDIRECT = 'http://127.0.0.1:4173/callback';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const say = m => { $('#cmsg').textContent = HELLO.note = m; if (HELLO.on) $('.hmsg').textContent = m; };

async function login(clientId) {
  const verifier = rand(48), state = rand(16);
  sessionStorage.setItem('pkce', JSON.stringify({ verifier, state, clientId }));
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES, state, code_challenge_method: 'S256', code_challenge: challenge });
}

async function finishLogin() {
  const q = new URLSearchParams(location.search), saved = JSON.parse(sessionStorage.getItem('pkce') || 'null');
  if (!q.has('code') && !q.has('error')) return;
  history.replaceState(0, '', '/' + location.hash); sessionStorage.removeItem('pkce');
  if (q.has('error')) throw Error('Spotify login was cancelled.');
  if (!saved || q.get('state') !== saved.state) throw Error('That login didn’t start here. Try again.');
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIRECT, client_id: saved.clientId, code_verifier: saved.verifier }) });
  if (!r.ok) throw Error('Spotify refused the login. Check the Client ID and redirect URI.');
  keep(await r.json(), saved.clientId);
}
const stored = () => JSON.parse(sessionStorage.getItem('token') || 'null');
const keep = (t, id, old) => sessionStorage.setItem('token', JSON.stringify({ t: t.access_token, scope: t.scope || old?.scope || '', r: t.refresh_token || old?.r, id, until: Date.now() + t.expires_in * 1000 - 60000 }));
let renewing = null;
const renew = () => renewing ||= (async () => {
  const x = stored(); if (!x?.r || !x.id || x.until - Date.now() > 240000) return;
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: x.r, client_id: x.id }) });
  if (r.ok) keep(await r.json(), x.id, x); else if (r.status === 400) sessionStorage.removeItem('token');
})().catch(() => {}).finally(() => { renewing = null; });
const token = () => { const x = JSON.parse(sessionStorage.getItem('token') || 'null'); return x && x.until > Date.now() ? x.t : null; };

const webNet = {
  start: async () => { await finishLogin(); await renew(); return token() ? stored() : null; },
  session: stored, login, leave: async () => { sessionStorage.clear(); location.replace('/' + location.hash); },
  request: async (method, path, body) => {
    await renew(); let r; try { r = await fetch('https://api.spotify.com/v1' + path, { method, headers: { Authorization: 'Bearer ' + token(), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) }); } catch { return { status: 0, body: null }; }
    if (r.status === 401) sessionStorage.removeItem('token'); return { status: r.status, body: r.status === 204 ? null : await r.json().catch(() => null) };
  },
};
const net = window.nativeNet || webNet;
const tired = {}, bucket = path => path.split('?')[0].replace(/\/[A-Za-z0-9]{22}(?=\/|$)/g, '/one');
async function api(path) {
  const kind = bucket(path), resting = tired[kind] > Date.now(), { status, body, wait } = resting ? { status: 429 } : await net.request('GET', path); if (wait > 5) tired[kind] = Date.now() + Math.min(wait, 3600) * 1000;
  if (status >= 200 && status < 300) return status === 204 ? null : body;
  throw Object.assign(Error(status === 0 ? 'You’re offline. Alun will catch up when you’re back.' : status === 401 ? 'Your Spotify session ended. Log in again.' : status === 404 ? 'Spotify doesn’t share this one.'
    : status === 403 ? path.startsWith('/playlists/') ? 'Spotify doesn’t share this playlist’s songs. You can still play it.' : WHO.own ? 'Spotify refused this account. Add its email under User Management in your Spotify dashboard, and check that the app’s owner has Premium.' : 'Spotify only lets a few people use Alun’s own login, and this account isn’t one of them yet. Use your own Client ID instead.'
    : status === 429 ? 'Spotify is limiting requests. Try again in a minute.' : `Spotify returned an error (${status}).`), { status });
}

const calmly = e => e.status == null ? 'Something went wrong. Try again in a minute.' : e.message;
function toLab(r, g, b) {
  const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; r = f(r); g = f(g); b = f(b);
  const l = Math.cbrt(.4122 * r + .5363 * g + .0514 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
}
const gap = (a, b) => Math.hypot((a[0] - b[0]) * .7, a[1] - b[1], a[2] - b[2]);
const crafted = (name, body, headers) => window.__TAURI__?.core ? window.__TAURI__.core.invoke(name, body, { headers }).catch(e => { console.warn(name, e); return null; }) : null;
function swatches(d, n) {
  const dots = Array.from({ length: n * n }, (_, i) => { const x = i % n, y = i / n | 0; return [...toLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), Math.min(x, y, n - 1 - x, n - 1 - y) < 3 ? 1.5 : 1]; });
  const mid = l => { const w = l.reduce((t, p) => t + p[3], 0); return [0, 1, 2].map(k => l.reduce((t, p) => t + p[k] * p[3], 0) / w).concat(w); };
  let seeds = [mid(dots)]; while (seeds.length < 8) seeds.push(dots.reduce((far, p) => { const at = Math.min(...seeds.map(s => gap(s, p))); return at > far[0] ? [at, p] : far; }, [-1])[1]);
  for (let turn = 0; turn < 7; turn++) { const piles = seeds.map(() => []); for (const p of dots) { let k = 0, best = 9; seeds.forEach((s, i) => { const at = gap(s, p); if (at < best) { best = at; k = i; } }); piles[k].push(p); } seeds = piles.filter(l => l.length).map(mid); }
  const out = []; for (const s of seeds.sort((a, b) => b[3] - a[3])) { const near = out.find(o => gap(o, s) < .055); if (near) Object.assign(near, mid([near, s])); else out.push(s); }
  const all = out.reduce((t, s) => t + s[3], 0);
  return out.map(([l, a, b, w]) => ({ l, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360, w: w / all })).sort((a, b) => b.w - a.w);
}
const turnTo = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
async function colour(c) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = c.tiny;
  try {
    await img.decode(); const n = 36, x = Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, n, n); const dots = x.getImageData(0, 0, n, n).data, l = (await crafted('swatches', new Uint8Array(dots.buffer)))?.map(([l, c, h, w]) => ({ l, c, h, w })) || swatches(dots, n); c.l = l.reduce((t, s) => t + s.l * s.w, 0);
    const life = s => s.w < .012 ? 0 : s.c * s.w ** .4 * (s.l < .2 ? .35 : s.l > .95 ? .5 : 1), base = l[0], star = l.reduce((a, s) => life(s) > life(a) ? s : a), plain = star.c < .032 || life(star) < .011;
    const side = plain ? base : l.filter(s => s !== star && s.c > .035 && s.w > .02 && turnTo(s.h, star.h) > 26).sort((a, b) => life(b) - life(a))[0] || star;
    Object.assign(c, { base, star: plain ? base : star, side, h: star.h, c: plain ? Math.min(.012, star.c) : Math.min(.12, Math.max(.03, star.c)), h2: side.h });
  } catch {  }
}

function cover(id, images) {
  if (COVERS[id] && !(COVERS[id].kept && images?.length)) return id;
  if (!images?.length) return 'none';
  const by = [...images].sort((a, b) => (a.width || 300) - (b.width || 300));
  COVERS[id] = { src: (by.find(i => (i.width || 300) >= 300) || by.at(-1)).url, tiny: by[0].url, hd: by.at(-1).url, h: 80, c: .012, h2: 80, get job() { return this.did ||= colour(this); } }; return id;
}
let blanks = 0;
const blank = title => { const id = 'gone-' + blanks++; TRACKS[id] = { id, title, artist: 'Not available', album: '', sec: 0, cover: 'none', gone: true }; return id; };
function track(t, album = t?.album) {
  if (t?.type === 'episode') return t.id ? episode(t, t.show) : null;
  if (!t?.id) return null;
  TRACKS[t.id] ||= { id: t.id, title: t.name, artist: t.artists.map(a => a.name).join(', '), a0: t.artists[0]?.name, ars: t.artists.map(a => ({ id: a.id, name: a.name })), al: album.id, uri: t.uri, album: album.name, yr: +album.release_date?.slice(0, 4) || 0, sec: Math.round(t.duration_ms / 1000), ex: t.explicit, no: t.track_number, cover: cover(album.id, album.images) };
  return t.id;
}
function episode(e, show) {
  const r = e.resume_point, left = r?.fully_played ? 'Played' : r?.resume_position_ms ? `${Math.max(1, Math.round((e.duration_ms - r.resume_position_ms) / 60000))} min left` : '';
  TRACKS[e.id] = { id: e.id, title: e.name, artist: show?.name || 'Podcast', album: show?.name || 'Podcast', al: show?.id, uri: e.uri, sec: Math.round(e.duration_ms / 1000), ex: e.explicit, ep: true, date: e.release_date, note: [left, e.description].filter(Boolean).join('. ').slice(0, 180), cover: cover(show?.id || e.id, e.images?.length ? e.images : show?.images) }; return e.id;
}
const uniq = a => [...new Set(a.filter(Boolean))];
const plain = s => new DOMParser().parseFromString(s || '', 'text/html').body.textContent.trim();
const list0 = o => { const p = LISTS[o.id]; if (p) { const old = p.kept; if (old && !COVERS[o.id]?.kept) delete p.kept; for (const k in o) if (old && o[k] != null && o[k] !== '' && o[k] !== 'none' || p[k] == null || p[k] === '' || (k === 'cover' && p.cover === 'none')) p[k] = o[k]; } else LISTS[o.id] = { tracks: [], own: true, ...o }; return o.id; };
const artistOf = a => list0({ id: a.id, kind: 'Artist', name: a.name, by: 'Artist', cover: cover(a.id, a.images), get: async () => {
  loadDisco(a.id, 'album'); const [full, r] = await Promise.all([a.images ? null : api('/artists/' + a.id).catch(() => null), api('/search?' + new URLSearchParams({ q: `artist:"${LISTS[a.id].name}"`, type: 'track', limit: 10 }))]);
  if (full) artistOf(full); const l = r.tracks.items.filter(Boolean), own = l.filter(t => t.artists.some(x => x.id === a.id)); return { ids: uniq((own.length ? own : l).map(t => track(t))) }; } });
const albumOf = a => list0({ id: a.id, kind: 'Album', name: a.name, by: (a.artists || []).map(x => x.name).join(', '), artists: a.artists?.map(x => ({ id: x.id, name: x.name })), type: a.album_type, date: a.release_date, cover: cover(a.id, a.images), total: a.total_tracks, get: async off => {
  if (off) { const r = await api(`/albums/${a.id}/tracks?limit=50&offset=${off}`), p = LISTS[a.id]; return { ids: r.items.map(t => track(t, { id: a.id, name: p.name }) || blank(t.name)), n: r.items.length, next: r.next, total: r.total }; }
  const f = await api('/albums/' + a.id); albumOf(f); LISTS[a.id].copy = [...new Set([...(f.copyrights || []).map(c => c.text), f.label])].filter(Boolean).slice(0, 2); if (f.artists?.[0] && view().id === a.id) loadDisco(f.artists[0].id, 'album');
  return { ids: f.tracks.items.map(t => track(t, f) || blank(t.name)), n: f.tracks.items.length, next: f.tracks.next, total: f.tracks.total }; } });
const showOf = s => list0({ id: s.id, kind: 'Podcast', name: s.name, by: s.publisher || 'Podcast', note: plain(s.description).slice(0, 280), cover: cover(s.id, s.images), total: s.total_episodes, get: async off => {
  let f = s; if (!s.images) { f = await api('/shows/' + s.id); showOf(f); } const r = await api(`/shows/${s.id}/episodes?limit=50&offset=${off}`);
  return { ids: r.items.map(e => e ? episode(e, f) : blank('Episode')), n: r.items.length, next: r.next, total: r.total }; } });
let ME = null;
const playlistOf = p => { const chief = p.owner?.id === ME.id, own = chief || p.collaborative;
  return list0({ boss: chief, collab: !!p.collaborative, snap: p.snapshot_id, id: p.id, kind: 'Playlist', name: p.name || 'Untitled', by: p.owner?.display_name || 'Spotify', note: plain(p.description), pub: !!p.public, cover: cover(p.id, p.images), own, total: (p.items || p.tracks)?.total, get: async off => {
    const r = await api(`/playlists/${p.id}/items?limit=50&offset=${off}&additional_types=track,episode`), at = {}, from = {}, ids = r.items.map(i => { const x = i.item || i.track, id = track(x) || blank(x?.name || 'Unavailable song'); if (i.added_at) at[id] = i.added_at; if (p.collaborative) from[id] = i.added_by?.id === p.owner?.id && !chief ? p.owner.display_name || added(i.added_by) : added(i.added_by); return id; });
    return { ids, at, from, n: r.items.length, next: r.next, total: r.total }; } }); };
const SHELF = 24, unstash = key => store.get(byMe('disco'), {})[key], stash = (key, d) => { const all = store.get(byMe('disco'), {}); all[key] = { at: Date.now(), done: d.done, list: d.ids.slice(0, 10).map(id => lean(d.raw[id])) }; store.set(byMe('disco'), Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, SHELF))); };
async function lookFor(aid, g) {
  const name = LISTS[aid]?.name, guest = g === 'appears_on', kind = guest ? 'track' : 'album', by = a => a.artists.some(x => x.id === aid); if (!name) return [];
  const pages = await Promise.all([0, 10, 20].map(offset => api('/search?' + new URLSearchParams({ q: `artist:"${name}"`, type: kind, limit: 10, offset })).then(r => r[kind + 's'].items.filter(Boolean)).catch(() => [])));
  return pages.flat().filter(guest ? t => by(t) && !by(t.album) : a => by(a) && a.album_type === g).map(x => guest ? x.album : x).sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
}
async function loadDisco(aid, g, more) {
  if (!S.live || !aid) return; const key = aid + g, d = DISCO[key] ||= { ids: [], off: 0, raw: {} }, add = l => { for (const a of l) d.raw[a.id] = a; d.ids = uniq([...d.ids, ...l.map(albumOf)]); };
  if (d.failed && (more || performance.now() > d.failed)) { d.done = false; d.failed = 0; } if (d.busy || d.done || (d.off && !more)) return; d.busy = true;
  const kept = !d.ids.length && unstash(key); if (kept) add(kept.list); if (more && !d.ids.length) settle();
  try {
    const r = await api(`/artists/${aid}/albums?` + new URLSearchParams({ include_groups: g, limit: 10, offset: d.off })), l = r.items.filter(Boolean); if (!d.off || d.part) { d.ids = []; d.part = false; } add(l); d.off += r.items.length; d.done = !r.next; if (d.off <= 10) stash(key, d);
  } catch (e) {
    if (e.status === 404) d.done = true; else { d.failed = performance.now() + 3e4; if (d.off) toast(calmly(e)); else { if (!d.ids.length) add(await lookFor(aid, g)); d.done = d.part = true; } }
  }
  d.busy = false; if (view().v === 'list') settle(); if (!d.ids.length && !d.failed && g === 'album' && !LISTS[aid]?.grp && LISTS[aid]) { LISTS[aid].grp = 'single'; loadDisco(aid, 'single'); }
}
async function loadTop(r) {
  if (!S.live || TOPS[r]) return;
  try { const [t, a] = await Promise.all([api(`/me/top/tracks?limit=50&time_range=${r}`), api(`/me/top/artists?limit=20&time_range=${r}`)]); TOPS[r] = { tracks: uniq(t.items.map(x => track(x))), artists: uniq(a.items.map(artistOf)) }; know(TOPS[r].tracks); }
  catch (e) { TOPS[r] = { tracks: [], artists: [], bad: true }; if (!loadTop.sore) toast(calmly(e)); loadTop.sore = true; setTimeout(() => { delete TOPS[r]; if (view().v === 'top' && S.range === r) loadTop(r); }, e.status === 429 ? 60000 : 9000); return render(); } loadTop.sore = false; render();
}

async function loadSpotify() {
  say('Loading your library…');
  const soft = p => api(p).catch(e => { if (!net.session() || e.status === 0) throw e; return null; });
  const me = ME = await api('/me');
  const [saved, lists, albums, artists, tops, recent, queue, follows, shows] = await Promise.all(['/me/tracks?limit=50', '/me/playlists?limit=50', '/me/albums?limit=50', '/me/top/artists?limit=20&time_range=short_term', '/me/top/tracks?limit=50&time_range=short_term', '/me/player/recently-played?limit=50', '/me/player/queue', '/me/following?type=artist&limit=50', '/me/shows?limit=50'].map(soft));
  if (!saved && !lists && !recent) throw Error('Couldn’t load your library. Try again in a minute.');
  for (const o of [TRACKS, LISTS, TOPS, DISCO]) for (const k in o) delete o[k];
  for (const k in COVERS) delete COVERS[k];
  const flat = (bg, d) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="${bg}"/>${d}</svg>`);
  COVERS.none = NOART; COVERS.dawn = DAWN; TRACKS.none = SILENCE;
  COVERS.liked = { src: flat('#c8432f', '<path d="M12 17.500C7.500 14.300 6.300 12.200 6.800 10.100c.600-2.200 3.900-2.700 5.200-.300 1.300-2.400 4.600-1.900 5.200.300.500 2.100-.700 4.200-5.200 7.400z" fill="#fff"/>'), h: 25, c: .11, h2: 40 };
  const name = me.display_name || 'You', likes = r => { const at = {}, ids = r.items.map(i => { const id = track(i.track || i.item) || blank('Unavailable song'); at[id] = i.added_at; S.liked.add(id); S.asked.add(id); return id; }); return { ids, at, n: r.items.length, next: r.next, total: r.total }; };
  S.liked = new Set(); S.asked = new Set(); S.me = name; S.face = [...(me.images || [])].sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url || ''; const first = saved && likes(saved);
  list0({ id: 'liked', kind: 'Playlist', name: 'Liked songs', by: name, cover: 'liked', total: first?.total, tracks: first?.ids || [], at: first?.at || {}, off: first?.n || 0, done: !!first && !first.next, get: async off => likes(await api('/me/tracks?limit=50&offset=' + off)) });
  const pl = (lists?.items || []).filter(Boolean).map(playlistOf), al = (albums?.items || []).map(i => albumOf(i.album)), ar = (artists?.items || []).map(artistOf), fo = (follows?.artists?.items || []).map(artistOf), sh = (shows?.items || []).map(i => showOf(i.show));
  const top = uniq((tops?.items || []).map(t => track(t))); if (tops && artists) TOPS.short_term = { tracks: top, artists: ar }; if (top.length) LISTS['top-short_term'] = { id: 'top-short_term', kind: 'Top', name: 'Your top songs', by: 'Spotify', cover: 'dawn', tracks: top };
  const rec = uniq((recent?.items || []).map(i => track(i.track))), ctx = uniq((recent?.items || []).map(i => ctxOf(i.context))).filter(id => LISTS[id]);
  const q = uniq((queue?.queue || []).map(t => track(t))), now = track(queue?.currently_playing) || rec[0] || LISTS.liked.tracks[0] || 'none';
  SIDE.splice(0, SIDE.length, 'liked', ...uniq([...pl, ...al, ...fo, ...sh])); S.have = new Set(SIDE); S.played = ctx; relink(); recallPins(); setTimeout(() => freshen().catch(() => {}), 25000);
  HOME.quick = uniq(['liked', ...ctx, ...pl, ...al]).slice(0, 8); HOME.top = top;
  HOME.rows = [['', '', uniq([...ctx, ...pl]).slice(0, 6)], ['', '', ar.slice(0, 7)], ['', '', al.slice(0, 12)]];
  Object.assign(S, { live: true, loading: false, panel: wide(), device: window.speaker ? window.speaker.label : S.device, now, playing: false, pos: 0, queue: q.length ? q.slice(0, 20) : LISTS.liked.tracks.filter(x => x !== now).slice(0, 20), recent: rec.filter(x => x !== now), hist: [{ v: 'home' }], hi: 0, ctx: null, res: null });
  await prep(nowCover()); sizes.clear(); lastView = ''; lastV = null; render(); window.pastShow(); follow(); know([now, ...rec, ...top].filter(x => x !== 'none'));
  loadEpisodes(); loadRest(lists, albums, shows, follows);
}
async function loadRest(lists, albums, shows, follows) {
  const mine = loadRest.run = {}, ours = () => S.live && loadRest.run === mine;
  const get = async path => { for (let n = 0; ours(); n++) try { return await api(path); } catch (e) { if (!net.session() || n > 7 || e.status === 403 || e.status === 404) return null; await new Promise(r => setTimeout(r, Math.min(30000, 1500 * 2 ** n))); } return null; };
  const shelveAll = ids => { ids = ids.filter(id => id && !SIDE.includes(id)); if (!ids.length || !ours()) return; SIDE.push(...ids); ids.forEach(id => S.have.add(id)); settle(); };
  for (const [r, path, make] of [[lists, '/me/playlists', playlistOf], [albums, '/me/albums', i => albumOf(i.album)], [shows, '/me/shows', i => showOf(i.show)]])
    for (let x = r || { next: true }, off = r ? 50 : 0; x?.next && off < 1000; off += 50) { x = await get(`${path}?limit=50&offset=${off}`); if (!ours()) return; shelveAll((x?.items || []).filter(Boolean).map(make)); }
  for (let x = follows ? follows.artists : { next: true }, n = 0; x?.next && n < 10; n++) { const after = x.cursors?.after; if (n && !after) break; x = (await get('/me/following?type=artist&limit=50' + (after ? '&after=' + after : '')))?.artists; if (!ours()) return; shelveAll((x?.items || []).filter(Boolean).map(artistOf)); }
}
const ctxOf = c => c?.uri ? c.uri.endsWith(':collection') ? 'liked' : c.uri.split(':').pop() : null;

async function know(ids) {
  ids = uniq(ids).filter(id => !S.asked.has(id) && TRACKS[id]?.uri); if (!ids.length || !S.live) return; ids.forEach(id => S.asked.add(id));
  let dirty = false; for (const c of chunk(ids, 40)) try { (await api('/me/library/contains?' + new URLSearchParams({ uris: c.map(uriOf).join(',') })))?.forEach((yes, i) => { if (yes) { S.liked.add(c[i]); dirty = true; } }); } catch { c.forEach(id => S.asked.delete(id)); }
  if (dirty) settle();
}

async function fill(id, all, more) {
  const p = LISTS[id]; if (!S.live || !p?.get) return; if (p.busy) { await p.busy; if (!all) return; }
  if (p.again && (!more || performance.now() - p.again > 5000)) { p.again = p.done = false; p.err = null; }
  if (p.done || (p.tracks.length && !all && !more)) return;
  const need = () => !p.done && p.tracks.length < 5000;
  p.busy = (async () => { do {
    const first = !p.tracks.length;
    try { const r = await p.get(p.off || 0); p.off = (p.off || 0) + (r.n || 0); p.tracks.push(...r.ids); if (r.total != null) p.total = r.total; if (r.at) Object.assign(p.at ||= {}, r.at); if (r.from) Object.assign(p.from ||= {}, r.from); p.done = !r.next; p.sore = false; if (view().id === id || S.ctx === id || id === 'liked') know(r.ids); }
    catch (e) { p.done = true; p.again = e.status !== 403 && e.status !== 404 && performance.now(); if (first) p.err = calmly(e); else if (view().id === id && !p.sore) { p.sore = true; toast(calmly(e)); }
      if (p.again) setTimeout(() => { if (view().id === id && p.again) first ? fill(id) : rewin(); }, first ? 12000 : 7000); }
    if (view().id === id) { if (first) enter(); render(); } else if (!first) settle();
  } while (all && need()); })(); await p.busy; p.busy = null;
  if (view().id === id) rewin();
  const uri = KIND[p.kind] && id !== 'liked' && !boss(p) && !S.have.has(id) && !p.asked && uriList(p);
  if (uri) { p.asked = true; api('/me/library/contains?' + new URLSearchParams({ uris: uri })).then(([yes]) => { if (yes) { S.have.add(id); render(); } }).catch(() => {}); }
}
let searchT, seq = 0, askedAt = -1e9, flying = '', wanted = ''; const answers = new Map();
const TYPES = { tracks: 'track', artists: 'artist', albums: 'album', playlists: 'playlist', shows: 'show' }, MAKE = { tracks: t => track(t), artists: a => artistOf(a), albums: a => albumOf(a), playlists: p => playlistOf(p), shows: s => showOf(s) };
function remote(q, ask = q, soon) {
  q = q.trim(); const key = [q, ask.trim()].join('|').toLowerCase(), had = answers.get(key); if (soon && (flying === key || S.res?.q === q.toLowerCase())) return;
  clearTimeout(searchT); const n = ++seq; wanted = q.toLowerCase(); S.missed = ''; if (!S.live || !q) return;
  if (had && Date.now() - had.at < 6e5) { S.res = had.res; know(had.res.tracks); setTimeout(() => { if (n !== seq) return; if (view().v === 'search') { $('.view').classList.remove('enter'); render(); } if ($('#launch').open) launchList(); window.found?.(); }); return; }
  searchT = setTimeout(async () => {
    askedAt = performance.now(); flying = key; try { const r = await api('/search?' + new URLSearchParams({ q: ask, type: Object.values(TYPES).join(','), limit: 10, best_match: true })); if (ask !== q && !r.tracks?.items?.length) return n === seq ? remote(q) : null;
      const res = { q: q.toLowerCase(), ask, more: {} }; for (const k in TYPES) { res[k] = uniq((r[k]?.items || []).filter(Boolean).map(MAKE[k])); res.more[k] = r[k]?.next ? 10 : 0; }
      const b = r.best_match?.items?.[0], kind = b && Object.keys(TYPES).find(k => TYPES[k] === b.type); res.best = kind ? [kind === 'tracks' ? 'song' : 'list', MAKE[kind](b)] : res.artists[0] ? ['list', res.artists[0]] : res.tracks[0] ? ['song', res.tracks[0]] : null;
      res.lists = [...res.artists.slice(0, 3), ...res.albums.slice(0, 4), ...res.playlists.slice(0, 3)]; answers.delete(key); answers.set(key, { at: Date.now(), res }); if (answers.size > 40) answers.delete(answers.keys().next().value);
      if (n !== seq && !(wanted.startsWith(res.q) && !(S.res && wanted.startsWith(S.res.q) && S.res.q.length > res.q.length))) return; const shown = steady(wanted).tracks.length; S.res = res; know(res.tracks);
      if (view().v === 'search') { shown ? $('.view').classList.remove('enter') : enter(); render(); } if ($('#launch').open) launchList(); window.found?.();
    } catch (e) { if (n !== seq) return; S.res = null; S.missed = q.toLowerCase(); if (view().v === 'search') render(); if ($('#launch').open) launchList(); window.found?.(); toast(calmly(e)); } finally { if (flying === key) flying = ''; }
  }, soon ? 0 : Math.max(q.length < 3 ? 260 : 160, askedAt + 600 - performance.now()));
}
async function moreFound() {
  const r = S.res, k = S.stab, off = r?.more?.[k]; if (!off || r.busy || view().q?.trim().toLowerCase() !== r.q) return; r.busy = true;
  try { const x = (await api('/search?' + new URLSearchParams({ q: r.ask, type: TYPES[k], limit: 10, offset: off })))[k]; r[k] = uniq([...r[k], ...x.items.filter(Boolean).map(MAKE[k])]); r.more[k] = x.next && off < 190 ? off + 10 : 0; if (k === 'tracks') know(r[k]); } catch { r.more[k] = 0; }
  r.busy = false; if (view().v === 'search') { render(); rewin(); }
}

const WHO = { own: store.get('own-id', ''), open: false };
function ownForm(open) {
  WHO.open = open || !window.CLIENT_ID; $('#setup').hidden = !WHO.open; $('#cid').required = WHO.open; if (WHO.open && !$('#cid').value) $('#cid').value = WHO.own;
  $('#ownbtn').hidden = !window.CLIENT_ID; $('#ownbtn').textContent = WHO.open ? 'Use Alun’s login instead' : 'Can’t get in? Use your own Client ID';
}
ownForm(!!WHO.own);
const refused = e => { if (e.status === 403 && !WHO.own) ownForm(true); say(e.message); };
ACT.ownid = () => { say(''); ownForm(!WHO.open); if (WHO.open) $('#cid').focus(); };
ACT.copyuri = () => navigator.clipboard.writeText(REDIRECT).then(() => say('Copied'), () => say('Select the address and copy it.'));
const enterSpotify = async () => { if (window.nativeNet) speakUp(); const load = loadSpotify(); load.then(() => window.nativeNet && speakUp(), () => {}); await load; store.set('been', true); helloOff(); setTimeout(foresee, 1200); setTimeout(deepen, 6000); setTimeout(loadNews, 15000); say(''); $('#connect').close(); };
$('#cform').addEventListener('submit', e => {
  e.preventDefault(); enterWith(WHO.open ? $('#cid').value.trim() : window.CLIENT_ID, WHO.open);
});
async function enterWith(id, own) {
  if (!/^[0-9a-f]{32}$/i.test(id)) return say('A Client ID is 32 letters and numbers. Copy it from your app in the dashboard.');
  WHO.own = own ? id : ''; store.set('own-id', WHO.own); say(window.nativeNet ? 'Finish logging in in your browser.' : 'Opening Spotify…');
  try { if (await net.login(id)) await enterSpotify(); } catch (x) { if (x.message) refused(x); }
}
(async () => {
  if (location.hostname === 'localhost' && !window.nativeNet) return location.replace(location.href.replace('localhost', '127.0.0.1'));
  const guest = () => { S.loading = false; if (newcomer()) hello(); render(); };
  const known = () => $('.app').classList.remove('greeting');
  try { const on = await net.start(); if (on) { known(); window.freeNet?.warm(); } else guest(); window.appear?.(); if (on) await enterSpotify(); }
  catch (e) { if (e.status === 0) { known(); return offline(); } guest(); ACT.connect(); refused(e); }
})();
ACT.login = () => { ACT.connect(); if (HELLO.on) return; say(''); ownForm(!!WHO.own); if (WHO.own || !WHO.open) $('#cform').requestSubmit(); };
for (const a of ['toggle', 'next', 'prev', 'stage', 'sing', 'mini', 'moment', 'loop', 'picture']) { const go = ACT[a]; ACT[a] = (...x) => !S.live ? S.loading || ACT.connect() : idle() && !(a === 'picture' && x[0]) ? toast('Pick a song first') : go(...x); }
for (const a of ['newlist', 'devices', 'shuffle', 'repeat', 'sleep']) { const go = ACT[a]; ACT[a] = (...x) => !S.live ? S.loading || ACT.connect() : go(...x); }
const recall = () => { const v = view(), q = v.v === 'search' && v.q.trim(); if (q && S.res?.q !== q.toLowerCase()) remote(q, v.tile || q); };
function offline() { if (!S.offline) { S.offline = true; render(); } const again = async () => { removeEventListener('online', again); clearTimeout(t); try { await enterSpotify(); S.offline = false; } catch (e) { if (e.status === 0) return offline(); S.offline = S.loading = false; render(); ACT.connect(); refused(e); } }; const t = setTimeout(again, 8000); addEventListener('online', again); }

let hush = 0, polling = 0, heardAt = -1e9, stale = null, qFor = null, arrived = false;
async function follow() {
  clearTimeout(polling); if (!S.live || !net.session() || S.free) return;
  let wait = 4000;
  if (window.speaker?.active && performance.now() - heardAt < 20000) wait = 12000;
  else if ((!document.hidden || window.afloat || window.wordy) && performance.now() > hush) try {
    const sent = performance.now(), p = await api('/me/player?additional_types=track,episode');
    if (performance.now() > hush && !clock.held && !(window.speaker?.active && !isAlun(p?.device?.name))) { if (adopt(p, (performance.now() - sent) / 2000) === 'again') wait = goal && performance.now() - goal.from > 6000 ? 1500 : 500; comeHome(); }
  } catch (e) { if (!net.session()) { S.remote = false; return toast(e.message); } wait = 15000; }
  const left = TRACKS[S.now].sec - S.pos; if (S.remote && S.playing && left < 4) wait = Math.max(500, left * 1000 + 350);
  clearTimeout(polling); polling = setTimeout(follow, wait);
}
async function comeHome() {
  const box = window.speaker; if (arrived || !box || !atHome()) return; if (S.playing || starting) { arrived = true; return; }
  if (!box.ready || !S.remote) return; arrived = true; if (!box.active) await box.wake().catch(() => {});
}
function kin(id, from) {
  if (id === S.now || S.queue.includes(id)) return id; if (from && TRACKS[from] && (from === S.now || S.queue.includes(from))) return from;
  const t = TRACKS[id], near = [S.now, ...S.queue.slice(0, 6), ...S.recent.slice(0, 4)]; if (near.includes(id) || !t) return id; const key = keyOf(id); return near.find(x => !TRACKS[x].idle && Math.abs(TRACKS[x].sec - t.sec) < 3 && keyOf(x) === key) || id;
}
const again = () => { hush = 0; return 'again'; };
function adopt(p, lag) {
  if (S.free) return; const real = p?.known || track(p?.item); if (!real) { S.remote = false; return; }
  const id = kin(real, p.from || p.item?.linked_from?.id), now = performance.now();
  if (goal) {
    if (id !== S.now && (id === lastHeard || id === goal.back.now || !goal.soft && (now < goal.from + 2500 || S.recent.slice(0, 8).includes(id) || S.queue.slice(0, 8).includes(id)))) return again();
    if (id === S.now && !S.playing && p.is_playing) { goal = null; surely = 0; hold(false); along(id); lastHeard = id; S.wasOn = S.remote = true; out('pause'); return; }
    if (id === S.now && S.playing && !p.is_playing && now < goal.from + 12000) { if (!goal.nudged && now > goal.from + 3500) { goal.nudged = true; const box = window.speaker; box?.active ? box.send('resume') : command('PUT', '/me/player/play').catch(() => {}); } return again(); }
  } else if (id !== S.now && S.own && S.playing && (starting || now < shaky) && S.pos < TRACKS[S.now].sec - 6 && (S.queue.slice(0, 3).includes(id) || S.recent.slice(0, 3).includes(id))) { begin(S.now); return again(); }
  if (now < surely) {
    if (anyone && id === lastHeard) return again();
    if (clock.wait && S.playing && id === S.now && !p.is_playing) return again();
  } else if (!goal && !starting && clock.wait && S.playing && id === S.now && !p.is_playing && rescue()) return again();
  const waited = clock.wait, fresh = id !== S.now, from = ctxOf(p.context), away = !p.is_playing && !isAlun(p.device?.name) && hereNow(), name = away ? window.speaker.label : p.device?.name;
  goal = carry = null; hold(false); if (id !== lastHeard) { if (fresh && S.own && !S.queue.includes(id) && !plan.includes(id)) { S.own = false; S.radio = null; } along(id); } lastHeard = id; surely = 0; stale = null; anyone = false; S.wasOn = p.is_playing; if (p.is_playing && p.device?.name && !isAlun(p.device.name)) lent = now; S.mixed = !!p.shuffle_state;
  const pos = (p.progress_ms || 0) / 1000 + (p.is_playing ? lag : 0), mixed = S.own || now - straight < 4000 ? S.shuffle : S.mixed, novol = !away && p.device?.supports_volume === false;
  if (S.want && p.is_playing) { const w = S.want; S.want = null; if (w !== p.repeat_state) { p.repeat_state = w; out('repeat', w); } }
  const loop = S.want || p.repeat_state || 'off', dirty = fresh || p.is_playing !== S.playing || (name && name !== S.device) || mixed !== S.shuffle || loop !== S.repeat || novol !== !!S.novol || (!S.own && from !== S.ctx);
  if (fresh) {
    const at = S.queue.indexOf(id); if (at >= 0 && at < S.qn) S.qn--; if (S.radio && at >= 0) S.radio.had.add(keyOf(id));
    way = S.recent[0] === id && S.queue[0] !== id ? -1 : 1; S.recent = [S.now, ...S.recent.filter(x => x !== S.now && x !== id)].filter(x => x !== 'none').slice(0, 50); S.queue = S.queue.filter(x => x !== id); S.now = id; know([id]); if (p.is_playing) passOver(id); topUp();
  }
  if (!S.own) S.ctx = from || (fresh ? null : S.ctx);
  S.remote = true; S.playing = p.is_playing; if (fresh || waited || Math.abs(S.pos - pos) > .6) { S.pos = pos; if (!fresh) syncLyrics(true); }
  if (p.device?.name) (S.types ||= {})[p.device.name] = p.device.type; S.device = name || S.device; S.shuffle = mixed; S.repeat = loop; S.novol = novol; if (p.device?.volume_percent != null && !away && !$('#vol')?.matches(':active')) S.vol = p.device.volume_percent;
  if (qFor !== id) { qFor = id; pullQueue(); }
  straighten(); if (dirty) render();
}
let lent = -1e9; const hereNow = () => atHome() && performance.now() - lent > 6e5;
let soonT; const pullSoon = () => { clearTimeout(soonT); soonT = setTimeout(pullQueue, 700); };
async function pullQueue(tries = 3) {
  if (S.free || !S.remote) return; const at = moves, id = S.now;
  try {
    const q = await api('/me/player/queue'), now = track(q?.currently_playing); if (at !== moves || id !== S.now || S.free) return;
    if (!now || kin(now, q.currently_playing.linked_from?.id) !== id) { if (tries > 0) setTimeout(() => moves === at && S.now === id && pullQueue(tries - 1), 900); return; }
    const all = (q.queue || []).map(t => [track(t), t?.linked_from?.id]).filter(x => x[0]).map(x => kin(...x)); plan = all; lined = lined.filter(x => all.includes(x)); if (S.own) return;
    const l = uniq(all).filter(x => x !== S.now && playable(x) && !S.drop.has(x)).slice(0, 20), was = S.guess; S.guess = false; know(l); if ((l.length || was) && l.join() !== S.queue.join()) { S.queue = l; settle(); }
  } catch {}
}
async function command(method, path, body) {
  let r = await net.request(method, path, body); if ((r.status === 0 || r.status >= 500) && method === 'PUT') { await new Promise(ok => setTimeout(ok, 350)); r = await net.request(method, path, body); } if (r.status >= 200 && r.status < 300) return r.body; const why = r.body?.error?.reason;
  throw Object.assign(Error(why || r.status), { status: r.status, why });
}
const uriOf = id => TRACKS[id]?.uri || `spotify:track:${id}`;
const hold = on => window.freeNet?.hold(on), starts = what => what === 'play' || what === 'context' || what === 'resume', delay = ms => new Promise(ok => setTimeout(ok, ms));
let told = false, surely = 0, goal = null, shaky = 0, anyone = false, lastHeard = null, turn = 0, starting = 0, line = Promise.resolve();
const aimAt = (what, stay) => {
  hold(true); surely = performance.now() + (what === 'next' ? 4000 : 6000); anyone = what === 'context' || (what === 'next' || what === 'prev') && !!S.guess; stale = { id: lastHeard };
  if (what !== 'play' && (what !== 'next' || S.guess || !S.playing)) { goal = null; return; } if (goal?.id === S.now) return;
  const now = performance.now(); if (goal) shaky = now + 10000; goal = { id: S.now, soft: what === 'next' && !S.own, stay: stay || what === 'next', from: now, at: now, tries: 0, back: backed || goal?.back || { now: lastHeard, queue: [...S.queue], recent: S.recent, qn: S.qn } }; backed = null;
};
let backed = null; const bookmark = () => { carry = null; if (!goal) backed = { now: S.now, queue: [...S.queue], recent: [...S.recent], qn: S.qn, ctx: S.ctx, own: S.own, radio: S.radio, pos: S.pos }; };
function insist() {
  if (S.free || !S.live) return; const now = performance.now(), g = goal;
  if (!g) { if (clock.wait && !starting && now > surely) { if (S.playing && !anyone && rescue()) return; hold(false); surely = 0; anyone = false; stale = null; heardAt = -1e9; hush = 0; follow(); } return; } if (g.id !== S.now) { goal = null; return; }
  if (!S.playing) return; hold(true); if (now - g.at < (g.tries ? 5000 : 5500) || starting > 1) return;
  if (g.soft && S.shuffle) return now - g.from > 15000 ? giveUp() : undefined;
  if (g.tries < 7) { g.tries++; g.at = now; shaky = now + 12000; if (g.tries === 2 && !(g.sent && atHome() && window.speaker.revive())) toast('Slow connection. Still trying…'); return void out('play', g.id, S.ctx, g.stay); }
  giveUp();
}
let carry = null;
function rescue() {
  if (performance.now() - (rescue.at || 0) > 60000) rescue.n = 0; if (S.free || !atHome() || S.remote && !isAlun(S.device) && !hereNow() || (rescue.n || 0) > 2 || !window.speaker.revive()) return false; rescue.n = (rescue.n || 0) + 1; rescue.at = performance.now(); carry = { id: S.now, at: soundedAt() }; begin(S.now); return true;
}
function giveUp(why = goal?.busy ? 'Spotify is limiting requests. Try again in a minute.' : 'Spotify isn’t answering. Check your connection and try again.') {
  const b = goal?.back; goal = null; turn++; surely = 0; stale = null; hold(false); if (b && TRACKS[b.now] && b.now !== 'none') { way = -1; Object.assign(S, b, { playing: false }); plan = []; moves++; }
  S.playing = false; toast(why); render(); hush = 0; heardAt = -1e9; setTimeout(follow, 300);
}
addEventListener('online', () => { if (goal) goal.at = -1e9; });
async function sendCmd(what, a, ctx, stay) {
  if (S.free) return window.freeNet.send(what, a);
  const box = window.speaker, quick = () => box?.active && S.remote, home = atHome() && !((stay || what === 'resume') && S.remote && !isAlun(S.device) && !hereNow()); let go = starts(what);
  if (!quick() && !net.session()?.scope?.includes('user-modify-playback-state')) { if (!told) { told = true; toast('Log out and log in again to control playback'); } return; }
  if (!S.remote && !starting && performance.now() > surely && !go && what !== 'device') { if (what === 'repeat') S.want = a; if (what === 'vol' && box) box.send('vol', a); return; }
  hush = performance.now() + 1500; clearTimeout(polling); if (what === 'pause') { hold(false); surely = 0; stale = null; } if (what === 'add') hush = 0;
  if (what === 'resume' && goal) { what = 'play'; a = goal.id; ctx = S.ctx; goal.at = performance.now(); }
  if (what === 'play' || what === 'context' || what === 'next' || what === 'prev' || what === 'resume' && !quick()) aimAt(what, stay);
  if (!go && what !== 'vol' && starting) await Promise.race([line, delay(4000)]);
  if (quick() && what !== 'shuffle' && what !== 'repeat' && await box.send(what, what === 'seek' ? Math.round(a * 1000) : a)) { hush = 0; clearTimeout(polling); polling = setTimeout(follow, clock.wait ? 2500 : 4000); return; }
  if (what === 'resume' && home && !goal) { if (!S.playing) return; aimAt(what); }
  if (goal && what !== 'play') goal.at = performance.now();
  const q = o => '?' + new URLSearchParams(o), mine = go ? ++turn : turn, before = line, old = () => go && mine !== turn; let done, reborn = false; line = new Promise(ok => { done = ok; }); if (go) starting++;
  const run = async id => {
    const on = id ? q({ device_id: id }) : '';
    if (what === 'play' || what === 'context') { if (!S.own && !S.free && !!S.mixed !== !!S.shuffle && (S.remote || id)) await command('PUT', '/me/player/shuffle' + q({ state: !!S.shuffle, ...(id && { device_id: id }) })).catch(() => {}); return command('PUT', '/me/player/play' + on, what === 'play' ? { ...setList(a, ctx), ...(carry?.id === a && { position_ms: Math.round(carry.at * 1000) }) } : (moves++, plan = [], { context_uri: uriList(LISTS[a]) })); }
    if (what === 'resume') { if (S.remote && !reborn) return id ? command('PUT', '/me/player', { device_ids: [id], play: true }) : command('PUT', '/me/player/play'); return command('PUT', '/me/player/play' + on, { ...setList(S.now, S.ctx), position_ms: Math.round(S.pos * 1000) }); }
    if (what === 'pause') return command('PUT', '/me/player/pause');
    if (what === 'next' || what === 'prev') return command('POST', `/me/player/${what === 'next' ? 'next' : 'previous'}`);
    if (what === 'seek') return command('PUT', '/me/player/seek' + q({ position_ms: Math.round(a * 1000) }));
    if (what === 'vol') return command('PUT', '/me/player/volume' + q({ volume_percent: a }));
    if (what === 'shuffle') { await command('PUT', '/me/player/shuffle' + q({ state: a })); S.mixed = a; return; }
    if (what === 'repeat') return command('PUT', '/me/player/repeat' + q({ state: a }));
    if (what === 'add') { await command('POST', '/me/player/queue' + q({ uri: uriOf(a) })); plan.splice(lined.length, 0, a); lined.push(a); moves++; return; }
    if (what === 'device') { const d = S.devs?.find(x => x.name === a); if (d) return command('PUT', '/me/player', { device_ids: [d.id], play: S.playing }); }
  };
  const seat = async () => { if (!go || !home) return null; if (box.stuck) box.revive(); if (!box.ready && !box.blocked) { await box.wait(15000); if (!old()) aimAt(what); } return box.better || (box.active ? null : box.id || await box.find()); };
  try {
    await Promise.race([before, delay(4000)]); if (old()) return;
    if (what === 'resume' && !S.remote && home) S.own = true;
    for (let tries = 0; ; tries++) {
      try { const id = await seat(); if (!old() && !S.free) { await run(id); if (goal) goal.sent = true; } break; }
      catch (e) {
        if (e.status !== 404 || !go) throw e; if (old()) break;
        if (home && !box.blocked && tries < 12) { await delay(300 + tries * 50); if (old()) break; aimAt(what); if (tries > box.patience && box.revive()) reborn = true; else if (tries % 4 === 3) box.forget(); continue; }
        const d = (await api('/me/player/devices'))?.devices?.filter(x => !x.is_restricted).sort((x, y) => (y.name === S.chosen) - (x.name === S.chosen) || isAlun(y.name) - isAlun(x.name))[0]; if (!d || home && !box.blocked && !isAlun(d.name)) throw e; await run(d.id); break;
      }
    }
    if (go && !old() && clock.wait) surely = performance.now() + 6000; if (goal && starting > 1) shaky = performance.now() + 10000;
  } catch (x) {
    const weak = x.status === 0 || x.status === 429 || x.status >= 500; if (goal) goal.busy = x.status === 429; if (!old() && !(goal && weak)) {
      hold(false); surely = 0; stale = null; heardAt = -1e9; goal = null;
      if (x.status === 404 && go) { S.playing = false; render(); if (box?.blocked && !box.ready) toast('Nothing to play on yet', 'Set up the player', ACT.sound); else if (box) { toast('Alun’s player didn’t start. Check your connection.', 'Try again', () => begin(S.now)); box.retry(); } else toast('Open Spotify on your phone or computer, then press play'); }
      else if (x.status !== 404 || !['seek', 'vol', 'shuffle', 'repeat', 'pause'].includes(what)) toast(x.status === 404 ? 'Nothing is playing right now' : x.why === 'PREMIUM_REQUIRED' ? 'Spotify needs Premium for this' : x.status === 0 ? 'Couldn’t reach Spotify. Check your connection and try again.' : 'Spotify didn’t accept that. Try again.');
    }
  } finally { if (go) starting--; done(); }
  if (old()) return; if (S.free) return window.freeNet.send(what, a);
  clearTimeout(polling); const soon = clock.wait; if (soon) hush = 0; polling = setTimeout(follow, soon ? 350 : 1600);
}
document.addEventListener('click', e => { if (S.live && e.target.closest('[data-act=devices]')) api('/me/player/devices').then(d => { S.devs = d.devices.filter(x => !x.is_restricted); S.types = Object.fromEntries(S.devs.map(x => [x.name, x.type])); if ($('#devices').matches(':popover-open')) fillDevices(); }).catch(() => {}); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) follow(); });
