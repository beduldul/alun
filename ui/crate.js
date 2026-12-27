const curtain = {
  down: new Set(), turn: new Map(),
  each(parts, fn) { parts.map(q => $(q)).filter(Boolean).forEach((el, i) => { const go = () => curtain.turn.get(el) === go && fn(el, i); curtain.turn.set(el, go); i && !calm.matches ? setTimeout(go, i * 17) : go(); }); },
  draw(parts, cls) { if (calm.matches) $('.app').classList.add(cls); curtain.each(parts, el => { el.inert = true; curtain.down.add(el); move(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'forwards' }); }); },
  lift(parts, cls) { $('.app').classList.remove(cls); curtain.each(parts, (el, i) => { const held = el.getAnimations().filter(a => a.effect.getTiming().fill === 'forwards'); move(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 + i * 26, delay: 60, easing: 'cubic-bezier(.3,0,.3,1)', fill: 'backwards' }); held.forEach(a => a.cancel()); el.inert = el.matches('.top,.side,.main') ? !!S.stage : el.matches('.panel') && !paneOn(); curtain.down.delete(el); }); },
};
const snug = root => root.querySelectorAll('h1').forEach(h => { h.style.fontSize = ''; h.style.overflowWrap = 'normal'; const k = h.clientWidth / h.scrollWidth; h.style.overflowWrap = ''; if (k < 1) h.style.fontSize = `${parseFloat(getComputedStyle(h).fontSize) * Math.max(.34, k * .985)}px`; });
addEventListener('resize', () => document.querySelectorAll('.rnow,.crcard').forEach(snug));
Object.assign(I, { crate: '<path class="l" d="M4 9.500h16V19H4zM6 9.500V7h12v2.500M8 7V4.800h8V7"/>' });
const CRATE = (() => {
  const box = $('.crate'), PARTS = ['.top', '.side', '.main', '.panel', '.minip'], BACK = 12, FRONT = 2, POOL = BACK + FRONT + 1;
  let ids = [], on = false, pos = 0, aim = 0, speed = 0, pull = 0, picked = false, raf = 0, last = 0, size = 400, W = 0, H = 0, pool = [], grab = null, named = -1, wearT = 0, markT = 0, wheelT = 0, wheeling = 0, since = 0;
  const albums = () => { const all = SIDE.filter(id => LISTS[id]?.kind === 'Album'); return all.length > 4 ? all : [...all, ...SIDE.filter(id => LISTS[id]?.kind === 'Playlist' && LISTS[id].cover)]; };
  const at = i => LISTS[ids[i]], front = () => clamp(Math.round(pos), 0, ids.length - 1), mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t), unit = v => clamp(v, 0, 1);
  const measure = () => { W = innerWidth; H = innerHeight; size = Math.round(Math.max(150, Math.min(H * .46, (H * .475 - 157) / .64, W * .36, 520))); box.style.setProperty('--sz', size + 'px'); };
  function pose(u, lift) {
    const back = Math.max(0, u), k = size / 414, fall = unit(-u) ** 1.5, away = Math.abs(u) > .5 ? lift : 0, mine = Math.abs(u) < .5 ? lift : 0;
    const x = -mine * Math.min(W * .19, size * .62), y = (-41 * back + 1.3 * back * back - 6 * soft(unit(back)) + fall * 46 - mine * 34 + away * 90) * k, z = (-back * 46 + fall * 70 + mine * 70 - away * 120) * k, turn = mix(6 + 5 * soft(unit(back)), 82, fall) * (1 - mine);
    return [`translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateX(${turn.toFixed(3)}deg)`, unit(BACK - .6 - back) * unit((1.02 + u) * 2.2) * (1 - away), 1 - Math.min(.86, back * .078)];
  }
  function draw() {
    const base = Math.floor(pos), lift = soft(pull);
    for (let k = 0; k < POOL; k++) {
      const i = base - FRONT + 1 + k, el = pool[((i % POOL) + POOL) % POOL]; if (i < 0 || i >= ids.length) { if (el.i !== -1) { el.i = -1; el.style.visibility = 'hidden'; } continue; }
      if (el.i !== i) { el.i = i; el.style.visibility = ''; const c = COVERS[at(i).cover]; el.img.src = c.src; el.dataset.i = i; el.style.zIndex = 1000 - i; el.setAttribute('aria-label', `${at(i).name} by ${at(i).by}`); }
      const u = i - pos, [turn, seen, light] = pose(u, lift); el.style.transform = turn; el.style.opacity = seen.toFixed(3); el.img.style.opacity = light.toFixed(3);
    }
    const n = front(); if (n !== named) { named = n; caption(); }
  }
  function caption() {
    const p = at(named), old = box.querySelector('.crname'), el = document.createElement('p'); if (!p) return; el.className = 'crname'; el.innerHTML = `<b>${esc(p.name)}</b><span>${esc(p.by)}</span>`; const wait = Math.max(60, since + 460 - performance.now()), dim = old && getComputedStyle(old).opacity; old?.after(el); if (!old) box.append(el);
    if (old) { old.className = 'crwas'; old.getAnimations().forEach(x => x.cancel()); const a = move(old, [{ opacity: dim }, { opacity: 0 }], { duration: 160, fill: 'both' }); a ? a.finished.catch(() => {}).finally(() => old.remove()) : old.remove(); } move(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: wait, easing: 'ease-out', fill: 'backwards' }); box.querySelectorAll('.crwas').forEach((x, i, l) => i < l.length - 1 && x.remove());
    clearTimeout(wearT); wearT = setTimeout(() => { if (!on || !at(named)) return; const c = COVERS[at(named).cover], el2 = pool.find(x => x.i === named); if (c.hd && el2) { const big = c.hd; load(big).then(() => { if (el2.i === named || at(el2.i)?.cover === p.cover) el2.img.src = big; }); } wearIt(); }, 420);
  }
  const wearIt = () => { const c = at(named)?.cover; if (!on || !c || S.guest === c || waves.length) return void (on && waves.length && (wearT = setTimeout(wearIt, 300))); prep(COVERS[c]).then(() => { if (on && at(named)?.cover === c && S.guest !== c) { S.guest = c; way = aim >= pos ? 1 : -1; render(); } }); };
  function turn(t) {
    raf = 0; if (!on) return; const dt = Math.min(40, t - last || 8) / 1000; last = t; const top = ids.length - 1;
    if (calm.matches) { pos = aim = Math.round(clamp(aim, 0, top)); pull = picked ? 1 : 0; speed = 0; draw(); return; }
    if (!grab && !wheeling) { const k = 92, c = 17; for (let left = dt; left > 0; left -= .004) { const h = Math.min(.004, left); speed += ((aim - pos) * k - speed * c) * h; pos += speed * h; } }
    pull += ((picked ? 1 : 0) - pull) * (1 - Math.exp(-dt * 7.5)); if (Math.abs((picked ? 1 : 0) - pull) < .0006) pull = picked ? 1 : 0;
    draw(); if (grab || wheeling || Math.abs(aim - pos) > .0008 || Math.abs(speed) > .002 || pull !== (picked ? 1 : 0)) wakeUp(); else { pos = aim; speed = 0; draw(); }
  }
  const wakeUp = () => { if (!raf && on) { raf = requestAnimationFrame(turn); } }, start = () => { if (!raf) last = 0; wakeUp(); };
  const to = i => { putBack(); aim = clamp(Math.round(i), 0, ids.length - 1); start(); };
  const mark = () => box.classList.toggle('mine', on && S.ctx === ids[front()]);
  function pick() {
    const i = front(), el = pool.find(x => x.i === i), p = at(i); if (picked || !el || !p) return; aim = pos = i; picked = true; el.classList.add('rec', 'up'); const disc = document.createElement('i'); disc.className = 'disc'; disc.innerHTML = '<b></b>'; el.prepend(disc);
    move(disc, [{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,0,0)', offset: .28, easing: 'cubic-bezier(.2,.75,.2,1)' }, { transform: 'translate3d(38%,0,0)' }], { duration: 1500, fill: 'backwards' });
    const card = document.createElement('div'); card.className = 'crcard'; card.innerHTML = `<h1>${esc(p.name)}</h1><p>${[p.by, p.date?.slice(0, 4)].filter(Boolean).map(esc).join(', ')}</p><div class="acts"><button class="main-play" data-act="cratego"><span>${ic('play')}Play</span><span>${ic('pause')}Pause</span></button><button class="rbtn" data-act="cratein">Open</button></div>`; box.append(card); snug(card);
    [...card.children].forEach((x, n) => move(x, [{ opacity: 0, transform: 'translate3d(0,14px,0)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 260 + n * 90, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' })); box.classList.add('picked'); mark(); clearInterval(markT); markT = setInterval(mark, 400); card.querySelector('.main-play').focus({ preventScroll: true }); start();
  }
  function putBack() {
    if (!picked) return; picked = false; clearInterval(markT); box.classList.remove('picked'); const card = box.querySelector('.crcard:not(.bye)'), el = box.querySelector('.sl.up'); if (card) { card.classList.add('bye'); const a = move(card, [{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }); a ? a.finished.catch(() => {}).finally(() => card.remove()) : card.remove(); }
    if (el) { el.classList.remove('up'); const d = el.querySelector('.disc'), a = d && move(d, [{ transform: 'translate3d(38%,0,0)' }, { transform: 'translate3d(0,0,0)' }], { duration: 340, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }), end = () => { d?.remove(); el.classList.remove('rec'); }; a ? a.finished.catch(() => {}).finally(end) : end(); } start();
  }
  function open() {
    if (on) return; ids = albums(); if (ids.length < 2) return toast('Save a few albums first, and they line up here');
    const go2 = () => {
      if (on || S.stage) return; on = true; since = performance.now(); measure(); box.hidden = false; box.innerHTML = `<header data-tauri-drag-region>${btn('crateoff', 'close', 'Close', { k: 'crate-x' })}</header><div class="bin" role="group" aria-label="Your albums"></div>`; const bin = box.querySelector('.bin');
      pool = Array.from({ length: POOL }, () => { const el = document.createElement('button'); el.className = 'sl'; el.tabIndex = -1; el.innerHTML = '<span><img alt="" draggable="false" decoding="async"></span>'; el.img = el.querySelector('img'); el.i = -1; el.style.visibility = 'hidden'; bin.append(el); return el; });
      const now = ids.indexOf(S.ctx); named = -1; picked = false; pull = 0; speed = 0; aim = Math.max(0, now); pos = calm.matches ? aim : aim + Math.min(3.2, ids.length - 1 - aim); curtain.draw(PARTS, 'crating'); draw(); move(bin, [{ opacity: 0, transform: 'translate3d(0,60px,0)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 160, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' }); start();
    }; if (S.stage) { ACT.stage(); return void setTimeout(go2, 760); } go2();
  }
  function close(then) {
    if (!on) return then?.(); on = false; clearTimeout(wearT); clearInterval(markT); cancelAnimationFrame(raf); raf = 0; S.guest = null; curtain.lift(PARTS, 'crating'); const a = move(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }), end = () => { if (on) return; box.hidden = true; box.classList.remove('picked', 'mine'); box.replaceChildren(); pool = []; }; a ? a.finished.catch(() => {}).finally(() => { end(); a.cancel(); }) : end(); then ? then() : render();
  }
  box.addEventListener('wheel', e => { if (!on) return; e.preventDefault(); if (picked) putBack(); const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : -e.deltaX) * (e.deltaMode ? 32 : 1), rough = Math.abs(d) >= 90 && !(d % 1); if (rough) return to((Math.abs(aim - pos) < 2.5 ? aim : Math.round(pos)) + Math.sign(d)); wheeling = 1; clearTimeout(wheelT); pos = clamp(pos + d / 130, -.35, ids.length - .65); speed = 0; aim = clamp(Math.round(pos), 0, ids.length - 1); wheelT = setTimeout(() => { wheeling = 0; start(); }, 90); start(); }, { passive: false });
  box.addEventListener('pointerdown', e => { if (!on || e.button || e.target.closest('.crcard,header')) return; grab = { y: e.clientY, x: e.clientX, from: pos, t: performance.now(), went: false, at: e.target.closest('.sl')?.i ?? null, last: [e.clientY, performance.now()], v: 0 }; });
  addEventListener('pointermove', e => { if (!grab) return; const d = (e.clientY - grab.y) - (e.clientX - grab.x) * .6; if (!grab.went && Math.abs(d) < 6) return; if (!grab.went && picked) putBack(); grab.went = true; const t = performance.now(), before = pos; pos = clamp(grab.from + d / 90, -.35, ids.length - .65); grab.v = mix(grab.v, (pos - before) / Math.max(.004, (t - grab.last[1]) / 1000), .4); grab.last = [e.clientY, t]; start(); });
  const drop2 = e => { if (!grab) return; const g = grab; grab = null; if (g.went) { speed = clamp(g.v, -30, 30); aim = clamp(Math.round(pos + speed * .16), 0, ids.length - 1); return start(); } if (e.type === 'pointercancel') return; if (picked) { if (g.at !== front()) putBack(); return; } if (g.at == null) return; g.at === front() && Math.abs(pos - aim) < .4 ? pick() : to(g.at); };
  addEventListener('pointerup', drop2); addEventListener('pointercancel', drop2); addEventListener('blur', () => { grab = null; start(); });
  addEventListener('keydown', e => {
    if (!on || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return; const k = e.key; if (!['Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Home', 'End'].includes(k)) return; if (k === 'Enter' && e.target.closest?.('.crate [data-act],.player')) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (k === 'Escape') return picked ? putBack() : close(); if (k === 'Enter') return picked ? 0 : pick(); to(k === 'Home' ? 0 : k === 'End' ? 1e9 : aim + (/Right|Up/.test(k) ? 1 : -1));
  }, true);
  addEventListener('resize', () => { if (on) { measure(); draw(); } });
  Object.assign(ACT, { crate: open, crateoff: () => close(), cratego: () => { const id = ids[front()]; S.ctx === id && !idle() ? ACT.toggle() : ACT.playlist(id); setTimeout(mark, 60); }, cratein: () => { const id = ids[front()]; close(() => ACT.open(id)); } });
  return { open, close, get on() { return on; }, get at() { return [pos, aim, pull]; } };
})();
