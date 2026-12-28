const isDay = () => S.mode === 'day' || (S.mode === 'auto' && (nowCover().l ?? .5) > .6);

function palette(c, day) {
  const flat = { l: day ? .85 : .3, c: c.c, h: c.h }, base = c.base || flat, star = c.star || flat, side = c.side || { ...flat, h: c.h2 };
  const o = (l, s, k, top) => `oklch(${l.toFixed(3)} ${Math.min(top, s.c * k * (!day && s.h > 55 && s.h < 125 ? .55 : 1)).toFixed(4)} ${s.h.toFixed(1)})`, dim = .2 + Math.min(.6, base.l) * .1;
  return day ? {
    sky: o(.955, base, .5, .045), field: o(.915, base, .62, .07), glow: o(.86, side, .8, .115), mist: o(.875, star, .62, .095), sea1: o(.85, star, .66, .1), sea2: o(.815, star, .74, .115), deep: o(.8, side, .72, .11),
    ink: o(.2, star, .35, .04), soft: o(.385, star, .45, .06), acc: o(.4, star, 1.15, .15), tone: o(.86, side, 1, .11),
  } : {
    sky: o(dim - .05, base, .7, .06), field: o(dim, base, .85, .085), glow: o(.37, side, .9, .13), mist: o(.32, star, .8, .11), sea1: o(.31, star, .85, .11), sea2: o(.35, star, .95, .125), deep: o(.275, side, .85, .105),
    ink: o(.975, star, .1, .01), soft: o(.83, star, .35, .035), acc: o(.86, star, 1, .13), tone: o(.86, side, 1, .11),
  };
}
{
  const cord = long => { const top = [], low = []; for (let x = 0; x <= long; x += 2) { const t = x % 12 / 12, y = 6 + (x % 24 < 12 ? -14 : 14) * t * (1 - t), r = 1.5 * Math.hypot(1, (1 - 2 * t) * 14 / 12); top.push(`${x} ${(y - r).toFixed(2)}`); low.unshift(`${x} ${(y + r).toFixed(2)}`); } return `path("M${[...top, ...low].join('L')}Z")`; };
  const cords = document.createElement('style'); cords.textContent = `[data-look=alun] i.wave{clip-path:${cord(1200)}}.hway i::before{clip-path:${cord(3600)}}`; document.head.append(cords);
}
const hill = (w, y, a, b) => `M0 ${y}q${w / 4} ${-a} ${w / 2} 0t${w / 2} 0V${b}H0z`;
const GLADE = [756, 924], SWELLS = [[[.32, 1, 0], [-.55, .64, 1.3], [.85, 1.45, 4.1], [-1.2, .83, 2.2], [.2, 1.9, .6]], [[-.4, 1.12, 2.7], [.62, .58, 5.1], [-.9, 1.31, .4], [1.1, .77, 3.6], [-.24, 2.1, 1.9]]];
async function ripples(swells) {
  const [w, h] = GLADE, cv = document.createElement('canvas'), g = cv.getContext('2d'), rows = 6; cv.width = w; cv.height = h; let free = performance.now();
  for (let from = 0; from < h; from += rows) {
    const im = g.createImageData(w, rows);
    for (let y = from; y < Math.min(h, from + rows); y++) {
      const t = y / h, tall = Math.PI * 2 * 660 / 15 * Math.log(1 + 15 * t / 4.5), broad = Math.PI * 2 / (62 + 182 * t), wide = 38 + 224 * t ** .75, ends = Math.min(1, y / 36) * Math.min(1, (1 - t) * 1.7);
      for (let x = 0; x < w; x++) {
        const X = (x - w / 2) * broad, away = (x - w / 2) / wide; let n = 0;
        for (const [a, b, c] of swells) n += Math.sin(a * X + b * tall + c + .9 * Math.sin(X * .45 + tall * .21 + c * 2));
        const v = Math.max(0, Math.min(1, (n / 2.3 + .7 - away * away * 1.15 - t * .3) / .42));
        im.data.set([255, 255, 255, 255 * v * v * (3 - 2 * v) * ends], ((y - from) * w + x) * 4);
      }
    }
    g.putImageData(im, 0, from); if (performance.now() - free > 4) { await new Promise(r => setTimeout(r, 6)); free = performance.now(); }
  }
  const blob = await new Promise(r => cv.toBlob(r)); cv.width = cv.height = 0; return URL.createObjectURL(blob);
}
let shimmered; const shimmer = () => shimmered ||= new Promise(r => setTimeout(r, 900)).then(async () => { const all = [await ripples(SWELLS[0]), await ripples(SWELLS[1])]; await Promise.all(all.map(load)); all.forEach((u, i) => document.documentElement.style.setProperty('--r' + i, `url("${u}")`)); document.documentElement.classList.add('shimmers'); });
let sea = $('.sea');
const CARRIERS = ['.seas', '.player', '.main', '.panel', '.side', '.top', '.stage', '.lyrics', '.recap', '.crate', '.minip', '.selbar'];
const MOODS = {
  day: p => ({ hover: '#ffffff8c', fieldbox: '#ffffff80', pop: `color-mix(in oklab,${p.field} 45%,#fff)`, glass: '#ffffff9e', line: '#ffffffd9', shade: 'oklch(.4 .05 250/.22)' }),
  night: p => ({ hover: '#ffffff1c', fieldbox: '#ffffff17', pop: `color-mix(in oklab,${p.plate} 90%,#fff)`, glass: `color-mix(in oklab,${p.sea2} 62%,transparent)`, line: '#ffffff30', shade: '#0000006b' }),
};
function coatOf(c) {
  const day = isDay(), p = palette(c, day); p.plate = (c.base?.c ?? c.c) < .03 ? `color-mix(in oklab,${p.field} 68%,${p.sea2})` : p.field; return Object.assign(p, MOODS[day ? 'day' : 'night'](p), { bg: p.field, onacc: p.field });
}
function dye(el, coat) { const was = el.coat || {}; for (const n in coat) if (was[n] !== coat[n]) el.style.setProperty('--' + n, coat[n]); el.coat = coat; }
const moodOf = () => { document.documentElement.dataset.mode = sea.dataset.mode = isDay() ? 'day' : 'night'; };
function tint(c) {
  const coat = coatOf(c); moodOf(); for (const el of [document.documentElement, ...CARRIERS.map(q => $(q))]) dye(el, coat);
  brew(sea, coat); if (S.stage && !silk.on) shimmer(); silk.dye(c, isDay());
}

let scratch = null, preparing = false;
const still = () => calm.matches || document.hidden;

let diving = null, filling = null;
function pour(el, html, whole) {
  const t = document.createElement('template'), jobs = [], heft = n => n.nodeType === 1 ? 1 + n.querySelectorAll('*').length + n.querySelectorAll('img').length * 5 + (n.matches('.fonts>*') ? 1 : n.querySelectorAll('.fonts>*').length) * 24 : 1, me = filling = { el, end: () => run(1e9) }; t.innerHTML = html;
  const plan = (from, to, deep) => { for (const n of [...from.childNodes]) { if (deep < 6 && n.nodeType === 1 && !n.matches('.lead,.hero') && n.children.length > 2 && heft(n) > 36) { const shell = n.cloneNode(false); jobs.push([to, shell, 1]); plan(n, shell, deep + 1); } else jobs.push([to, n, heft(n)]); } };
  const run = most => { for (let w = 0; jobs.length && (!w || w + jobs[0][2] <= most);) { const [to, n, h] = jobs.shift(); to.append(n); w += h; } if (!jobs.length && filling === me) filling = null; };
  plan(t.content, el, 0); if (whole) return run(1e9); if (/class="(hero|lead)\b/.test(html)) run(90);
  (async () => { while (filling === me) { await nextFrame(); if (filling !== me) return; run(70); fit(); if (waves.length) dampen(spots(el)); if (!filling) { peek(); relightSoon(); window.tuned?.(); } } })();
}
function repage(html, top) {
  const old = $('.view'), main = $('.main'), was = main.scrollTop, from = diving; diving = null;
  filling = null; if (!lastView || still() || S.stage) { old.innerHTML = old.html = html; main.scrollTop = top; return; }
  main.querySelector('.parting')?.remove(); const wide = old.offsetWidth, tall = main.clientHeight, x = old.offsetLeft, y = old.offsetTop, next = old.cloneNode(false); next.className = 'view'; next.removeAttribute('style'); next.html = html; pour(next, html, !!top);
  main.classList.add('paging'); clearTimeout(pagingT); pagingT = setTimeout(() => main.classList.remove('paging'), 560); const foot = $('.main>.src'), last = foot.cloneNode(true); old.append(last); old.className = 'oldview parting'; old.inert = true; old.style.cssText = `left:${x}px;width:${wide}px;height:${tall}px;padding-top:${y}px`; old.before(next); main.scrollTop = top; if (top) old.style.top = `${main.scrollTop}px`; if (was) old.scrollTop = was;
  const gone = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: 'ease-in', fill: 'both' }); gone.finished.catch(() => {}).finally(() => old.remove());
  castOff([gone, move(next, [{ opacity: 0, transform: from ? 'translate3d(0,14px,0)' : `translate3d(${S.hi < lastHi ? -22 : 22}px,0,0)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 105, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }), move(foot, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 150, fill: 'backwards' })]);
}

let ebb = false, ebbT, flight = null, pagingT;
const PANES = ['.top', '.side', '.main', '.panel'], DRIFT = 'cubic-bezier(.32,.72,0,1)';
const spot = el => { if (!el?.offsetWidth) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: el.offsetWidth, r: parseFloat(getComputedStyle(el).borderRadius) || 0 }; };
const nook = () => { const s = spot($('.up .cov')); if (s) s.y -= new DOMMatrix(getComputedStyle($('.player')).transform).f; return s; };
const veil = (el, from, to, wait = to ? 110 : 0) => { el.veil?.cancel(); el.veil = el.animate([{ opacity: from }, { opacity: to }], { duration: to ? 340 : 190, delay: wait, easing: 'ease-out', fill: 'both' }); return el.veil; };
const seen = el => { const c = getComputedStyle(el); return c.visibility === 'hidden' || c.display === 'none' ? 0 : +c.opacity; };

function soar(small, big, slide, out) {
  const rec = $('.now .rec'), src = esc($('.now .cov').src), el = document.createElement('div'), k = small.w / big.w, o = { duration: 560, easing: DRIFT, fill: 'both' };
  el.className = S.playing ? 'flight out' : 'flight'; el.style.cssText = `left:${big.x - big.w / 2}px;top:${big.y - big.w / 2}px;width:${big.w}px;height:${big.w}px;opacity:.004`;
  el.innerHTML = `<i class="disc"><b></b></i><i class="under" style="border-radius:${big.r}px"></i><img alt="" decoding="sync" src="${src}" style="border-radius:${small.r / k}px"><img alt="" decoding="sync" src="${src}" style="border-radius:${big.r}px">`;
  const last = $('.now .cov.going'), dim = last ? seen(last) : 0; if (dim > .02) el.insertAdjacentHTML('beforeend', `<img alt="" decoding="sync" src="${esc(last.src)}" style="border-radius:${big.r}px;opacity:0">`);
  document.body.append(el); const [disc, under, , top, fading] = el.children, run = (n, a, b) => n.animate(out ? [a, b] : [b, a], o);
  const spin = disc.firstChild.getAnimations()[0], real = rec.querySelector('.disc b').getAnimations()[0]; if (spin && real) spin.currentTime = real.currentTime;
  let hide, twin; const f = { show() { if (flight !== f || hide) return; el.style.opacity = ''; hide = rec.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 9e5 }); twin = $('.up .cov')?.animate(out ? [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: .34 }, { opacity: 0 }], { ...o, delay: LEAD }); }, end() { hide?.cancel(); twin?.cancel(); el.remove(); if (flight === f) flight = null; } }; flight = f;
  return [run(el, { transform: `translate(${small.x - big.x}px,${small.y - big.y}px) scale(${k})` }, { transform: 'none' }), run(under, { opacity: 0 }, { opacity: 1 }), top.animate(out ? [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: .15 }, { opacity: 0 }], { ...o, easing: 'linear' }), ...(fading ? [fading.animate([{ opacity: dim }, { opacity: 0 }], { duration: 220, fill: 'both' })] : []),
    disc.animate(out ? [{ transform: 'none' }, { transform: slide }] : [{ transform: slide }, { transform: 'none' }], out ? { duration: 520, delay: 200, easing: EASE, fill: 'both' } : { duration: 300, easing: DRIFT, fill: 'both' })];
}

function spell(h) {
  const flying = h.parentElement.querySelector('.wordfly'), from = flying || h; return { z: parseFloat(getComputedStyle(from).fontSize), at: [...from.querySelectorAll('.w')].map(w => w.getBoundingClientRect()), end: () => flying?.land() };
}
function respell(h, was, o) {
  was.end(); const words = [...h.querySelectorAll('.w')], to = words.map(w => w.getBoundingClientRect()); if (to.length !== was.at.length || !to.length) return [move(h, [{ opacity: 0 }, { opacity: 1 }], o)];
  if (to.every((b, i) => Math.abs(b.left - was.at[i].left) + Math.abs(b.top - was.at[i].top) + Math.abs(b.width - was.at[i].width) < 1)) return [];
  const z = Math.max(was.z, parseFloat(getComputedStyle(h).fontSize)), c = h.cloneNode(false); c.className = h.className + ' going wordfly'; c.removeAttribute('data-fit'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:0;top:0;font-size:${z}px`; c.innerHTML = words.map(w => `<b class="w">${esc(w.textContent)}</b>`).join(''); h.parentElement.append(c);
  const base = c.getBoundingClientRect(), pose = (r, w, t) => { const k = r.width / w; return { transformOrigin: '0 0', transform: `translate3d(${r.left - base.left}px,${r.top + r.height / 2 - base.top - t * k / 2}px,0) scale(${k})` }; };
  const run = { ...o, fill: 'both' }, sizes = [...c.children].map(w => [w.offsetWidth, w.offsetHeight]), hide = h.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 9e5 }); c.land = () => { hide.cancel(); c.remove(); };
  const runs = [...c.children].map((w, i) => w.animate([pose(was.at[i], ...sizes[i]), pose(to[i], ...sizes[i])], run)); runs[0].finished.catch(() => {}).finally(c.land); return runs;
}
const unpose = els => { for (const n of els) n?.getAnimations().forEach(a => a.effect.getComputedTiming().fill === 'both' && a.cancel()); };
const sayings = () => { const h = $('.now .words>h1:not(.going)'); return h && { title: spell(h), rest: ['.feat', '.by'].map(q => $(`.now .words>${q}:not(.going)`)?.getBoundingClientRect()) }; };
function reword(old) {
  const o = { duration: 550, easing: DRIFT }, h = $('.now .words>h1:not(.going)'), runs = respell(h, old.title, o);
  ['.feat', '.by'].forEach((q, i) => { const el = $(`.now .words>${q}:not(.going)`), a = old.rest[i]; if (!el) return; const b = el.getBoundingClientRect(); runs.push(el.animate(a ? [{ transform: `translate3d(${a.left - b.left}px,${a.top - b.top}px,0)` }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], { ...o, fill: 'both' })); });
  return runs;
}
for (const [ev, by] of [['pointerdown', 'hand'], ['keydown', 'keys']]) document.addEventListener(ev, () => { document.documentElement.dataset.by = by; }, true);
document.documentElement.dataset.by = 'hand';

const whenCalm = fn => { let last = 0, n = 0; const look = t => { if (last && t - last < 21 || ++n > 8) return fn(); last = t; requestAnimationFrame(look); }; requestAnimationFrame(look); };
const LEAD = 50;
const steep = a => {
  const e = a.effect, { fill, delay, duration, easing } = e.getTiming(), all = LEAD + delay + duration, k = e.getKeyframes().map(({ computedOffset: at, composite, offset, ...rest }) => ({ ...rest, offset: (all - duration + at * duration) / all }));
  if (k.length !== 2 && easing !== 'linear' || !(delay >= 0) || !(duration > 0)) return false;
  if (easing !== 'linear') k[0].easing = easing; e.setKeyframes([{ ...k[0], offset: 0, easing: 'linear' }, ...k]); e.updateTiming({ delay: 0, duration: all, easing: 'linear', fill }); return true;
};
const castOff = runs => {
  const late = (a, ms) => { if (a.playState !== 'idle') a.startTime = document.timeline.currentTime + ms; };
  const held = runs.filter(Boolean).map(a => { const { fill } = a.effect.getTiming(), ready = steep(a); if (!/both|backwards/.test(fill)) a.effect.updateTiming({ fill: fill === 'forwards' ? 'both' : 'backwards' }); late(a, 4000); return [a, ready ? 0 : LEAD]; });
  whenCalm(() => { held.forEach(([a, ms]) => late(a, ms)); flight?.show(); });
};
let readying = null, risen = '';
function primed(q) { const el = $(q); el.classList.add('primed'); return el; }
async function prime(to, sing, over) {
  const app = $('.app');
  if (to === 'close') { for (const l of [['.top', '.side'], ['.panel'], ['.main']]) { if (over()) return; if (l.every(q => $(q).classList.contains('primed'))) continue; l.forEach(primed); await nextFrame(); if (shade !== risen) await nextFrame(); } return; }
  PANES.map($).forEach(el => { veil(el, seen(el), 0, 17).early = true; }); await breath(); if (over()) return;
  if (sing) { S.sing = true; app.classList.add('sing'); } app.classList.add('laid'); paint('.stage', alunStage()); await nextFrame(); if (over()) return; fit(); if (S.sing) syncLyrics(true); await nextFrame(); if (over()) return;
  primed('.stage'); await nextFrame(); if (over()) return; if (S.sing) primed('.lyrics'); app.classList.add('near'); if (!silk.on) brew(sea, $('.seas').coat); await nextFrame();
}
const unprime = () => document.querySelectorAll('.primed').forEach(el => el.classList.remove('primed'));
let hunch = 0, restless = 0; const poise = on => { clearTimeout(restless); restless = 0; PANES.forEach(q => $(q).classList.toggle('poised', on)); };
for (const ev of ['pointerover', 'pointerdown']) document.addEventListener(ev, e => {
  if (!S.stage && e.target.closest?.('.player')) poise(true); else if (!restless && $('.side').classList.contains('poised')) restless = setTimeout(poise, 1200, false);
  clearTimeout(hunch); if (!S.stage || ebb || readying || still()) return; if (e.target.closest?.('[data-act=stage]')) prime('close', false, () => !S.stage || !!readying); else if ($('.side').classList.contains('primed')) hunch = setTimeout(() => S.stage && !readying && unprime(), 900);
}, { passive: true });
function glide(fn, sing) {
  if (still()) return fn(); const was = !!S.stage, held = readying; held?.(); if (sing && S.stage) return sweep(fn); if (held && !!S.stage !== was) return S.stage ? sweep(fn) : fn();
  const to = S.stage ? 'close' : 'open'; let done = false; const go = readying = () => { if (done) return; done = true; if (readying === go) readying = null; sweep(fn); unprime(); }; prime(to, sing, () => done).then(go);
}
function sweep(fn) {
  const app = $('.app'), was = !!S.stage, sung = !!S.sing, parts = [...PANES, '.stage', '.lyrics'].map($), had = parts.map(seen), rec = was && $('.now .rec').getBoundingClientRect(), from = was && spot($('.now .cov')), slip = () => getComputedStyle($('.now .disc')).transform, tuck = was && slip(), said = was && sayings(), nextUp = was && $('.coming'), nextAt = nextUp && nextUp.getBoundingClientRect();
  const runs = [], loose = () => [$('.now .rec'), $('.coming'), ...document.querySelectorAll('.now .words>*')]; clearTimeout(ebbT); if (was) unpose(loose()); ebb = was; app.classList.remove('idle'); app.classList.toggle('hush', was && sung); fn();
  const on = !!S.stage; ebb = was && !on; app.classList.toggle('ebbing', ebb); app.classList.toggle('rising', on && !was); if (on && !was) risen = shade; if (on !== was) app.classList.remove('hush');
  if (on && was) {
    if (nextUp && !nextUp.isConnected && nextAt.width) { const g = leaveBehind(nextUp, $('.now'), nextAt); fadeAway(g, { transform: 'translate3d(14px,0,0)' }, { duration: 220 }); }
    const now = $('.now .rec').getBoundingClientRect(); runs.push(move($('.now .rec'), [{ transformOrigin: '0 0', transform: `translate(${rec.left - now.left}px,${rec.top - now.top}px) scale(${rec.width / now.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 550, easing: DRIFT, fill: 'both' }),
      ...reword(said), move($('.coming'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 220, fill: 'both' }), veil($('.lyrics'), had[5], S.sing ? 1 : 0));
  } else if (on !== was) {
    runs.push(...parts.map((el, i) => on && i < 4 && el.veil?.early && el.veil.playState !== 'idle' ? null : veil(el, had[i], i < 4 ? +!on : +on)));
    const small = nook(), big = on ? spot($('.now .cov')) : from; flight?.end(); if (on) $('.now .disc')?.getAnimations().forEach(a => a.finish()); if (small && big) runs.push(...soar(small, big, on ? slip() : tuck, on));
  }
  castOff(runs);
  ebbT = setTimeout(() => { ebb = false; app.classList.remove('ebbing', 'rising', 'hush', 'near'); app.classList.toggle('staged', !!S.stage); app.classList.toggle('laid', !!S.stage); flight?.end(); unpose([...parts, ...loose()]); }, 840);
}

const DEEP = ['sky', 'mist', 'glow', 'deep'], WORN = ['field', 'sea1', 'sea2', 'ink', 'soft', 'acc', 'tone', 'hover', 'fieldbox', 'pop', 'glass', 'line', 'shade', 'bg', 'onacc'];
const BLOCKS = '.top>*,.nav button,.side h2,.libtools>*,.lib li,.lead .fit>span,.lead .feat,.lead .by,.lead .acts,.big-rec,.peek,.quick li,.view section>h2,.view>h1,.view>p,.recent li,.names li,.row li,.tracks li,.pick li,.best,.copy,.morebtn,.skel li,.hero .fit>span,.hero p,.hero .acts>*,.hero .rec,.tabs,.scroll h3,.np,.mini li,.player,.now .words>*,.now .rec,.coming,.tools,.lx>*,.lold>*,.src,.view>.sec,.view section h2,.side .chips,.libfind,.selbar,.view>*>.sec,.eqtop>*,.eqdot,.eqzones li,.view .chips .chip,.view .prefs li,.view .prefs h2,.crate>header>*,.crname,.crcard>:not(.acts),.crcard .acts>*,.recap>header,.rnow .rp:not(li,div),.rnow li,.rnow .rtide,.rnow .rhours,.rnow .acts>*';
const waves = []; let gen = 0;
const SLOTS = 8, drySheet = document.createElement('style');
drySheet.textContent = Array.from({ length: SLOTS }, (_, n) => `[data-dry^="${n}"]{${WORN.map(v => `--${v}:var(--${v}-${n})!important`).join(';')}}.sea[data-dry^="${n}"]{${DEEP.map(v => `--${v}:var(--${v}-${n})!important`).join(';')}}`).join('') + ':where([data-dry]),button:where([data-dry]){color:var(--ink)}'; document.head.append(drySheet);

function newSea() {
  const s = document.createElement('div'); s.className = 'sea'; s.innerHTML = '<div class="sky"><div class="stars"></div><div class="stars"></div></div><div class="arc"><div class="orb"></div></div><div class="tide"><div class="lv"><i></i><i></i><b><u></u><u></u></b><div class="shine"><div class="lane"><div><div></div></div></div></div></div></div>'; return s;
}
const spots = (root = document) => [...(root.matches?.(BLOCKS) ? [root] : []), ...root.querySelectorAll(BLOCKS)].map(el => [el, el.getBoundingClientRect()]);
const breath = () => new Promise(r => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 50); });
function soak(els) {
  if (!waves.length) return;
  els ||= spots();
  for (const w of waves) { w.dry = [];
    for (const [el, b] of els) { if (!b.height || b.bottom < -20 || b.top > innerHeight + 20) continue; const at = b.top + Math.min(b.height, 60) / 2, x = b.left + b.width / 2, y = w.front(x); if (![...w.ready].some(c => c.contains(el))) continue; if ((at - y) * w.way < 0) { mark(el, w.id, true); w.dry.push([at, el, x]); } else mark(el, w.id, false); } }
}
function dampen(els) {
  const w = waves.at(-1); if (!w || !els.length) return; const known = new Set(w.dry.map(d => d[1]));
  for (const [el, b] of els) { if (known.has(el) || !b.height || b.bottom < -20 || b.top > innerHeight + 20) continue; const at = b.top + Math.min(b.height, 60) / 2, x = b.left + b.width / 2; for (const v of waves) if ([...v.ready].some(c => c.contains(el)) && (at - v.front(x)) * v.way < 0) { mark(el, v.id, true); v.dry.push([at, el, x]); } }
}
function cloak(el, w, coat) {
  const hid = curtain.down.has(el); if (hid && S.guest) return; const deep = el.matches('.seas'), was = el.coat || {}, els = w.front && !hid && WORN.some(n => was[n] !== coat[n]) ? spots(el) : []; w.ready.add(el);
  for (const n of deep ? [...DEEP, ...WORN] : WORN) if (was[n]) el.style.setProperty(`--${n}-${w.id}`, was[n]); dampen(els); dye(el, coat);
}
const shadeOf = s => { const [, kind, body] = s.match(/^(\w+)\((.*)\)$/) || [, '', '0 0 0 0'], [a, b, c, d = 1] = body.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number); return kind === 'oklch' ? [a, b * Math.cos(c * Math.PI / 180), b * Math.sin(c * Math.PI / 180), d] : kind.startsWith('rgb') ? [a / 255, b / 255, c / 255, d] : [a, b, c, d]; };
const strays = (a, b) => a !== b && (a.split('(')[0] !== b.split('(')[0] || Math.hypot(...shadeOf(a).map((v, i) => v - shadeOf(b)[i])) > .03);
const bright = s => { const [a, b, c] = shadeOf(s); return s.startsWith('rgb') ? a * .3 + b * .59 + c * .11 : a; }, gulf = (a, b) => Math.abs(bright(a) - bright(b));
function rinse(els, id) {
  const bits = els.flatMap(el => [el, ...el.querySelectorAll(':not(svg *,img)')].map(n => { const c = getComputedStyle(n); return [n, c.color, c.backgroundColor]; })); els.forEach(el => mark(el, id, false));
  for (let i = 0, some = true; some && i < 4; i++) { some = false; for (const a of document.getAnimations()) if (/^--|color|^fill|^stroke/.test(a.transitionProperty || '') && els.some(el => el.contains(a.effect.target))) { a.cancel(); some = true; } }
  const turned = bits.map(([n, a, b]) => { const c = getComputedStyle(n); return [n, a, c.color, b, c.backgroundColor]; });
  for (const [n, a, b, x, y] of turned) { const f = {}; if (strays(a, b)) f.color = [a, b]; if (strays(x, y)) f.backgroundColor = [x, y]; if (f.color || f.backgroundColor) n.animate(f, gulf(a, b) > .4 ? { duration: 300, easing: 'cubic-bezier(.05,.75,.25,1)' } : { duration: 460, easing: 'cubic-bezier(.3,0,.3,1)' }); }
}
const age = id => waves.findIndex(w => w.id === id);
function mark(el, id, on) { const l = new Set((el.dataset.dry || '').split(' ').filter(Boolean)); if (l.has(id) === on) return; on ? l.add(id) : l.delete(id); l.size ? el.dataset.dry = [...l].sort((a, b) => age(a) - age(b)).join(' ') : delete el.dataset.dry; }

function crest(p) {
  const el = document.createElement('div'), n = Math.ceil(innerWidth / 900) + 1, a = 'M0 62q112-88 225 0t225 0 225 0 225 0', b = 'M0 84q225-104 450 0t450 0'; el.className = 'crest';
  const row = (cls, d, c, foam) => `<div class="${cls}">${Array.from({ length: n }, (_, i) => `<svg style="left:${i * 900}px" viewBox="0 0 900 240"><defs><linearGradient id="${cls}g${gen}" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d}V240H0z" fill="url(#${cls}g${gen})"/>${foam ? `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3"/>` : ''}</svg>`).join('')}</div>`;
  el.innerHTML = row('r1', a, p.sea1) + row('r2', b, p.sea2, true) + Array.from({ length: 9 }, () => `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${6 + Math.random() * 11 | 0}px;background:${p.sea1}"></i>`).join('');
  return el;
}

const drain = el => { el.getAnimations({ subtree: true }).forEach(a => a.cancel()); el.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; }); el.remove(); };

function flowUp(id, coat) {
  const H = innerHeight, past = sea, flow = document.createElement('div'), top = crest(palette(nowCover(), isDay())); flow.className = 'flow'; mark(past, id, true);
  sea = newSea(); flow.append(sea); $('.seas').append(flow, top); brew(sea, coat);
  const o = { duration: 1150, easing: 'cubic-bezier(.36,.12,.3,1)', fill: 'both' }, down = way < 0, from = down ? -H - 556 : H + 20, to = -230, foam = y => ({ transform: down ? `translate3d(0,${y + H + 328}px,0) scaleY(-1)` : `translate3d(0,${y - 108}px,0)` });
  const run = flow.animate([{ transform: `translate3d(0,${from}px,0)` }, { transform: `translate3d(0,${to}px,0)` }], o); run.pause();
  const runs = [run, sea.animate([{ transform: `translate3d(0,${-from}px,0)` }, { transform: `translate3d(0,${-to}px,0)` }], o), top.animate([foam(from), foam(to)], o)];
  runs.slice(1).forEach(a => a.pause()); let seenAt, line = 0;
  return {
    done: run.finished, front() { const t = document.timeline.currentTime; if (t !== seenAt || t === null) { seenAt = t; line = from + (to - from) * (run.effect.getComputedTiming().progress ?? 1) + (down ? H + 518 : -58); } return line; },
    start() {
      top.querySelectorAll('.r1').forEach(x => x.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(-420px,0,0)' }], { duration: 1400, fill: 'both' }));
      top.querySelectorAll('.r2').forEach(x => x.animate([{ transform: 'translate3d(-640px,0,0)' }, { transform: 'translate3d(0,0,0)' }], { duration: 1500, fill: 'both', easing: 'ease-out' }));
      top.querySelectorAll('i').forEach(x => { const up = 40 + Math.random() * 80; x.animate([{ transform: 'translate3d(0,30px,0)' }, { transform: `translate3d(${(Math.random() * 60 - 30).toFixed()}px,${-up}px,0)`, easing: 'ease-in' }, { transform: `translate3d(${(Math.random() * 90 - 45).toFixed()}px,60px,0)` }], { duration: 560 + Math.random() * 300, delay: Math.random() * 260, easing: 'ease-out', fill: 'both' }); });
      runs.forEach(a => a.play());
    },
    end() { drain(top); drain(past.closest('.flow') || past); },
  };
}

async function surge() {
  if (still()) { shade = theme(); return paintAll(); }
  preparing = true; await paintEasy(); while (!nowCover().ok) await prep(nowCover()); shade = theme();
  const root = document.documentElement, coat = coatOf(nowCover()), id = String(++gen % SLOTS), w = { id, way, dry: [], ready: new Set(), vars: Object.entries(root.coat) }; root.classList.add('turning'); await nextFrame();
  cloak($('.seas'), w, coat); const flow = silk.on ? silk.wave(nowCover(), isDay(), way) : flowUp(id, coat); w.front = flow.front; sea.dataset.mode = isDay() ? 'day' : 'night'; waves.push(w);
  for (const q of CARRIERS.slice(1)) { await nextFrame(); cloak($(q), w, coat); }
  await nextFrame(); moodOf(); dye(root, coat); preparing = false; if (S.stage && !silk.on) shimmer(); await nextFrame(); wrapUp({ v: view() }); breath().then(() => root.classList.remove('turning'));
  flow.start(); if (theme() !== shade) setTimeout(render);
  let going = true; (function pass() { const due = []; w.dry = w.dry.filter(d => (d[0] - w.front(d[2])) * w.way < 0 || (due.push(d[1]), false)); if (due.length) rinse(due, id); if (going) requestAnimationFrame(pass); })();
  await Promise.race([flow.done, new Promise(r => setTimeout(r, 1700))]).catch(() => {});
  going = false; waves.splice(waves.indexOf(w), 1);
  document.querySelectorAll(`[data-dry~="${id}"]`).forEach(el => mark(el, id, false)); flow.end();
  if (later && !waves.length) render(); window.aired?.();
}

const SWAP = { view: ['.lead .fit', '.lead .feat', '.lead .by', '.big-rec .cov'], bar: ['.cur .ti', '.up .cov', '.minip>.cov', '.minip .ti'], panel: ['.np .cov', '.np .ti'], stage: ['.now .cov', '.now .words>h1', '.now .feat', '.now .by', '.coming .cov', '.coming .tx'] };
const capture = where => SWAP[where].map(s => { const el = document.querySelector(s + ':not(.going)'); if (!el || !el.offsetWidth) return null; const b = el.getBoundingClientRect(), img = el.nodeName === 'IMG'; return { s, el, img, copy: el.cloneNode(true), at: b, x: el.offsetLeft, y: el.offsetTop, w: img ? el.offsetWidth : Math.ceil(b.width) + 1, h: el.offsetHeight, up: el.parentElement }; }).filter(Boolean);
function release(where, list) {
  bubble.classList.remove('on');
  let n = 0; const all = (list || []).filter(o => o.up.isConnected);
  for (const o of all) {
    const c = o.copy;
    c.classList.add('going'); c.setAttribute('aria-hidden', 'true'); c.style.cssText += `;left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px`; c.querySelectorAll('[data-k]').forEach(k => k.removeAttribute('data-k')); o.up.append(c);
  }
  for (const o of all) if (!o.img) { const b = o.copy.getBoundingClientRect(); o.dx = o.at.left - b.left; o.dy = o.at.top - b.top; }
  for (const o of all) {
    const { img, copy: c } = o, el = document.querySelector(o.s + ':not(.going)'); if (!img) { c.style.left = o.x + o.dx + 'px'; c.style.top = o.y + o.dy + 'px'; }
    const late = img && el && !el.complete, fade = c.animate(img ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate3d(0,${way * -20}px,0)` }], { duration: img ? 620 : 230, easing: img ? 'ease-in-out' : 'cubic-bezier(.4,0,.8,.6)', fill: 'both' }); fade.finished.catch(() => {}).finally(() => c.remove());
    if (late) { fade.pause(); Promise.race([el.decode().catch(() => {}), new Promise(r => setTimeout(r, 1500))]).then(() => fade.play()); }
    if (el && img && o.s === '.now .cov') { const y = o.at.top - el.getBoundingClientRect().top; if (Math.abs(y) > 1) move(o.up, [{ transform: `translate3d(0,${y}px,0)` }, { transform: 'none' }], { duration: 560, easing: DRIFT, composite: 'add' }); }
    if (el && img && o.s === '.coming .cov') { const b = el.getBoundingClientRect(), x = o.at.left - b.left, y = o.at.top - b.top; if (Math.abs(x) + Math.abs(y) > 1) for (const n of [el, c]) move(n, [{ transform: `translate3d(${x}px,${y}px,0)` }, { transform: 'none' }], { duration: 560, composite: 'add' }); }
    if (el && !img) move(el, [{ opacity: 0, transform: `translate3d(0,${way * 24}px,0)` }, { opacity: 1, transform: 'none' }], { duration: 560, delay: 150 + 30 * n++, fill: 'backwards' });
  }
  const had = new Set((list || []).map(o => o.s)); if (list) for (const s of { view: ['.lead .feat'], stage: ['.now .feat'] }[where] || []) { const el = had.has(s) ? null : document.querySelector(s + ':not(.going)'); if (el) move(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 240, fill: 'backwards' }); }
  const disc = { view: '.big-rec .disc', stage: '.now .disc' }[where]; if (disc) document.querySelectorAll(disc).forEach(d => { const t = getComputedStyle(d).transform; if (S.playing) move(d, [{ transform: t, easing: 'cubic-bezier(.5,0,.7,.4)' }, { transform: 'none', offset: .34, easing: 'cubic-bezier(.2,.9,.3,1)' }, { transform: t }], { duration: 1150, easing: 'linear' }); });
}

let landing = null;
const resting = el => { const b = el.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle($('.view')).transform); return new DOMRect(b.x - m.e, b.y - m.f, b.width, b.height); };
const headsNow = () => still() || S.stage ? [] : [...document.querySelectorAll('.view .hero>.rec,.view .hero>div>*')].map(el => [el, el.getBoundingClientRect().top]);
const keepHeads = list => { for (const [el, top] of list) { const d = el.isConnected ? top - el.getBoundingClientRect().top : 0; if (Math.abs(d) > .5) move(el, [{ transform: `translate3d(0,${d}px,0)` }, { transform: 'none' }], { duration: 420, composite: 'add' }); } };
function dive(el, fn) {
  const from = el?.querySelector?.('img.cov'); landing?.(); diving = from || null; if (!from || still()) { fn(); diving = null; return; }
  const a = from.getBoundingClientRect(), seen = a.top > 40 && a.bottom < $('.player').getBoundingClientRect().top + 30, r = parseFloat(getComputedStyle(from).borderRadius) || 0, src = from.src; fn(); diving = null;
  const to = seen && $('.view .hero .cov'); if (!to) return; const b = resting(to), k = a.width / b.width, big = parseFloat(getComputedStyle(to).borderRadius) || 0, f = document.createElement('div'), o = { duration: 560, easing: DRIFT, fill: 'both' };
  f.className = 'dart'; f.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`; f.innerHTML = `<img alt="" src="${esc(src)}" style="border-radius:${r / k}px"><img alt="" src="${esc(to.src)}" style="border-radius:${big}px">`; document.body.append(f);
  if (from.closest('.parting')) from.style.opacity = 0; const disc = to.parentElement.querySelector('.disc'), hide = to.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 9e5 }), wait = disc?.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: 640 });
  const end = landing = () => { if (landing === end) landing = null; const c = to.isConnected && to.getBoundingClientRect(), x = b.left - c?.left, y = b.top - c?.top; if (c && Math.abs(x) + Math.abs(y) > .5) move(to.parentElement, [{ transform: `translate3d(${x}px,${y}px,0)` }, { transform: 'none' }], { duration: 420, composite: 'add' }); hide.cancel(); wait?.finish(); f.remove(); };
  f.lastChild.animate([{ opacity: 0 }, { opacity: 1 }], o); f.animate([{ transform: `translate3d(${a.left - b.left}px,${a.top - b.top}px,0) scale(${k})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], o).finished.catch(() => {}).finally(end);
}

const shortcuts = () => { const mac = /Mac/.test(navigator.userAgent), any = window.nativeNet && KEYS.shown('launcher', 'all'); return [...(any ? [[any, 'Find a song from any app']] : []), [mac ? '⌘ K' : 'Ctrl K', 'Quick search'], ['Space', 'Play or pause'], ...[['sing', 'Lyrics'], ['stage', 'Full view'], ['mode', 'Day or night']].filter(([id]) => KEYS.shown(id)).map(([id, n]) => [KEYS.shown(id), n])]; };
function welcome() {
  if (S.loading) return `<section class="lead"><div class="words">${big(S.offline ? 'You’re offline' : 'Loading your library')}<p class="by">${S.offline ? 'Your library loads as soon as you’re back.' : 'This takes a few seconds.'}</p></div><div class="big-rec">${rec('dawn', true)}</div></section><ul class="quick skelq">${'<li></li>'.repeat(8)}</ul>${skeleton}`;
  return `<section class="lead"><div class="words">${big('Log in and press play')}<p class="by">Your Spotify playlists, albums and artists, with colors that follow every song.</p>
      <div class="acts"><button class="main-play" data-act="login" data-k="lead-in">Log in with Spotify</button></div></div>
      <div class="big-rec">${rec('dawn', true)}</div></section>
  <p class="plans">Free and Premium accounts both work.</p>
  <section><h2>Good to know</h2><ul class="keys">${shortcuts().map(([k, t]) => `<li><kbd>${k}</kbd><span>${t}</span></li>`).join('')}</ul></section>`;
}
const quickOnes = () => uniq(['liked', ...pinsNow(), ...HOME.quick]).filter(id => LISTS[id]).slice(0, 8);
function alunHome() {
  if (!S.live) return welcome();
  const t = TRACKS[S.now], [a, b, c] = HOME.rows.map(r => r[2]);
  const hero = t.idle ? `<section class="lead"><div class="words">${big('What do you want to hear?')}<p class="by">Search for a song, or open something from your library.</p><div class="acts"><button class="main-play" data-act="focus-search" data-k="lead-find">${ic('search')}Search</button></div></div><div class="big-rec">${rec('dawn', true)}</div></section>` : `<section class="lead"><div class="words">${big(t.title)}<p class="by">${who(t, 'button')}</p>
      <div class="acts">${playBtn('toggle', S.playing, 'lead-play')}${btn('sing', 'lyrics', 'Lyrics', { k: 'lead-sing' })}${btn(`like:${S.now}`, 'heart', S.liked.has(S.now) ? 'Remove from Liked songs' : 'Add to Liked songs', { on: S.liked.has(S.now), k: 'lead-like' })}</div></div>
      <button class="big-rec" data-act="stage" data-k="lead-rec" aria-label="Open full view">${rec(t.cover, S.playing)}</button></section>
  <button class="peek" data-act="sing" data-k="peek" aria-label="Open lyrics"></button>`;
  return `${hero}
  <ul class="quick">${quickOnes().map(id => `<li data-id="${id}"><button data-act="open:${id}" data-k="q-${id}">${cov(LISTS[id].cover)}<span class="nm">${esc(LISTS[id].name)}</span></button></li>`).join('')}</ul>
  ${monthNote()}
  ${tuneShelf()}
  ${a.length ? `<section><h2>Recently played</h2><ul class="recent">${a.map(card).join('')}</ul></section>` : ''}
  ${mixRow()}
  ${HOME.top?.length ? `<section><div class="hd"><h2>Songs you play most</h2><button class="morebtn" data-act="go:top" data-k="top-all">Show all</button></div><ul class="pick">${HOME.top.slice(0, 9).map(x => pick(x, 'top-short_term')).join('')}</ul></section>` : ''}
  ${b.length ? `<section><h2>Artists you play most</h2><ul class="names">${b.map(id => `<li data-id="${id}"><button data-act="open:${id}" data-k="c-${id}" data-ghost="${id}">${esc(LISTS[id].name)}</button></li>`).join('')}</ul></section>` : ''}
  ${c.length ? `<section><div class="hd"><h2>Saved albums</h2><button class="morebtn" data-act="crate" data-k="crate-go">Flip through them</button></div><ul class="row sleeves">${c.map(id => `<li class="card" data-id="${id}"><button class="open" data-act="open:${id}" data-k="c-${id}"><span class="rec"><i class="disc"><b></b></i>${cov(LISTS[id].cover, 'big')}</span><span class="nm">${esc(LISTS[id].name)}</span><span class="sub">${esc(LISTS[id].by)}</span></button></li>`).join('')}</ul></section>` : ''}`;
}

function alunStage() {
  const t = TRACKS[S.now], [a, f] = parts(t.title);
  return `<div class="tools">${S.sing ? `${btn('lsize', 'size', 'Text size')}<span class="nudge" title="Lyrics timing">${btn('loff:-0.25', 'minus', 'Lyrics earlier', { k: 'lo-' })}<button data-act="loff:0" data-k="lo0" title="${S.loff ? 'Reset the timing' : 'Lyrics timing'}">${S.loff ? `${S.loff > 0 ? '+' : ''}${S.loff.toFixed(2)}s` : 'Timing'}</button>${btn('loff:0.25', 'plus', 'Lyrics later', { k: 'lo+' })}</span>` : ''}${btn('loop', 'loop', loopSays(), { on: !!S.loop, k: 'stage-loop' })}${btn('moment', 'mark', 'Save this moment', { k: 'stage-moment' })}${btn('picture', 'share', 'Share', { k: 'stage-photo' })}${btn('sounds', 'waves', 'Sea sounds', { on: !!window.seaOn?.(), k: 'stage-sea' })}${btn('sing', 'lyrics', 'Lyrics', { on: S.sing, k: 'stage-sing' })}${window.nativeNet ? btn('fullscreen', 'expand', S.full ? 'Leave full screen' : 'Full screen', { on: !!S.full, k: 'stage-full' }) : ''}${btn('stage', 'close', 'Close', { k: 'stage-x' })}</div>
  <div class="now">${rec(t.cover, S.playing)}<div class="words">${S.sing ? `<h1 class="plain">${inWords(a)}</h1>${f ? `<p class="feat">${esc(f)}</p>` : ''}` : big(t.title)}<p class="by">${who(t, 'button')}</p></div>${coming()}</div>`;
}
const coming = () => { const id = S.queue[0], t = TRACKS[id]; return !S.sing && t && !idle() ? `<button class="coming" data-act="next" data-k="stage-next" aria-label="Next: ${esc(t.title)}"><span class="tx"><span class="up2">Next</span><span class="nm">${esc(parts(t.title)[0])}</span><span class="sub">${esc(t.artist)}</span></span>${cov(t.cover)}</button>` : ''; };

function alunAfter() {
  $('#mode').innerHTML = ic(S.mode === 'auto' ? 'auto' : S.mode === 'day' ? 'sun' : 'moon');
  const l = { auto: 'Colors follow the cover', day: 'Always day', night: 'Always night' }[S.mode]; $('#mode').title = l; $('#mode').setAttribute('aria-label', l);
  level(); loadLyrics(); syncLyrics(); peek(); soak();
}

function brew(el, coat, W = innerWidth, alone) {
  if (!coat || silk.on && !alone) return; const dpr = Math.min(2, devicePixelRatio || 1), deep = !!S.stage || $('.app').classList.contains('near'), key = [coat.sea1, coat.sea2, W, dpr].join(); if (el.brewed === key && (!deep || el.sunk === key)) return; const same = el.brewed === key; el.brewed = key;
  const pool = (cv, w, h, tall, paint) => { const X = Math.round(w * dpr), Y = Math.round(h * tall * dpr); if (cv.width !== X || cv.height !== Y) { cv.width = X; cv.height = Y; } const g = cv.getContext('2d', { colorSpace: 'display-p3' }) || cv.getContext('2d'); g.setTransform(X / w, 0, 0, Y / h, 0, 0); g.clearRect(0, 0, w, h); paint(g); };
  const swell = (g, wide, w, d) => { const p = new Path2D(d); for (let x = 0; x < w; x += wide) { g.fill(p); g.translate(wide, 0); } };
  if (!same) el.querySelectorAll('.lv i').forEach((row, i) => {
    const wide = i ? 1200 : 800, n = Math.ceil(W / wide) + 1; while (row.children.length > n) row.lastChild.remove(); while (row.children.length < n) { const c = document.createElement('canvas'); c.style.setProperty('--n', row.children.length); row.append(c); }
    for (const c of row.children) pool(c, wide + 1, 90, 1, g => { g.fillStyle = i ? coat.sea2 : coat.sea1; swell(g, wide, wide + 1, hill(wide, 45, i ? 44 : 30, 90)); });
  });
  if (deep) el.sunk = key;
  if (deep) el.querySelectorAll('.lv u').forEach(u => { if (!u.firstChild) u.append(document.createElement('canvas')); const w = Math.ceil(W / 2 + 700); pool(u.firstChild, w, 100, 2, g => { const f = g.createLinearGradient(0, 9.6, 0, 100); f.addColorStop(.1, coat.sea1); f.addColorStop(1, coat.sea1.replace(')', ' / 0)')); g.fillStyle = f; swell(g, 700, w, hill(700, 24, 30, 100)); }); });
}
function pond(box, c) {
  const W = 1200, k = box.clientWidth / W, H = Math.ceil(box.clientHeight / k), s = newSea(), coat = coatOf(c), at = `translate3d(${W * .7}px,${H * .24}px,0)`; s.dataset.mode = isDay() ? 'day' : 'night'; s.style.cssText = `inset:auto;left:0;top:0;width:${W}px;height:${H}px;transform:scale(${k});transform-origin:0 0`;
  dye(s, coat); box.append(s); brew(s, coat, W, true); s.querySelector('.lv').style.transform = 'translate3d(0,-50%,0)'; s.querySelector('.orb').style.transform = at; s.querySelector('.lane').style.transform = `translate3d(${W * .7}px,0,0)`; return { el: s, end: () => drain(s) };
}
addEventListener('resize', () => brew(sea, $('.seas').coat));
let sky = null, bar = null;
const SLIDE = { '.run': x => x - 100, '.run>span': x => 100 - x, '.left': x => x, '.knob': x => x }, across = x => ({ transform: `translate3d(${x}%,0,0)` });
function flowBar() {
  const box = $('.player .track'); if (!box) return; const t = TRACKS[S.now], none = idle(), sec = t.sec, at = none ? 0 : Math.min(S.pos, sec), key = [S.now, sec].join(), held = $('#seek').matches(':active') || !!scratch, on = !none && S.playing && !clock.wait && !document.hidden && !held && at < sec - .06;
  const fresh = bar?.box !== box || bar.key !== key || !bar.knob.isConnected, was = bar && fresh && bar.box === box ? bar.runs[0].currentTime / 1000 / bar.sec : fresh ? null : bar.runs[0].currentTime / 1000 / sec;
  if (fresh) { bar?.runs.forEach(a => a.cancel()); bar = { box, key, sec, wide: box.offsetWidth, knob: box.querySelector('.knob'), runs: Object.entries(SLIDE).map(([q, f]) => box.querySelector(q).animate([across(f(0)), across(f(100))], { duration: sec * 1000, fill: 'both' })) }; bar.runs.forEach(a => { a.pause(); a.currentTime = at * 1000; }); }
  const slip = at - bar.runs[0].currentTime / 1000, far = fresh ? was != null : held || !on ? Math.abs(slip) > .02 : Math.abs(slip) > 1.4;
  if (far) { bar.runs.forEach(a => { a.currentTime = at * 1000; }); const d = (was - at / sec) * 100; if (!held && !still() && Math.abs(d) > .4) Object.entries(SLIDE).forEach(([q, f]) => box.querySelector(q).animate([across((f(1) - f(0)) * d), across(0)], { duration: 420, easing: DRIFT, composite: 'add' })); }
  bar.tug = on && !far && Math.abs(slip) >= .08 && (bar.tug || Math.abs(slip) * bar.wide / sec > 1); const rate = bar.tug ? clamp(1 + slip / 1.5, .3, 2) : 1;
  for (const a of bar.runs) { if (a.playbackRate !== rate) a.updatePlaybackRate(rate); if (on ? a.playState !== 'running' : a.playState === 'running') on ? a.play() : a.pause(); }
}
function flowTo(pace) {
  for (const i of sea.querySelectorAll('.lv i,.lv u')) {
    const a = i.getAnimations()[0], was = i.flow === a ? i.pace : 1; if (!a || was === pace || a.currentTime == null) continue;
    const d = a.effect.getTiming().duration, to = d * was / pace, at = a.currentTime / d; a.effect.updateTiming({ duration: to }); a.currentTime = at * to; i.flow = a; i.pace = pace;
  }
}
function level(leap) {
  flowBar(); if (silk.on) return silk.settle();
  const sec = TRACKS[S.now].sec, key = [S.now, sec, innerWidth, innerHeight, gen].join(), els = [sea.querySelector('.lv'), sea.querySelector('.orb')], lane = sea.querySelector('.lane'), at = Math.min(S.pos, sec) * 1000;
  if (sky?.key !== key) {
    if (sky?.sea === sea) sky.runs.forEach(a => a.cancel());
    const o = { duration: sec * 1000, fill: 'both', easing: 'linear' }, arc = Array.from({ length: 25 }, (_, i) => { const p = i / 24; return { transform: `translate3d(${(innerWidth * (.06 + p * .82)).toFixed(2)}px,${(innerHeight * (.62 - Math.sin(p * Math.PI) * .56)).toFixed(2)}px,0)` }; });
    sky = { key, sea, runs: [els[0].animate([{ transform: 'translate3d(0,-13%,0)' }, { transform: 'translate3d(0,-79%,0)' }], o), els[1].animate(arc, o), lane.animate(arc.map((_, i) => ({ transform: `translate3d(${(innerWidth * (.06 + i / 24 * .82)).toFixed(2)}px,0,0)`, opacity: .3 + .7 * Math.sin(i / 24 * Math.PI) })), o)] }; sky.runs.forEach(a => { a.pause(); a.currentTime = at; }); leap = false;
  }
  const slip = at - sky.runs[0].currentTime, near = Math.abs(slip) < (leap ? 1500 : 4000), going = S.playing && !document.hidden && at < sec * 1000 - 60; sky.tug = going && near && Math.abs(slip) > 120 && (sky.tug || Math.abs(slip) > 700); const drag = sky.tug ? +clamp(1 + slip / 2000, .4, 1.8).toFixed(1) : 1;
  for (const a of sky.runs) if (a.playbackRate !== drag) a.updatePlaybackRate(drag);
  if (!near) {
    const was = els.map(e => e.getBoundingClientRect()); sky.runs.forEach(a => { a.currentTime = at; }); els.forEach(e => e.glide?.cancel());
    if (!scratch && !calm.matches) els.forEach((e, i) => { const b = e.getBoundingClientRect(); e.glide = e.parentElement.animate([{ transform: `translate3d(${was[i].left - b.left}px,${was[i].top - b.top}px,0)` }, { transform: 'none' }], { duration: 900, easing: EASE }); });
  }
  flowTo(S.playing ? 1 : .45); for (const a of sky.runs) if (going ? a.playState !== 'running' : a.playState === 'running') going ? a.play() : a.pause();
}
document.addEventListener('visibilitychange', () => level());

Object.assign(I, {
  lyrics: '<path class="l" d="M4 6h11M4 11h7M4 16h5"/><path class="l" d="M15.500 18.500V9.500l4.500 1.500"/><circle cx="13.700" cy="18.300" r="2.200"/>',
  sun: '<circle class="l" cx="12" cy="12" r="4"/><path class="l" d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  moon: '<path class="l" d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  auto: '<circle class="l" cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z"/>',
  size: '<path class="l" d="M3 18 7.500 7 12 18M4.500 14.500h6M14 18l3-7.500 3 7.500M15 15.500h4"/>',
  minus: '<path class="l" d="M6 12h12"/>', plus: '<path class="l" d="M6 12h12M12 6v12"/>',
});
Object.assign(ACT, {
  mode: () => { S.mode = { auto: 'day', day: 'night', night: 'auto' }[S.mode]; store.set('mode', S.mode); render(); alunAfter(); toast($('#mode').title); },
  sing: () => glide(() => { if (S.stage) S.sing = !S.sing; else { S.sing = true; S.stage = true; } paintAll(); syncLyrics(true); }, true),
  lsize: () => { S.lsize = { 1: 1.25, 1.25: .8, .8: 1 }[S.lsize] || 1; store.set('lsize', S.lsize); $('.lyrics').style.setProperty('--ls', S.lsize); gauge(); syncLyrics(true); toast(`${{ .8: 'Small', 1: 'Medium', 1.25: 'Large' }[S.lsize]} lyrics`); },
  loff: v => { S.loff = +v ? Math.max(-5, Math.min(5, S.loff + +v)) : 0; const all = store.get('timing', {}); delete all[S.now]; if (S.loff) all[S.now] = S.loff; store.set('timing', Object.fromEntries(Object.entries(all).slice(-300))); render(); syncLyrics(true); toast(S.loff ? `Lyrics ${Math.abs(S.loff).toFixed(2)}s ${S.loff > 0 ? 'later' : 'earlier'}` : 'Lyrics timing is back to normal'); },
});
const nudge = d => { S.pos = Math.max(0, Math.min(TRACKS[S.now].sec - 1, S.pos + d)); tick(); syncLyrics(true); clearTimeout(nudge.t); nudge.t = setTimeout(() => out('seek', S.pos), 350); };
function alunKey(e) {
  const k = e.key.toLowerCase(), box = e.target.closest('input,textarea'); if (box && (box.type !== 'range' || k.startsWith('arrow')) || $('#keys').open) return false;
  if (k === '?') { e.preventDefault(); ACT.keys(); return true; } const go = KEYS.hit(e);
  if (!go) return false; e.preventDefault(); if (!e.repeat || /^(ahead|behind|louder|softer|next|prev)$/.test(go)) KEYS.run(go); return true;
}

const LIT = '.lib li,.tracks li,.mini li', cursor = { x: -1, y: -1 };
const roll = { on: false, t: 0, end() { roll.on = false; relight(); } };
let lit = null, lightRaf = 0;
const within = (run, at) => at[0] + (at[1] - at[0]) * (run?.effect?.getComputedTiming().progress ?? 1);
function beam(ul, y, h, on) {
  const b = ul.beam ||= { y: [0, 0], h: [0, 0], o: [0, 0] }, o = within(b.fade, b.o), cold = o < .02, long = calm.matches ? 1 : 260, by = (frames, duration, easing) => ul.animate(frames, { pseudoElement: '::before', duration, easing, fill: 'both' });
  if (y != null && (cold || b.y[1] !== y || b.h[1] !== h)) {
    const from = cold ? y : within(b.slide, b.y), tall = cold ? h : within(b.slide, b.h), was = b.slide; b.y = [from, y]; b.h = [tall, h];
    b.slide = by([{ transform: `translate3d(0,${from}px,0)`, height: `${tall}px` }, { transform: `translate3d(0,${y}px,0)`, height: `${h}px` }], long, EASE); was?.cancel();
  }
  if (b.o[1] !== on) { const was = b.fade; b.o = [o, on]; b.fade = by([{ opacity: o }, { opacity: on }], calm.matches ? 1 : 200, 'ease'); was?.cancel(); }
}
const unlight = () => { if (lit) beam(lit, null, null, 0); lit = null; };
function relight() {
  if (roll.on || dq?.on) return; const li = cursor.x < 0 ? null : document.elementFromPoint(cursor.x, cursor.y)?.closest(LIT); li && !li.closest('.parting') ? glow(li) : unlight();
}
const relightSoon = () => { if (lit || cursor.x >= 0) lightRaf ||= requestAnimationFrame(() => { lightRaf = 0; relight(); }); };
document.addEventListener('scroll', e => { if (!e.target.matches?.('.side,.main,.scroll')) return; if (!roll.on) { roll.on = true; unlight(); ghost.hide(); } clearTimeout(roll.t); roll.t = setTimeout(roll.end, 110); }, { capture: true, passive: true });
function glow(li) {
  const ul = li.parentElement; if (lit !== ul) { unlight(); lit = ul; }
  beam(ul, li.offsetTop, li.offsetHeight, 1);
}
document.addEventListener('pointerover', e => {
  if (roll.on) return; const li = e.target.closest(LIT); li ? glow(li) : unlight();
  const g = e.target.closest('[data-ghost]'); g ? ghost.show(LISTS[g.dataset.ghost]) : ghost.hide();
});
document.documentElement.addEventListener('pointerleave', () => { cursor.x = -1; unlight(); });

const ghost = {
  x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0,
  show(p) { if (!p || calm.matches) return; const el = $('.ghost'), im = el.firstElementChild, src = COVERS[p.cover].src; if (im.src !== src) im.src = src; if (!el.classList.contains('on')) { this.x = this.tx; this.y = this.ty; el.classList.add('on'); } this.run(); },
  hide() { $('.ghost').classList.remove('on'); },
  run() { if (this.raf) return; let t0 = performance.now(); const step = t => { const dt = Math.min(.032, (t - t0) / 1000) || .016; t0 = t;
    for (const [p, v, to] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { this[v] += (-190 * (this[p] - this[to]) - 20 * this[v]) * dt; this[p] += this[v] * dt; }
    $('.ghost').style.transform = `translate(${this.x}px,${this.y}px) rotate(${Math.max(-9, Math.min(9, this.vx * .012))}deg)`;
    this.raf = Math.hypot(this.x - this.tx, this.y - this.ty) > .3 || Math.hypot(this.vx, this.vy) > 4 ? requestAnimationFrame(step) : 0; }; this.raf = requestAnimationFrame(step); },
};
document.addEventListener('pointermove', e => { cursor.x = e.clientX; cursor.y = e.clientY; ghost.tx = Math.min(innerWidth - 210, e.clientX + 26); ghost.ty = Math.max(50, Math.min(innerHeight - 210, e.clientY - 92)); if ($('.ghost').classList.contains('on')) ghost.run(); });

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

let idleT; const awake = () => { $('.app').classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (S.stage && S.playing && !$('.player').matches(':hover') && !S.sheet && !document.querySelector(':popover-open')) $('.app').classList.add('idle'); }, 3800); };
for (const ev of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(ev, awake, { passive: true });

function underline() { const t = $('.tabs'), b = t?.querySelector('[aria-pressed=true]:not(.ib)'); if (!b) return; const x = b.offsetLeft, w = b.offsetWidth; if (!w) return; const p = t.parentElement; p.style.setProperty('--ux', x + 'px'); p.style.setProperty('--uw', w / 100); }

function fly(el, id) {
  const im = el?.closest?.('li')?.querySelector('.cov'), to = (paneOn() ? $('.panel .mini') : $('[data-act=panel][data-k=panel-btn]'));
  if (!im || !to || calm.matches) return;
  const a = im.getBoundingClientRect(), b = to.getBoundingClientRect(), c = im.cloneNode(); c.className = 'flying'; c.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(c);
  const x = b.left + 26 - a.left - a.width / 2, y = (paneOn() ? Math.min(b.bottom, innerHeight - 170) : b.top + b.height / 2) - a.top - a.height / 2;
  c.animate([{ transform: 'none' }, { transform: `translate(${x * .45}px,${Math.min(0, y) - 70}px) scale(1.25) rotate(-6deg)`, offset: .45, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: `translate(${x}px,${y}px) scale(.45)`, opacity: .2 }], { duration: 620, easing: 'cubic-bezier(.2,.7,.5,1)' }).finished.finally(() => { c.remove(); move($('[data-k=panel-btn] svg'), [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 360 }); });
}

document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.main-play,.pp'); if (!b || calm.matches) return; const r = b.getBoundingClientRect();
  for (const i of [0, 1]) { const s = document.createElement('i'); s.className = 'ripple'; s.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${getComputedStyle(b).borderRadius}`; document.body.append(s);
    const gx = 1 + 44 / r.width, gy = 1 + 44 / r.height; s.animate([{ transform: 'none', opacity: .55 }, { transform: `scale(${gx},${gy})`, opacity: 0 }], { duration: 640, delay: i * 130, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' }).finished.finally(() => s.remove()); }
});

const swell = {
  ul: null, cards: [], x: 0, vx: 0, to: 0, on: 0, von: 0, up: 0, raf: 0,
  over(ul, x) {
    if (this.ul !== ul || !this.cards[0]?.el.isConnected) { this.drop(); this.ul = ul; this.measure(); this.on = 0; }
    if (this.on < .02) { this.x = x; this.vx = 0; } this.to = x; this.up = 1; this.run();
  },
  measure() { const left = e => e ? e.offsetLeft + left(e.offsetParent) : 0; this.cards = [...this.ul.querySelectorAll('.card')].map(el => ({ el, x: left(el) + el.offsetWidth / 2 })); },
  drop() { this.cards.forEach(c => { c.el.style.transform = ''; }); this.cards = []; this.ul = null; },
  run() {
    if (this.raf) return; let last = performance.now();
    const step = t => {
      const dt = clamp((t - last) / 1000, .004, .032); last = t;
      this.vx += (-260 * (this.x - this.to) - 32 * this.vx) * dt; this.x += this.vx * dt;
      this.von += (-150 * (this.on - this.up) - 24.5 * this.von) * dt; this.on += this.von * dt;
      for (const c of this.cards) { const d = (this.x - c.x) / 190, k = Math.exp(-d * d) * this.on; c.el.style.transform = `translate3d(${(-d * Math.exp(-d * d * .8) * this.on * 13).toFixed(2)}px,${(-k * 12).toFixed(2)}px,0) scale(${(1 + k * .07).toFixed(4)})`; }
      if (!this.up && Math.abs(this.on) < .003 && Math.abs(this.von) < .02) { this.raf = this.on = this.von = 0; return this.drop(); }
      this.raf = Math.abs(this.x - this.to) > .1 || Math.abs(this.vx) > 1 || Math.abs(this.on - this.up) > .002 || Math.abs(this.von) > .01 ? requestAnimationFrame(step) : 0;
    };
    this.raf = requestAnimationFrame(step);
  },
};
document.addEventListener('pointermove', e => {
  const ul = !calm.matches && e.pointerType === 'mouse' && e.target.closest?.('.recent');
  if (ul) swell.over(ul, e.clientX); else if (swell.up) { swell.up = 0; swell.run(); }
});
document.documentElement.addEventListener('pointerleave', () => { if (swell.up) { swell.up = 0; swell.run(); } });
addEventListener('resize', () => { if (swell.ul) swell.measure(); });

const bubble = $('.bubble');
document.addEventListener('pointermove', e => {
  const t = e.target.closest?.('.track'); if (!t) return bubble.classList.remove('on');
  const b = t.getBoundingClientRect(), p = clamp((e.clientX - b.left) / b.width, 0, 1), s = p * TRACKS[S.now].sec; let i = L.state === 'synced' && !L.guess ? L.lines.length - 1 : -1; while (i >= 0 && L.lines[i].t > s - S.loff) i--;
  bubble.innerHTML = `<b>${mmss(s)}</b>${i >= 0 && L.lines[i].text ? `<span>${esc(L.lines[i].text)}</span>` : ''}`;
  const w = bubble.offsetWidth / 2; bubble.style.transform = `translate(${clamp(e.clientX, w + 10, innerWidth - w - 10) - w}px,${b.top - bubble.offsetHeight - 10}px)`; bubble.classList.add('on');
});

const drift = { x: 0, y: 0, tx: 0, ty: 0, raf: 0,
  run() { if (this.raf) return; let last = performance.now(); const step = t => { const f = 1 - Math.exp(-Math.min(.05, (t - last) / 1000) * 6); last = t; this.x += (this.tx - this.x) * f; this.y += (this.ty - this.y) * f; sea.querySelector('.sky').style.transform = `translate3d(${this.x.toFixed(2)}px,${this.y.toFixed(2)}px,0)`; this.raf = Math.hypot(this.tx - this.x, this.ty - this.y) > .05 ? requestAnimationFrame(step) : 0; }; this.raf = requestAnimationFrame(step); } };
document.addEventListener('pointermove', e => { if (calm.matches || !S.stage || silk.on || isDay()) return; drift.tx = (.5 - e.clientX / innerWidth) * 26; drift.ty = (.5 - e.clientY / innerHeight) * 16; drift.run(); }, { passive: true });
