Object.assign(I, {
  expand: '<path class="l" d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  mark: '<path class="l" d="M7 4.500h10V20l-5-4-5 4z"/>', loop: '<path class="l" d="M7 6.500h10a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4zM12 4v5M12 13v5"/>',
});
const byMe = k => `${k}-${ME?.id || 'guest'}`;
const momentsOf = () => store.get(byMe('moments'), []);
const keepMoments = l => store.set(byMe('moments'), l.slice(0, 500));
function known(m) {
  if (!TRACKS[m.id]) { COVERS[m.cv] ||= { src: m.src, tiny: m.tiny || m.src, hd: m.hd || m.src, h: 80, c: .012, h2: 80, get job() { return this.did ||= colour(this); } }; TRACKS[m.id] = { id: m.id, title: m.title, artist: m.artist, a0: m.ars?.[0]?.name, ars: m.ars, al: m.al, uri: m.uri, album: m.album, sec: m.sec, cover: m.cv }; }
  return m.id;
}
const slim = id => { const t = TRACKS[id], c = COVERS[t.cover]; return { id, title: t.title, artist: t.artist, ars: t.ars, al: t.al, album: t.album, uri: t.uri, sec: t.sec, cv: t.cover, src: c.src, tiny: c.tiny, hd: c.hd }; };
const marks = () => {
  const t = TRACKS[S.now]; if (t.idle || !S.live) return ''; const at = s => (s / t.sec * 100).toFixed(2) + '%', l = S.loop?.id === S.now ? S.loop : null;
  return `${l ? `<i class="span" style="left:${at(l.a)};width:${at((l.b ?? l.a + .6) - l.a)}"></i>` : ''}${momentsOf().filter(m => m.id === S.now).map(m => `<button class="mk" style="left:${at(m.pos)}" data-act="jumpto:${m.at}" aria-label="Go to ${mmss(m.pos)}" title="${mmss(m.pos)}. Right-click to remove"></button>`).join('')}`;
};
function momentList() {
  const l = momentsOf(); if (!l.length) return '<p class="empty">Press B while a song plays to save that exact moment. It shows up here and on the seek bar.</p>';
  return `<ul class="mini mom">${l.map(m => { const t = TRACKS[known(m)]; return `<li data-id="m${m.at}"><button data-act="jumpto:${m.at}" data-k="mo-${m.at}">${cov(t.cover)}<span class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${esc(t.artist)}</span></span><b>${mmss(m.pos)}</b></button>${btn(`unmoment:${m.at}`, 'close', 'Remove this moment', { k: `um-${m.at}`, cls: 'hov' })}</li>`; }).join('')}</ul>`;
}
const loopSays = () => { const l = S.loop; return !l ? 'Loop a part of this song' : l.b == null ? `Loop starts at ${mmss(l.a)}. Press again to end it` : `Looping ${mmss(l.a)} to ${mmss(l.b)}. Press to stop`; };

let heading = null;
const leapTo = s => { S.pos = s; tick(true); render(); syncLyrics(true); out('seek', s); };
const setOff = () => {
  if (!heading) return; const h = heading; if (performance.now() > h.until || (S.now !== h.id && performance.now() > h.from + 2500)) { heading = null; return; }
  const sound = S.free ? window.freeNet.last > 0 : performance.now() > h.from + 1600 && !stale;
  if (S.now === h.id && S.playing && sound) { heading = null; if (S.off) return toast('This preview doesn’t reach that moment'); return leapTo(h.pos); }
  setTimeout(setOff, 250);
};
setInterval(() => {
  const l = S.loop; if (!l) return; if (l.id !== S.now) { S.loop = null; return render(); }
  if (l.b == null || !S.playing || clock.held || S.off) return; const left = l.b - S.pos;
  if (left < .02) return void leapTo(l.a); if (left < .3) { clearTimeout(l.t); l.t = setTimeout(() => { if (S.loop === l && S.playing && S.pos >= l.b - .05) leapTo(l.a); }, left * 1000); }
}, 250);

Object.assign(ACT, {
  moment: () => {
    if (!S.live || idle()) return; const l = momentsOf(), pos = Math.max(0, Math.floor(S.pos)); if (l.some(m => m.id === S.now && Math.abs(m.pos - pos) < 2)) return toast('You already saved this moment', 'Remove it', () => ACT.unmoment(l.find(m => m.id === S.now && Math.abs(m.pos - pos) < 2).at));
    const at = Date.now(); keepMoments([{ ...slim(S.now), pos, at }, ...l]); render(); move($(`.mk[data-act="jumpto:${at}"]`), [{ transform: 'translateY(-26px) scale(2.2)', opacity: 0 }, { transform: 'translateY(2px) scale(.9)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 560 });
    toast(`Saved ${mmss(pos)}`, 'See moments', () => { const show = () => { S.stage = false; S.tab = 'moments'; S.panel = true; render(); }; S.stage ? glide(show) : S.panel ? ACT.tab('moments') : slidePanel(show); });
  },
  jumpto: at => { const m = momentsOf().find(x => x.at === +at); if (!m) return; known(m); if (m.id === S.now) { if (!S.playing) ACT.toggle(); return leapTo(m.pos); } heading = { id: m.id, pos: m.pos, from: performance.now(), until: performance.now() + 15000 }; ACT.play(m.id, 'moments'); setTimeout(setOff, 400); },
  unmoment: at => { const l = momentsOf(), m = l.find(x => x.at === +at); if (!m) return; keepMoments(l.filter(x => x !== m)); render(); toast('Moment removed', 'Undo', () => { keepMoments([...momentsOf(), m].sort((a, b) => b.at - a.at)); render(); }); },
  loop: () => {
    if (!S.live || idle()) return; const l = S.loop?.id === S.now ? S.loop : null, p = Math.max(0, S.pos);
    if (!l) { S.loop = { id: S.now, a: p, b: null }; toast(`Loop starts at ${mmss(p)}. Press O again where it ends`); }
    else if (l.b == null) { if (p - l.a < 3) return toast('A loop needs at least 3 seconds'); l.b = p; toast(`Looping ${mmss(l.a)} to ${mmss(l.b)}`); leapTo(l.a); }
    else { S.loop = null; toast('Loop is off'); }
    render();
  },
});
document.addEventListener('contextmenu', e => { const m = e.target.closest?.('.mk'); if (!m) return; e.preventDefault(); e.stopPropagation(); ACT.unmoment(m.dataset.act.split(':')[1]); }, true);
