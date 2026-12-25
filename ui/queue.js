const BLOCK = { songs: {}, artists: {}, ...store.get('block', {}) };
const barred = id => { const t = TRACKS[id]; return !!t && (!SET.explicit && !!t.ex || !!BLOCK.songs[id] || (t.ars || []).some(a => BLOCK.artists[a.id])); };
const playable = id => !!TRACKS[id] && !TRACKS[id].gone && !barred(id);
const unbar = (kind, id) => { delete BLOCK[kind][id]; store.set('block', BLOCK); render(); };

function refuse(id) {
  const t = TRACKS[id], artist = (t.ars || []).find(a => BLOCK.artists[a.id]);
  if (BLOCK.songs[id]) return toast('You chose never to play this song', 'Allow it', () => { unbar('songs', id); ACT.play(id, 'search'); });
  if (artist) return toast(`You chose never to play ${artist.name}`, 'Allow them', () => { unbar('artists', artist.id); ACT.play(id, 'search'); });
  toast('Explicit songs are off', 'Settings', () => ACT.go('settings'));
}

let passedAt = 0;
function passOver(id) {
  const cut = S.drop.delete(id); if (!cut && !barred(id)) return;
  if (performance.now() - passedAt < 1200) return; passedAt = performance.now();
  setTimeout(() => { if (S.now === id) { ACT.next(); if (!cut) toast(`Skipped ${TRACKS[id].title}`); } });
}

function reshuffle() {
  if (S.remote) return; const own = S.queue.slice(0, S.qn), rest = S.queue.slice(S.qn), p = LISTS[S.ctx];
  if (S.shuffle) { S.queue = [...own, ...shuffled(rest)]; return; }
  if (!p) return; const l = shownOf(p); S.fed = p.tracks.length; S.queue = [...own, ...l.slice(l.indexOf(S.now) + 1).filter(x => playable(x) && !own.includes(x))];
}

async function topUp() {
  const want = S.shuffle ? 150 : 15; if (!S.free || S.radio || topUp.busy || S.queue.length >= want) return; topUp.busy = true;
  try {
    const ctx = S.ctx, p = LISTS[ctx], fresh = l => l.filter(x => x !== S.now && playable(x) && !S.queue.includes(x));
    if (p?.get && !p.q && !p.sort) while (S.ctx === ctx && S.queue.length < want) {
      const from = Math.min(S.fed ?? p.tracks.length, p.tracks.length);
      if (from === p.tracks.length) { if (p.done) break; await fill(ctx, false, true); if (S.ctx !== ctx) break; if (p.tracks.length === from) { if (p.done) break; await new Promise(r => setTimeout(r, 400)); continue; } }
      const more = fresh(p.tracks.slice(from)); S.fed = p.tracks.length; S.queue.push(...(S.shuffle ? shuffled(more) : more)); settle();
    }
    if (S.ctx === ctx && S.queue.length < 3 && (!p?.get || p.done) && !S.radio) tuneTo(S.now);
  } catch {} finally { topUp.busy = false; }
}

const alikeTo = (title, artist) => window.alike ? window.alike(title, artist) : typeof TA !== 'undefined' && TA ? invoke('alike', { title, artist }) : Promise.resolve([]);
const coreOf = title => plainly(parts(title)[0].replace(/\s*[([].*?[)\]]/g, '')) || plainly(title);
const songKey = (title, artist) => `${coreOf(title)}|${plainly(artist || '')}`, keyOf = id => songKey(TRACKS[id].title, TRACKS[id].a0);
const found = new Map();
async function locate(x) {
  if (x.id) return x.id; const key = songKey(x.title, x.artist); if (found.has(key)) return found.get(key);
  const known = Object.values(TRACKS).find(t => !t.idle && !t.ep && !t.gone && t.uri && songKey(t.title, t.a0) === key); if (known) return known.id;
  const hits = (await api('/search?' + new URLSearchParams({ q: `track:"${parts(x.title)[0].replace(/"/g, '')}" artist:"${x.artist.replace(/"/g, '')}"`, type: 'track', limit: 5 }))).tracks.items.filter(Boolean);
  const hit = hits.find(t => coreOf(t.name) === coreOf(x.title) && t.artists.some(a => plainly(a.name) === plainly(x.artist))), id = hit ? track(hit) : null; found.set(key, id); return id;
}
async function closeBy(id) {
  const t = TRACKS[id], me = t.ars?.[0], ids = new Set((t.ars || []).map(a => a.id)); if (!me) return [];
  const songsBy = async name => uniq((await api('/search?' + new URLSearchParams({ q: `artist:"${name}"`, type: 'track', limit: 10 }))).tracks.items.filter(Boolean).map(x => track(x)));
  const near = await songsBy(me.name).catch(() => []), friends = new Map(); for (const x of near) for (const a of TRACKS[x].ars || []) if (!ids.has(a.id)) friends.set(a.id, a.name);
  const more = (await Promise.all([...friends.values()].slice(0, 4).map(n => songsBy(n).catch(() => [])))).flat();
  return uniq([...near, ...more]).filter(x => x !== id).map(x => ({ id: x, title: TRACKS[x].title, artist: TRACKS[x].a0 }));
}
const ODD = /\b(karaoke|instrumental|tribute|sped up|slowed|nightcore|8d|cover version|made famous)\b/i;
function blend(list, id) {
  const t = TRACKS[id], own = plainly(t.a0 || ''), rest = [], out = [], had = new Set([keyOf(id)]); let turn = 0;
  for (const x of list) { const key = songKey(x.title, x.artist); if (had.has(key) || (ODD.test(x.title) && !ODD.test(t.title))) continue; had.add(key); rest.push(x); }
  while (rest.length) {
    const last = plainly(out.at(-1)?.artist || t.a0 || ''), mine = turn % 4 === 2; let i = rest.findIndex(x => { const a = plainly(x.artist); return a !== last && (a === own) === mine; }); if (i < 0) i = rest.findIndex(x => plainly(x.artist) !== last && plainly(x.artist) !== own); if (i < 0) { if (out.length > 5) break; i = 0; }
    out.push(...rest.splice(i, 1)); turn++;
  }
  return out;
}
async function poolFor(id) { const t = TRACKS[id], far = await alikeTo(parts(t.title)[0], t.a0 || '').catch(() => []), list = far?.length > 5 ? far : [...(far || []), ...shuffled(await closeBy(id).catch(() => []))]; return blend(list, id); }
async function gather(pool, want, fits, still = () => true) {
  const got = []; while (pool.length && got.length < want && still()) { const l = await Promise.all(pool.splice(0, Math.min(4, want - got.length + 1)).map(x => locate(x).catch(() => null))); for (const id of l) if (id && playable(id) && !got.includes(id) && fits(id)) got.push(id); }
  return got;
}
async function similar(id) { return gather(await poolFor(id), 24, x => x !== id); }

function tuneTo(id) {
  const t = TRACKS[id]; S.radio = null; if (!S.live || !SET.more || t.idle || t.ep || S.repeat === 'track') return;
  const r = S.radio = { seed: id, pool: null, sent: new Set([id]), had: new Set([keyOf(id)]), busy: null }; stock(r, 8);
}
function stock(r, want) {
  return r.busy ||= (async () => {
    if (!r.pool?.length) r.pool = await poolFor(S.now); let more = want;
    while (more > 0 && r.pool.length && S.radio === r) {
      const l = await gather(r.pool, Math.min(more, 3), x => !r.had.has(keyOf(x)) && !S.queue.includes(x) && !S.recent.slice(0, 30).includes(x), () => S.radio === r); if (S.radio !== r) return; if (!l.length) break;
      l.forEach(x => r.had.add(keyOf(x))); S.queue.push(...l); more -= l.length; know(l); settle();
    }
  })().catch(() => {}).finally(() => { r.busy = null; if (S.radio === r) { r.dry = S.queue.length ? 0 : performance.now() + 20000; settle(); } });
}
function keepGoing() {
  const r = S.radio; if (!S.live || idle() || !S.playing) return;
  if (!r) { if (S.remote && S.ours && !S.queue.length && S.repeat === 'off' && TRACKS[S.now].sec - S.pos < 45) tuneTo(S.now); return; }
  if (S.queue.length < 5 && !r.busy && !(r.dry > performance.now())) stock(r, 5);
  const id = S.queue[0]; if (!S.remote || !id || S.qn || r.sent.has(id) || r.feeding || r.rest > performance.now() || TRACKS[S.now].sec - S.pos > 45) return;
  r.feeding = true; command('POST', '/me/player/queue?' + new URLSearchParams({ uri: uriOf(id) })).then(() => { r.sent.add(id); }, () => { r.rest = performance.now() + 8000; }).finally(() => { r.feeding = false; });
}

async function lull() {
  S.playing = false; hush = performance.now() + 7000; const loud = S.vol, box = window.speaker?.active && S.remote && !S.novol ? window.speaker : null;
  if (box) for (let i = 9; i >= 0; i--) { await box.send('vol', Math.round(loud * i / 10)); await new Promise(r => setTimeout(r, 350)); }
  await out('pause'); if (box) setTimeout(() => box.send('vol', loud), 900); window.hushSea?.();
}

Object.assign(I, {
  pin: '<path class="l" d="M9 4h6l-.700 6 3.200 3.500H6.500L9.700 10zM12 13.500V20"/>', block: '<circle class="l" cx="12" cy="12" r="8"/><path class="l" d="m6.500 6.500 11 11"/>',
  copies: '<rect class="l" x="8" y="8" width="12" height="12" rx="2.500"/><path class="l" d="M16 8V6.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 6.500 16H8"/>',
});
Object.assign(ACT, {
  unqueue: (i, el) => { const [id] = S.queue.splice(+i, 1); if (+i < S.qn) S.qn--; if (S.remote) S.drop.add(id); render(); },
  clearq: () => { const was = [S.queue, S.qn]; if (S.remote) S.queue.forEach(id => S.drop.add(id)); S.queue = []; S.qn = 0; render(); toast('Queue cleared', 'Undo', () => { [S.queue, S.qn] = was; was[0].forEach(id => S.drop.delete(id)); render(); }); },
  block: id => { const t = TRACKS[id]; if (BLOCK.songs[id]) { unbar('songs', id); return toast(`${t.title} can play again`); } BLOCK.songs[id] = { name: t.title, by: t.artist }; store.set('block', BLOCK); S.queue = S.queue.filter(x => x !== id); render(); toast(`${t.title} won’t play again`, 'Undo', () => unbar('songs', id)); if (id === S.now && S.playing) ACT.next(); },
  blockartist: id => { const p = LISTS[id]; if (BLOCK.artists[id]) { unbar('artists', id); return toast(`${p.name} can play again`); } BLOCK.artists[id] = { name: p.name }; store.set('block', BLOCK); S.queue = S.queue.filter(playable); render(); toast(`${p.name} won’t play again`, 'Undo', () => unbar('artists', id)); if (S.playing && barred(S.now)) ACT.next(); },
  unbar: (kind, id) => unbar(kind, id),
  pin: id => { const on = !S.pins.includes(id); flip('.lib li', () => { S.pins = on ? [id, ...S.pins] : S.pins.filter(x => x !== id); store.set('pins', S.pins); render(); }); toast(`${LISTS[id].name} ${on ? 'pinned' : 'unpinned'}`); },
  alike: async id => { const t = TRACKS[id], mid = 'mix-like-' + id; toast('Finding songs…'); const l = await similar(id).catch(() => []); if (!l.length) return toast('Couldn’t find similar songs'); LISTS[mid] = { id: mid, kind: 'Mix', name: `Like ${parts(t.title)[0]}`, by: 'Alun', note: `Starts from ${t.title} by ${t.artist}`, cover: t.cover, tracks: [id, ...l] }; know(l); ACT.open(mid); },
  savemix: id => { const p = LISTS[id]; edit(null, [...p.tracks], p.name); },
  clone: async id => { const p = LISTS[id]; await fill(id, true); if (p.err) return toast(p.err); if (!p.tracks.length) return toast('There’s nothing to copy'); edit(null, p.tracks.filter(x => !TRACKS[x].gone), `${p.name} copy`.slice(0, 100)); },
  dedupe: async id => {
    const p = LISTS[id]; toast('Looking for duplicates…'); await fill(id, true); const seen = new Set(), first = new Map(), again = [], twins = [], key = x => (TRACKS[x].title + '|' + TRACKS[x].a0).toLowerCase();
    p.tracks.forEach((x, i) => { if (TRACKS[x].gone) return; if (first.has(x)) return void again.push(x); first.set(x, i); seen.has(key(x)) ? twins.push(x) : seen.add(key(x)); });
    const n = again.length + twins.length; if (!n) return toast('No duplicates here');
    sure(`Remove ${many(n, 'duplicate')}?`, 'Alun keeps the first copy of each song in this playlist.', 'Remove', async () => {
      const was = [[...p.tracks], p.total], repeats = uniq(again), keep = new Set(), left = p.tracks.filter(x => !twins.includes(x) && (keep.has(x) ? false : keep.add(x)));
      flip('.view .tracks li', () => { p.tracks = left; p.total = left.length; render(); });
      const gone = uniq([...twins, ...repeats]), calls = [...chunk(gone, 100).map(c => ['DELETE', `/playlists/${id}/items`, { items: c.map(x => ({ uri: uriOf(x) })) }]), ...repeats.filter(x => left.includes(x)).map(x => [left.indexOf(x), x]).sort((a, b) => a[0] - b[0]).map(([position, x]) => ['POST', `/playlists/${id}/items`, { uris: [uriOf(x)], position }])];
      if (await commit(() => { [p.tracks, p.total] = was; }, ...calls)) toast(`${many(n, 'duplicate')} removed`);
    });
  },
});
