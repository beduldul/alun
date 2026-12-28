Object.assign(I, { spark: '<path class="l" d="M12 4v4M12 16v4M4 12h4M16 12h4M6.500 6.500l2.500 2.500M15 15l2.500 2.500M17.500 6.500 15 9M9 15l-2.500 2.500"/>' });
const NEWS = { list: null, busy: false, at: 0 }, DAILY = 20 * 36e5;
const newsKey = () => byMe('releases');
const unseen = () => { if (!S.live || !NEWS.list) return false; const seen = store.get(byMe('seen'), null); return seen != null && NEWS.list.some(a => !seen.includes(a.id) && Date.now() - new Date(a.release_date) < 30 * 864e5); };
const seenAll = () => { if (NEWS.list) store.set(byMe('seen'), NEWS.list.map(a => a.id)); };
const lean = a => ({ id: a.id, name: a.name, album_type: a.album_type, release_date: a.release_date, total_tracks: a.total_tracks, images: a.images, artists: a.artists.map(x => ({ id: x.id, name: x.name })) });

async function loadNews(force) {
  if (!S.live || NEWS.busy) return; const kept = store.get(newsKey(), null);
  if (!NEWS.list && kept) { NEWS.list = kept.list; NEWS.at = kept.at; } if (!force && Date.now() - NEWS.at < DAILY) return;
  NEWS.busy = true; const who = uniq([...SIDE.filter(id => LISTS[id]?.kind === 'Artist'), ...(HOME.rows[1][2] || [])]).slice(0, 30), ours = new Set(who), found = new Map((NEWS.list || []).filter(a => a.artists.some(x => ours.has(x.id))).map(a => [a.id, a])), hurry = () => force || !NEWS.list?.length || view().v === 'new'; let bad = 0;
  if (view().v === 'new') render();
  const ask = async (id, groups, limit) => { const r = await api(`/artists/${id}/albums?` + new URLSearchParams({ include_groups: groups, limit })); r.items.filter(Boolean).forEach(a => found.set(a.id, lean(a))); return r; };
  const work = async lane => { for (let id; bad < 3 && (id = who.shift());) { try { const r = await ask(id, 'album,single', 10); if (r.next && r.items.every(a => a?.album_type !== 'single')) await ask(id, 'single', 5); } catch (e) { if (e.status === 0 || e.status === 429 || e.status === 401) bad = 9; else bad++; } await new Promise(r => setTimeout(r, hurry() ? 120 : 1500 + lane * 400)); } };
  await Promise.all([0, 1, 2].map(work));
  const seen = new Set(), l = [...found.values()].filter(a => Date.now() - new Date(a.release_date) < 200 * 864e5).sort((a, b) => b.release_date.localeCompare(a.release_date)).filter(a => { const k = (a.name + a.artists[0]?.name).toLowerCase(); return !seen.has(k) && seen.add(k); }).slice(0, 80);
  const again = bad ? Date.now() - DAILY + 30 * 6e4 : Date.now(); if (l.length || !bad) { const first = store.get(byMe('seen'), null) == null; NEWS.list = l; NEWS.at = again; store.set(newsKey(), { at: NEWS.at, list: l }); if (first) seenAll(); } else { NEWS.list ||= []; NEWS.at = again; }
  NEWS.busy = false; NEWS.bad = bad > 0; if (view().v === 'new') { seenAll(); render(); } else settle();
}
PAGES.new = () => {
  if (!S.live) return S.loading ? `<h1>New releases</h1>${skeleton}` : gate('New releases', 'Log in to see what the artists you follow have put out.');
  loadNews(); const l = NEWS.list; if (!l || (NEWS.busy && !l.length)) return '<h1>New releases</h1><p class="empty">Asking your artists what’s new…</p><ul class="quick skelq">' + '<li></li>'.repeat(8) + '</ul>';
  if (!l.length) return `<h1>New releases</h1><p class="empty">${NEWS.bad ? 'Spotify isn’t answering right now.' : 'Nothing new from your artists in the last few months. Follow more artists to fill this page.'}</p>${NEWS.bad ? '<button class="main-play" data-act="newsagain">Try again</button>' : ''}`;
  const age = a => (Date.now() - new Date(a.release_date)) / 864e5, groups = [['This week', x => x < 7], ['This month', x => x >= 7 && x < 31], ['Earlier', x => x >= 31]].map(([n, f]) => [n, l.filter(a => f(age(a))).map(a => albumOf(a))]).filter(g => g[1].length), [lead] = groups[0][1], p = LISTS[lead];
  return `<h1>New releases</h1><section class="lead newest"><div class="words">${big(p.name, 'h2')}<p class="by">${(p.artists || []).map(a => `<button class="lnk" data-act="artist:${a.id}">${esc(a.name)}</button>`).join(', ')}</p><p class="feat">${kindOf(p)}, ${when(p.date)}</p><div class="acts"><button class="main-play" data-act="playlist:${lead}" data-k="new-play">${ic('play')}Play</button>${saveBtn(p)}</div></div><button class="big-rec" data-act="open:${lead}" data-k="new-rec" aria-label="Open ${esc(p.name)}">${rec(p.cover, S.ctx === lead && S.playing)}</button></section>
  ${groups.map(([n, ids], i) => { const rest = i ? ids : ids.slice(1); return rest.length ? `<section><h2>${n}</h2><ul class="row wrap">${rest.map(card).join('')}</ul></section>` : ''; }).join('')}`;
};
{ const go0 = ACT.go; ACT.go = v => { go0(v); if (v === 'new') { seenAll(); render(); } }; }
ACT.newsagain = () => loadNews(true);
