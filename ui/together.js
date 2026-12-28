Object.assign(I, {
  blend: '<circle class="l" cx="9.200" cy="12" r="5.200"/><circle class="l" cx="14.800" cy="12" r="5.200"/>',
  people: '<circle class="l" cx="9.500" cy="8.800" r="3.200"/><path class="l" d="M3.800 18.500c0-3 2.400-4.800 5.700-4.800s5.700 1.800 5.700 4.800M15.500 5.900a3.200 3.200 0 0 1 0 5.800M17.200 14.100c1.900.700 3 2.300 3 4.400"/>',
});
const boss = p => mine(p) && p.boss !== false, HALF = 50, SITE = 'https://beduldul.github.io/alun/';
const isInvite = p => /^Alun Blend invite\b/.test(p?.note || '');
const pairOf = p => { const m = /^Alun Blend\. (.+) and (.+), (\d+)% match, (\d+) songs? in common\b/.exec(p?.note || ''); return m && { a: m[1], b: m[2], match: +m[3], both: +m[4] }; };
const calling = s => String(s || 'You').replace(/\s+and\s+/gi, ' & ').replace(/\s+/g, ' ').trim().slice(0, 40);
const sideOf = (p, i, pair = pairOf(p)) => i < pair.both ? 2 : (i - pair.both) % 2;
let palBook = {}; const pals = () => (palBook.of === ME?.id ? palBook : palBook = { of: ME?.id, l: store.get(byMe('pals'), []) }).l, palOf = id => pals().find(x => x.id === id);
const keepPal = o => { palBook = { of: ME.id, l: [o, ...pals().filter(x => x.id !== o.id)].slice(0, 40) }; store.set(byMe('pals'), palBook.l); };
let artBook = {}; const palArt = () => (artBook.of === ME?.id ? artBook : artBook = { of: ME?.id, l: store.get(byMe('pal-art'), {}) }).l;
const palCover = id => { const src = palArt()[id], key = 'pal-' + id; if (!src) return null; COVERS[key] ||= { src, h: 285, c: .09, h2: 20 }; return key; };
const mySide = (p, pair) => palOf(p.id)?.me ?? [pair.a, pair.b].lastIndexOf(calling(S.me)), sidesOf = (p, pair) => { const me = mySide(p, pair); return [pair.a, pair.b].map((n, i) => i === me ? 'You' : n); };
const sealedOff = p => !boss(p) && !p.tracks.length && p.cover !== 'none';

function fromOf(p) {
  const pair = pairOf(p); if (pair) { const name = [...sidesOf(p, pair), 'Both of you']; return Object.fromEntries(p.tracks.map((id, i) => [id, name[sideOf(p, i, pair)]])); }
  return p.collab && new Set(Object.values(p.from || {})).size > 1 ? p.from : null;
}
const added = by => !by?.id ? '' : by.id === ME.id ? 'You' : by.display_name || (/^[a-z][\w.-]{2,17}$/i.test(by.id) ? by.id : 'A friend');

const half = (src, cls, word, face) => `<i class="half ${cls}">${src ? `<img alt="" src="${esc(src)}"${face ? ` data-word="${esc(word)}"` : ''} draggable="false">` : `<em>${esc(word)}</em>`}</i>`;
document.addEventListener('error', e => { const word = e.target.dataset?.word; if (word) e.target.replaceWith(Object.assign(document.createElement('em'), { textContent: word })); }, true);
const lens = text => `<i class="lens"><i></i></i>${text ? `<b class="pct">${text}</b>` : ''}`;
function discs(p, pair = pairOf(p)) {
  const seen = p.tracks.map((id, n) => [TRACKS[id].cover, sideOf(p, n, pair)]).filter(x => x[0] !== 'none'), art = s => { const own = seen.find(x => x[1] === s), c = own || seen.filter(x => x[1] === 2)[s]; return c ? COVERS[c[0]].src : ''; }, me = mySide(p, pair), side = (s, cls, name) => { const face = s === me ? S.face : palOf(p.id)?.face; return half(face || art(s), cls, [...name][0], !!face); };
  return `<div class="rec pairs">${side(0, 'one', pair.a)}${side(1, 'two', pair.b)}${lens(`${pair.match}<u>%</u>`)}</div>`;
}
const inCommon = p => {
  const pair = pairOf(p), sets = [new Map(), new Map()]; p.tracks.forEach((id, i) => { if (TRACKS[id].gone) return; const s = sideOf(p, i, pair); people(TRACKS[id]).forEach(a => (s === 2 ? sets : [sets[s]]).forEach(m => m.set(a.name, (m.get(a.name) || 0) + 1))); });
  return [...sets[0]].filter(([n]) => sets[1].has(n)).sort((a, b) => b[1] + sets[1].get(b[0]) - a[1] - sets[1].get(a[0])).map(x => x[0]).slice(0, 3);
};
const andList = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
function pairNote(p) {
  const pair = pairOf(p), l = inCommon(p), names = sidesOf(p, pair).sort((a, b) => (b === 'You') - (a === 'You'));
  return !p.tracks.length ? '' : l.length ? `${names[0]} and ${names[1]} both play ${andList(l)}.` : `${names[0]} and ${names[1]} don’t share an artist yet, so everything here is new to one of you.`;
}

async function taste() {
  const [a, b] = await Promise.all(['short_term', 'medium_term'].map(r => api('/me/top/tracks?limit=50&time_range=' + r))), l = [a, b].map(r => r.items.map(t => track(t))), out = [];
  for (let i = 0; i < 50; i++) out.push(l[0][i], l[1][i]); let ids = uniq(out).filter(id => !TRACKS[id].gone && !TRACKS[id].ep); if (ids.length < 20) ids = uniq([...ids, ...LISTS.liked.tracks, ...S.recent]).filter(id => TRACKS[id].uri && !TRACKS[id].gone && !TRACKS[id].ep); return ids.slice(0, HALF);
}
const brief = id => { const t = TRACKS[id]; return { id, title: t.title, lead: t.a0 || '', who: people(t).map(a => a.name), year: t.yr || null }; };
const dayNow = () => Math.floor(Date.now() / 864e5), setSongs = (id, ids) => command('PUT', `/playlists/${id}/items`, { uris: ids.map(uriOf) });
const written = (a, b, w) => ({ name: `${a} + ${b}`, description: `Alun Blend. ${a} and ${b}, ${w.match}% match, ${w.both} ${w.both === 1 ? 'song' : 'songs'} in common.` });
const halt = text => Object.assign(Error(text), { say: text });

let mixing = false;
const alone = async fn => { if (mixing || !S.live || !may('pl')) return; mixing = true; render(); try { await fn(); } catch (e) { toast(e.say || (e.status === 403 ? 'Spotify didn’t allow that. Log out and log in again, then try once more.' : 'Spotify didn’t answer. Try again.')); } mixing = false; render(); };
const parcelIn = s => String(s).match(/(?:\/alun\/blend\/?#|alun:\/\/blend\/)([\w-]{40,3000})/)?.[1], openParcel = code => invoke('unseal', { own: ME.id, code });
const sealUp = async o => { const r = await invoke('seal', { own: ME.id, parcel: { name: calling(S.me), face: S.face, ...o } }); return { key: r.key, link: `${SITE}blend#${r.code}` }; };
const handOver = async (job, said) => {
  const text = job.then(link => new Blob([link], { type: 'text/plain' })); text.catch(() => {}); const put = navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]).then(() => true, () => false);
  await job; toast(await put ? said : 'Couldn’t copy the link');
};
async function inviteLink() {
  const ids = await taste(); if (ids.length < 5) throw halt('Play or like a few more songs first, then invite a friend');
  const { key, link } = await sealUp({ ids }); store.set(byMe('sent'), [{ key, ids }, ...store.get(byMe('sent'), []).filter(x => x.key !== key)].slice(0, 8)); return link;
}
async function answerLink(id) { const pal = palOf(id), pair = pairOf(LISTS[id]); return (await sealUp({ ids: pal.own, answer: { to: pal.who, key: pal.key, a: pair.a, b: pair.b, match: pair.match, both: pair.both } })).link; }

const blendWith = (who, name) => {
  const live = id => { const p = LISTS[id]; return boss(p) && pairOf(p); }, same = [name, calling(S.me)].sort().join('\n');
  return pals().find(x => x.who === who && live(x.id))?.id || SIDE.find(id => { const pair = live(id); return pair && !palOf(id) && [pair.a, pair.b].sort().join('\n') === same; });
};
async function learn(id, ids) {
  const l = ids.filter(x => !TRACKS[x]); if (!l.length) return; await setSongs(id, l);
  for (let off = 0; off < l.length; off += 50) {
    const r = await api(`/playlists/${id}/items?limit=50&offset=${off}`);
    r.items.forEach((i, n) => { const x = i.item || i.track, own = [x?.id, x?.linked_from?.id, r.total === l.length && l[off + n]].find(k => k && l.includes(k)); if (own && x.id) track({ ...x, id: own, uri: `spotify:track:${own}` }); });
  }
}
const FIELDS = [['#4034b4', '#ffd4e4'], ['#c5521a', '#fff0d8'], ['#12776f', '#d6fff2'], ['#8f2a66', '#ffd3ea'], ['#12508a', '#cfe9ff'], ['#8a5a14', '#ffe6b0']];
async function portrait(two) {
  const N = 640, cv = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = cv.getContext('2d'), pics = await Promise.all(two.map(({ face }) => face ? invoke('face', { src: face }).then(b => createImageBitmap(new Blob([b]))).catch(() => null) : null));
  await document.fonts.load('760 250px "Mona Sans"').catch(() => {}); const hue = two.map(({ name }) => [...name].reduce((n, c) => n + c.codePointAt(0), 0) % FIELDS.length); if (hue[0] === hue[1]) hue[1] = (hue[1] + 1) % FIELDS.length;
  const seam = () => { for (let y = -20; y <= N + 20; y += 8) x.lineTo(N * (.5 + .055 * Math.sin(y / N * 9.4 + .5)), y); };
  two.forEach(({ name }, i) => {
    x.save(); x.beginPath(); seam(); x.lineTo(i ? N : 0, N + 20); x.lineTo(i ? N : 0, -20); x.closePath(); x.clip(); const mid = N * (i ? .765 : .235), p = pics[i];
    if (p) { const k = N / Math.min(p.width, p.height), w = p.width * k, h = p.height * k; x.drawImage(p, mid - w / 2, (N - h) / 2, w, h); }
    else { const [back, ink] = FIELDS[hue[i]]; x.fillStyle = back; x.fillRect(0, 0, N, N); Object.assign(x, { fillStyle: ink, font: '760 250px "Mona Sans", sans-serif', textAlign: 'center', textBaseline: 'middle' }); x.fillText([...name][0].toUpperCase(), mid, N * .52); }
    x.restore();
  });
  x.beginPath(); seam(); Object.assign(x, { strokeStyle: '#fff', lineWidth: 11, lineJoin: 'round' }); x.stroke(); return cv;
}
async function sendPhoto(id, asked) {
  if (asked ? !may('photo') : !can('photo')) return; const src = palArt()[id]; if (!src) return;
  try { await command('PUT', `/playlists/${id}/images`, src.split(',')[1]); if (palOf(id)) keepPal({ ...palOf(id), hung: true }); if (asked) toast('Spotify shows it in a minute'); } catch { if (asked) toast('Spotify didn’t save that. Try again.'); }
}
async function hang(id, two) {
  const src = (await portrait(two)).toDataURL('image/jpeg', .88), l = Object.fromEntries([[id, src], ...Object.entries(palArt()).filter(([k]) => k !== id && LISTS[k])].slice(0, 12)); artBook = { of: ME.id, l }; store.set(byMe('pal-art'), l);
  delete COVERS['pal-' + id]; if (LISTS[id]) LISTS[id].cover = palCover(id); settle(); sendPhoto(id);
}
async function bond({ who, name, face, me, key, a, b }, x, y) {
  await Promise.race([loadRest.job, delay(4000)]); const old = blendWith(who, name), blank = written(a, b, { match: 0, both: 0 }); if (old) await fill(old, true); if (old && (LISTS[old].err || LISTS[old].again)) throw Error('unread'); const was = old && LISTS[old].tracks.filter(t => !TRACKS[t].gone);
  const id = old || (await command('POST', '/me/playlists', { ...blank, public: false })).id, known = l => l.filter(t => TRACKS[t] && !TRACKS[t].ep).map(brief); let w, o;
  try {
    await learn(id, uniq([...x, ...y])); w = await invoke('weld', { x: known(x), y: known(y), day: dayNow() }); if (w.ids.length < 5) throw halt('There are too few songs to mix. Ask your friend for a new link.');
    o = written(a, b, w); await setSongs(id, w.ids); await command('PUT', '/playlists/' + id, o);
  } catch (e) { (old ? was.length ? setSongs(old, was.slice(0, 100)) : Promise.resolve() : command(...byUris('DELETE', ['spotify:playlist:' + id])[0])).catch(() => {}); throw e; }
  keepPal({ id, who, name, face, me, key, pool: w.pool, day: dayNow(), own: me ? y : x });
  if (!old) playlistOf({ id, name: o.name, said: o.description, owner: { id: ME.id, display_name: S.me }, public: false });
  Object.assign(LISTS[id], { name: o.name, note: o.description, tracks: w.ids, total: w.ids.length, off: w.ids.length, done: true, err: null, at: {}, q: '', sort: '' }); await hang(id, me ? [{ name: a, face }, { name: b, face: S.face }] : [{ name: a, face: S.face }, { name: b, face }]).catch(() => {}); if (LISTS[id].cover === 'none') LISTS[id].cover = TRACKS[w.ids[0]].cover;
  S.have.add(id); if (!SIDE.includes(id)) SIDE.splice(1, 0, id); know(w.ids); return id;
}
function greet(v) {
  if (v.mine) return toast('That’s your own link. Send it to a friend.'); const { answer } = v, name = calling(v.name); if (!v.yours) return toast(`That Blend is for ${calling(answer.a)}`);
  const old = blendWith(v.who, name), sum = answer && `You two match ${answer.match}%. `;
  sure(old ? `Update your Blend with ${name}?` : answer ? `Add your Blend with ${name}?` : `Blend with ${name}?`, answer ? sum + (old ? 'The playlist you have gets the new songs.' : 'Alun makes the same playlist on your Spotify account.') : old ? 'The playlist you have gets the songs you both play now.' : 'Alun makes a private playlist on your Spotify account from the songs the two of you play most.', old ? 'Update' : answer ? 'Add' : 'Blend', () => alone(async () => {
    toast('Mixing your songs…'); const pal = { who: v.who, name, face: v.face };
    if (answer) { const first = store.get(byMe('sent'), []).find(x => x.key === answer.key)?.ids || await taste(); ACT.open(await bond({ ...pal, me: 0, key: '', a: calling(answer.a), b: calling(answer.b) }, first, v.ids)); return toast(`You and ${name} both have it now`); }
    const own = await taste(); if (own.length < 5) throw halt('Play or like a few more songs first'); const id = await bond({ ...pal, me: 1, key: v.key, a: name, b: calling(S.me) }, v.ids, own);
    ACT.open(id); toast(`Send the link back and ${name} gets it too`, 'Copy link', () => ACT.copylist(id));
  }));
}
async function openBlend(code) { let v = null; try { v = await openParcel(code); } catch {} v ? greet(v) : toast('That link is incomplete. Copy it again from the chat.'); }
async function letIn() {
  if (!S.live) { if (!S.loading) toast('Log in and Alun opens your friend’s link'); return; }
  const code = await invoke('handed').catch(() => null); if (code) openBlend(code);
}
window.__TAURI__?.event.listen('blend-link', letIn);
async function welcomeLink(id) {
  const p = LISTS[id]; if (isInvite(p) && !boss(p)) return toast(`That invite is from an older Alun. Ask ${calling(p.by)} to update and send a new one.`);
  ACT.open(id); const pair = pairOf(p); if (pair && !boss(p) && !S.have.has(id) && [pair.a, pair.b].includes(calling(S.me))) setKept(id, true);
}
async function freshen() {
  if (S.live && can('photo')) for (const { id, hung } of pals()) if (!hung && LISTS[id] && boss(LISTS[id])) await sendPhoto(id);
  for (const x of pals()) {
    const p = LISTS[x.id], day = dayNow(); if (!S.live || mixing || x.day === day || !x.pool || !p || !boss(p) || !pairOf(p) || S.ctx === x.id) continue;
    const { ids } = await invoke('mixed', { pool: x.pool, day }); await setSongs(x.id, ids); keepPal({ ...x, day }); Object.assign(p, { tracks: [], off: 0, total: ids.length, done: false, err: null }); if (view().id === x.id) { render(); fill(x.id); }
  }
}
setInterval(() => freshen().catch(() => {}), 36e5);

const blendCard = id => { const p = LISTS[id], pair = pairOf(p); return `<li class="card" data-id="${id}"><button class="open" data-act="open:${id}" data-k="c-${id}">${discs(p, pair)}<span class="tx"><span class="nm">${esc(p.name)}</span><span class="sub">${pair.match}% match</span></span></button>${btn(`playlist:${id}`, 'play', `Play ${p.name}`, { cls: 'go', k: `cp-${id}` })}</li>`; };
PAGES.blend = () => {
  if (!S.live) return S.loading ? `<h1>Blend</h1>${skeleton}` : gate('Blend', 'Log in to mix your music with a friend’s.');
  const made = SIDE.filter(id => pairOf(LISTS[id])), theirs = SIDE.filter(id => { const p = LISTS[id]; return p?.kind === 'Playlist' && !p.own && /\S \+ \S/.test(p.name) && !pairOf(p) && !isInvite(p); });
  made.slice(0, 8).forEach(id => { if (!LISTS[id].tracks.length && !LISTS[id].done && !LISTS[id].busy) fill(id).then(settle); });
  return `<h1>Blend</h1><section class="blendlead"><div class="rec pairs wait">${half(S.face, 'one', [...S.me][0], true)}${half('', 'two', '?')}${lens('')}</div><div><p class="big2">One playlist from your music and a friend’s, and how well the two match.</p><p>Send a friend your link. They open it in Alun and send one back, and the Blend is on both accounts. The link holds your name, your photo and the 50 songs you play most.</p>
    <div class="acts"><button class="main-play" data-act="blendask" data-k="blend-ask"${mixing ? ' disabled' : ''}>${ic('link')}Copy invite link</button><button class="quiet" data-act="blendopen" data-k="blend-open">Open a friend’s link</button></div></div></section>
  ${made.length ? `<section><h2>Your Blends</h2><ul class="row wrap wide">${made.map(id => sealedOff(LISTS[id]) ? card(id) : blendCard(id)).join('')}</ul></section>` : ''}
  <section><h2>Made in Spotify</h2>${theirs.length ? `<ul class="row wrap wide">${theirs.map(card).join('')}</ul>` : '<p class="empty">Spotify doesn’t show these Blends to other apps. In Spotify, open the Blend, choose Share, copy its link and add it here.</p>'}<button class="morebtn" data-act="blendpin" data-k="blend-pin">Add a Blend link</button></section>`;
};
Object.assign(ACT, {
  blendask: () => alone(() => handOver(inviteLink(), 'Invite link copied. Your friend opens it in Alun.')),
  blendopen: () => ask('Open a friend’s link', 'Open', '', async v => {
    const code = parcelIn(v); if (code) { const got = await openParcel(code).catch(() => null); if (!got) return 'That link is incomplete. Copy it again from the chat.'; if (got.mine) return 'That’s your own link. Send it to a friend.'; setTimeout(greet, 0, got); return; }
    const at = readLink(v); if (at?.type !== 'playlist') return 'That isn’t a Blend link.'; let id; try { id = await bring(at); } catch { return 'Couldn’t reach Spotify. Try again.'; } if (!id) return 'Spotify couldn’t find that link.'; setTimeout(welcomeLink, 0, id);
  }, 'Paste the link your friend sent you.', `${SITE}blend#…`),
  blendpin: () => pinLink('In Spotify, open the Blend, choose Share, and copy its link.'), copylist: id => alone(() => handOver(answerLink(id), `Link copied. Send it to ${palOf(id).name}.`)),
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
