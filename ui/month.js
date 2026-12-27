const monthOf = (key, l = journal()) => {
  if (!l.months) { l.months = {}; for (const [id, s] of Object.entries(l.songs)) if (s.last) { const d = new Date(s.last), k = dayOf(d).slice(0, 7); (l.months[k] ||= { songs: {} }).songs[id] = [s.n, 0]; } }
  return l.months[key] ||= { songs: {} };
};
function sealMonths(l) {
  const now = dayOf().slice(0, 7), all = Object.keys(l.months || {}).sort(); while (all.length > 24) delete l.months[all.shift()];
  for (const k of all) {
    const m = l.months[k], best = Object.entries(m.songs).filter(([, x]) => x[0]).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]); if (k === now) { if (best.length > 900) m.songs = Object.fromEntries(best.slice(0, 700)); continue; }
    if (m.top) continue; m.songs = Object.fromEntries(best.slice(0, 80)); m.top = best.slice(0, 50).map(([id]) => l.songs[id]).filter(Boolean).map(({ n, last, ...s }) => s); m.kinds = best.length;
  }
}
const MONTH = (() => {
  const LONG = 7000, SOFT = 'cubic-bezier(.2,.75,.2,1)', box = $('.recap');
  const called = k => { const d = new Date(+k.slice(0, 4), k.slice(5) - 1, 1); return d.toLocaleDateString('en-US', { month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }); };
  const hour = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`, played = n => `${n.toLocaleString('en-US')} ${n === 1 ? 'time' : 'times'}`;
  function read(k) {
    const l = journal(), m = monthOf(k, l), days = Object.entries(l.days).filter(([d]) => d.startsWith(k)), sum = days.reduce((a, [, d]) => a + d.s, 0), hours = Array(24).fill(0); days.forEach(([, d]) => d.h.forEach((s, i) => { hours[i] += s; }));
    const meta = Object.fromEntries((m.top || []).map(s => [s.id, s])), best = Object.entries(m.songs).filter(([id, x]) => x[0] && (l.songs[id] || meta[id])).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).map(([id, x]) => ({ id: known(l.songs[id] || meta[id]), n: x[0] }));
    const by = new Map(); best.forEach(({ id, n }) => TRACKS[id].ars?.forEach(a => by.set(a.name, (by.get(a.name) || 0) + n))); const top = days.slice().sort((a, b) => b[1].s - a[1].s)[0];
    return { k, name: called(k), sum, days: days.filter(([, d]) => d.s >= 60), best, artists: [...by].sort((a, b) => b[1] - a[1]), hours, peak: hours.indexOf(Math.max(...hours)), high: top && [new Date(top[0] + 'T12:00'), top[1].s], plays: best.reduce((a, s) => a + s.n, 0), kinds: m.kinds || best.length };
  }
  const enough = m => m.sum >= 600 && m.best.length > 0;
  const months = () => { monthOf(dayOf().slice(0, 7)); return Object.keys(journal().months).sort().reverse().map(read).filter(enough); };
  const listOf = m => { const id = 'month-' + m.k; LISTS[id] = { id, kind: 'Mix', name: m.name, note: `What you played in ${m.name}`, by: 'Alun', cover: TRACKS[m.best[0].id].cover, tracks: m.best.slice(0, 50).map(s => s.id) }; return id; };

  const line = (i, tag, cls, text) => `<${tag} class="rp ${cls}" style="--i:${i}">${text}</${tag}>`, named = l => l.length < 2 ? esc(l[0] || '') : `${l.slice(0, -1).map(esc).join(', ')} and ${esc(l.at(-1))}`;
  const SCENES = {
    open: m => `<div class="r-open">${line(0, 'h1', '', esc(m.name))}${line(1, 'p', '', 'Your month in Alun')}</div>`,
    time: m => { const h = m.sum / 3600, d = m.high[0].toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); return `<div class="r-time">${line(0, 'h1', '', h >= 2 ? many(Math.round(h), 'hour') : many(Math.round(m.sum / 60), 'minute'))}${line(1, 'p', '', `of music, on ${many(m.days.length, 'day')}.`)}${m.days.length > 2 ? line(3, 'p', '', `${d} was the longest, with ${span(m.high[1])}.`) : ''}</div>`; },
    song: m => { const { id, n } = m.best[0], t = TRACKS[id]; return `<div class="r-song"><div>${line(0, 'p', '', 'The song you played most')}${line(1, 'h1', '', esc(parts(t.title)[0]))}${line(2, 'p', 'by', esc(t.artist))}${line(4, 'p', '', played(n)[0].toUpperCase() + played(n).slice(1))}</div><div class="rsleeve rp" style="--i:1">${rec(t.cover, true)}</div></div>`; },
    five: m => `<div class="r-five">${line(0, 'p', '', m.best.length < 5 ? 'The songs that stayed' : 'The five that stayed')}<ol>${m.best.slice(0, 5).map(({ id, n }, i) => `<li class="rp" style="--i:${1 + i}">${cov(TRACKS[id].cover)}<span><strong>${esc(parts(TRACKS[id].title)[0])}</strong><em>${esc(TRACKS[id].artist)}</em></span><small>${n}</small></li>`).join('')}</ol></div>`,
    who: m => { const l = m.artists.slice(0, 5).map(a => a[0]); return `<div class="r-who">${line(0, 'p', '', 'The artist you came back to')}${line(1, 'h1', '', esc(l[0]))}${l.length > 1 ? line(3, 'p', '', `Then ${named(l.slice(1))}.`) : ''}</div>`; },
    hour: m => { const top = Math.max(...m.hours), pts = m.hours.map((s, i) => [i / 23 * 1000, 188 - s / top * 172]), d = pts.map(([x, y], i) => { if (!i) return `M0 ${y.toFixed(1)}`; const [a, b] = pts[i - 1], c = (a + x) / 2; return `C${c.toFixed(1)} ${b.toFixed(1)} ${c.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join(''); return `<div class="r-hour">${line(0, 'h1', '', hour(m.peak))}${line(1, 'p', '', 'is when you listen the most.')}<div class="rtide"><div class="rveil"><div><svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg></div></div><i style="left:${(m.peak / 23 * 100).toFixed(2)}%;top:${(pts[m.peak][1] / 2).toFixed(2)}%"></i></div><div class="rhours rp" style="--i:3" aria-hidden="true"><span>Midnight</span><span>Noon</span><span>Midnight</span></div></div>`; },
    end: m => `<div class="r-end">${line(0, 'h1', '', `That was ${esc(m.name)}`)}${line(1, 'p', '', `${span(m.sum)}, ${many(m.kinds, 'song')}, ${many(m.artists.length, 'artist')}.`)}<div class="acts rp" style="--i:3"><button class="main-play" data-act="monthplay">${ic('play')}Play it again</button><button class="rbtn" data-act="monthshare">${ic('share')}Share</button><button class="rbtn" data-act="savemix:month-${m.k}">${ic('plus')}Save as a playlist</button></div></div>`,
  };
  const dress = { open: 0, time: 0, song: 0, five: 1, who: m => m.best.findIndex(s => TRACKS[s.id].ars?.some(a => a.name === m.artists[0][0])), hour: 2, end: 0 };
  const on = { m: null, at: 0, all: [], bar: null, el: null, left: false };
  const pick5 = m => ['open', 'time', 'song', m.best.length > 2 && 'five', m.artists.length > 1 && 'who', m.sum > 1800 && 'hour', 'end'].filter(Boolean);
  const inn = (q, frames, o) => box.querySelectorAll(`.rnow ${q}`).forEach(el => move(el, frames, { fill: 'backwards', easing: SOFT, ...o, delay: (o.delay || 0) + (parseFloat(el.style.getPropertyValue('--i')) || 0) * 130 }));
  function arrive() {
    inn('.rp', [{ opacity: 0, transform: 'translate3d(0,16px,0)' }, { opacity: 1, transform: 'none' }], { duration: 1300, delay: 260 });
    inn('.rsleeve .disc', [{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,0,0)', offset: .36, easing: SOFT }, { transform: 'translate3d(40%,0,0)' }], { duration: 2600 });
    inn('.rveil', [{ transform: 'translate3d(-100%,0,0)' }, { transform: 'none' }], { duration: 2600, delay: 500, easing: 'cubic-bezier(.45,0,.2,1)' }); inn('.rveil>div', [{ transform: 'translate3d(100%,0,0)' }, { transform: 'none' }], { duration: 2600, delay: 500, easing: 'cubic-bezier(.45,0,.2,1)' });
    inn('.rtide>i', [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 2300 });
  }
  const wear2 = kind => { const f = dress[kind], i = typeof f === 'function' ? f(on.m) : f, s = on.m.best[Math.max(0, i) % on.m.best.length], c = TRACKS[s.id].cover; if (S.guest === c) return; S.guest = c; prep(COVERS[c]); render(); };
  function show(i, dir = 1) {
    const kind = on.all[i], old = box.querySelector('.rnow'), next = document.createElement('div'); on.at = i; next.className = 'rnow'; next.innerHTML = SCENES[kind](on.m);
    if (old) { old.className = 'rwas'; const a = move(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0,-10px,0)' }], { duration: 420, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }); a ? a.finished.catch(() => {}).finally(() => old.remove()) : old.remove(); }
    box.querySelector('.rstage').append(next); snug(next); way = dir; arrive(); clockUp(); wear2(kind); const after = on.all[i + 1]; if (after) { const f = dress[after], s = on.m.best[Math.max(0, typeof f === 'function' ? f(on.m) : f) % on.m.best.length]; prep(COVERS[TRACKS[s.id].cover]); }
  }
  function clockUp() {
    const bars = [...box.querySelectorAll('.rbars i')]; on.bar?.cancel(); bars.forEach((b, j) => { b.style.transform = j < on.at ? 'none' : 'scale3d(0,1,1)'; }); const b = bars[on.at]; if (on.at === on.all.length - 1 || calm.matches) { b.style.transform = 'none'; return void (on.bar = null); }
    on.bar = b.animate([{ transform: 'scale3d(0,1,1)' }, { transform: 'none' }], { duration: LONG, fill: 'both' }); const mine = on.bar; mine.finished.then(() => on.bar === mine && on.m && show(on.at + 1), () => {});
  }
  const step = d => { if (!on.m) return; const i = on.at + d; if (i < 0) return; if (i >= on.all.length) return close(); show(i, d); };
  const PARTS = ['.top', '.side', '.main', '.panel', '.minip', '.player'];
  function open(k = dayOf().slice(0, 7)) {
    if (on.m) return; const m = read(k); if (!enough(m)) return toast('Listen for ten minutes this month and it starts to fill up'); listOf(m); store.set('month-seen', k);
    const go2 = () => {
      if (on.m || S.stage) return;
      Object.assign(on, { m, all: pick5(m), at: 0 }); box.hidden = false; box.innerHTML = `<header data-tauri-drag-region><div class="rbars" aria-hidden="true">${on.all.map(() => '<span><i></i></span>').join('')}</div>${btn('monthoff', 'close', 'Close', { k: 'month-x' })}</header><div class="rstage" aria-live="polite"></div>`;
      curtain.draw(PARTS, 'recapping'); $('.app').classList.add('recap-on'); setTimeout(() => on.m === m && show(0), calm.matches ? 0 : 240);
    }; for (const s of m.best.slice(0, 5)) { const c = COVERS[TRACKS[s.id].cover]; load(c.hd || c.src); } if (S.stage) { ACT.stage(); return void setTimeout(go2, 760); } go2();
  }
  function close() {
    if (!on.m) return; on.m = null; S.guest = null; on.bar?.cancel(); on.bar = null; const app = $('.app'), end = () => { if (on.m) return; box.hidden = true; box.replaceChildren(); };
    app.classList.remove('recap-on'); curtain.lift(PARTS, 'recapping');
    const a = move(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }); a ? a.finished.catch(() => {}).finally(() => { end(); a.cancel(); }) : end(); render();
  }
  let held = 0;
  box.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button')) return; held = performance.now(); on.bar?.pause(); });
  box.addEventListener('pointerup', e => { if (!held) return; const long = performance.now() - held > 320; held = 0; if (long) return void on.bar?.play(); step(e.clientX < innerWidth * .32 ? -1 : 1); });
  box.addEventListener('pointercancel', () => { held = 0; on.bar?.play(); });
  addEventListener('keydown', e => { if (!on.m || document.querySelector('dialog[open]') || !['Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key) || e.shiftKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) e.key === 'Escape' ? close() : step(e.key === 'ArrowLeft' ? -1 : 1); }, true);
  document.addEventListener('visibilitychange', () => { if (on.bar) document.hidden ? on.bar.pause() : on.bar.play(); });
  Object.assign(ACT, {
    month: k => open(k), monthoff: close, monthshare: () => ACT.picture('month-' + on.m.k), monthplay: () => { const id = 'month-' + on.m.k; close(); ACT.playlist(id); },
  });
  return { open, close, read, get on() { return !!on.m; }, called, months, span: m => span(m.sum), hour, fresh() { const d = new Date(), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), k = d.getDate() > last - 2 ? dayOf(d).slice(0, 7) : d.getDate() < 8 ? dayOf(new Date(d.getFullYear(), d.getMonth(), 0)).slice(0, 7) : null; if (!k || store.get('month-seen') === k || !journal().days || !Object.keys(journal().days).some(x => x.startsWith(k))) return null; const m = read(k); return enough(m) ? m : null; } };
})();
const monthRow = () => { const l = MONTH.months(); return l.length ? `<div class="hd mhd"><h2>Your months</h2></div><ul class="months">${l.map(m => `<li><button data-act="month:${m.k}" data-k="mo-${m.k}"><span class="mfan">${m.best.slice(0, 4).map((s, i) => `<span style="--i:${i}">${cov(TRACKS[s.id].cover)}</span>`).join('')}</span><b>${esc(m.name)}</b><span class="sub">${MONTH.span(m)}, ${many(m.kinds, 'song')}</span></button></li>`).join('')}</ul>` : ''; };
const monthNote = () => { const m = MONTH.fresh(); return m ? `<button class="mnote" data-act="month:${m.k}" data-k="month-note"><span class="mfan">${m.best.slice(0, 4).map((s, i) => `<span style="--i:${i}">${cov(TRACKS[s.id].cover)}</span>`).join('')}</span><span><b>Your ${esc(m.name)} is ready</b><span class="sub">${MONTH.span(m)} of music, in one minute</span></span>${ic('play')}</button>` : ''; };
addEventListener('load', () => {
  const later = new Set(['stage', 'sing', 'rest']);
  for (const id of ['stage', 'sing', 'panel', 'eq', 'settings', 'open', 'go', 'back', 'fwd', 'focus-search', 'sounds', 'rest', 'mini', 'crate', 'month']) {
    const was = ACT[id]; if (!was) continue;
    ACT[id] = (...a) => { const up = CRATE.on && id !== 'crate' ? CRATE : MONTH.on && id !== 'month' ? MONTH : null; if (!up) return was(...a); up.close(); if (calm.matches || !later.has(id)) return was(...a); setTimeout(() => was(...a), 480); };
  }
});
