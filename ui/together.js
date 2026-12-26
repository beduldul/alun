Object.assign(I, {
  blend: '<circle class="l" cx="9.200" cy="12" r="5.200"/><circle class="l" cx="14.800" cy="12" r="5.200"/>',
  people: '<circle class="l" cx="9.500" cy="8.800" r="3.200"/><path class="l" d="M3.800 18.500c0-3 2.400-4.800 5.700-4.800s5.700 1.800 5.700 4.800M15.500 5.900a3.200 3.200 0 0 1 0 5.800M17.200 14.100c1.900.700 3 2.300 3 4.400"/>',
});
const boss = p => mine(p) && p.boss !== false, HALF = 50, SITE = 'https://beduldul.github.io/alun/';
const isInvite = p => /^Alun Blend invite\b/.test(p?.note || '');
const pairOf = p => { const m = /^Alun Blend\. (.+) and (.+), (\d+)% match, (\d+) songs? in common\b/.exec(p?.note || ''); return m && { a: m[1], b: m[2], match: +m[3], both: +m[4] }; };
const calling = s => String(s || 'You').replace(/\s+and\s+/gi, ' & ').replace(/\s+/g, ' ').trim().slice(0, 40);
const sideOf = (p, i, pair = pairOf(p)) => i < pair.both ? 2 : (i - pair.both) % 2;

function fromOf(p) {
  const pair = pairOf(p); if (pair) { const name = [pair.a, pair.b, 'Both of you'].map(n => n === calling(S.me) ? 'You' : n); return Object.fromEntries(p.tracks.map((id, i) => [id, name[sideOf(p, i, pair)]])); }
  return p.collab && new Set(Object.values(p.from || {})).size > 1 ? p.from : null;
}
const added = by => !by?.id ? '' : by.id === ME.id ? 'You' : by.display_name || (/^[a-z][\w.-]{2,17}$/i.test(by.id) ? by.id : 'A friend');

const half = (src, cls, word = '') => `<i class="half ${cls}">${src ? `<img alt="" src="${esc(src)}" draggable="false">` : `<em>${esc(word)}</em>`}</i>`;
const lens = text => `<i class="lens"><i></i></i>${text ? `<b class="pct">${text}</b>` : ''}`;
function discs(p, pair = pairOf(p)) {
  const seen = p.tracks.map((id, n) => [TRACKS[id].cover, sideOf(p, n, pair)]).filter(x => x[0] !== 'none'), art = s => { const own = seen.find(x => x[1] === s), c = own || seen.filter(x => x[1] === 2)[s]; return c ? COVERS[c[0]].src : ''; };
  return `<div class="rec pairs">${half(art(0), 'one', pair.a[0])}${half(art(1), 'two', pair.b[0])}${lens(`${pair.match}<u>%</u>`)}</div>`;
}
const inCommon = p => {
  const pair = pairOf(p), sets = [new Map(), new Map()]; p.tracks.forEach((id, i) => { if (TRACKS[id].gone) return; const s = sideOf(p, i, pair); people(TRACKS[id]).forEach(a => (s === 2 ? sets : [sets[s]]).forEach(m => m.set(a.name, (m.get(a.name) || 0) + 1))); });
  return [...sets[0]].filter(([n]) => sets[1].has(n)).sort((a, b) => b[1] + sets[1].get(b[0]) - a[1] - sets[1].get(a[0])).map(x => x[0]).slice(0, 3);
};
const andList = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
function pairNote(p) {
  const pair = pairOf(p), l = inCommon(p), names = [pair.a, pair.b].map(n => n === calling(S.me) ? 'You' : n).sort((a, b) => (b === 'You') - (a === 'You'));
  return !p.tracks.length ? '' : l.length ? `${names[0]} and ${names[1]} both play ${andList(l)}.` : `${names[0]} and ${names[1]} don’t share an artist yet, so everything here is new to one of you.`;
}

async function taste() {
  const [a, b] = await Promise.all(['short_term', 'medium_term'].map(r => api('/me/top/tracks?limit=50&time_range=' + r))), l = [a, b].map(r => r.items.map(t => track(t))), out = [];
  for (let i = 0; i < 50; i++) out.push(l[0][i], l[1][i]); let ids = uniq(out).filter(id => !TRACKS[id].gone && !TRACKS[id].ep); if (ids.length < 20) ids = uniq([...ids, ...LISTS.liked.tracks, ...S.recent]).filter(id => TRACKS[id].uri && !TRACKS[id].gone && !TRACKS[id].ep); return ids.slice(0, HALF);
}
function kinship(x, y) {
  const crowd = l => { const m = new Map(); l.forEach(id => people(TRACKS[id]).forEach((a, i) => m.set(a.name, (m.get(a.name) || 0) + (i ? .5 : 1)))); return m; }, size = m => Math.hypot(...m.values());
  const age = l => { const m = new Map(), k = l.filter(id => TRACKS[id].yr); k.forEach(id => { const n = Math.floor(TRACKS[id].yr / 5); m.set(n, (m.get(n) || 0) + 1 / k.length); }); return m; };
  const a = crowd(x), b = crowd(y), who = [...a].reduce((s, [n, v]) => s + v * (b.get(n) || 0), 0) / (size(a) * size(b) || 1), p = age(x), q = age(y), era = [...p].reduce((s, [n, v]) => s + Math.min(v, q.get(n) || 0), 0), keys = new Set(y.map(keyOf)), both = x.filter(id => keys.has(keyOf(id)));
  return { both, match: Math.max(3, Math.min(100, Math.round(100 * (1 - (1 - who) ** 2 * (1 - both.length / Math.min(x.length, y.length)) ** 2 * (1 - .35 * era))))) };
}
function weld(x, y) {
  const { both, match } = kinship(x, y), known = new Set(both.map(keyOf)), [p, q] = [x, y].map(l => l.filter(id => !known.has(keyOf(id)))), top = both.slice(0, 30), n = Math.min(p.length, q.length, Math.floor((HALF - top.length) / 2)), out = [...top];
  for (let i = 0; i < n; i++) out.push(p[i], q[i]); return { ids: out, both: top.length, match };
}
const written = (a, b, w) => ({ name: `${a} + ${b}`, description: `Alun Blend. ${a} and ${b}, ${w.match}% match, ${w.both} ${w.both === 1 ? 'song' : 'songs'} in common.` });
async function publish(o, ids) {
  const { id } = await command('POST', '/me/playlists', { ...o, public: true }); await command('POST', `/playlists/${id}/items`, { uris: ids.map(uriOf) });
  LISTS[id] = { id, kind: 'Playlist', name: o.name, note: o.description, pub: true, by: S.me, own: true, boss: true, cover: 'none', tracks: [...ids], total: ids.length, done: true, at: {} }; S.have.add(id); SIDE.splice(1, 0, id); return id;
}

let mixing = false;
const alone = async fn => { if (mixing || !S.live || !may('pl')) return; mixing = true; render(); try { await fn(); } catch (e) { toast(e.status === 403 ? 'Spotify didn’t allow that. Log out and log in again, then try once more.' : 'Spotify didn’t answer. Try again.'); } mixing = false; render(); };
const invites = () => SIDE.filter(id => isInvite(LISTS[id]) && boss(LISTS[id])), handOver = id => navigator.clipboard.writeText(linkOf('playlist', id)).then(() => toast('Invite link copied. Your friend opens it in Alun.'), () => toast('Couldn’t copy the link'));
function meetFriend(id) {
  const p = LISTS[id], a = calling(p.by);
  sure(`Blend with ${a}?`, 'Alun makes a playlist on your Spotify account from the songs the two of you play most. Anyone with its link can open it.', 'Blend', () => alone(async () => {
    toast('Mixing your songs…'); const [mineNow] = await Promise.all([taste(), fill(id, true)]), theirs = p.tracks.filter(x => !TRACKS[x].gone && !TRACKS[x].ep); if (p.err || theirs.length < 5) return toast('That invite has no songs Alun can read. Ask for a new link.'); if (mineNow.length < 5) return toast('Play or like a few more songs first');
    const w = weld(theirs, mineNow), nid = await publish(written(a, calling(S.me), w), w.ids); store.set(byMe('blends'), [{ id: nid, from: id, a }, ...store.get(byMe('blends'), [])].slice(0, 30)); ACT.open(nid); toast(`Send the link back so ${a} gets it too`, 'Copy link', () => copy(linkOf('playlist', nid)));
  }));
}
async function welcomeLink(id) {
  const p = LISTS[id]; if (isInvite(p) && !boss(p)) { const done = store.get(byMe('blends'), []).find(b => b.from === id && LISTS[b.id]); if (done) return ACT.open(done.id); return meetFriend(id); }
  ACT.open(id); const pair = pairOf(p); if (pair && !boss(p) && !S.have.has(id) && [pair.a, pair.b].includes(calling(S.me))) setKept(id, true);
}
async function freshen() {
  const day = new Date().toDateString(), own = invites(), made = store.get(byMe('blends'), []).filter(b => LISTS[b.id] && boss(LISTS[b.id])); if (!S.live || !own.length && !made.length || store.get(byMe('blend-day')) === day) return; const l = await taste(); if (l.length < 5) return;
  const swap = async (id, ids) => { await command('PUT', `/playlists/${id}/items`, { uris: ids.map(uriOf) }); const p = LISTS[id]; Object.assign(p, { tracks: [...ids], total: ids.length, done: true, off: ids.length }); if (view().id === id) flip('.view .tracks li', render); };
  for (const id of own) await swap(id, l);
  for (const b of made) try { const r = await api(`/playlists/${b.from}/items?limit=50`), theirs = r.items.map(i => track(i.item || i.track)).filter(x => x && !TRACKS[x].ep), w = weld(theirs, l), o = written(b.a, calling(S.me), w); if (theirs.length < 5) continue; await swap(b.id, w.ids); await command('PUT', '/playlists/' + b.id, { description: o.description }); LISTS[b.id].note = o.description; } catch (e) { if (!e.status) throw e; }
  store.set(byMe('blend-day'), day); settle();
}

const blendCard = id => { const p = LISTS[id], pair = pairOf(p); return `<li class="card" data-id="${id}"><button class="open" data-act="open:${id}" data-k="c-${id}">${discs(p, pair)}<span class="tx"><span class="nm">${esc(p.name)}</span><span class="sub">${pair.match}% match</span></span></button>${btn(`playlist:${id}`, 'play', `Play ${p.name}`, { cls: 'go', k: `cp-${id}` })}</li>`; };
PAGES.blend = () => {
  if (!S.live) return S.loading ? `<h1>Blend</h1>${skeleton}` : gate('Blend', 'Log in to mix your music with a friend’s.');
  const made = SIDE.filter(id => pairOf(LISTS[id])), theirs = SIDE.filter(id => { const p = LISTS[id]; return p?.kind === 'Playlist' && !p.own && /\S \+ \S/.test(p.name) && !pairOf(p) && !isInvite(p); }), sent = invites()[0];
  made.slice(0, 8).forEach(id => { if (!LISTS[id].tracks.length && !LISTS[id].done && !LISTS[id].busy) fill(id).then(settle); });
  return `<h1>Blend</h1><section class="blendlead"><div class="rec pairs wait">${half(S.face, 'one', [...S.me][0])}${half('', 'two', '?')}${lens('')}</div><div><p class="big2">One playlist from your music and a friend’s, and how well the two match.</p><p>${sent ? 'Your invite is ready. Send the same link to anyone.' : 'The invite is a playlist of the 50 songs you play most. It’s public, so it shows on your Spotify profile until you delete it.'}</p>
    <div class="acts"><button class="main-play" data-act="blendask" data-k="blend-ask"${mixing ? ' disabled' : ''}>${ic('link')}${sent ? 'Copy invite link' : 'Invite a friend'}</button><button class="quiet" data-act="blendopen" data-k="blend-open">Open a friend’s link</button></div></div></section>
  ${made.length ? `<section><h2>Your Blends</h2><ul class="row wrap wide">${made.map(blendCard).join('')}</ul></section>` : ''}
  <section><h2>Made in Spotify</h2>${theirs.length ? `<ul class="row wrap wide">${theirs.map(card).join('')}</ul>` : '<p class="empty">Spotify keeps the songs in these Blends to itself. Add the link and Alun can still pin and play it.</p>'}<button class="morebtn" data-act="blendpin" data-k="blend-pin">Add a Blend link</button></section>`;
};
Object.assign(ACT, {
  blendask: () => alone(async () => {
    const old = invites()[0]; if (old) return handOver(old); const l = await taste(); if (l.length < 5) return toast('Play or like a few more songs first, then invite a friend');
    const id = await publish({ name: `${calling(S.me)}’s Blend invite`, description: `Alun Blend invite. Open this link in Alun to mix your music with mine. ${SITE}` }, l); await handOver(id);
  }),
  blendopen: () => ask('Open a friend’s link', 'Open', '', async v => { const at = readLink(v); if (at?.type !== 'playlist') return 'That isn’t a playlist link.'; let id; try { id = await bring(at); } catch { return 'Couldn’t reach Spotify. Try again.'; } if (!id) return 'Spotify couldn’t find that link.'; if (isInvite(LISTS[id]) && boss(LISTS[id])) return 'That’s your own invite. Send it to a friend.'; setTimeout(welcomeLink, 0, id); }, 'Paste the invite or the Blend your friend sent you.'),
  blendpin: () => pinLink('In Spotify, open the Blend, choose Share, and copy its link.'), blendwith: id => meetFriend(id), copylist: id => copy(linkOf('playlist', id)),
  collab: async id => {
    const p = LISTS[id], on = !p.collab, was = [p.collab, p.pub]; if (!may('pl')) return; Object.assign(p, { collab: on, pub: on ? false : p.pub }); render();
    if (await commit(() => { [p.collab, p.pub] = was; }, ...(on && was[1] ? [['PUT', '/playlists/' + id, { public: false }]] : []), ['PUT', '/playlists/' + id, on ? { collaborative: true, public: false } : { collaborative: false }])) on ? toast(`${p.name} is collaborative now`, 'Invite people', () => ACT.askin(id)) : toast(`Only you can change ${p.name} now`);
  },
  askin: id => { window.open(linkOf('playlist', id), '_blank', 'noopener'); toast('In Spotify, choose Invite collaborators and send the link'); }, newcollab: () => edit(null, null, '', true),
});

async function watchOver() {
  const id = view().v === 'list' && view().id, p = LISTS[id]; if (!p?.collab || !p.get || p.busy || document.hidden || !p.tracks.length || S.sel.size || dt) return;
  const { snapshot_id: snap } = await api(`/playlists/${id}?fields=snapshot_id`); if (!snap || snap === p.snap) return; if (!p.snap) { p.snap = snap; return; }
  const ids = [], at = {}, from = {}; let off = 0, r; do { r = await p.get(off); ids.push(...r.ids); Object.assign(at, r.at); Object.assign(from, r.from); off += r.n; } while (r.next && r.n && off < Math.max(p.tracks.length, 50)); if (p.busy || S.sel.size || dt) return;
  const had = new Set(p.tracks), fresh = ids.filter(x => !had.has(x) && !TRACKS[x].gone && from[x] !== 'You'); Object.assign(p, { snap, at, from, off, total: r.total, done: !r.next }); if (ids.join() === p.tracks.join()) return;
  const put = () => { p.tracks = ids; know(ids); render(); }; view().id === id ? flip('.view .tracks li', put) : put(); if (fresh.length) toast(`${from[fresh[0]] || 'A friend'} added ${fresh.length === 1 ? TRACKS[fresh[0]].title : songs(fresh.length)}`);
}
setInterval(() => { if (S.live) watchOver().catch(() => {}); }, 15000);

const tunes = () => store.get(byMe('pinned-songs'), []), tunesNow = () => tunes().map(t => t.id).filter(id => TRACKS[id]), isTune = id => tunes().some(t => t.id === id);
function recallPins() {
  tunes().forEach(t => track({ ...t, album: { ...t.album, images: t.art ? [{ url: t.art, width: 300 }] : null } })); LISTS.pins = { id: 'pins', kind: 'Pins', name: 'Pinned songs', by: S.me, cover: 'none', own: true, done: true, tracks: tunesNow() }; if (LISTS.pins.tracks[0]) LISTS.pins.cover = TRACKS[LISTS.pins.tracks[0]].cover;
}
const packed = id => { const t = TRACKS[id], c = COVERS[t.cover]; return { id, uri: t.uri, name: t.title, artists: t.ars || [{ id: null, name: t.artist }], album: { id: t.al || id, name: t.album, release_date: t.yr ? String(t.yr) : '' }, art: /^http/.test(c.src) ? c.src : '', duration_ms: t.sec * 1000, explicit: t.ex, track_number: t.no }; };
ACT.pinsong = (...ids) => {
  const on = !ids.every(isTune), l = tunes(); flip('.lib li', () => { store.set(byMe('pinned-songs'), on ? [...ids.filter(id => !isTune(id)).map(packed), ...l].slice(0, 50) : l.filter(t => !ids.includes(t.id))); recallPins(); render(); });
  toast(`${ids.length === 1 ? TRACKS[ids[0]].title : songs(ids.length)} ${on ? 'pinned' : 'unpinned'}`, 'Undo', () => { flip('.lib li', () => { store.set(byMe('pinned-songs'), l); recallPins(); render(); }); });
};
const tuneRow = id => { const t = TRACKS[id]; return `<li data-id="${id}" class="tune"><button data-act="play:${id}:pins" data-k="s-${id}" title="${esc(t.title)}">${cov(t.cover)}<span class="nm">${S.now === id && !idle() ? `<i class="here">${ic('vol')}</i>` : ''}<i class="here">${ic('pin')}</i>${esc(t.title)}</span><span class="sub">Song by ${esc(t.artist)}</span></button></li>`; };
const tuneShelf = () => { const l = tunesNow(); return l.length ? `<section><h2>Pinned songs</h2><ul class="pick">${l.slice(0, 9).map(x => pick(x, 'pins')).join('')}</ul></section>` : ''; };
