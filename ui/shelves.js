Object.assign(I, {
  folder: '<path class="l" d="M4 7.500A1.500 1.500 0 0 1 5.500 6h4l2 2.500h7A1.500 1.500 0 0 1 20 10v7.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z"/>', info: '<circle class="l" cx="12" cy="12" r="8"/><path class="l" d="M12 11.500V16"/><circle cx="12" cy="8.300" r="1.100"/>',
  grid: '<path class="l" d="M5 5h5.500v5.500H5zM13.500 5H19v5.500h-5.500zM5 13.500h5.500V19H5zM13.500 13.500H19V19h-5.500z"/>', rows: '<path class="l" d="M5 7h14M5 12h14M5 17h14"/>', target: '<circle class="l" cx="12" cy="12" r="5"/><path class="l" d="M12 3.500V7M12 17v3.500M3.500 12H7M17 12h3.500"/>',
  back15: '<path class="l" d="M5.500 8.500A8 8 0 1 1 4 13M5 4.500v4.200h4.200"/><text x="12" y="16" font-size="7.500" font-weight="750" text-anchor="middle">15</text>', fwd15: '<path class="l" d="M18.500 8.500A8 8 0 1 0 20 13M19 4.500v4.200h-4.200"/><text x="12" y="16" font-size="7.500" font-weight="750" text-anchor="middle">15</text>',
});
const VIEWS = { list: ['rows', 'List'], compact: ['sort', 'Compact'], grid: ['grid', 'Grid'] }; S.lv = store.get('shelf', 'list');
const fixed = id => id === 'liked' || id === 'episodes';
const folders = () => store.get(byMe('folders'), []), keepFolders = l => { store.set(byMe('folders'), l); render(); };
const linked = () => store.get(byMe('linked'), []), isWrap = p => p?.kind === 'Playlist' && !p.own && /^your top songs \d{4}$|\bwrapped\b/i.test(p.name);
const pinned = id => S.pins.includes(id) || isWrap(LISTS[id]) && S.have.has(id) && !store.get('loose', []).includes(id);
const pinsNow = () => [...S.pins, ...SIDE.filter(id => !S.pins.includes(id) && pinned(id)).sort((a, b) => LISTS[b].name.localeCompare(LISTS[a].name, 'en', { numeric: true }))];
const readLink = s => { const m = String(s).match(/(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?|spotify:)(playlist|album|artist|show)[/:](\w{22})\b/); return m && { type: m[1], id: m[2] }; };
async function bring({ type, id }) {
  if (LISTS[id]) return id; const make = { playlist: playlistOf, album: albumOf, artist: artistOf, show: showOf }[type];
  try { return make(await api(`/${type}s/${id}`)); } catch (e) { if (e.status === 0) throw e; }
  const r = await fetch('https://open.spotify.com/oembed?' + new URLSearchParams({ url: `https://open.spotify.com/${type}/${id}` })); if (!r.ok) return null; const o = await r.json();
  return make({ id, name: o.title, images: o.thumbnail_url ? [{ url: o.thumbnail_url, width: 300 }] : null, owner: { id: 'spotify', display_name: 'Spotify' }, artists: [], publisher: 'Podcast' });
}
function shelve(id) { if (!SIDE.includes(id)) SIDE.splice(1, 0, id); }
function pinLink(tip = 'In Spotify, open Share on anything you like, such as a Blend or a mix, and copy its link.') {
  ask('Pin from a Spotify link', 'Pin', '', async v => {
    const at = readLink(v); if (!at) return 'That isn’t a link to a playlist, album, artist or podcast.'; let id; try { id = await bring(at); } catch { return 'Couldn’t reach Spotify. Try again.'; } if (!id) return 'Spotify couldn’t find that link.';
    const p = LISTS[id]; if (!S.have.has(id)) store.set(byMe('linked'), [{ ...at, name: p.name, by: p.by, art: COVERS[p.cover].src }, ...linked().filter(x => x.id !== id)].slice(0, 40)); shelve(id); if (!S.pins.includes(id)) ACT.pin(id);
  }, tip);
}
async function openLink(text) { const code = parcelIn(text); if (code) return openBlend(code), true; const at = readLink(text); if (!at) return false; try { const id = await bring(at); if (id) welcomeLink(id); else toast('Spotify couldn’t find that link'); } catch { toast('Couldn’t reach Spotify. Try again.'); } return true; }
function relink() {
  for (const { type, id, name, by, art } of [...linked()].reverse()) { if (!LISTS[id]) ({ playlist: playlistOf, album: albumOf, artist: artistOf, show: showOf })[type]({ id, name, images: /^http/.test(art) ? [{ url: art, width: 300 }] : null, owner: { id: '', display_name: by }, artists: [{ name: by }], publisher: by }); shelve(id); }
}
document.addEventListener('paste', e => { if (!e.target.matches?.('#q,#lq') || !S.live) return; const s = e.clipboardData?.getData('text') || ''; if (!readLink(s) && !parcelIn(s)) return; e.preventDefault(); $('#launch').close(); e.target.blur(); openLink(s); });
const folderOf = id => folders().find(f => f.ids.includes(id));

const libRow = (id, deep) => { const p = LISTS[id]; return `<li data-id="${id}"${deep ? ' class="deep"' : ''}><button data-act="open:${id}" data-k="s-${id}" title="${esc(p.name)}" ${view().id === id ? 'aria-current="page"' : ''}>${cov(p.cover)}<span class="nm">${S.ctx === id ? `<i class="here">${ic('vol')}</i>` : ''}${pinned(id) ? `<i class="here">${ic('pin')}</i>` : ''}${esc(p.name)}</span><span class="sub">${sub(p)}</span></button></li>`; };
function libRows(l) {
  const all = S.lq || S.lf ? [] : folders(), held = new Set(all.flatMap(f => f.ids)), out = l.filter(id => !held.has(id)), top = out.filter(id => fixed(id) || pinned(id)), tunes = S.lf ? [] : tunesNow().filter(id => !S.lq || (TRACKS[id].title + ' ' + TRACKS[id].artist).toLowerCase().includes(S.lq.trim().toLowerCase()));
  const shut = f => { const ids = l.filter(id => f.ids.includes(id)); return `<li data-id="${f.id}" class="fold${f.open ? ' open' : ''}"><button data-act="fold:${f.id}" data-k="s-${f.id}" title="${esc(f.name)}" aria-expanded="${!!f.open}"><span class="cov">${ic('folder')}</span><span class="nm">${esc(f.name)}</span><span class="sub">${ids.length ? many(ids.length, 'item') : 'Empty folder'}</span></button></li>${f.open ? ids.map(id => libRow(id, true)).join('') : ''}`; };
  return `<ul class="lib ${S.lv}">${top.map(id => libRow(id)).join('')}${tunes.map(tuneRow).join('')}${all.map(shut).join('')}${out.filter(id => !top.includes(id)).map(id => libRow(id)).join('')}</ul>`;
}

let asked = null;
function ask(title, yes, value, fn, link, like = 'https://open.spotify.com/playlist/…') { asked = fn; $('#atitle').textContent = title; $('#ask label').textContent = link ? 'Link' : 'Name'; $('#an').maxLength = link ? 3000 : 60; $('#an').placeholder = link ? like : ''; $('#anote').textContent = link || ''; $('#ask .main-play').textContent = yes; $('#an').value = value; $('#ask').showModal(); $('#an').select(); }
$('#ask form').addEventListener('submit', async e => { e.preventDefault(); const v = $('#an').value.trim(), mine = asked; if (!v || mine.busy) return; mine.busy = true; const wrong = await mine(v); mine.busy = false; if (asked !== mine) return; wrong ? $('#anote').textContent = wrong : $('#ask').close(); });
const newFolder = (ids = []) => ask('New folder', 'Create', '', name => flip('.lib li', () => keepFolders([{ id: 'fold-' + Date.now(), name, ids, open: true }, ...folders().map(f => ({ ...f, ids: f.ids.filter(x => !ids.includes(x)) }))])));
const moveTo = (id, to) => flip('.lib li', () => { keepFolders(folders().map(f => ({ ...f, ids: f.id === to ? [...f.ids.filter(x => x !== id), id] : f.ids.filter(x => x !== id) }))); toast(to ? `Moved to ${folders().find(f => f.id === to).name}` : 'Moved out of the folder'); });
const folderPick = id => { const now = folderOf(id); menu([{ icon: 'plus', label: 'New folder', do: () => newFolder([id]) }, ...folders().filter(f => f !== now && f.id !== now?.id).map(f => ({ icon: 'folder', label: f.name, do: () => moveTo(id, f.id) })), now && { icon: 'close', label: `Take out of ${now.name}`, do: () => moveTo(id) }], null, 'Move to folder'); };
function folderMenu(id, at) {
  const f = folders().find(x => x.id === id); menu([{ icon: 'edit', label: 'Rename folder', do: () => ask('Rename folder', 'Save', f.name, name => keepFolders(folders().map(x => x.id === id ? { ...x, name } : x))) },
    { icon: 'trash', label: 'Delete folder', do: () => { const was = folders(); flip('.lib li', () => keepFolders(was.filter(x => x.id !== id))); toast(`${f.name} deleted. Everything in it is still in your library.`, 'Undo', () => flip('.lib li', () => keepFolders(was))); } }], at);
}

const SAVED = { id: 'episodes', kind: 'Saved', name: 'Your episodes', by: 'Podcasts', cover: 'episodes', own: false };
COVERS.episodes = { src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#1d6f63"/><path d="M8.500 6h7v12.500L12 15.700l-3.500 2.800z" fill="#fff"/></svg>'), h: 175, c: .07, h2: 175 };
const EPS = COVERS.episodes;
async function loadEpisodes() {
  const page = async off => { const r = await api('/me/episodes?limit=50&offset=' + off), at = {}, ids = r.items.filter(i => i?.episode?.id).map(i => { const id = episode(i.episode, i.episode.show); at[id] = i.added_at; S.liked.add(id); S.asked.add(id); return id; }); return { ids, at, n: r.items.length, next: r.next, total: r.total }; };
  const r = await page(0).catch(() => null); if (!r) return; COVERS.episodes = EPS; LISTS.episodes = { ...SAVED, tracks: r.ids, total: r.total, off: r.n, done: !r.next, get: page };
  if (r.ids.length) { showEpisodes(); render(); }
}
function showEpisodes() { if (!SIDE.includes('episodes')) SIDE.splice(1, 0, 'episodes'); S.have.add('episodes'); }
function keepEpisode(id, on) {
  const p = LISTS.episodes ||= { ...SAVED, tracks: [], total: 0, done: true }; COVERS.episodes = EPS; if (p.tracks.includes(id) === on) return;
  p.tracks = on ? [id, ...p.tracks] : p.tracks.filter(x => x !== id); p.total = Math.max(0, (p.total || 0) + (on ? 1 : -1)); if (p.off) p.off = Math.max(0, p.off + (on ? 1 : -1)); if (on) showEpisodes();
}

function about(id) {
  const t = TRACKS[id], p = LISTS[t.al], j = journal().songs[id], day = d => new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), rows = t.ep
    ? [['Podcast', who(t, 'button')], ['Released', t.date && day(t.date)], ['Length', mmss(t.sec)]]
    : [[people(t).length > 1 ? 'Artists' : 'Artist', who(t, 'button')], ['Album', albId(t) ? `<button class="lnk" data-act="album:${albId(t)}">${esc(t.album)}</button>` : esc(t.album)], ['Released', p?.date ? p.date.length > 7 ? day(p.date) : p.date : t.yr || ''], ['Track', t.no ? `${t.no}${p?.total ? ` of ${p.total}` : ''}` : ''], ['Length', mmss(t.sec)], ['Lyrics', t.ex ? 'Explicit' : '']];
  rows.push(['Liked', LISTS.liked?.at?.[id] ? day(LISTS.liked.at[id]) : ''], ['Played in Alun', j ? many(j.n, 'time') : '']);
  const box = $('#about'), seen = box.open && !still(), tall = seen && box.offsetHeight, had = new Set(box.querySelectorAll('dl>div,.fine')); box.html = null;
  paint('#about', `<div class="abt">${cov(t.cover, 'big')}<h2>${esc(t.title)}</h2></div><dl>${rows.filter(r => r[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${t.ep && t.note ? `<p class="fine">${esc(t.note)}</p>` : ''}${p?.copy?.length ? `<p class="fine">${p.copy.map(esc).join('<br>')}</p>` : ''}<div class="dacts"><button class="quiet" data-act="shut">Close</button></div>`);
  if (!seen) return; for (const el of box.querySelectorAll('dl>div,.fine')) if (!had.has(el)) move(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  const now = box.offsetHeight; if (now !== tall) move(box, [{ height: `${tall}px`, overflow: 'clip' }, { height: `${now}px`, overflow: 'clip' }], { duration: 340 });
}
$('#about').addEventListener('click', e => { if (e.target.closest('[data-act]')) $('#about').close(); }, true);

Object.assign(ACT, {
  fold: id => flip('.lib li', () => keepFolders(folders().map(f => f.id === id ? { ...f, open: !f.open } : f))),
  shelfview: v => { const old = $('.side .lib'), at = old?.getBoundingClientRect(), copy = old && v !== S.lv && !still() && old.cloneNode(true); S.lv = v; store.set('shelf', v); render(); if (copy) fadeAway(leaveBehind(copy, old.parentElement, at), {}, { duration: 170 }); document.querySelectorAll('.lib:not(.going) li').forEach((li, i) => { if (i < 24) move(li, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: i * 14, fill: 'backwards' }); }); },
  newin: el => menu([{ icon: 'plus', label: 'New playlist', do: () => ACT.newlist() }, { icon: 'people', label: 'New collaborative playlist', do: () => ACT.newcollab() }, { icon: 'blend', label: 'Blend with a friend', do: () => go({ v: 'blend' }) }, { icon: 'folder', label: 'New folder', do: () => newFolder() }, { icon: 'pin', label: 'Pin from a Spotify link', do: () => pinLink() }], el),
  about: async id => { about(id); $('#about').showModal(); const t = TRACKS[id]; if (t.ep || !t.al || !S.live) return; albumOf({ id: t.al, name: t.album }); await fill(t.al); if ($('#about').open) about(id); },
  queuelist: async (id, first) => { const p = LISTS[id], most = S.free ? 500 : 50; await fill(id, S.free && (p.total || 0) <= 500); const l = shownOf(p).filter(playable); if (!l.length) return toast(p.err || 'Nothing to add here'); await queueUp(l.slice(0, most), null, first); if ((p.total || l.length) > most) toast(`Added the first ${songs(Math.min(most, l.length))}`); },
  saveq: () => { const l = uniq([S.now, ...S.queue]).filter(x => !TRACKS[x].idle && !TRACKS[x].gone); if (l.length) edit(null, l, 'My queue'); },
  hop: s => nudge(+s),
  locate: () => { const i = rowsNow?.ids.indexOf(S.now) ?? -1, ol = $('.view .tracks'), m = $('.main'); if (i < 0 || !ol) return; m.scrollTo({ top: Math.max(0, ol.getBoundingClientRect().top - m.getBoundingClientRect().top + m.scrollTop + i * ROW - m.clientHeight / 2 + ROW * 1.5), behavior: calm.matches ? 'auto' : 'smooth' }); },
});
