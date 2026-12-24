// Alun: gabungan Tide dan Daylight. Satu susunan, dua suasana, warna dari lagu.

/* ---------- siang atau malam ---------- */
const isDay = () => S.mode === 'day' || (S.mode === 'auto' && (COVERS[TRACKS[S.now].cover].l ?? .5) > .6);

function palette(c, day) {
  const mud = !day && c.h > 55 && c.h < 125, k = c.c * (mud ? .42 : 1); // kuning yang digelapkan jadi keruh, jadi dikalemkan
  const o = (l, ch, h) => `oklch(${l} ${ch.toFixed(4)} ${h})`;
  return day ? {
    field: o(.925, Math.min(.05, k * .5), c.h), glow: o(.885, Math.min(.075, k * .75), c.h2), sea1: o(.87, Math.min(.075, k * .72), c.h), sea2: o(.83, Math.min(.09, k * .85), c.h),
    ink: o(.21, Math.min(.035, k * .4), c.h), soft: o(.43, Math.min(.05, k * .5), c.h), acc: o(.46, Math.min(.15, k * 1.3 + .02), c.h), tone: o(.86, .11, c.h2),
  } : {
    field: o(.27, Math.min(.085, k * .8), c.h), glow: o(.345, Math.min(.1, k * .95), c.h2), sea1: o(.315, Math.min(.1, k * .92), c.h), sea2: o(.36, Math.min(.115, k * 1.05), c.h),
    ink: o(.975, .008, c.h), soft: o(.82, Math.min(.035, k * .4), c.h), acc: o(.87, Math.min(.12, k + .03), c.h2), tone: o(.86, .11, c.h2),
  };
}
const hill = (w, y, a, b) => `M0 ${y}q${w / 4} ${-a} ${w / 2} 0t${w / 2} 0V${b}H0z`;
let pics = [];
function tint(c) {
  const day = isDay(), root = document.documentElement, p = palette(c, day); root.dataset.mode = day ? 'day' : 'night';
  for (const n in p) if (root.style.getPropertyValue('--' + n) !== p[n]) root.style.setProperty('--' + n, p[n]);
  // Ombak jadi gambar siap pakai: sekali digambar, sesudahnya GPU tinggal menggeser
  const pic = (n, w, h, body) => { const u = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`, v = `url("${u}")`; if (root.style.getPropertyValue(n) !== v) { root.style.setProperty(n, v); pics.push(load(u)); } };
  pic('--w1', 800, 90, `<path d="${hill(800, 45, 30, 90)}" fill="${p.sea1}"/>`);
  pic('--w2', 1200, 90, `<path d="${hill(1200, 45, 44, 90)}" fill="${p.sea2}"/>`);
  pic('--wseek', 24, 12, `<path d="M-12 6q6-7 12 0t12 0 12 0 12 0" fill="none" stroke="${p.acc}" stroke-width="3"/>`);
}

/* ---------- transisi ---------- */
let shifting = false, vt = null, scratch = null, rising = false;
const waiting = [], onCover = [];
const still = () => calm.matches || document.hidden;

// Pindah halaman: potret lama memudar ke yang baru, cover ikut terbang
function shift(fn) {
  if (rising) return void onCover.push(fn);
  if (!document.startViewTransition || still()) return fn();
  waiting.push(fn); if (!vt) return sail();
  document.getAnimations().forEach(a => { if (a.effect?.pseudoElement?.startsWith('::view-transition')) a.updatePlaybackRate(4); }); // percepat yang lama, jangan diputus
}
function sail() {
  const jobs = waiting.splice(0); shifting = true;
  vt = document.startViewTransition(() => { jobs.forEach(f => f()); shifting = false; });
  vt.ready.catch(() => {}); vt.finished.catch(() => {}).finally(() => { shifting = false; vt = null; if (waiting.length) sail(); else render(); });
}

// Ganti lagu: ombak menutup seluruh layar, tema diganti di bawah air, lalu ombaknya lewat ke atas.
// Hanya satu elemen yang digeser, jadi tidak ada potret halaman dan tidak ada yang bisa berkedip.
function wave(p) {
  const el = document.createElement('div'), n = Math.ceil(innerWidth / 900) + 1; el.className = 'surge'; el.setAttribute('aria-hidden', 'true');
  const row = (cls, d, color, foam) => `<div class="${cls}">${Array.from({ length: n }, (_, i) => `<svg style="left:${i * 900}px" viewBox="0 0 900 130"><path d="${d}V130H0z" fill="${color}"/>${foam ? `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="3"/>` : ''}</svg>`).join('')}</div>`;
  const a = 'M0 62q112-88 225 0t225 0 225 0 225 0', b = 'M0 84q225-104 450 0t450 0';
  el.innerHTML = `<div class="head">${row('r1', a, p.sea1)}${row('r2', b, p.sea2, true)}</div><div class="deep" style="background:${p.sea2}"></div><div class="tail">${row('r2', b, p.sea2, true)}${row('r1', a, p.sea1)}</div>${Array.from({ length: 9 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${6 + Math.random() * 12 | 0}px;background:${p.sea1}"></i>`).join('')}`;
  return el;
}
// Browser bisa berhenti menggambar jendela yang tertutup, jadi tiap tahap punya batas waktu. Ombak tidak boleh tersangkut.
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]).catch(() => {});
async function surge() {
  if (still()) { shade = theme(); return paintAll(); }
  rising = true;
  await prep(nowCover());
  const el = wave(palette(nowCover(), isDay())), H = innerHeight + 140; document.body.append(el);
  el.querySelectorAll('.r1').forEach(x => x.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(-450px,0,0)' }], { duration: 1500, fill: 'both' }));
  el.querySelectorAll('.r2').forEach(x => x.animate([{ transform: 'translate3d(-700px,0,0)' }, { transform: 'translate3d(0,0,0)' }], { duration: 1700, fill: 'both', easing: 'ease-out' }));
  el.querySelectorAll('i').forEach(x => { const up = 50 + Math.random() * 90; x.animate([{ transform: 'translate3d(0,30px,0)' }, { transform: `translate3d(${(Math.random() * 60 - 30).toFixed()}px,${-up}px,0)`, easing: 'ease-in' }, { transform: `translate3d(${(Math.random() * 90 - 45).toFixed()}px,40px,0)` }], { duration: 520 + Math.random() * 260, delay: Math.random() * 160, easing: 'ease-out', fill: 'both' }); });
  await within(el.animate([{ transform: `translate3d(0,${H}px,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: 620, easing: 'cubic-bezier(.4,.05,.35,1)', fill: 'both' }).finished, 800);
  try {
    await prep(nowCover()); shade = theme(); rising = false; onCover.splice(0).forEach(f => f()); paintAll();
    const imgs = [...document.querySelectorAll('.lead img,.hero img,.now img,.up img,.np img')].map(i => i.decode().catch(() => {}));
    await within(Promise.all([...pics.splice(0), ...imgs]), 400);
    await within(new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), 120);
  } finally { rising = false; }
  await within(el.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(0,${-H}px,0)` }], { duration: 760, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' }).finished, 950);
  el.remove();
}
// Cover yang diklik terbang ke tempatnya di halaman berikutnya
function dive(el, fn) {
  const from = el?.querySelector?.('.cov'); if (!from) return fn();
  from.style.viewTransitionName = 'hero';
  shift(() => { from.style.viewTransitionName = ''; fn(); const to = $('.hero .cov'); if (to) { to.style.viewTransitionName = 'hero'; setTimeout(() => { to.style.viewTransitionName = ''; }, 900); } });
}

/* ---------- halaman ---------- */
function alunHome() {
  const t = TRACKS[S.now], [a, b, c] = HOME.rows.map(r => r[2]);
  return `<section class="lead"><div class="words">${big(t.title)}<p class="by">${esc(t.artist)}</p>
      <div class="acts"><button class="main-play" data-act="toggle" data-k="lead-play">${ic(S.playing ? 'pause' : 'play')}${S.playing ? 'Pause' : 'Play'}</button>${btn('sing', 'lyrics', 'Lyrics', { k: 'lead-sing' })}${btn(`like:${S.now}`, 'heart', S.liked.has(S.now) ? 'Remove from Liked songs' : 'Add to Liked songs', { on: S.liked.has(S.now), k: 'lead-like' })}</div></div>
      <button class="big-rec" data-act="stage" data-k="lead-rec" aria-label="Open full view">${rec(t.cover, S.playing)}</button></section>
  <button class="peek" data-act="sing" data-k="peek" aria-label="Open lyrics"></button>
  <ul class="quick">${HOME.quick.map(id => `<li><button data-act="open:${id}" data-k="q-${id}">${cov(LISTS[id].cover)}<span class="nm">${esc(LISTS[id].name)}</span></button></li>`).join('')}</ul>
  <section><h2>Recently played</h2><ul class="recent">${a.map(card).join('')}</ul></section>
  ${b.length ? `<section><h2>Artists you play most</h2><ul class="names">${b.map(id => `<li><button data-act="open:${id}" data-k="c-${id}" data-ghost="${id}">${esc(LISTS[id].name)}</button></li>`).join('')}</ul></section>` : ''}
  ${c.length ? `<section><h2>Saved albums</h2><ul class="row sleeves">${c.map(id => `<li class="card"><button class="open" data-act="open:${id}" data-k="c-${id}"><span class="rec"><i class="disc"><b></b></i>${cov(LISTS[id].cover, 'big')}</span><span class="nm">${esc(LISTS[id].name)}</span><span class="sub">${esc(LISTS[id].by)}</span></button></li>`).join('')}</ul></section>` : ''}`;
}

function alunStage() {
  const t = TRACKS[S.now], [a, f] = parts(t.title);
  return `<div class="tools">${S.sing ? `${btn('lsize', 'size', 'Text size')}<span class="nudge" title="Lyrics timing">${btn('loff:-0.25', 'minus', 'Lyrics earlier', { k: 'lo-' })}<span>${S.loff ? `${S.loff > 0 ? '+' : ''}${S.loff.toFixed(2)}s` : 'Timing'}</span>${btn('loff:0.25', 'plus', 'Lyrics later', { k: 'lo+' })}</span>` : ''}${btn('sing', 'lyrics', 'Lyrics', { on: S.sing, k: 'stage-sing' })}${btn('stage', 'close', 'Close', { k: 'stage-x' })}</div>
  <div class="now">${rec(t.cover, S.playing)}<div class="words">${S.sing ? `<h1 class="plain">${esc(a)}</h1>${f ? `<p class="feat">${esc(f)}</p>` : ''}` : big(t.title)}<p class="by">${esc(t.artist)}</p></div></div>`;
}

function alunAfter() {
  $('.app').classList.toggle('sing', !!S.sing);
  $('#mode').innerHTML = ic(S.mode === 'auto' ? 'auto' : S.mode === 'day' ? 'sun' : 'moon');
  const l = { auto: 'Colours follow the cover', day: 'Always day', night: 'Always night' }[S.mode]; $('#mode').title = l; $('#mode').setAttribute('aria-label', l);
  level(); loadLyrics(); syncLyrics(); peek(); underline();
}

/* ---------- air naik dan matahari atau bulan melintas sepanjang lagu ---------- */
const pieces = () => document.querySelectorAll('.lv i').forEach((el, i) => { const n = Math.ceil(innerWidth / (i ? 1200 : 800)) + 1; if (el.children.length !== n) el.innerHTML = Array.from({ length: n }, (_, j) => `<s style="--n:${j}"></s>`).join(''); });
pieces(); addEventListener('resize', pieces);
// Satu animasi sepanjang lagu yang dijalankan GPU, jadi geraknya menyambung dan bukan loncatan tiap setengah detik
let sky = null;
function level(leap) {
  const sec = TRACKS[S.now].sec, key = [S.now, sec, innerWidth, innerHeight].join(), els = [$('.lv'), $('.orb')], at = Math.min(S.pos, sec) * 1000;
  if (sky?.key !== key) {
    sky?.runs.forEach(a => a.cancel());
    const o = { duration: sec * 1000, fill: 'both', easing: 'linear' }, arc = Array.from({ length: 49 }, (_, i) => { const p = i / 48; return { transform: `translate3d(${(innerWidth * (.06 + p * .82)).toFixed(2)}px,${(innerHeight * (.62 - Math.sin(p * Math.PI) * .56)).toFixed(2)}px,0)` }; });
    sky = { key, runs: [els[0].animate([{ transform: 'translate3d(0,-13%,0)' }, { transform: 'translate3d(0,-79%,0)' }], o), els[1].animate(arc, o)] }; sky.runs.forEach(a => { a.pause(); a.currentTime = at; }); leap = false;
  }
  if (leap || Math.abs(sky.runs[0].currentTime - at) > 400) {
    const was = els.map(e => e.getBoundingClientRect()); sky.runs.forEach(a => { a.currentTime = at; }); els.forEach(e => e.glide?.cancel());
    if (!scratch && !calm.matches) els.forEach((e, i) => { const b = e.getBoundingClientRect(); e.glide = e.animate([{ translate: `${was[i].left - b.left}px ${was[i].top - b.top}px` }, { translate: '0px 0px' }], { duration: 900, easing: EASE }); });
  }
  for (const a of sky.runs) if (S.playing && !document.hidden ? a.playState !== 'running' : a.playState === 'running') S.playing && !document.hidden ? a.play() : a.pause();
}
document.addEventListener('visibilitychange', () => level());

/* ---------- aksi baru ---------- */
Object.assign(I, {
  lyrics: '<path class="l" d="M4 6h11M4 11h7M4 16h5"/><path class="l" d="M15.500 18.500V9.500l4.500 1.500"/><circle cx="13.700" cy="18.300" r="2.200"/>',
  sun: '<circle class="l" cx="12" cy="12" r="4"/><path class="l" d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  moon: '<path class="l" d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  auto: '<circle class="l" cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z"/>',
  size: '<path class="l" d="M3 18 7.500 7 12 18M4.500 14.500h6M14 18l3-7.500 3 7.500M15 15.500h4"/>',
  minus: '<path class="l" d="M6 12h12"/>', plus: '<path class="l" d="M6 12h12M12 6v12"/>',
});
Object.assign(ACT, {
  mode: () => { S.mode = { auto: 'day', day: 'night', night: 'auto' }[S.mode]; render(); alunAfter(); toast($('#mode').title); },
  sing: () => shift(() => { if (S.stage) S.sing = !S.sing; else { S.sing = true; S.stage = true; } paintAll(); syncLyrics(true); }),
  lsize: () => { S.lsize = { 1: 1.25, 1.25: .8, .8: 1 }[S.lsize]; $('.lyrics').style.setProperty('--ls', S.lsize); syncLyrics(true); },
  loff: v => { S.loff = Math.max(-5, Math.min(5, S.loff + +v)); render(); syncLyrics(true); },
});
const nudge = d => { S.pos = Math.max(0, Math.min(TRACKS[S.now].sec - 1, S.pos + d)); tick(); syncLyrics(true); clearTimeout(nudge.t); nudge.t = setTimeout(() => out('seek', S.pos), 350); };
function alunKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input') || $('#keys').open) return false;
  const k = e.key.toLowerCase();
  const go = { l: ACT.sing, f: ACT.stage, n: ACT.mode, '?': () => $('#keys').showModal(), arrowleft: () => nudge(-5), arrowright: () => nudge(5) }[k];
  if (!go) return false; e.preventDefault(); go(); return true;
}

/* ---------- sorotan yang mengikuti kursor di daftar ---------- */
document.addEventListener('pointerover', e => {
  const li = e.target.closest('.lib li,.tracks li,.mini li'), ul = li?.parentElement;
  if (ul) { ul.style.setProperty('--hy', li.offsetTop + 'px'); ul.style.setProperty('--hh', li.offsetHeight + 'px'); ul.style.setProperty('--ho', 1); }
  const g = e.target.closest('[data-ghost]'); g ? ghost.show(LISTS[g.dataset.ghost]) : ghost.hide();
});
document.addEventListener('pointerout', e => { const ul = e.target.closest('.lib,.tracks,.mini'); if (ul && !ul.contains(e.relatedTarget)) ul.style.setProperty('--ho', 0); });

// Foto artis melayang di dekat kursor
const ghost = {
  x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0,
  show(p) { if (!p || calm.matches) return; const el = $('.ghost'), im = el.firstElementChild, src = COVERS[p.cover].src; if (im.src !== src) im.src = src; if (!el.classList.contains('on')) { this.x = this.tx; this.y = this.ty; el.classList.add('on'); } this.run(); },
  hide() { $('.ghost').classList.remove('on'); },
  run() { if (this.raf) return; let t0 = performance.now(); const step = t => { const dt = Math.min(.032, (t - t0) / 1000) || .016; t0 = t;
    for (const [p, v, to] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { this[v] += (-190 * (this[p] - this[to]) - 20 * this[v]) * dt; this[p] += this[v] * dt; }
    $('.ghost').style.transform = `translate(${this.x}px,${this.y}px) rotate(${Math.max(-9, Math.min(9, this.vx * .012))}deg)`;
    this.raf = Math.hypot(this.x - this.tx, this.y - this.ty) > .3 || Math.hypot(this.vx, this.vy) > 4 ? requestAnimationFrame(step) : 0; }; this.raf = requestAnimationFrame(step); },
};
document.addEventListener('pointermove', e => { ghost.tx = Math.min(innerWidth - 210, e.clientX + 26); ghost.ty = Math.max(50, Math.min(innerHeight - 210, e.clientY - 92)); if ($('.ghost').classList.contains('on')) ghost.run(); });

/* ---------- putar piringan dengan tangan untuk maju atau mundur ---------- */
document.addEventListener('pointerdown', e => {
  const d = e.target.closest('.stage .disc'); if (!d || e.button) return;
  const b = d.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  scratch = { d, x, y, a: Math.atan2(e.clientY - y, e.clientX - x), turn: 0, was: S.playing }; clock.held = true; S.playing = false; d.classList.add('held'); d.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!scratch) return; const s = scratch, a = Math.atan2(e.clientY - s.y, e.clientX - s.x); let da = a - s.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  s.a = a; s.turn += da; s.d.style.setProperty('--turn', s.turn + 'rad'); S.pos = Math.max(0, Math.min(TRACKS[S.now].sec - 1, S.pos + da / (2 * Math.PI) * 10)); tick(true); $('#seek').value = S.pos;
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { if (!scratch) return; const s = scratch; scratch = null; clock.held = false; s.d.classList.remove('held'); S.playing = s.was; render(); syncLyrics(true); out('seek', S.pos); swallow(); });

/* ---------- di tampilan penuh, kontrol menghilang saat tidak dipakai ---------- */
let idleT; const awake = () => { $('.app').classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (S.stage && S.playing && !$('.player').matches(':hover') && !document.querySelector(':popover-open')) $('.app').classList.add('idle'); }, 3800); };
for (const ev of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(ev, awake, { passive: true });

/* ---------- garis tab meluncur ---------- */
function underline() { const t = $('.tabs'), b = t?.querySelector('[aria-pressed=true]:not(.ib)'); if (!b) return; t.style.setProperty('--ux', b.offsetLeft + 'px'); t.style.setProperty('--uw', b.offsetWidth / 100); }

/* ---------- lagu terbang ke antrean ---------- */
function fly(el, id) {
  const im = el?.closest?.('li')?.querySelector('.cov'), to = (S.panel ? $('.panel .mini') : $('[data-act=panel][data-k=panel-btn]'));
  if (!im || !to || calm.matches) return;
  const a = im.getBoundingClientRect(), b = to.getBoundingClientRect(), c = im.cloneNode(); c.className = 'flying'; c.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(c);
  const x = b.left + 26 - a.left - a.width / 2, y = (S.panel ? Math.min(b.bottom, innerHeight - 170) : b.top + b.height / 2) - a.top - a.height / 2;
  c.animate([{ transform: 'none' }, { transform: `translate(${x * .45}px,${Math.min(0, y) - 70}px) scale(1.25) rotate(-6deg)`, offset: .45, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: `translate(${x}px,${y}px) scale(.45)`, opacity: .2 }], { duration: 620, easing: 'cubic-bezier(.2,.7,.5,1)' }).finished.finally(() => { c.remove(); move($('[data-k=panel-btn] svg'), [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 360 }); });
}

/* ---------- tombol putar memercikkan riak ---------- */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.main-play,.pp'); if (!b || calm.matches) return; const r = b.getBoundingClientRect();
  for (const i of [0, 1]) { const s = document.createElement('i'); s.className = 'ripple'; s.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${getComputedStyle(b).borderRadius}`; document.body.append(s);
    const gx = 1 + 44 / r.width, gy = 1 + 44 / r.height; s.animate([{ transform: 'none', opacity: .55 }, { transform: `scale(${gx},${gy})`, opacity: 0 }], { duration: 640, delay: i * 130, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' }).finished.finally(() => s.remove()); }
});

/* ---------- cover "Recently played" mengembang seperti ombak di bawah kursor ---------- */
let swell = null;
document.addEventListener('pointermove', e => {
  const ul = !calm.matches && e.pointerType === 'mouse' && e.target.closest?.('.recent');
  if (!ul) { if (swell) { swell.forEach(s => { s.el.style.transform = ''; }); swell = null; } return; }
  if (!swell || !swell[0]?.el.isConnected) swell = [...ul.querySelectorAll('.card')].map(el => { const b = el.getBoundingClientRect(); return { el, x: b.left + b.width / 2, w: b.width }; });
  for (const s of swell) { const d = (e.clientX - s.x) / 190, k = Math.exp(-d * d); s.el.style.transform = `translate(${(-Math.sign(d) * k * Math.min(1, Math.abs(d)) * 12).toFixed(1)}px,${(-k * 12).toFixed(1)}px) scale(${(1 + k * .07).toFixed(3)})`; }
});
document.addEventListener('scroll', () => { swell = null; }, true);

/* ---------- arahkan ke bilah lagu untuk mengintip waktu dan liriknya ---------- */
const bubble = $('.bubble');
document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('.track'); if (!t) return bubble.classList.remove('on');
  const b = t.getBoundingClientRect(), p = clamp((e.clientX - b.left) / b.width, 0, 1), s = p * TRACKS[S.now].sec; let i = L.state === 'synced' ? L.lines.length - 1 : -1; while (i >= 0 && L.lines[i].t > s - S.loff) i--;
  bubble.innerHTML = `<b>${mmss(s)}</b>${i >= 0 && L.lines[i].text ? `<span>${esc(L.lines[i].text)}</span>` : ''}`;
  const w = bubble.offsetWidth / 2; bubble.style.transform = `translate(${clamp(e.clientX, w + 10, innerWidth - w - 10) - w}px,${b.top - bubble.offsetHeight - 10}px)`; bubble.classList.add('on');
});

/* ---------- langit bergeser sedikit mengikuti kursor ---------- */
document.addEventListener('pointermove', e => { if (calm.matches || S.idleSky) return; S.idleSky = requestAnimationFrame(() => { S.idleSky = 0; $('.sky').style.transform = `translate(${((.5 - e.clientX / innerWidth) * 26).toFixed(1)}px,${((.5 - e.clientY / innerHeight) * 16).toFixed(1)}px)`; }); }, { passive: true });
