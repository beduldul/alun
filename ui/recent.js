const PAST = { most: 18, keep: ['id', 'title', 'artist', 'a0', 'ars', 'al', 'uri', 'album', 'yr', 'sec', 'ex', 'no', 'ep', 'kind', 'name', 'by', 'artists', 'type', 'date', 'note', 'pub', 'own', 'total', 'cover'], order: null };
const pastPics = c => [[c?.tiny, 64], [c?.src, 300], [c?.hd, 640]].filter(([u]) => /^http/.test(u)).map(([url, width]) => ({ url, width }));
const pastPack = (song, it) => ({ song, it: Object.fromEntries(PAST.keep.filter(k => it[k] != null).map(k => [k, it[k]])), pics: pastPics(COVERS[it.cover]) });
const pastMake = {
  Artist: (p, images) => artistOf({ id: p.id, name: p.name, images }), Album: (p, images) => albumOf({ id: p.id, name: p.name, images, artists: p.artists || [{ name: p.by }], album_type: p.type, release_date: p.date, total_tracks: p.total }),
  Podcast: (p, images) => showOf({ id: p.id, name: p.name, images, publisher: p.by, description: p.note, total_episodes: p.total }), Playlist: (p, images) => playlistOf({ id: p.id, name: p.name, images, owner: { id: p.own ? ME.id : '', display_name: p.by }, description: p.note, public: p.pub, items: { total: p.total } }),
};
function pastBack({ song, it, pics }) {
  if (song) { TRACKS[it.id] = { ...it, cover: cover(it.cover, pics) }; return; }
  const fresh = !COVERS[it.id]; pastMake[it.kind](it, pics.length ? pics : null); LISTS[it.id].kept = true; if (fresh && COVERS[it.id]) COVERS[it.id].kept = true;
}
const keepPast = l => store.set(byMe('found'), l.slice(0, PAST.most));
function pastFinds() {
  if (!S.live || !ME) return []; const l = store.get(byMe('found'), []).filter(r => r?.it?.id && (r.song || KIND[r.it.kind]));
  const now = l.map(r => { const it = (r.song ? TRACKS : LISTS)[r.it.id]; if (it) return it.kept ? r : pastPack(r.song, it); if (r.it.id !== 'liked') pastBack(r); return r; });
  if (JSON.stringify(now) !== JSON.stringify(l)) keepPast(now); return now.filter(r => (r.song ? TRACKS : LISTS)[r.it.id]);
}
function jot(act) {
  const [a, id] = act.split(':'), song = a === 'play', it = song ? TRACKS[id] : /^(open|playlist|artist|album|show)$/.test(a) ? LISTS[id] : null;
  if (!S.live || !it || it.gone || it.idle || !song && !KIND[it.kind]) return;
  keepPast([pastPack(song, it), ...pastFinds().filter(r => r.it.id !== id)]);
}
const dropPast = id => keepPast(pastFinds().filter(r => r.it.id !== id));

function pastRow({ song, it: { id } }) {
  const o = (song ? TRACKS : LISTS)[id], name = song ? o.title : o.name, what = song ? `${o.ep ? 'Episode from' : 'Song by'} ${esc(o.artist)}` : o.kind === 'Playlist' ? id === 'liked' || o.own ? 'Playlist' : `Playlist by ${esc(o.by)}` : sub(o);
  return `<li class="${song ? 'song' : 'list'}${song && id === S.now ? ' on' : ''}" data-id="${id}"><button class="hit" data-act="${song ? `play:${id}:search` : `open:${id}`}" data-k="past-${id}">${cov(o.cover)}<span class="ti"><span class="nm">${esc(name)}</span><span class="sub">${what}</span></span></button>${btn('unfind:' + id, 'close', `Remove ${name}`, { cls: 'off' })}</li>`;
}
function pastBox(most = PAST.most) {
  let l = pastFinds(); const words = store.get('past', []); if (!l.length && !words.length) return '';
  if (PAST.order) { const at = r => PAST.order.indexOf(r.it.id); l = [...l].sort((a, b) => at(a) - at(b)); }
  return `<section class="past"><div class="hd"><h2>Recent searches</h2><button class="morebtn" data-act="forget" data-k="forget">Clear all</button></div>${l.length ? `<ul class="finds">${l.slice(0, most).map(pastRow).join('')}</ul>` : ''}${words.length ? `<div class="chips" role="group" aria-label="Words you searched for">${words.map(w => chip('again:' + encodeURIComponent(w), esc(w))).join('')}</div>` : ''}</section>`;
}
const pastNone = '<section class="past none"><div class="hd"><h2>Recent searches</h2></div><p>Songs, albums, artists and playlists you open from a search show up here.</p></section>';
function pastPage(q) { if (q.trim() || !lastView.startsWith('["search"')) PAST.order = null; return q.trim() ? '' : pastBox(); }

{
  const box = $('#finds'), field = $('#q'), open = () => box.matches(':popover-open'), rows = () => [...box.querySelectorAll('.hit')];
  const mark = i => rows().forEach((b, k) => { b.classList.toggle('sel', k === i); if (k === i) b.scrollIntoView({ block: 'nearest' }); });
  const at = () => rows().findIndex(b => b.classList.contains('sel'));
  const hide = () => { if (open()) box.hidePopover(); field.setAttribute('aria-expanded', 'false'); };
  const onPage = () => { const p = $('.view .past'), b = p?.getBoundingClientRect(); return !!b && b.top > 40 && b.top < innerHeight * .6; };
  let fresh = true; const show = () => {
    if (open() || !S.live || document.activeElement !== field || onPage() || field.value && !fresh) return; fresh = false; box.innerHTML = pastBox(7) || pastNone; const r = $('.find').getBoundingClientRect(), w = Math.min(innerWidth - 24, Math.max(400, $('.find').offsetWidth * 1.03));
    Object.assign(box.style, { width: w + 'px', left: clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12) + 'px', top: r.bottom + 9 + 'px' }); box.showPopover(); box.scrollTop = 0; field.setAttribute('aria-expanded', 'true');
  };
  field.setAttribute('aria-controls', 'finds'); field.setAttribute('aria-expanded', 'false');
  field.addEventListener('click', () => { if (fresh && field.value && field.selectionStart === field.selectionEnd) field.select(); show(); }); field.addEventListener('blur', () => { fresh = true; hide(); }); field.addEventListener('input', () => { if (field.value) { fresh = false; hide(); } else show(); }); addEventListener('resize', hide);
  window.pastShow = show;
  box.addEventListener('mousedown', e => e.preventDefault());
  box.addEventListener('pointermove', e => { const i = rows().indexOf(e.target.closest('li')?.querySelector('.hit')); if (i !== at()) mark(i); });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || /^(unfind|forget)/.test(b.dataset.act)) return;
    hide(); field.blur(); setTimeout(() => { noClick = true; setTimeout(() => { noClick = false; }, 320); });
  });
  field.addEventListener('keydown', e => {
    if (e.isComposing || !/^(Arrow(Up|Down)|Enter|Escape)$/.test(e.key)) return;
    if (!open()) { if (e.key === 'Enter') return remote(field.value, field.value, true); const first = e.key === 'ArrowDown' && !field.value && $('.view .finds .hit'); if (first) { e.preventDefault(); e.stopPropagation(); first.focus(); } else if (e.key === 'ArrowDown') { show(); if (open()) { e.preventDefault(); e.stopPropagation(); mark(0); } } return; }
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return hide(); } if (e.key === 'Enter') return void rows()[at()]?.click();
    e.preventDefault(); const n = rows().length; if (n) mark((at() + (e.key === 'ArrowDown' ? 1 : at() < 0 ? n : n - 1)) % n);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'), home = b?.closest('.finds,.view,#ll'); if (!home || noClick || (e.metaKey || e.ctrlKey || e.shiftKey) && b.closest('.tracks')) return;
    if (home.id === 'll' ? !$('#lq').value.trim() : !home.matches('.finds') && !(view().v === 'search' && view().q.trim())) return;
    if (home.matches('.view .finds')) PAST.order ||= pastFinds().map(r => r.it.id); setTimeout(jot, 0, b.dataset.act);
  }, true);
  document.addEventListener('error', e => { if (e.target.matches?.('.finds .cov')) e.target.src = NOART.src; }, true);
  const redraw = () => { if (open()) box.innerHTML = pastBox(7) || pastNone; if (view().v === 'search') render(); };
  Object.assign(ACT, {
    unfind: id => flip('.finds li', () => { dropPast(id); redraw(); }),
    forget: () => { const was = [store.get('past', []), pastFinds()]; store.set('past', []); keepPast([]); PAST.order = null; redraw(); toast('Recent searches cleared', 'Undo', () => { store.set('past', was[0]); keepPast(was[1]); redraw(); }); },
    again: q => { q = decodeURIComponent(q); if (view().v !== 'search') go({ v: 'search', q }); view().q = q; view().tile = null; field.value = q; remote(q); render(); },
  });
}
