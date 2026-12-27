const BLOCK = { songs: {}, artists: {}, ...store.get('block', {}) };
const barred = id => { const t = TRACKS[id]; return !!t && (!SET.explicit && !!t.ex || !!BLOCK.songs[id] || (t.ars || []).some(a => BLOCK.artists[a.id])); };
const playable = id => !!TRACKS[id] && !TRACKS[id].gone && !barred(id);
const thin = keep => { S.qn = S.queue.slice(0, S.qn).filter(keep).length; S.queue = S.queue.filter(keep); };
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

let plan = [], lined = [], unmixed = [], moves = 0, straight = -1e9, mixedLast = null, mixedTries = 0;
const atHome = () => !!window.speaker && !S.free && (!S.chosen || isAlun(S.chosen));
const orderOf = p => shownOf(p).filter(playable);
function orderly(id, ctx) {
  const p = LISTS[ctx]; if (!KIND[p?.kind] || ctx === 'liked' || p.kind === 'Artist' || p.q || p.sort) return false; if (!S.own && S.shuffle) return true;
  const i = p.tracks.indexOf(id); if (S.shuffle || i < 0) return false; const ahead = p.tracks.slice(i + 1).filter(playable), mine = S.queue.filter(x => !lined.includes(x)); return ahead.slice(0, 40).every((x, k) => x === mine[k]);
}
function setList(id, ctx) {
  moves++; const p = LISTS[ctx]; S.drop = new Set(lined.filter((x, i) => S.queue[i] !== x));
  if (orderly(id, ctx)) { plan = S.shuffle ? [] : [...lined, ...p.tracks.slice(p.tracks.indexOf(id) + 1).filter(x => !TRACKS[x].gone)]; return { context_uri: uriList(p), offset: { uri: uriOf(id) } }; }
  if (!S.guess) S.own = true; const l = [id, ...S.queue.filter(x => x !== id && !lined.includes(x))].slice(0, 100); plan = S.guess ? [] : [...lined, ...l.slice(1)]; return { uris: l.map(uriOf), offset: { position: 0 } };
}
function along(id) {
  const i = lined.indexOf(id), at = plan.indexOf(id); if (i >= 0) lined = lined.slice(i + 1);
  if (at > 0) { const past = plan.slice(0, at), here = S.queue.indexOf(id), gone = here < 0 ? [] : S.queue.slice(0, here).filter(x => past.includes(x)); S.qn -= S.queue.slice(0, S.qn).filter(x => gone.includes(x)).length; S.queue = S.queue.filter(x => !gone.includes(x)); }
  if (at >= 0) plan = plan.slice(at + 1);
}
function reshuffle() {
  const p = LISTS[S.ctx], fed = lined.length && S.queue[S.qn] === lined[0] ? 1 : 0, first = S.queue.slice(0, S.qn + fed), left = x => x !== S.now && !first.includes(x);
  if (S.radio || !p?.tracks.length) {
    const rest = S.queue.slice(first.length); if (S.shuffle) { unmixed = rest; S.queue = [...first, ...shuffled(rest)]; return; }
    const at = x => { const i = unmixed.indexOf(x); return i < 0 ? 1e6 : i; }; S.queue = [...first, ...rest.sort((a, b) => at(a) - at(b))]; unmixed = []; return;
  }
  const l = orderOf(p); S.fed = p.tracks.length; S.queue = [...first, ...(S.shuffle ? shuffled(l) : l.slice(l.indexOf(S.now) + 1)).filter(left)];
}
function goRound() {
  const p = LISTS[S.ctx], l = p ? orderOf(p) : []; if (l.length < 2) return false; S.fed = p.tracks.length; S.queue = S.shuffle ? shuffled(l.filter(x => x !== S.now)) : l; return true;
}
function straighten() {
  const rose = S.mixed && mixedLast === false; mixedLast = !!S.mixed; if (!S.mixed) { mixedTries = 0; return; }
  if (!S.own || performance.now() - straight < 4000 * 2 ** mixedTries) return; straight = performance.now(); mixedTries = Math.min(5, mixedTries + 1);
  if (rose && !S.shuffle) { S.shuffle = true; reshuffle(); settle(); }
  out('shuffle', false);
}

async function topUp() {
  const want = 15; if (!(S.free || S.own) || S.radio || topUp.busy) return; topUp.busy = true;
  try {
    const ctx = S.ctx, p = LISTS[ctx], fresh = l => l.filter(x => x !== S.now && playable(x) && !S.queue.includes(x)), short = () => S.shuffle ? S.fed < p.tracks.length || (!p.done && p.tracks.length < 800) : S.queue.length < want;
    if (p?.get && !p.q && !p.sort) while (S.ctx === ctx && !S.radio && short()) {
      const from = S.fed = Math.min(S.fed ?? p.tracks.length, p.tracks.length);
      if (from === p.tracks.length) { if (p.done) break; await fill(ctx, false, true); if (S.ctx !== ctx) break; if (p.tracks.length === from) { if (p.done) break; await new Promise(r => setTimeout(r, 400)); continue; } }
      const more = fresh(p.tracks.slice(S.fed)); S.fed = p.tracks.length; if (S.shuffle) for (const x of more) { const low = Math.min(S.queue.length, S.qn + 2); S.queue.splice(low + Math.floor(Math.random() * (S.queue.length - low + 1)), 0, x); } else S.queue.push(...more); settle();
    }
    if (S.ctx === ctx && S.queue.length < (S.free ? 3 : 1) && S.repeat === 'off' && (!p?.get || p.done) && !S.radio) tuneTo(S.now);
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
  const r = S.radio = { seed: id, pool: null, had: new Set([keyOf(id)]), busy: null }; stock(r, 8);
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
  if (!S.live || idle() || !S.playing || S.free && !S.radio) return; const r = S.radio, left = TRACKS[S.now].sec - S.pos;
  if (r) { if (S.queue.length < 5 && !r.busy && !(r.dry > performance.now())) stock(r, 5); }
  else if (S.own && !S.queue.length) { if (S.repeat === 'context') { if (goRound()) settle(); } else if (S.repeat === 'off' && left < 45) tuneTo(S.now); }
  const id = S.queue[0]; if (!S.own || !S.remote || !id || plan[0] === id || lined.length || S.repeat === 'track' || clock.wait || keepGoing.busy || keepGoing.rest > performance.now() || left > 40) return;
  keepGoing.busy = true; moves++; command('POST', '/me/player/queue?' + new URLSearchParams({ uri: uriOf(id) })).then(() => { lined.push(id); plan.unshift(id); if (S.queue[0] !== id) S.drop.add(id); }, () => { keepGoing.rest = performance.now() + 5000; }).finally(() => { keepGoing.busy = false; });
}

async function lull(step) {
  S.playing = false; hush = performance.now() + 7000; const loud = S.vol, box = window.speaker?.active && S.remote && !S.novol ? window.speaker : null;
  if (box) for (let i = 9; i >= 0; i--) { await box.send('vol', Math.round(loud * i / 10)); await new Promise(r => setTimeout(r, step)); }
  await out('pause'); if (box) setTimeout(() => box.send('vol', loud), 900); window.hushSea?.();
}

Object.assign(I, {
  pin: '<path class="l" d="M9 4h6l-.700 6 3.200 3.500H6.500L9.700 10zM12 13.500V20"/>', block: '<circle class="l" cx="12" cy="12" r="8"/><path class="l" d="m6.500 6.500 11 11"/>',
  copies: '<rect class="l" x="8" y="8" width="12" height="12" rx="2.500"/><path class="l" d="M16 8V6.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 6.500 16H8"/>',
});
Object.assign(ACT, {
  unqueue: x => { const i = spotOf(x); if (i < 0) return render(); const [id] = S.queue.splice(i, 1); if (i < S.qn) S.qn--; if (S.remote) S.drop.add(id); render(); },
  clearq: () => { const was = [S.queue, S.qn]; if (S.remote) S.queue.forEach(id => S.drop.add(id)); S.queue = []; S.qn = 0; render(); toast('Queue cleared', 'Undo', () => { [S.queue, S.qn] = was; was[0].forEach(id => S.drop.delete(id)); render(); }); },
  block: id => { const t = TRACKS[id]; if (BLOCK.songs[id]) { unbar('songs', id); return toast(`${t.title} can play again`); } BLOCK.songs[id] = { name: t.title, by: t.artist }; store.set('block', BLOCK); thin(x => x !== id); render(); toast(`${t.title} won’t play again`, 'Undo', () => unbar('songs', id)); if (id === S.now && S.playing) ACT.next(); },
  blockartist: id => { const p = LISTS[id]; if (BLOCK.artists[id]) { unbar('artists', id); return toast(`${p.name} can play again`); } BLOCK.artists[id] = { name: p.name }; store.set('block', BLOCK); thin(playable); render(); toast(`${p.name} won’t play again`, 'Undo', () => unbar('artists', id)); if (S.playing && barred(S.now)) ACT.next(); },
  unbar: (kind, id) => unbar(kind, id),
  pin: id => { const on = !pinned(id); flip('.lib li', () => { S.pins = on ? [id, ...S.pins] : S.pins.filter(x => x !== id); store.set('pins', S.pins); store.set('loose', on ? store.get('loose', []).filter(x => x !== id) : [...new Set([...store.get('loose', []), id])]); if (!on && linked().some(x => x.id === id)) { store.set(byMe('linked'), linked().filter(x => x.id !== id)); if (!S.have.has(id) && SIDE.includes(id)) SIDE.splice(SIDE.indexOf(id), 1); } render(); }); toast(`${LISTS[id].name} ${on ? 'pinned' : 'unpinned'}`); },
  alike: async id => { const t = TRACKS[id], mid = 'mix-like-' + id, from = view(), full = S.stage; toast('Finding songs…'); const l = await similar(id).catch(() => []); if (!l.length) return toast('Couldn’t find similar songs'); LISTS[mid] = { id: mid, kind: 'Mix', name: `Like ${parts(t.title)[0]}`, by: 'Alun', note: `Starts from ${t.title} by ${t.artist}`, cover: t.cover, tracks: [id, ...l] }; know(l); if (view() === from && S.stage === full) ACT.open(mid); else toast(`Songs like ${parts(t.title)[0]} are ready`, 'Open', () => ACT.open(mid)); },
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
