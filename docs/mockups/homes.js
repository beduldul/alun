// Beranda dan bagian khusus untuk tiap arah baru. Dipanggil dari app.js.
const PANEL = new Set(['glass', 'studio', 'tide', 'daylight', 'stacks']);
const ttl = (t, tag = 'h1') => { const [a, f] = parts(t); return `<${tag} class="plain">${esc(a)}</${tag}>${f ? `<p class="feat">${esc(f)}</p>` : ''}`; };
const playNow = () => `<button class="main-play" data-act="toggle" data-k="lead-play">${ic(S.playing ? 'pause' : 'play')}${S.playing ? 'Pause' : 'Play'}</button>`;
const rowOf = (title, ids, cls = '') => ids.length ? `<section><h2>${title}</h2><ul class="row ${cls}">${ids.map(card).join('')}</ul></section>` : '';
const namesOf = ids => ids.length ? `<section><h2>Artists you play most</h2><ul class="names">${ids.map(id => `<li><button data-act="open:${id}" data-k="c-${id}">${esc(LISTS[id].name)}</button></li>`).join('')}</ul></section>` : '';
const quickOf = () => `<ul class="quick">${HOME.quick.map(id => `<li><button data-act="open:${id}" data-k="q-${id}">${cov(LISTS[id].cover)}<span class="nm">${esc(LISTS[id].name)}</span></button></li>`).join('')}</ul>`;
const rows = () => HOME.rows.map(r => r[2]);
const carousel = () => [...new Set([...HOME.quick, ...rows()[0], ...rows()[2]])].filter(id => LISTS[id]);
const uniqTabs = id => S.tabs.includes(id) ? S.tabs : [...S.tabs, id].slice(-6);

const HOMES = {
  glass() {
    const t = TRACKS[S.now], [a, b, c] = rows();
    return `<section class="lead">${rec(t.cover, S.playing)}<div class="words">${ttl(t.title)}<p class="by">${esc(t.artist)}</p><div class="acts">${playNow()}${btn('stage', 'expand', 'Full view', { k: 'lead-full' })}</div></div></section>
    ${quickOf()}${rowOf('Recently played', a)}${rowOf('Artists you play most', b)}${rowOf('Saved albums', c)}`;
  },
  noir() {
    const all = carousel(), i = Math.min(S.car, all.length - 1), p = LISTS[all[i]], [, b, c] = rows();
    return `<section class="flow" aria-label="Your music"><ul>${all.map((id, j) => { const d = j - i; return `<li style="--d:${d};--a:${Math.min(3, Math.abs(d))};--s:${Math.sign(d)}" class="${d ? '' : 'mid'} ${Math.abs(d) > 4 ? 'far' : ''}"><button data-act="${d ? `car:${j}` : `open:${id}`}" data-k="fl-${id}" tabindex="${d ? -1 : 0}" aria-label="${esc(LISTS[id].name)}">${cov(LISTS[id].cover, 'big')}</button></li>`; }).join('')}</ul>
      <div class="cap" data-id="${p.id}"><h1 class="plain">${esc(p.name)}</h1><p>${sub(p)}</p><div class="acts"><button class="main-play" data-act="begin:${p.id}" data-k="fl-play">${ic('play')}Play</button></div></div></section>
    ${namesOf(b)}${rowOf('Saved albums', c)}`;
  },
  deck() {
    const t = TRACKS[S.now], [a, b, c] = rows();
    return `<section class="deck">
      <div class="plinth">
        <div class="platter ${S.playing ? 'on' : ''}"><i class="rim"></i><i class="disc"><b></b></i></div>
        <div class="arm" role="slider" tabindex="0" aria-label="Tonearm, seek" aria-valuemin="0" aria-valuemax="${t.sec}" aria-valuenow="${Math.floor(S.pos)}" data-k="arm" style="--r:${armDeg()}deg"><svg viewBox="0 0 60 300" aria-hidden="true"><path d="M30 34V196L16 262" fill="none" stroke="#f4f5f5" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 34V196L16 262" fill="none" stroke="#8d9294" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(2.500 0)"/><rect x="6" y="254" width="17" height="32" rx="3" fill="#232527" transform="rotate(12 14 270)"/><rect x="19" y="2" width="22" height="24" rx="3" fill="#3a3d40"/><circle cx="30" cy="42" r="19" fill="#c3c7c8"/><circle cx="30" cy="42" r="19" fill="none" stroke="#8d9294"/><circle cx="30" cy="42" r="8" fill="#3a3d40"/></svg></div>
      </div>
      <div class="face">
        <div class="slip">${cov(t.cover, 'big')}</div>
        <div class="words">${ttl(t.title)}<p class="by">${esc(t.artist)}</p></div>
        <div class="keys">${btn('prev', 'prev', 'Previous', { k: 'd-prev' })}${btn('toggle', S.playing ? 'pause' : 'play', S.playing ? 'Pause' : 'Play', { k: 'd-play', cls: 'go', on: S.playing })}${btn('next', 'next', 'Next', { k: 'd-next' })}
          <div class="dial"><div class="knob" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${S.vol}" data-k="knob" style="--v:${S.vol}"><i></i></div><span>Volume</span></div></div>
      </div></section>
    ${rowOf('Recently played', a)}${rowOf('Artists you play most', b)}${rowOf('Saved albums', c)}`;
  },
  gallery() {
    const t = TRACKS[S.now], [a, b, c] = rows();
    return `<section class="hang">${cov(t.cover, 'big')}<div class="plaque words">${ttl(t.title)}<p class="by">${esc(t.artist)}</p>${t.album === t.title ? '' : `<p>${esc(t.album)}</p>`}<div class="acts">${playNow()}</div></div></section>
    <section class="wall"><h2>Recently played</h2><ul>${a.map(card).join('')}</ul></section>${namesOf(b)}<section class="wall alt"><h2>Saved albums</h2><ul>${c.map(card).join('')}</ul></section>`;
  },
  sleeve() {
    const [a, b, c] = rows();
    return `${quickOf()}${rowOf('Recently played', a)}${namesOf(b)}${rowOf('Saved albums', c)}`;
  },
  studio() {
    const songs = [...new Set([S.now, ...S.recent, ...S.queue])].slice(0, 14), [a, b, c] = rows();
    return `${quickOf()}<section><h2>Recent songs</h2>${rowsOf(songs, 'home')}</section>${rowOf('Artists you play most', b)}${rowOf('Saved albums', c)}`;
  },
};

const library = () => `<h1 class="plain">Library</h1><ul class="row wrap">${SIDE.map(card).join('')}</ul>`;

function topnav() {
  const v = view(), nav = (act, on, label, k) => `<button data-act="${act}" data-k="${k}" ${on ? 'aria-current="page"' : ''}>${label}</button>`;
  if (S.arah === 'sleeve' || S.arah === 'gallery') return nav('go:home', v.v === 'home', 'Home', 'tn-h') + nav('go:lib', v.v === 'lib', 'Library', 'tn-l');
  if (S.arah === 'studio') return nav('go:home', v.v === 'home', 'Home', 'tn-h') + S.tabs.filter(id => LISTS[id]).map(id => `<span class="tab ${v.id === id ? 'on' : ''}">${nav(`open:${id}`, v.id === id, esc(LISTS[id].name), 'tab-' + id)}${btn(`shut:${id}`, 'close', `Close ${LISTS[id].name}`, { k: 'x-' + id })}</span>`).join('');
  return '';
}

/* ---------- piringan: lengan dan kenop ---------- */
const armDeg = () => S.playing || S.pos ? 13 + S.pos / TRACKS[S.now].sec * 21 : 0;
function armAt(el) { if (!el.classList.contains('held')) { const d = armDeg(); el.style.transition = Math.abs(d - parseFloat(el.style.getPropertyValue('--r'))) > 1 ? '' : 'none'; el.style.setProperty('--r', d + 'deg'); el.setAttribute('aria-valuenow', Math.floor(S.pos)); } }
function setVol(v) { S.vol = Math.round(Math.max(0, Math.min(100, v))); const k = $('.knob'), r = $('#vol'); if (k) { k.style.setProperty('--v', S.vol); k.setAttribute('aria-valuenow', S.vol); } if (r) { r.value = S.vol; r.style.setProperty('--p', S.vol + '%'); } }
function knobKey(e) {
  const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!step) return false;
  if (e.target.matches('.knob')) { e.preventDefault(); setVol(S.vol + step * 4); return true; }
  if (e.target.matches('.arm')) { e.preventDefault(); S.pos = Math.max(0, Math.min(TRACKS[S.now].sec - 1, S.pos + step * 5)); tick(true); return true; }
  return false;
}
let hold = null;
document.addEventListener('pointerdown', e => {
  const arm = e.target.closest('.arm'), knob = e.target.closest('.knob'), flow = e.target.closest('.flow ul'); if (e.button) return;
  if (arm) { const b = arm.parentElement.getBoundingClientRect(), cs = getComputedStyle(arm); hold = { arm, x: b.left + parseFloat(cs.left) + arm.offsetWidth / 2, y: b.top + parseFloat(cs.top) + arm.offsetHeight * .14 }; arm.classList.add('held'); arm.setPointerCapture(e.pointerId); hold.off = aim(e) - armDeg(); }
  else if (knob) { hold = { knob, y: e.clientY, x: e.clientX, v: S.vol }; knob.setPointerCapture(e.pointerId); }
  else if (flow) hold = { flow, x: e.clientX, i: S.car };
});
const aim = e => Math.atan2(hold.x - e.clientX, e.clientY - hold.y) * 180 / Math.PI;
document.addEventListener('pointermove', e => {
  if (!hold) return;
  if (hold.arm) { const d = Math.max(0, Math.min(34, aim(e) - hold.off)); hold.arm.style.setProperty('--r', d + 'deg'); hold.to = Math.max(0, d - 13) / 21; S.pos = Math.min(.995, hold.to) * TRACKS[S.now].sec; tick(true); }
  else if (hold.knob) setVol(hold.v + (hold.y - e.clientY + e.clientX - hold.x) * .55);
  else if (hold.flow) { const n = Math.max(0, Math.min(carousel().length - 1, hold.i - Math.round((e.clientX - hold.x) / 150))); if (n !== S.car) { hold.moved = true; ACT.car(n); } }
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { const h = hold; hold = null; if (h?.arm) { h.arm.classList.remove('held'); if (!S.playing) { S.playing = true; } render(); } if (h?.moved) swallow(); });
let wheelT = 0;
document.addEventListener('wheel', e => {
  if (e.target.closest('.knob')) { e.preventDefault(); return setVol(S.vol - Math.sign(e.deltaY) * 3); }
  if (!e.target.closest('.flow') || Math.abs(e.deltaX) < Math.abs(e.deltaY) || Math.abs(e.deltaX) < 8) return;
  e.preventDefault(); if (e.timeStamp - wheelT > 130) { wheelT = e.timeStamp; ACT.car(S.car + Math.sign(e.deltaX)); }
}, { passive: false });
