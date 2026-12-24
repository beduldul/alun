// Login Spotify (PKCE, tanpa Client Secret) dan data asli untuk mockup.
// Izin membaca koleksi dan mengendalikan pemutaran. Koleksi tidak bisa diubah. Token hanya ada di tab ini (sessionStorage) dan hilang saat tab ditutup.
const SCOPES = 'user-library-read playlist-read-private playlist-read-collaborative user-top-read user-read-recently-played user-read-playback-state user-read-currently-playing user-modify-playback-state';
const REDIRECT = 'http://127.0.0.1:4173/callback';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const say = m => { $('#cmsg').textContent = m; };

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
// Login Spotify berlaku satu jam, jadi diperpanjang diam-diam selama tab terbuka
let renewing = null;
const renew = () => renewing ||= (async () => {
  const x = stored(); if (!x?.r || !x.id || x.until - Date.now() > 240000) return;
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: x.r, client_id: x.id }) });
  if (r.ok) keep(await r.json(), x.id, x); else if (r.status === 400) sessionStorage.removeItem('token');
})().catch(() => {}).finally(() => { renewing = null; });
const token = () => { const x = JSON.parse(sessionStorage.getItem('token') || 'null'); return x && x.until > Date.now() ? x.t : null; };

async function api(path) {
  await renew();
  const r = await fetch('https://api.spotify.com/v1' + path, { headers: { Authorization: 'Bearer ' + token() } });
  if (r.status === 204) return null;
  if (r.status === 401) { sessionStorage.removeItem('token'); throw Error('Your Spotify session ended. Connect again.'); }
  if (r.status === 403) throw Error('Spotify blocked this account. It needs Premium and must be added to your app in the dashboard.');
  if (r.status === 429) throw Error('Spotify is limiting requests. Try again in a minute.');
  if (!r.ok) throw Error(`Spotify returned an error (${r.status}).`);
  return r.json();
}

/* ---------- warna dari cover asli ---------- */
function toLch(r, g, b) {
  const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; r = f(r); g = f(g); b = f(b);
  const l = Math.cbrt(.4122 * r + .5363 * g + .0815 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  const A = 1.978 * l - 2.4286 * m + .4506 * s, B = .0259 * l + .7828 * m - .8087 * s;
  return [.2105 * l + .7936 * m - .0041 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}
async function colour(c) {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = c.tiny;
  try {
    await img.decode(); const n = 28, x = Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, bins = Array.from({ length: 18 }, () => [0, 0, 0]); let all = 0, light = 0;
    for (let i = 0; i < d.length; i += 4) { const [L, C, H] = toLch(d[i], d[i + 1], d[i + 2]), b = bins[Math.floor(H / 20) % 18], w = C * (L > .12 && L < .97 ? 1 : .2); b[0] += w; b[1] += w * H; b[2] += w * C; all += C; light += L; }
    c.l = light / (n * n);
    const top = bins.filter(b => b[0] > 0).sort((a, b) => b[0] - a[0]), hue = b => b[1] / b[0], mean = all / (n * n);
    if (!top.length || mean < .012) return Object.assign(c, { h: 80, c: .012, h2: 80 }); // cover hitam putih
    const far = top.find(b => Math.abs(((hue(b) - hue(top[0]) + 540) % 360) - 180) > 40 && b[0] > top[0][0] * .12);
    Object.assign(c, { h: hue(top[0]), c: Math.min(.12, Math.max(.03, top[0][2] / top[0][0])), h2: hue(far || top[0]) });
  } catch { /* tanpa izin baca piksel: tetap warna netral */ }
}

/* ---------- ubah data Spotify ke bentuk mockup ---------- */
const jobs = [];
function cover(id, images) {
  if (COVERS[id]) return id;
  if (!images?.length) return 'none';
  const by = [...images].sort((a, b) => (a.width || 300) - (b.width || 300)), c = COVERS[id] = { src: (by.find(i => (i.width || 300) >= 300) || by.at(-1)).url, tiny: by[0].url, hd: by.at(-1).url, h: 80, c: .012, h2: 80 };
  jobs.push(c.job = colour(c).finally(() => { c.job = null; })); return id;
}
function track(t, album = t?.album) {
  if (!t?.id || t.type === 'episode') return null;
  TRACKS[t.id] ||= { id: t.id, title: t.name, artist: t.artists.map(a => a.name).join(', '), a0: t.artists[0]?.name, uri: t.uri, album: album.name, sec: Math.round(t.duration_ms / 1000), cover: cover(album.id, album.images) };
  return t.id;
}
const uniq = a => [...new Set(a.filter(Boolean))];
const list0 = o => { LISTS[o.id] ||= { tracks: [], own: true, ...o }; return o.id; };
const albumOf = a => list0({ id: a.id, kind: 'Album', name: a.name, by: a.artists.map(x => x.name).join(', '), cover: cover(a.id, a.images), total: a.total_tracks, load: async () => (await api(`/albums/${a.id}/tracks?limit=50`)).items.map(t => track(t, a)) });
const artistOf = a => list0({ id: a.id, kind: 'Artist', name: a.name, by: 'Artist', cover: cover(a.id, a.images), load: async () => (await api('/search?' + new URLSearchParams({ q: `artist:"${a.name}"`, type: 'track', limit: 10 }))).tracks.items.map(t => track(t)) });

async function loadSpotify() {
  say('Loading your library…');
  const soft = p => api(p).catch(e => { if (!token()) throw e; return null; }); // satu bagian gagal, sisanya tetap jalan
  const me = await api('/me');
  const [saved, lists, albums, artists, recent, queue] = await Promise.all([soft('/me/tracks?limit=50'), soft('/me/playlists?limit=30'), soft('/me/albums?limit=20'), soft('/me/top/artists?limit=8'), soft('/me/player/recently-played?limit=50'), soft('/me/player/queue')]);
  if (!saved && !lists && !recent) throw Error('Couldn’t load your library. Try again in a minute.');
  for (const o of [TRACKS, LISTS]) for (const k in o) delete o[k];
  for (const k in COVERS) delete COVERS[k];
  const flat = (bg, d) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="${bg}"/>${d}</svg>`);
  COVERS.none = { src: flat('#77736d', ''), h: 80, c: .012, h2: 80 };
  COVERS.liked = { src: flat('#c8432f', '<path d="M12 17.500C7.500 14.300 6.300 12.200 6.800 10.100c.600-2.200 3.900-2.700 5.200-.300 1.300-2.400 4.600-1.900 5.200.300.500 2.100-.700 4.200-5.200 7.400z" fill="#fff"/>'), h: 25, c: .11, h2: 40 };
  const name = me.display_name || 'You', savedIds = uniq((saved?.items || []).map(i => track(i.track || i.item)));
  S.liked = new Set(savedIds); S.me = name;
  list0({ id: 'liked', kind: 'Playlist', name: 'Liked songs', by: name, cover: 'liked', total: saved?.total });
  const pl = (lists?.items || []).filter(Boolean).map(p => { const own = p.owner?.id === me.id || p.collaborative;
    return list0({ id: p.id, kind: 'Playlist', name: p.name, by: p.owner?.display_name || 'Spotify', cover: cover(p.id, p.images), own, total: (p.items || p.tracks)?.total, load: own ? async () => (await api(`/playlists/${p.id}/items?limit=50`)).items.map(i => track(i.item || i.track)) : null }); });
  const al = (albums?.items || []).map(i => albumOf(i.album)), ar = (artists?.items || []).map(artistOf);
  const rec = uniq((recent?.items || []).map(i => track(i.track))), ctx = uniq((recent?.items || []).map(i => i.context?.uri?.split(':').pop())).filter(id => LISTS[id]);
  const q = uniq((queue?.queue || []).map(t => track(t))), now = track(queue?.currently_playing) || rec[0] || savedIds[0];
  if (!now) throw Error('No songs found yet. Play or like something in Spotify, then try again.');
  SIDE.splice(0, SIDE.length, 'liked', ...pl, ...al.slice(0, 4));
  HOME.quick = uniq(['liked', ...ctx, ...pl, ...al]).slice(0, 8);
  HOME.rows = [['', '', uniq([...ctx, ...pl]).slice(0, 6)], ['', '', ar.slice(0, 7)], ['', '', al.slice(0, 9)]];
  Object.assign(S, { live: true, now, playing: false, pos: 0, queue: q.length ? q.slice(0, 20) : savedIds.filter(x => x !== now).slice(0, 20), recent: rec.filter(x => x !== now).slice(0, 20), hist: [{ v: 'home' }], hi: 0, ctx: null });
  await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 2500))]);
  sizes.clear(); lastView = ''; render(); Promise.all(jobs).then(render); follow();
}

// Isi playlist, album, dan artis diambil saat dibuka
async function fill(id) {
  const p = LISTS[id]; if (!S.live || !p?.load || p.done) return;
  try { p.tracks = uniq(await p.load()); p.done = true; } catch (e) { p.done = true; toast(e.message); }
  render(); Promise.all(jobs).then(render);
}
let searchT;
function remote(q) {
  clearTimeout(searchT); q = q.trim(); if (!S.live || !q) return;
  searchT = setTimeout(async () => {
    try { const r = await api('/search?' + new URLSearchParams({ q, type: 'track,artist,album', limit: 10 }));
      S.res = { q: q.toLowerCase(), tracks: uniq(r.tracks.items.map(t => track(t))), lists: uniq([...r.artists.items.slice(0, 5).map(artistOf), ...r.albums.items.slice(0, 7).map(albumOf)]) };
      if (view().v === 'search') render(); if ($('#launch').open) launchList();
    } catch (e) { toast(e.message); }
  }, 260);
}

/* ---------- jendela "Connect Spotify" ---------- */
$('#cid').value = window.CLIENT_ID || localStorage.getItem('clientId') || ''; // local.js tidak ikut ke git
$('#setup').hidden = !!window.CLIENT_ID;
$('#cform').addEventListener('submit', e => {
  e.preventDefault(); const id = $('#cid').value.trim();
  if (!/^[0-9a-f]{32}$/i.test(id)) return say('A Client ID is 32 letters and numbers. Copy it from your app in the dashboard.');
  localStorage.setItem('clientId', id); say('Opening Spotify…'); login(id);
});
(async () => {
  if (location.hostname === 'localhost') return location.replace(location.href.replace('localhost', '127.0.0.1')); // Spotify menolak "localhost"
  try { await finishLogin(); await renew(); if (token()) { await loadSpotify(); $('#connect').close(); } }
  catch (e) { $('#connect').showModal(); say(e.message); }
})();

/* ---------- ikut dan kendalikan pemutaran Spotify yang asli ---------- */
let hush = 0, polling = 0, stale = null, qFor = null;
async function follow() {
  clearTimeout(polling); if (!S.live || !stored()) return;
  let wait = 4000;
  if (!document.hidden && performance.now() > hush) try {
    const sent = performance.now(), p = await api('/me/player');
    if (performance.now() > hush && !clock.held) if (adopt(p, (performance.now() - sent) / 2000) === 'lagi') wait = 700;
  } catch (e) { if (!stored()) { S.remote = false; return toast(e.message); } wait = 15000; }
  const left = TRACKS[S.now].sec - S.pos; if (S.remote && S.playing && left < 4) wait = Math.max(500, left * 1000 + 350);
  polling = setTimeout(follow, wait);
}
function adopt(p, lag) {
  const id = track(p?.item); if (!id) { S.remote = false; return; }
  // Sesaat setelah tombol ditekan, Spotify masih melaporkan lagu lama. Abaikan supaya tema tidak bolak-balik.
  if (stale && id !== stale.id) stale = null;
  if (stale && id !== S.now && performance.now() < stale.until) { hush = 0; return 'lagi'; }
  const pos = (p.progress_ms || 0) / 1000 + (p.is_playing ? lag : 0), fresh = id !== S.now;
  let dirty = fresh || p.is_playing !== S.playing || (p.device?.name && p.device.name !== S.device) || p.shuffle_state !== S.shuffle || (p.repeat_state === 'track') !== S.repeat;
  if (fresh) { S.recent = [S.now, ...S.recent.filter(x => x !== S.now && x !== id)].slice(0, 20); S.queue = S.queue.filter(x => x !== id); way = 1; S.now = id; S.ctx = p.context?.uri?.split(':').pop() || null; }
  S.remote = true; S.playing = p.is_playing; if (fresh || Math.abs(S.pos - pos) > .6) { S.pos = pos; if (!fresh) syncLyrics(true); }
  S.device = p.device?.name || S.device; S.shuffle = !!p.shuffle_state; S.repeat = p.repeat_state === 'track'; if (p.device?.volume_percent != null && !$('#vol')?.matches(':active')) S.vol = p.device.volume_percent;
  if (qFor !== id) { qFor = id; api('/me/player/queue').then(q => { const l = uniq((q?.queue || []).map(t => track(t))).filter(x => x !== S.now); if (l.length) { S.queue = l.slice(0, 20); render(); } }).catch(() => {}); }
  if (dirty) render();
}
async function command(method, path, body) {
  await renew();
  const r = await fetch('https://api.spotify.com/v1' + path, { method, headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (r.ok) return; const why = (await r.json().catch(() => ({}))).error?.reason;
  throw Object.assign(Error(why || r.status), { status: r.status, why });
}
const uriOf = id => TRACKS[id]?.uri || `spotify:track:${id}`;
let told = false;
async function sendCmd(what, a, ctx) {
  const t = JSON.parse(sessionStorage.getItem('token') || 'null');
  if (!t?.scope?.includes('user-modify-playback-state')) { if (!told) { told = true; toast('Disconnect and log in again to control playback'); } return; }
  hush = performance.now() + 1500; clearTimeout(polling);
  if (['play', 'next', 'prev'].includes(what) && S.recent[0] !== S.now) stale = { id: what === 'prev' ? S.queue[0] : S.recent[0], until: performance.now() + 6000 };
  const q = o => '?' + new URLSearchParams(o);
  const run = async (dev = {}) => {
    const l = LISTS[ctx];
    if (what === 'play') return command('PUT', '/me/player/play' + (dev.device_id ? q(dev) : ''), l && ctx !== 'liked' && l.kind !== 'Artist' ? { context_uri: `spotify:${l.kind.toLowerCase()}:${ctx}`, offset: { uri: uriOf(a) } } : { uris: [a, ...S.queue].slice(0, 50).map(uriOf) });
    if (what === 'resume') return command('PUT', '/me/player/play' + (dev.device_id ? q(dev) : ''), S.remote ? undefined : { uris: [S.now, ...S.queue].slice(0, 50).map(uriOf), position_ms: Math.round(S.pos * 1000) });
    if (what === 'pause') return command('PUT', '/me/player/pause');
    if (what === 'next' || what === 'prev') return command('POST', `/me/player/${what === 'next' ? 'next' : 'previous'}`);
    if (what === 'seek') return command('PUT', '/me/player/seek' + q({ position_ms: Math.round(a * 1000) }));
    if (what === 'vol') return command('PUT', '/me/player/volume' + q({ volume_percent: a }));
    if (what === 'shuffle') return command('PUT', '/me/player/shuffle' + q({ state: a }));
    if (what === 'repeat') return command('PUT', '/me/player/repeat' + q({ state: a ? 'track' : 'off' }));
    if (what === 'add') return command('POST', '/me/player/queue' + q({ uri: uriOf(a) }));
    if (what === 'device') { const d = S.devs?.find(x => x.name === a); if (d) return command('PUT', '/me/player', { device_ids: [d.id], play: S.playing }); }
  };
  try { await run(); }
  catch (e) {
    try {
      if (e.status !== 404 || !['play', 'resume'].includes(what)) throw e;
      const d = (await api('/me/player/devices'))?.devices?.find(x => !x.is_restricted); if (!d) throw e; await run({ device_id: d.id });
    } catch (x) { toast(x.status === 404 ? 'Open Spotify on your phone or Mac, then press play' : x.why === 'PREMIUM_REQUIRED' ? 'Spotify needs Premium for this' : 'Spotify didn’t accept that. Try again.'); }
  }
  polling = setTimeout(follow, 1600);
}
document.addEventListener('click', e => { if (S.live && e.target.closest('[data-act=devices]')) api('/me/player/devices').then(d => { S.devs = d.devices.filter(x => !x.is_restricted); if ($('#devices').matches(':popover-open')) { $('#devices').hidePopover(); ACT.devices(); } }).catch(() => {}); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) follow(); });
