const TIDE = { log: null, key: '', at: performance.now(), was: false, cur: null, dirty: 0 };
const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function journal() {
  const k = byMe('tide'); if (TIDE.key !== k) { TIDE.key = k; TIDE.log = store.get(k, { days: {}, songs: {} }); } return TIDE.log;
}
function saveTide() {
  if (!TIDE.dirty) return; TIDE.dirty = 0; const l = TIDE.log, songs = Object.entries(l.songs); if (songs.length > 1500) l.songs = Object.fromEntries(songs.sort((a, b) => b[1].last - a[1].last).slice(0, 1200));
  const days = Object.keys(l.days).sort(); while (days.length > 400) delete l.days[days.shift()]; sealMonths(l);
  if (!store.set(TIDE.key, l)) { l.songs = Object.fromEntries(Object.entries(l.songs).slice(0, 400)); store.set(TIDE.key, l); }
}
setInterval(() => {
  const t = performance.now(), gone = Math.min(90, (t - TIDE.at) / 1000), on = S.live && S.playing && !S.ad && !idle(); TIDE.at = t;
  if (on && TIDE.was) {
    const l = journal(), k = dayOf(), d = l.days[k] ||= { s: 0, h: Array(24).fill(0) }, id = S.now; d.s += gone; d.h[new Date().getHours()] += gone;
    if (TIDE.cur?.id !== id) TIDE.cur = { id, s: 0 }; TIDE.cur.s += gone; const m = monthOf(k.slice(0, 7), l), x = m.songs[id] ||= [0, 0]; x[1] += gone;
    if (TIDE.cur.s >= 30 && !TIDE.cur.done) { TIDE.cur.done = true; (l.songs[id] ||= { n: 0, ...slim(id) }).n++; l.songs[id].last = Date.now(); x[0]++; }
    if (++TIDE.dirty > 5) saveTide();
  } else if (TIDE.dirty) saveTide();
  TIDE.was = on;
}, 4000);
addEventListener('pagehide', saveTide); document.addEventListener('visibilitychange', () => document.hidden && saveTide());

const span = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`; };
function days30() { const l = journal().days, o = []; for (let i = 29; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); o.push([d, l[dayOf(d)]?.s || 0]); } return o; }
function tidePage() {
  if (!S.live) return ''; const l = journal(), d = days30(), total = d.reduce((a, x) => a + x[1], 0);
  if (total < 60) return `<section class="tidebox dry"><h2>Your tide</h2><p class="empty">Every minute you listen in Alun raises the water here. Play something to start.</p>${monthRow()}</section>`;
  const top = Math.max(3600, ...d.map(x => x[1])), W = 1000, H = 200, pts = d.map(([, s], i) => [i / 29 * W, H - 14 - s / top * (H - 44)]);
  const curve = pts.map(([x, y], i) => { if (!i) return `M0 ${y.toFixed(1)}`; const [px, py] = pts[i - 1], m = (px + x) / 2; return `C${m.toFixed(1)} ${py.toFixed(1)} ${m.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
  let streak = 0; for (let i = 29; i >= 0; i--) { if (d[i][1] >= 60) streak++; else if (i < 29) break; }
  const hours = Array(24).fill(0); Object.values(l.days).forEach(x => x.h.forEach((s, i) => { hours[i] += s; })); const best = hours.indexOf(Math.max(...hours)), clockName = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  const week = d.slice(-7).reduce((a, x) => a + x[1], 0), songs = Object.values(l.songs).sort((a, b) => b.n - a.n || b.last - a.last), artists = new Map(); songs.forEach(s => s.ars?.forEach(a => artists.set(a.name, (artists.get(a.name) || 0) + s.n)));
  const star = [...artists].sort((a, b) => b[1] - a[1])[0], ids = songs.slice(0, 6).map(m => known(m)), last = pts[29];
  LISTS.tide = { id: 'tide', kind: 'Top', name: 'Your tide', by: 'Alun', cover: 'dawn', tracks: ids };
  return `<section class="tidebox"><div class="hd"><h2>Your tide</h2><p>Last 30 days in Alun</p></div>
    <div class="tidemap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="t1" d="${curve}V${H}H0z"/><path class="t2" d="${curve}V${H}H0z"/></svg><i class="sun" style="left:${(last[0] / W * 100).toFixed(1)}%;top:${(last[1] / H * 100).toFixed(1)}%"></i><b class="tipday"></b></div>
    <ul class="facts"><li><b>${span(d[29][1])}</b><span>today</span></li><li><b>${span(week)}</b><span>in the last 7 days</span></li><li><b>${many(streak, 'day')}</b><span>in a row</span></li><li><b>${clockName(best)}</b><span>is your high tide</span></li>${star ? `<li><b>${esc(star[0])}</b><span>played the most</span></li>` : ''}</ul>
    ${ids.length > 2 ? `<ul class="pick">${ids.map((id, i) => pick(id, 'tide').replace('</span></span></button>', `</span></span><b class="count">${songs[i].n}×</b></button>`)).join('')}</ul>` : ''}${monthRow()}</section>
  <h2 class="after">On Spotify</h2>`;
}
document.addEventListener('pointermove', e => {
  const m = e.target.closest?.('.tidemap'), tip = m?.querySelector('.tipday'); if (!m) { document.querySelector('.tipday.on')?.classList.remove('on'); return; }
  const r = m.getBoundingClientRect(), i = clamp(Math.round((e.clientX - r.left) / r.width * 29), 0, 29), [d, s] = days30()[i]; tip.textContent = `${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}: ${s < 60 ? 'nothing yet' : span(s)}`; tip.classList.add('on'); tip.style.transform = `translate3d(${clamp(i / 29 * r.width - tip.offsetWidth / 2, 0, r.width - tip.offsetWidth)}px,0,0)`;
});
