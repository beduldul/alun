const { event: { listen, emitTo }, window: W } = window.__TAURI__, win = W.getCurrentWindow(), name = win.label, card = document.getElementById('card'), root = document.documentElement;
const act = a => emitTo('main', 'float-do', { act: a }), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), svg = d => `<svg viewBox="0 0 24 24">${d}</svg>`;
root.classList.add(name);
addEventListener('storage', e => { if (e.key === 'alun-font') wear(JSON.parse(e.newValue)); });
const stillness = () => { let o = null; try { o = JSON.parse(localStorage.getItem('alun-set')).still; } catch {} root.classList.toggle('calm', o ?? (/Mac/.test(navigator.userAgent) && matchMedia('(prefers-reduced-motion:reduce)').matches)); };
stillness(); addEventListener('storage', stillness); document.addEventListener('contextmenu', e => e.preventDefault());
const enter = () => { card.classList.remove('open'); void card.offsetWidth; card.classList.add('open'); };
const theme = s => { root.dataset.mode = s.mode; for (const v in s.vars) root.style.setProperty('--' + v, s.vars[v]); };
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const calmed = () => root.classList.contains('calm'), small = name === 'mini';
let bolt = 0, loom = null, worn = null, under = null, refused = false;
const room = () => { const w = card.offsetWidth, h = small ? Math.round(w * .625) : innerHeight; return { w, h, top: small ? (card.offsetHeight - h) / 2 : 0 }; };
const trim = () => { if (!loom) return; const { h, top } = room(); loom.trim(-top / h, (card.offsetHeight - top) / h); };
const cleared = l => l.forEach(x => { x.loom?.end(); x.remove(); });
const curtain = () => { const el = document.createElement('i'); el.className = 'cloth veil'; card.prepend(el); return el; }, faded = (l, ms = 500) => l.forEach(x => x.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calmed() ? 1 : ms, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => cleared([x])));
const bare = () => { const was = under; under = null; root.classList.remove('glass'); if (was) setTimeout(was.stop, 120); };
function strip() {
  const mine = ++bolt, old = [...card.querySelectorAll('.cloth')]; loom = worn = null; if (!under) { root.classList.remove('silk'); return faded(old, 400); }
  const el = curtain(); el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calmed() ? 1 : 400, easing: 'ease-out' }).finished.catch(() => {}).then(() => { if (mine !== bolt) return; bare(); root.classList.remove('silk'); cleared([...card.querySelectorAll('.cloth')]); });
}
async function pour(c, start, top, mine) {
  const over = !!under, b = card.getBoundingClientRect(), loom2 = await METAL.pour(start, { over, place: { x: b.x, y: b.y, w: b.width, h: b.height, round: parseFloat(getComputedStyle(card).borderRadius), top, tall: start.h } }); if (mine !== bolt) return loom2.stop();
  const was = under, old = [...card.querySelectorAll('.cloth')]; under = loom2; worn = c; loom = Object.fromEntries(['view', 'wave', 'dye', 'move', 'asleep', 'quiet'].map(k => [k, (...v) => loom2.tell(k, ...v)])); loom.trim = () => {};
  if (!over) old.push(curtain()); root.classList.add('silk', 'glass'); faded(old); if (was) setTimeout(was.stop, 720);
}
async function hang(c) {
  const el = document.createElement('canvas'), { w, h, top } = room(), mine = ++bolt, start = { ...c.view, kind: c.kind, w, h, dots: Math.min(2, devicePixelRatio || 1), full: 2, quiet: calmed(), asleep: document.hidden, tones: c.tones, mark: c.key, pace: c.pace };
  if (small && window.METAL?.able && !refused) { loom = worn = null; await Promise.allSettled(card.getAnimations().map(a => a.finished)); if (mine !== bolt) return; try { return await pour(c, start, top, mine); } catch (e) { console.error(e); if (mine !== bolt) return; refused = true; bare(); } }
  loom = worn = null; el.className = 'cloth'; el.style.cssText = `height:${h}px;top:${top}px;opacity:0`; await warm(el, start); if (mine !== bolt) return;
  const old = [...card.querySelectorAll('.cloth')], flat = () => { if (el.loom !== loom) return; loom = worn = null; cleared([el]); act('flat:' + name); }; worn = c;
  loom = el.loom = weave(el, start, k => {
    if (k === 'plain' || k === 'lost') return setTimeout(flat); if (k !== 'up') return; root.classList.add('silk'); el.style.opacity = '';
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calmed() ? 1 : 500, easing: 'ease-out' }).finished.catch(() => {}).then(() => cleared(old));
  }, false) || null;
  old.length ? old.at(-1).after(el) : card.prepend(el); trim();
}
function pin({ src, way }) {
  const mine = ++bolt, img = new Image(); img.className = 'cloth'; img.alt = ''; img.src = src; img.decode().catch(() => {}).then(() => {
    if (mine !== bolt) return; const old = [...card.querySelectorAll('.cloth')]; old.length ? old.at(-1).after(img) : card.prepend(img); root.classList.add('silk');
    img.animate([{ opacity: 0, transform: `translate3d(${way * 6}%,0,0) scale(1.12)` }, { opacity: 1, transform: 'none' }], { duration: old.length && !calmed() ? 700 : 1, easing: EASE }).finished.catch(() => {}).then(() => { cleared(old); if (mine === bolt) bare(); });
  });
}
listen('float-cloth', ({ payload: c }) => {
  if (c.src) { bolt++; loom = worn = null; return pin(c); } if (!c.kind) return strip();
  if (!loom || worn.kind !== c.kind) return hang(c); if (worn.key === c.key) return; const next = worn.song !== c.song && !calmed(); worn = c; const { lift, ...rest } = c.view; loom.view(rest);
  if (next) loom.wave(c.tones, lift, c.way, performance.timeOrigin + performance.now() + 20, LOOM.dur, Math.random() * 40, c.key); else loom.dye(c.tones, lift, c.key);
});
listen('float-state', ({ payload: n }) => loom?.view({ pace: n.playing ? 1 : .35 }));
document.addEventListener('visibilitychange', () => loom?.asleep(document.hidden)); addEventListener('storage', () => loom?.quiet(calmed())); new ResizeObserver(trim).observe(card);
card.addEventListener('pointermove', e => { if (!loom || calmed()) return; const b = card.getBoundingClientRect(); loom.move(e.clientX - b.left, e.clientY - b.top - room().top); }, { passive: true });

if (name === 'launcher') {
  let items = [], sel = 0, said = '';
  card.innerHTML = '<input id="q" type="search" placeholder="Play anything" aria-label="Quick search" autocomplete="off" spellcheck="false"><ul id="ll"><li class="slide" aria-hidden="true"></li></ul>';
  const q = document.getElementById('q'), ll = document.getElementById('ll'), slide = ll.firstChild;
  const mark = jump => { if (jump) slide.style.transition = 'none'; slide.style.clipPath = `inset(${sel * 58}px 0 ${Math.max(0, items.length - 1 - sel) * 58}px round 13px)`; slide.style.opacity = items.length ? 1 : 0; if (jump) { void slide.offsetWidth; slide.style.transition = ''; } };
  const leave = () => { act('gone'); loom?.asleep(true); win.hide(); }, run = i => { if (!items[i]) return; act(items[i].act); leave(); };
  listen('float-state', e => theme(e.payload));
  listen('float-list', ({ payload: l }) => { if (l.q !== q.value) return; ll.classList.toggle('wait', l.wait); if (l.wait) { items = []; said = l.q; slide.style.opacity = 0; return; } const had = new Map([...ll.querySelectorAll('li[data-a]')].map(li => [li.dataset.a, li])), keep = l.q === said; said = l.q; items = l.items; if (!keep) sel = 0; sel = Math.max(0, Math.min(sel, items.length - 1));
    ll.replaceChildren(slide, ...items.map((x, i) => { const old = had.get(x.act); if (old) { old.firstChild.classList.remove('come'); return old; } const li = document.createElement('li'); li.dataset.a = x.act; li.innerHTML = `<button tabindex="-1" class="come" style="animation-delay:${i * 22}ms"><img class="cov" src="${esc(x.src)}" alt=""><span class="nm">${esc(x.n)}</span><span class="sub">${esc(x.sub)}</span></button>`; return li; }));
    const key = items.map(x => x.act).join(); if (key !== slide.key) { slide.key = key; slide.replaceChildren(...[...ll.querySelectorAll('li[data-a]>button')].map(b => { const c = b.cloneNode(true); c.firstChild.decoding = 'sync'; return c; })); }
    if (!items.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = l.none; ll.append(li); } mark(!keep); });
  q.addEventListener('input', () => act('find:' + q.value));
  ll.addEventListener('click', e => { const li = e.target.closest('li[data-a]'); if (li) run([...ll.querySelectorAll('li[data-a]')].indexOf(li)); });
  ll.addEventListener('pointermove', e => { const li = e.target.closest('li[data-a]'), i = li ? [...ll.querySelectorAll('li[data-a]')].indexOf(li) : -1; if (i >= 0 && i !== sel) { sel = i; mark(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); leave(); } else if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const n = items.length || 1; sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; mark(); } else if (e.key === 'Enter') { e.preventDefault(); run(sel); } });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#card')) leave(); });
  const open = () => { q.value = ''; said = ''; sel = 0; act('hello:launcher'); loom?.asleep(false); q.focus(); enter(); };
  listen('float-open', open); win.onFocusChanged(({ payload: on }) => on ? q.focus() : leave()); open();
} else {
  let s = null, bar = null;
  card.dataset.tauriDragRegion = '';
  card.innerHTML = `<div class="art"></div><div class="txt"></div><button data-act="prev" aria-label="Previous">${svg('<path d="M7 6v12M18 6.500v11L9.500 12z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>')}</button><button class="go" data-act="toggle"></button><button data-act="next" aria-label="Next">${svg('<path d="M17 6v12M6 6.500v11l8.500-5.500z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>')}</button><button class="x" data-act="mini" aria-label="Close mini player">${svg('<path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>')}</button><div class="time"><i></i></div>`;
  const $ = q => card.querySelector(q);
  listen('float-state', ({ payload: n }) => { const was = s; s = n; theme(n); const w = n.way || 1;
    if (was?.id !== n.id || was.artist !== n.artist) {
      const img = new Image(); img.src = n.src; img.alt = ''; const old = [...$('.art').children], gone = [...$('.txt').children], calm = root.classList.contains('calm'), t = document.createElement('div'); $('.art').append(img); t.innerHTML = `<span class="nm">${esc(n.title)}</span><span class="sub">${esc(n.artist)}</span>`; $('.txt').append(t);
      if (was) { const o = { duration: calm ? 1 : 520, easing: EASE, fill: 'both' }, away = (l, frames, d) => l.forEach(n => { if (n.gone) return; n.gone = true; n.animate(frames, { ...o, ...(!calm && { duration: d }) }).finished.catch(() => {}).then(() => n.remove()); });
        img.animate([{ transform: `translateX(${w * 100}%)` }, { transform: 'none' }], o); away(old, [{ transform: 'none' }, { transform: `translateX(${-w * 60}%)` }], 520);
        t.animate([{ opacity: 0, transform: `translateX(${w * 26}px)` }, { opacity: 1, transform: 'none' }], o); away(gone, [{ opacity: 1 }, { opacity: 0, transform: `translateX(${-w * 26}px)` }], 260); }
    }
    if (was?.playing !== n.playing) { const b = $('.go'); b.innerHTML = svg(n.playing ? '<rect x="6.500" y="5.500" width="4" height="13" rx="1.300"/><rect x="13.500" y="5.500" width="4" height="13" rx="1.300"/>' : '<path d="M8.500 5.800v12.400c0 .8.900 1.300 1.600.800l9-6.200c.600-.400.600-1.200 0-1.600l-9-6.200c-.700-.500-1.600 0-1.600.800z"/>'); b.setAttribute('aria-label', n.playing ? 'Pause' : 'Play'); }
    bar?.cancel(); const pos = n.pos + (n.playing ? (Date.now() - n.at) / 1000 : 0); bar = $('.time i').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: n.sec * 1000, fill: 'both' }); bar.currentTime = Math.min(pos, n.sec) * 1000; if (!n.playing) bar.pause();
  });
  card.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
  card.addEventListener('dblclick', e => { if (!e.target.closest('button')) act('raise'); });
  let t; win.onMoved(({ payload: p }) => { clearTimeout(t); t = setTimeout(() => act(`mini-at:${p.x},${p.y}`), 400); });
  act('hello:mini'); enter();
}
