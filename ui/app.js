const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const wide = () => innerWidth >= 1120;

const S = {
  now: 'none', playing: false, pos: 96, queue: [], recent: [], loading: true,
  liked: new Set(), hist: [{ v: 'home' }], hi: 0,
  tab: 'queue', panel: false, mode: 'auto', sing: true, lsize: 1, loff: 0, shuffle: false, repeat: 'off', ctx: null, vol: 70, device: HERE,
};
const clock = { b: S.pos, at: performance.now(), on: S.playing };
Object.defineProperties(S, {
  pos: { get: () => clock.on && !clock.wait ? clock.b + (performance.now() - clock.at) / 1000 : clock.b, set: v => { clock.b = v; clock.at = performance.now(); } },
  playing: { get: () => clock.on, set: v => { clock.b = S.pos; clock.at = performance.now(); clock.on = !!v; } },
});
const out = (...a) => S.live && typeof sendCmd === 'function' ? sendCmd(...a) : null;
const view = () => S.hist[S.hi], paneOn = () => S.stage ? !!S.sheet : S.panel;
const idle = () => !!TRACKS[S.now].idle;

const I = {
  play: '<path d="M7 4.5v15l12.5-7.5z"/>', pause: '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/>',
  next: '<path d="M5 5v14l10-7zM16.5 5h2.7v14h-2.7z"/>', prev: '<path d="M19 5v14L9 12zM4.8 5h2.7v14H4.8z"/>',
  shuffle: '<path class="l" d="M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c2 0 3.300-1.600 4.400-3.500M13.600 9.500C14.600 8 15.800 7 17.500 7H21M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500"/>',
  repeat: '<path class="l" d="M4 12V9.500A2.500 2.500 0 0 1 6.500 7H20M17.500 4.500 20 7l-2.500 2.500M20 12v2.500a2.500 2.500 0 0 1-2.500 2.500H4M6.500 14.500 4 17l2.500 2.500"/>',
  heart: '<path class="l" d="M12 20C5 15 3.500 11.500 4.200 8.500 5.100 5 10 4.300 12 8c2-3.700 6.900-3 7.800.500.700 3-.800 6.500-7.800 11.500z"/>',
  search: '<circle class="l" cx="10.500" cy="10.500" r="6"/><path class="l" d="m15 15 5 5"/>',
  back: '<path class="l" d="m14.500 5-7 7 7 7"/>', fwd: '<path class="l" d="m9.500 5 7 7-7 7"/>',
  home: '<path class="l" d="M4 11 12 4l8 7v9h-5.500v-5.500h-5V20H4z"/>',
  queue: '<path class="l" d="M4 6h16M4 11h16M4 16h9M17 14v6l4-3z"/>',
  device: '<rect class="l" x="7" y="3" width="10" height="18" rx="2.500"/><path class="l" d="M11 17.500h2"/>',
  mac: '<rect class="l" x="5" y="5" width="14" height="10" rx="1.500"/><path class="l" d="M2.500 18.500h19"/>',
  vol: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="l" d="M15 9a4 4 0 0 1 0 6M17.500 6.500a8 8 0 0 1 0 11"/>',
  expand: '<path class="l" d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  mini: '<rect class="l" x="3" y="5" width="18" height="14" rx="2.500"/><rect x="12" y="11.500" width="6.500" height="5" rx="1"/>',
  close: '<path class="l" d="m6 6 12 12M18 6 6 18"/>',
};
const isAlun = d => d === 'Alun' || d === 'Alun Lossless';
const dev = d => d === HERE || isAlun(d) || S.types?.[d] === 'Computer' ? 'mac' : S.types?.[d] === 'Speaker' ? 'vol' : 'device';
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const shuffled = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const duo = () => `<span class="duo">${ic('play')}${ic('pause')}</span>`;
const playBtn = (act, on, k) => `<button class="main-play${on ? ' on' : ''}" data-act="${act}" data-k="${k}" aria-label="${on ? 'Pause' : 'Play'}">${duo()}<span class="duo" aria-hidden="true"><b>Play</b><b>Pause</b></span></button>`;
const btn = (act, icon, label, o = {}) => `<button class="ib ${o.cls || ''}" data-act="${act}" data-k="${o.k || act}" aria-label="${esc(label)}" title="${esc(label)}"${o.on == null ? '' : ` aria-pressed="${o.on}"`}${o.off ? ' disabled' : ''}>${ic(icon)}</button>`;
const load = u => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); };
const hd = c => COVERS[c].ready ? COVERS[c].hd || COVERS[c].src : COVERS[c].src;
const prep = c => c.prep ||= (c.hd && load(c.hd).then(() => { c.ready = true; if (c === nowCover()) hdSoon(); }), Promise.race([Promise.all([c.job, load(c.src)]), new Promise(r => setTimeout(r, 450))]).then(() => { c.ok = true; }));
let hdT; const hdSoon = () => { clearTimeout(hdT); hdT = setTimeout(() => preparing ? hdSoon() : paintAll(), 90); };
const cov = (c, cls = '') => `<img class="cov ${cls}" src="${esc(cls.includes('big') ? hd(c) : COVERS[c].src)}" alt="" decoding="sync" draggable="false">`;

const rec = (c, on) => `<div class="rec ${on ? 'out' : ''}"><i class="disc"><b></b></i>${cov(c, 'big')}</div>`;

const parts = t => { const m = t.match(/^(.+?)\s*[([]((?:feat|ft|with)\b.*?)[)\]]/i) || t.match(/^(.+?) - (.+)$/); return m ? [m[1], m[2]] : [t, '']; };
const big = (t, tag = 'h1') => { const [a, f] = parts(t); return `<${tag} class="fit" data-fit="${esc(a)}" aria-label="${esc(t)}">${esc(a)}</${tag}>${f ? `<p class="feat">${esc(f)}</p>` : ''}`; };
const MOST_UP = 80, depth = () => Math.min(MOST_UP, Math.max(Math.ceil(innerHeight / 50), reach)); let reach = 0;
const spotOf = x => { if (!x?.nodeType) return S.queue[+x] ? +x : -1; const li = x.closest('li'), at = [...li.parentElement.children].indexOf(li), id = li.dataset.id; return S.queue[at] === id ? at : S.queue.indexOf(id); };
const lineOf = id => { const x = TRACKS[id]; return `<li data-id="${id}"><button data-act="${S.tab === 'queue' ? 'jump' : `play:${id}:recent`}" data-k="p-${id}">${cov(x.cover)}<span class="ti"><span class="nm">${esc(x.title)}</span><span class="sub">${esc(x.artist)}</span></span></button>${S.tab === 'queue' ? btn('unqueue', 'close', `Remove ${x.title} from the queue`, { k: `uq-${id}`, cls: 'hov' }) : ''}</li>`; };
function panel() {
  const t = TRACKS[S.now], all = S.tab === 'queue' ? S.queue : S.recent, ids = all.slice(0, depth()), from = LISTS[S.ctx], like = S.radio && TRACKS[S.radio.seed];
  return `<div class="tabs"><button data-act="tab:queue" data-k="tab-q" aria-pressed="${S.tab === 'queue'}">Queue</button><button data-act="tab:recent" data-k="tab-r" aria-pressed="${S.tab === 'recent'}">Recent</button><button data-act="tab:moments" data-k="tab-m" aria-pressed="${S.tab === 'moments'}">Moments</button>${btn('panel', 'close', 'Close', { k: 'panel-x' })}</div>
  <div class="scroll">${S.tab === 'queue' && !t.idle ? `<h3>Playing${from ? ` from <button class="lnk" data-act="open:${from.id}">${esc(from.name)}</button>` : ''}</h3><div class="np">${cov(t.cover)}<div class="ti words"><span class="nm">${esc(t.title)}</span><span class="sub">${who(t)}</span></div></div><div class="hd"><h3>Next up</h3>${ids.length ? '<span><button class="morebtn" data-act="saveq" data-k="saveq">Save</button><button class="morebtn" data-act="clearq" data-k="clearq">Clear</button></span>' : ''}</div>${like && S.now !== like.id ? `<p class="seed">Songs like ${esc(parts(like.title)[0])}</p>` : ''}` : ''}
  ${S.tab === 'moments' ? momentList() : ids.length ? `<ul class="mini ${S.tab === 'queue' ? 'q' : ''}">${ids.map(lineOf).join('')}</ul>${all.length > MOST_UP && ids.length === MOST_UP ? `<p class="empty">And ${songs(all.length - ids.length)} more</p>` : ''}` : `<p class="empty">${S.tab === 'queue' ? t.idle ? 'Songs you queue show up here.' : S.radio?.busy ? 'Finding songs like this one…' : 'Nothing queued. Right-click a song to add it.' : 'Songs you play show up here.'}</p>`}</div>`;
}

const mini = () => { const t = TRACKS[S.now]; return `${cov(t.cover)}<div class="ti"><span class="nm">${esc(t.title)}</span><span class="sub">${esc(t.artist)}</span></div>${btn('toggle', S.playing ? 'pause' : 'play', S.playing ? 'Pause' : 'Play', { k: 'm-toggle' })}${btn('next', 'next', 'Next', { k: 'm-next' })}${btn('mini', 'close', 'Close mini player', { k: 'm-x' })}`; };

function player() {
  const t = TRACKS[S.now], pos = t.idle ? 0 : S.pos, sec = t.idle ? 0 : t.sec;
  return `<div class="cur${t.idle ? ' none' : ''}"><button class="up" data-act="stage" data-k="stage" aria-label="Expand" title="Expand" aria-expanded="${!!S.stage}">${cov(t.cover)}</button><div class="ti"><span class="nm">${albId(t) ? `<button class="lnk" data-act="${t.ep ? 'show' : 'album'}:${albId(t)}" title="Go to ${esc(t.album)}">${esc(t.title)}</button>` : esc(t.title)}</span><span class="sub">${t.idle ? S.live ? 'Pick a song to start' : S.loading ? '' : 'Log in to start' : who(t, 'button')}</span></div>${t.idle ? '' : btn(`like:${S.now}`, 'heart', S.liked.has(S.now) ? 'Remove from Liked songs' : 'Add to Liked songs', { on: S.liked.has(S.now), k: 'like-now' }) + btn(`song:${S.now}`, 'more', 'More', { k: 'more-now' })}</div>
  <div class="ctl"><div class="bs">${t.ep ? btn('hop:-15', 'back15', 'Back 15 seconds') : btn('shuffle', 'shuffle', 'Shuffle', { on: S.shuffle })}${btn('prev', 'prev', 'Previous')}<button class="ib pp${S.playing ? ' on' : ''}" data-act="toggle" data-k="toggle" aria-label="${S.playing ? 'Pause' : 'Play'}" title="${S.playing ? 'Pause' : 'Play'}">${duo()}</button>${btn('next', 'next', 'Next')}${t.ep ? btn('hop:15', 'fwd15', 'Forward 15 seconds') : btn('repeat', S.repeat === 'track' ? 'once' : 'repeat', { off: 'Repeat', context: 'Repeating this list', track: 'Repeating this song' }[S.repeat], { on: S.repeat !== 'off' })}</div>
  <div class="seek"><span id="pos">${mmss(pos)}</span><div class="track"><span class="wv"><span class="run"><span><i class="wave"></i></span></span><span class="left"></span></span><input id="seek" type="range" min="0" max="${t.sec}" step=".1" value="${pos}" ${t.idle ? 'disabled' : ''} aria-label="Seek" data-k="seek"><span class="marks">${marks()}</span><span class="knob"><b></b></span></div><span>${mmss(sec)}</span></div></div>
  <div class="ext2">${S.sleep ? `<button class="dev" data-act="sleep" data-k="sleep" title="Sleep timer">${ic('timer')}<span>${sleepLeft()}</span></button>` : ''}<button class="dev" data-act="devices" data-k="devices" aria-haspopup="true">${ic(dev(S.device))}<span class="${S.hifi && S.device === 'Alun Lossless' ? 'hifi' : ''}" title="${esc(S.device === 'Alun Lossless' && S.hifi || S.device)}">${S.hifi && S.device === 'Alun Lossless' ? esc(S.hifi.split(',')[0]) : esc(S.device)}</span></button>${btn('eq', 'tone', 'Alun EQ', { on: !!window.tonic?.on, k: 'eq-btn' })}${btn('mini', 'mini', 'Mini player', { on: !!S.mini, k: 'mini-btn' })}${btn('panel', 'queue', 'Queue', { on: paneOn(), k: 'panel-btn' })}<span class="vol ${S.novol ? 'off' : ''}">${btn('mute', S.vol ? 'vol' : 'mute', S.vol ? 'Mute' : 'Unmute')}<input id="vol" type="range" min="0" max="100" value="${S.vol}" ${S.novol ? 'disabled title="This device sets its own volume"' : ''} aria-label="Volume" data-k="vol" style="--p:${S.vol}%"></span></div>`;
}

function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.matches('.peek') && b.matches('.peek') || a.matches('.eqsea') && b.matches('.eqsea')) return;
  const same = a.dataset.fit != null && a.dataset.fit === b.dataset.fit;
  const own = a.matches('.lib,.tracks,.mini,.recent .card'); if (own && a.style.padding !== b.style?.padding) a.style.padding = b.style.padding;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'data-dry' && name !== 'data-late' && name !== 'data-lost' && !((same || own) && name === 'style')) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(own && name === 'style')) a.setAttribute(name, value);
  if (a.nodeName === 'INPUT' && !a.matches(':active')) a.value = b.getAttribute('value') ?? '';
  if (!same) kids(a, b);
}
function kids(a, b) {
  let x = [...a.childNodes].filter(n => !n.classList?.contains('going')); const y = [...b.childNodes];
  if (y.length && y.every(n => n.dataset?.id) && x.some(n => n.dataset?.id)) {
    const have = new Map(); x.forEach(n => { const k = n.dataset?.id; have.has(k) ? have.get(k).push(n) : have.set(k, [n]); });
    const own = a.matches('.mini'), now = y.map(n => { const old = have.get(n.dataset.id)?.shift(), raw = own && n.outerHTML; if (!old) { n.raw = raw; n.fresh = true; return n; } if (!raw || old.raw !== raw) { old.raw = raw; morph(old, n); } return old; });
    have.forEach(l => l.forEach(n => n.remove()));
    now.forEach((n, i) => { const at = a.children[i]; if (at !== n) a.insertBefore(n, at || null); });
    return;
  }
  if (a.matches?.('.tools')) {
    const sign = n => n.dataset.k || n.className, have = new Map(x.map(n => [sign(n), n])), now = y.map(n => { const k = sign(n), old = have.get(k); if (!old) return n; have.delete(k); morph(old, n); return old; });
    have.forEach(n => n.remove()); now.forEach((n, i) => { const at = a.children[i]; if (at !== n) a.insertBefore(n, at || null); }); return;
  }
  y.forEach((n, i) => x[i] ? morph(x[i], n) : a.append(n));
  x.slice(y.length).forEach(n => n.remove());
}
const paint = (sel, html) => { const el = $(sel); if (el.html === html) return; if (filling?.el === el) filling.end(); el.html = html; const t = document.createElement('template'); t.innerHTML = html; kids(el, t.content); };

const quiet = matchMedia('(prefers-reduced-motion:reduce)');
let quietNow = quiet.matches; quiet.addEventListener('change', () => { quietNow = quiet.matches; });
const calm = { get matches() { return SET.still ?? (HERE === 'This Mac' && quietNow); } };
const PAGES = { home: () => alunHome(), search: v => search(v.q), top: () => topPage(), list: v => list(v.id) };
const EASE = 'cubic-bezier(.23,1,.32,1)';
const move = (el, frames, o) => calm.matches || !el ? null : el.animate(frames, { duration: 260, easing: EASE, ...o });

const places = () => { const seen = {}, m = new Map(); document.querySelectorAll('.mini.q li').forEach(li => { const k = li.dataset.id + '#' + (seen[li.dataset.id] = (seen[li.dataset.id] || 0) + 1); const b = li.getBoundingClientRect(); m.set(k, [li, b.top, b]); }); return m; };
function leaveBehind(el, up, at, wrap) {
  const box = wrap ? wrap.cloneNode(false) : el; if (wrap) { box.classList.remove('q'); box.append(el); } box.classList.add('going'); box.inert = true; box.setAttribute('aria-hidden', 'true');
  for (const x of [box, ...box.querySelectorAll('[data-k],[data-id]')]) { x.removeAttribute('data-k'); x.removeAttribute('data-id'); }
  box.style.cssText += `;left:0;top:0;width:${at.width}px;height:${at.height}px;padding:0`; up.append(box); const b = box.getBoundingClientRect(); box.style.left = `${at.left - b.left}px`; box.style.top = `${at.top - b.top}px`; return box;
}
const fadeAway = (el, frames, o) => el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, ...frames }], { duration: 200, easing: 'ease-in', fill: 'forwards', ...o }).finished.catch(() => {}).finally(() => el.remove());

function bloom(html) {
  const v = $('.view'), bones = v.html === html || still() || S.stage || /class="[^"]*\bskelq?\b/.test(html) ? null : v.querySelector('.skel,.skelq'); if (!bones) return paint('.view', html);
  const at = bones.getBoundingClientRect(), dim = getComputedStyle(bones).opacity, up = bones.parentElement, had = new Set(up.children); bones.remove(); paint('.view', html); const home = up.isConnected ? up : v;
  let n = 0; for (const el of [...home.children]) if (!had.has(el) && !el.matches('.going') && el.getBoundingClientRect().top < innerHeight) move(el, [{ opacity: 0, transform: 'translate3d(0,12px,0)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 70 + n++ * 45, fill: 'backwards' });
  if (at.width && at.bottom > 0 && at.top < innerHeight) { const g = leaveBehind(bones, v, at); g.animate([{ opacity: dim }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).finally(() => g.remove()); }
}

const ruler = document.createElement('span'); ruler.className = 'ruler'; document.body.append(ruler);
const sizes = new Map();
function measure(txt, at = 100) { const key = at + txt; if (!sizes.has(key)) { ruler.style.fontSize = at + 'px'; ruler.textContent = txt; sizes.set(key, ruler.getBoundingClientRect().width / at); } return sizes.get(key); }
const bends = () => Math.abs(measure('Alun', 40) / measure('Alun') - 1) > .008;
function largest(lines, W, most) { let z = Math.min(most, W / Math.max(...lines.map(x => measure(x)))); if (bends()) for (let i = 0; i < 3; i++) { const at = Math.max(1, Math.round(z)); z = Math.min(most, W / Math.max(...lines.map(x => measure(x, at)))); } return z; }
const inWords = x => x.split(' ').map(w => `<b class="w">${esc(w)}</b>`).join(' ');
function fit() {
  document.querySelectorAll('.fit:not(.going)').forEach(el => {
    const W = el.clientWidth, top = parseFloat(getComputedStyle(el).getPropertyValue('--max')) || 120, H = el.closest('.now') ? Math.min(top, innerHeight * .17) : top, txt = el.dataset.fit, w = txt.split(' ');
    if (!W) return; const key = [txt, W, H, measure(txt)].join('|'); if (el.done === key && el.firstElementChild) return; el.done = key;
    let best = [largest([txt], W, H), [txt]];
    for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], z = largest(l, W, H * .74); if (z > best[0] * 1.12) best = [z, l]; }
    el.style.fontSize = Math.floor(best[0] * .985) + 'px'; el.replaceChildren(...best[1].map(x => { const b = document.createElement('span'); b.innerHTML = inWords(x); return b; }));
  });
}
document.fonts.ready.then(() => { sizes.clear(); fit(); });
document.fonts.addEventListener('loadingdone', e => { if (e.fontfaces?.length && !e.fontfaces.some(f => [...FONTS[FONT].slice(0, 2), 'Mona Sans'].includes(f.family.replaceAll('"', '')))) return; sizes.clear(); fit(); });
new ResizeObserver(fit).observe($('.main'));
let lastTab = S.tab, lastView = '', lastNow = S.now, lastHi = 0, way = 1, lastV = null;
let shade = '';
const nowCover = () => COVERS[S.guest || TRACKS[S.now].cover], theme = () => { const c = nowCover(); return [S.now, S.guest, isDay(), c.h, c.c].join(); };
function render() {
  if (easel) { once = true; return; }
  if (preparing) return void paintEasy();
  if (theme() === shade) return paintAll();
  if (!shade) { prep(nowCover()); shade = theme(); return paintAll(); }
  surge();
}
const numb = (sel, on) => { const el = $(sel); if (el.inert !== on && !curtain.down.has(el)) el.inert = on; };
let later = false, sliding = false, paneWas = null; const settle = () => { if (waves.length) later = true; else render(); };
const AREAS = [
  {
    root: '.player',
    read: c => { c.near = c.changed && !still() ? [...document.querySelectorAll('.player .cur>.ib')].map(e => [e, e.getBoundingClientRect().left]) : []; c.bar = c.changed && !still() ? capture('bar') : null; },
    write: () => { paint('.player', player()); paint('.minip', mini()); $('.minip').hidden = !S.mini; },
    after: c => {
      for (const [el, x] of c.near) { const d = el.isConnected ? x - el.getBoundingClientRect().left : 0; if (Math.abs(d) > .5) move(el, [{ transform: `translate3d(${d}px,0,0)` }, { transform: 'none' }], { duration: 560, easing: RUN.easing }); }
      if (c.changed) release('bar', c.bar);
    },
  },
  {
    root: '.stage',
    read: c => { c.song = c.changed && !still() ? capture('stage') : null; },
    write: () => { paint('.stage', alunStage()); numb('.stage', !S.stage); ['.top', '.side', '.main'].forEach(x => numb(x, !!S.stage)); },
    after: c => { if (S.stage) fit(); if (c.changed) release('stage', c.song); },
  },
  {
    root: '.main',
    read: c => {
      const v = c.v; c.sig = JSON.stringify([v.v, v.id, v.tile]); c.html = c.sig === lastView ? PAGES[v.v](v) : ''; c.page = c.changed && !still() ? capture('view') : null; c.kept = c.page && [...[...document.querySelectorAll('.view>*')].slice(1), ...document.querySelectorAll('.lead .acts')].map(el => [el, el.getBoundingClientRect().top]);
      c.heads = c.sig === lastView && v.v === 'list' && !sliding ? headsNow() : [];
    },
    write: c => {
      const { v, sig } = c; if (sig !== lastView) { if (lastV) { lastV.top = $('.main').scrollTop; lastV.win = win; } win = v.win || glimpse(); lastV = v; if (!v.win) setTimeout(() => lastV === v && rewin(true), still() ? 0 : 760); c.html = PAGES[v.v](v); }
      if (sig !== lastView) { repage(c.html, v.top || 0); if (!v.top) enter(); lastView = sig; lastHi = S.hi; } else if (v.v === 'mixes' && !sliding) flip('.huelist li', () => paint('.view', c.html)); else bloom(c.html);
    },
    after: c => {
      fit(); keepHeads(c.heads); if (c.changed) { document.querySelectorAll('.wordfly').forEach(x => x.land()); release('view', c.page); }
      if (c.kept) for (const [was, y] of c.kept) { const el = was.isConnected || !was.matches('.acts') ? was : $('.lead .acts'); if (!el) continue; const d = y - el.getBoundingClientRect().top; if (el.isConnected && Math.abs(d) > 1) move(el, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 620, ...(el.matches('.acts') && { easing: 'cubic-bezier(.6,0,.2,1)' }) }); }
    },
  },
  {
    root: '.panel',
    read: c => { if (c.changed && !$('.panel .scroll')?.scrollTop) reach = 0; c.next = panel(); c.moved = $('.panel').html !== c.next; c.before = c.moved ? places() : new Map(); c.same = lastTab === S.tab; lastTab = S.tab; c.list = c.changed && !still() ? capture('panel') : null; },
    write: c => { c.open = paneOn(); if (c.moved) paint('.panel', c.next); numb('.panel', !c.open); },
    after: c => {
      const { moved, before, same } = c; if (!same || c.open !== paneWas || !$('.panel').style.getPropertyValue('--uw')) underline(); paneWas = c.open;
      if (moved) for (const [id, [li, top]] of places()) if (before.has(id)) { const d = before.get(id)[1] - top; if (Math.abs(d) > 1) move(li, [{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 520 }); }
      if (moved && same && !still()) { const up = $('.panel .scroll'); let n = 0; for (const [li, , at] of before.values()) if (!li.isConnected && at.width && at.bottom > 60 && at.top < innerHeight && n++ < 14) fadeAway(leaveBehind(li, up, at, Object.assign(document.createElement('ul'), { className: 'mini' })), { transform: `translate3d(0,${way * -14}px,0)` }); }
      const refilled = moved && same && !before.size; if (moved) document.querySelectorAll('.mini.q li').forEach((li, i) => { if (li.fresh || refilled) { li.fresh = false; if (before.size || same && i < 14) move(li, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: before.size ? 0 : i * 16, fill: 'backwards' }); } });
      if (c.changed) release('panel', c.list);
    },
  },
  { root: '.side', write: () => paint('.side', side()) },
];
function setOut() {
  later = false; for (const id of [S.now, S.queue[0], S.queue[1], S.recent[0]]) if (TRACKS[id]) prep(COVERS[TRACKS[id].cover]);
  if (view().v === 'list' && !LISTS[view().id]) S.hist[S.hi] = { v: 'home' };
  const c = { v: view(), key: document.activeElement?.dataset?.k, changed: S.now !== lastNow }; lastNow = S.now; return c;
}
function dressUp(c) {
  const app = $('.app'); if (!preparing) tint(nowCover()); if (!S.stage) S.sheet = false; for (const [k, on] of [['sheet', S.sheet], ['has-panel', S.panel], ['staged', S.stage || ebb], ['laid', S.stage || ebb || readying], ['playing', S.playing], ['sing', S.sing]]) app.classList.toggle(k, !!on); app.dataset.view = c.v.v;
}
function wrapUp(c) {
  const me = $('.me'), mark = S.live ? S.me + S.face : ''; me.className = S.live ? 'me face' : 'me join'; me.hidden = !S.live && S.loading; if (me.mark !== mark) { me.mark = mark; S.live ? me.innerHTML = faceOf() : me.textContent = 'Log in'; } me.title = S.live ? S.me : 'Log in with Spotify';
  const credit = S.live ? 'Music data from Spotify.' : ''; if ($('.main>.src').textContent !== credit) $('.main>.src').textContent = credit;
  $('#cform').hidden = !!S.live; $('#cout').hidden = !S.live; $('#connect').classList.toggle('mine', !!S.live); $('#ctitle').textContent = S.live ? S.me : 'Log in to Spotify';
  $('#back').disabled = S.hi === 0; $('#fwd').disabled = S.hi === S.hist.length - 1;
  if (document.activeElement !== $('#q')) $('#q').value = c.v.v === 'search' ? c.v.q : '';
  selbar(); alunAfter(); print(); window.told?.(); window.tuned?.(); relightSoon();
  if (c.key && document.activeElement === document.body) document.querySelector(`[data-k="${CSS.escape(c.key)}"]`)?.focus({ preventScroll: true });
}
let easel = null, once = false;
const stroke = (c, a) => { a.read?.(c); a.write(c); a.after?.(c); };
const settleUp = () => { const e = easel; easel = null; if (e) { e.left.splice(0).forEach(a => stroke(e.c, a)); wrapUp(e.c); } };
function paintAll() {
  settleUp(); const c = setOut(); for (const a of AREAS) a.read?.(c); dressUp(c); for (const a of AREAS) a.write(c); for (const a of AREAS) a.after?.(c); wrapUp(c);
}
const nextFrame = () => new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
async function paintEasy() {
  if (still() || document.hidden) return paintAll(); settleUp(); const e = easel = { c: setOut(), left: S.stage ? [AREAS[1], AREAS[0], AREAS[3], AREAS[2], AREAS[4]] : [AREAS[0], AREAS[2], AREAS[3], AREAS[4], AREAS[1]] };
  await nextFrame(); if (easel === e) dressUp(e.c);
  while (easel === e && e.left.length) { await nextFrame(); if (easel !== e) return; const a = e.left.shift(); stroke(e.c, a); if (waves.length) dampen(spots($(a.root))); }
  if (easel !== e) return; await nextFrame(); if (easel !== e) return; easel = null; wrapUp(e.c); if (once) { once = false; render(); }
}
function go(v) { S.hist = [...S.hist.slice(0, S.hi + 1), v]; S.hi++; S.sel.clear(); if (!wide()) S.panel = false; render(); }

function play(id, ctx) {
  if (!TRACKS[id]) return;
  if (id !== S.now) S.recent = [S.now, ...S.recent.filter(x => x !== S.now && x !== id)].filter(x => x !== 'none').slice(0, 50);
  const solo = ctx && !LISTS[ctx]; if (ctx) S.radio = null; if (solo) S.queue = S.queue.slice(0, S.qn);
  if (ctx) { S.own = !S.free && (solo || atHome()); S.guess = !S.free && !S.own && S.shuffle; }
  if (ctx && LISTS[ctx]) { const l = orderOf(LISTS[ctx]), own = S.queue.slice(0, S.qn), rest = S.shuffle ? shuffled(l) : l.slice(l.indexOf(id) + 1); S.queue = [...own, ...rest.filter(x => !own.includes(x))]; }
  if (ctx || S.qn) { const at = S.queue.indexOf(id); if (at >= 0 && at < S.qn) S.qn--; }
  S.queue = S.queue.filter(x => x !== id);
  if (ctx) { S.ctx = ctx; S.fed = LISTS[ctx]?.tracks.length; }
  way = 1; S.drop.delete(id); Object.assign(S, { now: id, pos: 0, playing: true }); render(); if (solo) tuneTo(id); topUp();
}
function next() { way = 1; if (!S.queue.length && S.repeat === 'context') goRound(); if (!S.queue.length) { S.playing = false; S.pos = 0; return render(); }
  const id = S.queue.shift(); if (S.qn) S.qn--; play(id); }
function prev() { way = -1; if (S.pos > 3 || !S.recent.length) { S.pos = 0; return render(); }
  const id = S.recent.shift(); if (!idle()) { S.queue.unshift(S.now); if (S.qn) S.qn++; } Object.assign(S, { now: id, pos: 0, playing: true }); render(); }

const SOLID = 'button:not(.tr),.al,.du,h1,h2,h3,p,img,svg,input,label,kbd,.rec,.card,.nm,.sub,.ti,.quick li,.tiles li,.pick li', BOXED = '.quick li,.tiles li,.pick li', SCALED = '.rec,.big-rec,.card,img';
const RUN = { duration: 480, easing: 'cubic-bezier(.32,.72,0,1)' };
function leaves(el, out = new Map()) {
  for (const x of el.children) {
    if (x.matches('.going,.fit')) continue; const b = x.getBoundingClientRect(); if (!b.height) continue;
    x.matches(SOLID) || !x.childElementCount ? out.set(x, b) : leaves(x, out);
  }
  return out;
}
const EASED = [0, .068, .222, .414, .59, .722, .813, .877, .92, .95, .971, .985, .993, .998, 1];
function slideTo(el, a, b) {
  const x = a.left - b.left, y = a.top - b.top, k = b.width ? a.width / b.width : 1; if (Math.abs(x) + Math.abs(y) < 1 && Math.abs(a.width - b.width) < 1) return [];
  if (el.matches(BOXED) && el.firstElementChild && Math.abs(k - 1) > .004) {
    const box = el.firstElementChild, at = EASED.map(p => k + (1 - k) * p), o = { duration: RUN.duration, easing: 'linear' };
    return [move(el, [{ transform: `translate3d(${x}px,${y}px,0)` }, { transform: 'none' }], RUN), move(box, at.map(s => ({ transformOrigin: '0 0', transform: `scaleX(${s})` })), o), ...[...box.children].map(c => { const off = c.offsetLeft; return move(c, at.map(s => ({ transformOrigin: '0 0', transform: `translateX(${off / s - off}px) scaleX(${1 / s})` })), o); })];
  }
  const size = el.matches(SCALED) ? k : el.childNodes.length || !b.height ? 1 : `${k},${a.height / b.height}`; return [move(el, [{ transformOrigin: '0 0', transform: `translate3d(${x}px,${y}px,0) scale(${size})` }, { transformOrigin: '0 0', transform: 'none' }], RUN)];
}
function leavePanel() {
  const p = $('.panel'), at = p.querySelector('.scroll')?.scrollTop, b = p.getBoundingClientRect(), g = p.cloneNode(true); document.querySelector('.leaving')?.remove();
  g.classList.add('leaving'); if (S.sheet) g.classList.add('sheeted'); g.inert = true; g.removeAttribute('data-dry'); g.querySelectorAll('[data-k]').forEach(x => x.removeAttribute('data-k')); g.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`; $('.app').append(g); const s = g.querySelector('.scroll'); if (s) s.scrollTop = at;
  const run = move(g, [{ transform: 'none' }, { transform: `translate3d(${innerWidth - b.left + 30}px,0,0)` }], { ...RUN, fill: 'forwards' }); if (!run) return g.remove(); run.finished.catch(() => {}).finally(() => g.remove()); return run;
}
function slideSheet() {
  const p = $('.panel'); p.veil?.cancel(); p.slide?.cancel(); if (S.sheet) leavePanel(); else document.querySelector('.leaving')?.remove();
  S.sheet = !S.sheet; render(); if (S.sheet) p.slide = move(p, [{ transform: 'translate3d(calc(100% + 30px),0,0)' }, { transform: 'none' }], RUN);
}
let slides = [];
function slidePanel(change) {
  const p = $('.panel'), app = $('.app'); if (still() || !wide()) return change();
  const was = leaves($('.view')), title = $('.view .fit:not(.going)'), said = title && spell(title), before = p.getBoundingClientRect().left, open = !S.panel, gone = open ? null : leavePanel(); if (open) document.querySelector('.leaving')?.remove();
  slides.forEach(a => a?.cancel()); slides = []; $('.main').classList.add('paging'); sliding = true; change(); sliding = false; app.classList.toggle('sliding', open);
  if (open) slides.push(move(p, [{ transform: `translate3d(${Math.min(316, Math.max(0, before < innerWidth - 1 ? before - p.getBoundingClientRect().left : 316))}px,0,0)` }, { transform: 'none' }], RUN));
  const now = leaves($('.view')); const near = r => r.bottom > -40 && r.top < innerHeight + 40;
  for (const [el, b] of now) { const a = was.get(el); if (a ? near(a) || near(b) : false) slides.push(...slideTo(el, a, b)); }
  if (said && title.isConnected) slides.push(...respell(title, said, RUN));
  castOff([gone, ...slides]);
  clearTimeout(slidePanel.t); slidePanel.t = setTimeout(() => { app.classList.remove('sliding'); $('.main').classList.remove('paging'); slides = []; }, RUN.duration + 240);
}

let toastT; const toast = (m, label, fn) => { const t = $('.toast'); t.replaceChildren(m); if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.classList.remove('show'); fn(); }; t.append(b); } t.classList.toggle('ask', !!label); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), label ? 5200 : 2200); };

const fillDevices = () => {
  const d = $('#devices'), r = $('.dev[data-act=devices]').getBoundingClientRect();
  d.innerHTML = `<h3>Play on</h3>${(S.devs?.length ? S.devs.map(d => d.name) : [S.device]).map(x => `<button data-act="device:${encodeURIComponent(x)}" aria-pressed="${x === S.device}">${ic(dev(x))}${esc(x)}</button>`).join('')}${window.speaker && S.live && !S.free && !window.speaker.lossless ? `<button data-act="sound">${ic('vol')}Get lossless sound</button>` : ''}`;
  d.style.left = `${Math.max(8, Math.min(innerWidth - d.offsetWidth - 8, r.left))}px`; d.style.top = `${r.top - d.offsetHeight - 10}px`;
};

let choice = 0;
const ACT = {
  go: v => { if (v === 'top') loadTop(S.range); if (!S.stage) return go({ v }); glide(() => { S.stage = false; go({ v }); }); }, open: (id, el) => { $('#launch').close(); if (LISTS[id]?.kind === 'Top') return ACT.go('top'); const p = LISTS[id]; if (!p) return; fill(id); if (p.tracks.length) know(p.tracks); if (p.kind === 'Album' && p.artists?.[0]) loadDisco(p.artists[0].id, 'album'); if (p.kind === 'Artist') loadDisco(id, p.grp || 'album'); const there = view().id === id, to = () => { S.stage = false; there ? paintAll() : go({ v: 'list', id }); }; if (S.stage) return glide(to); if (!there) dive(el, to); },
  play: (id, ctx) => { $('#launch').close(); if (TRACKS[id].gone) return toast('Spotify can’t play this one'); if (barred(id)) return refuse(id); choice++; if (id === S.now && ctx === S.ctx) return ACT.toggle(); bookmark(); play(id, ctx); return out('play', id, ctx); }, toggle: () => { S.playing = !S.playing; render(); out(S.playing ? 'resume' : 'pause'); },
  next: () => {
    const id = S.queue[0], was = S.now; if (!id && S.own && !S.radio && S.repeat !== 'context') tuneTo(was);
    const r = S.radio; if (!id && r?.busy) { toast('Finding songs like this one…'); return r.busy.then(() => { if (S.radio === r && S.now === was && S.queue.length) ACT.next(); }); }
    if (S.guess && S.remote) return out('next'); const known = plan[0] === id && !starting && !clock.wait && !goal; bookmark(); next(); if (S.free) return out('next', id);
    if (S.now === was && !S.playing) return out(S.own ? 'pause' : 'next'); return known || !S.own && S.remote ? out('next', S.now) : begin(S.now);
  }, prev: () => { const again = S.pos > 3 || !S.recent.length, theirs = S.remote && !S.own && !S.free && S.shuffle; if (!again && theirs) { S.guess = true; pullSoon(); return out('prev'); } if (!again) bookmark(); prev(); again ? out('seek', 0) : begin(S.now); },
  jump: x => { const i = spotOf(x), id = S.queue[i] ?? x?.closest?.('li')?.dataset.id; if (!TRACKS[id]) return; choice++; bookmark(); if (i >= 0) { S.queue.splice(i, 1); if (i < S.qn) S.qn--; } play(id); begin(id); },
  shuffle: async () => {
    const on = S.shuffle = !S.shuffle, p = LISTS[S.ctx], away = S.remote && !S.free && !S.own && !isAlun(S.device); straight = performance.now(); render();
    if (!away && !S.free && !S.radio && !S.own && p?.get && !p.tracks.length && !p.err) { S.own = true; await fill(S.ctx); S.own = p.tracks.length > 0; } if (S.shuffle !== on) return;
    if (away || S.remote && !S.free && !S.radio && !p?.tracks.length && !S.own) { S.own = false; S.guess = true; await out('shuffle', on); return pullSoon(); }
    if (S.remote) S.own = !S.free; reshuffle(); render(); topUp(); if (S.remote && S.mixed && !S.free) { await out('shuffle', false); pullSoon(); }
  },
  stage: () => { if (S.sheet) { leavePanel(); S.sheet = false; $('.app').classList.remove('sheet'); } glide(() => { S.stage = !S.stage; paintAll(); $(S.stage ? '[data-k="stage-x"]' : '[data-k="stage"]')?.focus({ preventScroll: true }); }); },
  mini: () => { S.mini = !S.mini; render(); if (S.mini) { corner(1, 1, true); move($('.minip'), [{ opacity: 0, scale: .92 }, { opacity: 1, scale: 1 }]); } },
  tab: t => {
    if (t === S.tab) return; const order = ['queue', 'recent', 'moments'], d = Math.sign(order.indexOf(t) - order.indexOf(S.tab)) * 18, old = still() ? null : $('.panel .scroll'), at = old?.getBoundingClientRect(), copy = old?.cloneNode(true), top = old?.scrollTop; S.tab = t; render(); const now = $('.panel .scroll'); now.scrollTop = 0; if (!copy) return;
    copy.style.padding = getComputedStyle(now).padding; const pad = copy.style.padding; leaveBehind(copy, $('.panel'), at).style.padding = pad; fadeAway(copy, { transform: `translate3d(${-d}px,0,0)` }, { duration: 140 }); copy.scrollTop = top; move(now, [{ opacity: 0, transform: `translate3d(${d}px,0,0)` }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 70, fill: 'backwards' });
  }, panel: () => { S.stage ? slideSheet() : slidePanel(() => { S.panel = !S.panel; render(); }); if (!paneOn()) $('[data-k="panel-btn"]').focus({ preventScroll: true }); },
  back: () => { S.hi--; render(); recall(); }, fwd: () => { S.hi++; render(); recall(); },
  'focus-search': () => { const v = view(), aim = () => { $('#q').value = ''; $('#q').focus(); }; if (S.stage) return glide(() => { S.stage = false; go({ v: 'search', q: '' }); aim(); }); if (v.v !== 'search' || v.q || v.tile) go({ v: 'search', q: '' }); else $('.main').scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); aim(); },
  devices: () => { const d = $('#devices'); if (d.matches(':popover-open')) return d.hidePopover(); d.showPopover(); fillDevices(); d.querySelector('button').focus(); },
  device: d => { d = decodeURIComponent(d); S.device = S.chosen = d; $('#devices').hidePopover(); render(); $('.dev[data-act=devices]').focus(); toast(`Playing on ${d}`); out('device', d); },
  launch: () => openLaunch(),
};

let sel = 0;
ACT.connect = () => {
  $('#launch').close(); if (newcomer()) return HELLO.on || hello(); const d = $('#connect'); if (d.open) return;
  if (S.live) { $('#cform').hidden = true; $('#cout').hidden = false; d.classList.add('mine'); say(''); $('#cout').innerHTML = profile(); const r = $('.me').getBoundingClientRect(); d.style.setProperty('--ay', `${r.bottom + 10}px`); d.style.setProperty('--ax', `${Math.max(12, innerWidth - r.right - 4)}px`); $('.me').setAttribute('aria-expanded', 'true'); }
  d.showModal(); if (S.live) d.querySelector('.does button').focus({ focusVisible: false });
};
$('#connect').addEventListener('close', () => $('.me').removeAttribute('aria-expanded'));
const faceOf = () => `${esc([...S.me][0].toUpperCase())}${S.face ? `<img alt="" src="${esc(S.face)}" draggable="false">` : ''}`;
const profile = () => `<div class="who"><span class="face">${faceOf()}</span><div><h2>${esc(S.me)}</h2><p>${S.free ? 'Spotify Free' : 'Spotify Premium'}</p></div></div><div class="does">${[['settings', 'gear', 'Settings'], ['myprofile', 'out', 'Open your Spotify profile'], ['leave', 'leave', 'Log out']].map(([a, i, l]) => `<button data-act="${a}">${ic(i)}<span>${l}</span></button>`).join('')}</div>`;
document.addEventListener('error', e => { if (e.target.matches?.('.face img')) { S.face = ''; e.target.remove(); } }, true);
ACT.leave = () => { store.set('past', []); if (ME) store.set(byMe('found'), []); net.leave(); };
function openLaunch() { $('#lq').value = ''; sel = 0; launchList(); $('#launch').showModal(); $('#lq').focus(); }
function launchItems(q) {
  if (!S.live) return [['connect', 'dawn', 'Log in with Spotify', 'to search and play']];
  const key = q.trim().toLowerCase(), near = id => +!TRACKS[id].title.toLowerCase().startsWith(key);
  const own = find(q), r = q.trim() ? own.local && own.tracks.every(near) ? steady(q) : own : { tracks: S.recent.slice(0, 3), lists: HOME.quick.slice(0, 3) };
  const line = (song, id) => song ? [`play:${id}:search`, TRACKS[id].cover, TRACKS[id].title, TRACKS[id].artist] : [`open:${id}`, LISTS[id].cover, LISTS[id].name, LISTS[id].kind];
  if (!key) return [...new Map([...pastFinds().slice(0, 4).map(x => line(x.song, x.it.id)), ...r.tracks.map(id => line(true, id)), ...r.lists.map(id => line(false, id))].map(x => [x[0], x])).values()].slice(0, 7);
  return [...orders(key), ...[...r.tracks].sort((a, b) => near(a) - near(b)).slice(0, 5).map(id => line(true, id)), ...r.lists.slice(0, 4).map(id => line(false, id))];
}
const pending = q => { const k = q.trim().toLowerCase(); return S.live && !!k && S.missed !== k && !!find(q).local; }, hollow = q => S.missed && S.missed === q.trim().toLowerCase() ? 'Alun couldn’t reach Spotify.' : 'No matches.';
function launchList() {
  const it = launchItems($('#lq').value), ul = $('#ll'), seen = $('#launch').open && !still(), had = new Map(seen ? [...ul.children].map(li => [li, li.offsetTop]) : []), tall = seen && ul.offsetHeight;
  const wait = !it.length && pending($('#lq').value); ul.classList.toggle('wait', wait); if (wait && ul.children.length) return ul.querySelectorAll('.sel').forEach(b => b.classList.remove('sel'));
  sel = Math.max(0, Math.min(sel, it.length - 1)); ul.html = null; ul.grow?.cancel();
  paint('#ll', it.map(([a, c, n, s], i) => `<li data-id="${a}"><button tabindex="-1" data-act="${a}" class="${i === sel ? 'sel' : ''}">${cov(c)}<span class="nm">${esc(n)}</span><span class="sub">${esc(s)}</span></button></li>`).join('') || `<li class="empty">${hollow($('#lq').value)}</li>`);
  if (!seen) return; const now = ul.offsetHeight, spots = [...ul.children].map(li => [li, li.offsetTop]);
  for (const [li, y] of spots) if (had.get(li) !== y) move(li, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
  if (tall !== now) ul.grow = move(ul, [{ height: `${tall}px` }, { height: `${now}px` }]);
}

let noClick = false;
const swallow = () => { noClick = true; setTimeout(() => noClick = false); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function beat(el) {
  if (calm.matches || !el?.isConnected) return;
  move(el.querySelector('svg'), [{ scale: .7 }, { scale: 1.32, offset: .45 }, { scale: 1 }], { duration: 420 });
}

const begin = id => { if (!S.remote && atHome()) S.own = true; return out('play', id, S.ctx, true); };
const reorder = (i, to) => { if (i !== to && S.remote && !S.own && !reorder.told) { reorder.told = true; toast('Spotify keeps its own queue order. This only changes the list here.'); } S.queue.splice(to, 0, ...S.queue.splice(i, 1)); render(); };
let dq = null;
document.addEventListener('pointerdown', e => { const li = !e.target.closest('.hov') && e.target.closest('.mini.q li'); if (li && !e.button) dq = { li, y: e.clientY, all: [...li.parentElement.children], i: [...li.parentElement.children].indexOf(li), h: li.offsetHeight }; if (dq) dq.id = dq.li.dataset.id; });
document.addEventListener('pointermove', e => {
  if (!dq) return; const dy = e.clientY - dq.y;
  if (!dq.on) { if (Math.abs(dy) < 6) return; dq.on = true; dq.li.classList.add('drag'); dq.li.parentElement.classList.add('sorting'); dq.li.setPointerCapture(e.pointerId); }
  dq.to = clamp(dq.i + Math.round(dy / dq.h), 0, dq.all.length - 1);
  dq.all.forEach((x, j) => { x.style.transform = j === dq.i ? `translateY(${dy}px)` : j > dq.i && j <= dq.to ? `translateY(${-dq.h}px)` : j < dq.i && j >= dq.to ? `translateY(${dq.h}px)` : ''; });
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, e => { const d = dq; dq = null; if (!d?.on) return; swallow(); $('.panel').html = null; const at = S.queue[d.i] === d.id ? d.i : S.queue.indexOf(d.id), to = d.to + at - d.i; at < 0 || ev !== 'pointerup' ? render() : reorder(at, clamp(to, 0, S.queue.length - 1)); });

const mp = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0 };
const put = () => { $('.minip').style.transform = `translate(${mp.x}px,${mp.y}px)`; };
function corner(cx, cy, jump) {
  const m = $('.minip'), g = 18; mp.cx = cx; mp.cy = cy;
  mp.tx = cx ? innerWidth - m.offsetWidth - g : g; mp.ty = cy ? innerHeight - m.offsetHeight - 118 : 62;
  if (jump || calm.matches) { mp.x = mp.tx; mp.y = mp.ty; return put(); }
  let t0 = performance.now(); cancelAnimationFrame(mp.raf);
  (function step(t) { const dt = Math.min(.032, Math.max(0, (t - t0) / 1000)); t0 = t;
    for (const [p, v, to] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { mp[v] += (-260 * (mp[p] - mp[to]) - 26 * mp[v]) * dt; mp[p] += mp[v] * dt; }
    put(); if (Math.hypot(mp.x - mp.tx, mp.y - mp.ty) > .4 || Math.hypot(mp.vx, mp.vy) > 8) mp.raf = requestAnimationFrame(step); else { mp.x = mp.tx; mp.y = mp.ty; put(); } })(t0);
}
{ const m = $('.minip'); let g = null;
  m.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; cancelAnimationFrame(mp.raf); m.setPointerCapture(e.pointerId); g = { dx: e.clientX - mp.x, dy: e.clientY - mp.y, h: [[e.clientX, e.clientY, e.timeStamp]] }; });
  m.addEventListener('pointermove', e => { if (!g) return; mp.x = e.clientX - g.dx; mp.y = e.clientY - g.dy; g.h.push([e.clientX, e.clientY, e.timeStamp]); g.h = g.h.filter(p => e.timeStamp - p[2] < 90); put(); });
  const end = e => { if (!g) return; const a = g.h[0], b = g.h.at(-1), d = (b[2] - a[2]) / 1000; g = null; mp.vx = d > 0 ? (b[0] - a[0]) / d : 0; mp.vy = d > 0 ? (b[1] - a[1]) / d : 0;
    const px = mp.x + m.offsetWidth / 2 + mp.vx * .2, py = mp.y + m.offsetHeight / 2 + mp.vy * .2; corner(+(px > innerWidth / 2), +(py > innerHeight / 2)); };
  m.addEventListener('pointerup', end); m.addEventListener('pointercancel', end); }

const louder = e => { if (S.novol) return; e.preventDefault(); S.vol = clamp(S.vol - Math.sign(e.deltaY) * 3, 0, 100); const v = $('#vol'); clearTimeout(v.w); v.w = setTimeout(() => out('vol', S.vol), 250); v.value = S.vol; v.style.setProperty('--p', S.vol + '%'); };
document.addEventListener('pointerover', e => { const v = e.target.closest?.('.vol'); if (v && !v.rolls) { v.rolls = true; v.addEventListener('wheel', louder, { passive: false }); } });

document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('asleep', document.hidden));

document.addEventListener('focusin', e => { e.target.byHand = document.documentElement.dataset.by === 'hand'; });
let press = 0, pressed = ''; const tagOf = b => b ? b.dataset.k || b.dataset.act || b.id : '';
addEventListener('keydown', e => { if (!e.key || e.isComposing || e.keyCode === 229) e.stopImmediatePropagation(); }, true);
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, e => { press = performance.now(); pressed = tagOf(e.target.closest?.('button')); }, true);
document.addEventListener('beforetoggle', e => { const p = e.target; if (!p.matches?.('.pop')) return; if (e.newState === 'open') p.from = pressed; else p.shut = performance.now(); }, true);
const justShut = b => [...document.querySelectorAll('.pop')].some(p => p.from && p.from === tagOf(b) && !p.matches(':popover-open') && p.shut >= press - 60);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) { if (e.target.nodeName === 'DIALOG') e.target.close(); return; }
  if (noClick || justShut(b)) return;
  if (b.closest('#ctx')) $('#ctx').hidePopover();
  const [a, ...r] = b.dataset.act.split(':'); ACT[a](...r, b);
});
document.addEventListener('change', e => { if (e.target.id === 'seek') setTimeout(level); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q' || t.id === 'lq') remote(t.value);
  if (t.id === 'q') { view().v === 'search' ? (view().q = t.value, view().tile = null, render()) : go({ v: 'search', q: t.value }); }
  if (t.id === 'lq') { sel = 0; launchList(); }
  if (t.id === 'seek') { S.pos = +t.value; tick(true); clearTimeout(t.w); t.w = setTimeout(() => out('seek', S.pos), 250); }
  if (t.id === 'vol') { clearTimeout(t.w); t.w = setTimeout(() => out('vol', S.vol), 250); S.vol = +t.value; if (S.vol) S.loud = S.vol; t.style.setProperty('--p', S.vol + '%'); }
});
document.addEventListener('keydown', e => {
  if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (HERE === 'This Mac' && e.altKey && e.code === 'Space')) { e.preventDefault(); return $('#launch').open ? $('#launch').close() : openLaunch(); }
  if (e.key === 'F11' && ACT.fullscreen) { e.preventDefault(); return e.repeat || ACT.fullscreen(); }
  if (!$('#launch').open && document.querySelector('dialog[open]')) return;
  if ($('#launch').open) {
    const all = [...$('#ll').querySelectorAll('button')], n = all.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[sel]?.classList.remove('sel'); sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % (n || 1); all[sel]?.classList.add('sel'); all[sel]?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') { e.preventDefault(); $('#ll .sel')?.click(); }
    return;
  }
  if (e.isComposing || e.key === 'Escape' && document.querySelector('.pop:popover-open')) return;
  if (e.key === 'Escape' && S.full) { e.preventDefault(); return ACT.fullscreen(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); return ACT['focus-search'](); }
  if (alunKey(e)) return;
  if (e.key === 'Escape' && S.sel.size) return ACT.selx();
  if (e.key === 'Escape' && S.stage) return S.sheet ? ACT.panel() : ACT.stage();
  if (e.target.id === 'seek' && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { e.preventDefault(); return nudge(/Right|Up/.test(e.key) ? 5 : -5); }
  if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); return ACT.settings(); }
  const typing = e.target.closest('input:not([type=range]),textarea');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !typing && rowsNow && $('.view .tracks')) { e.preventDefault(); S.sel = new Set(rowsNow.ids); return render(); }
  if (/^(Delete|Backspace)$/.test(e.key) && !typing && S.sel.size && view().v === 'list' && (mine(LISTS[view().id]) || view().id === 'liked')) { e.preventDefault(); return ACT.seldrop(); }
  if (/^Arrow(Up|Down)$/.test(e.key) && !e.altKey && e.target.closest('.view .tracks,.view .finds,.lib,.mini')) { const all = [...e.target.closest('ol,ul').children], i = all.indexOf(e.target.closest('li')), to = all[i + (e.key === 'ArrowUp' ? -1 : 1)]; if (to) { e.preventDefault(); to.querySelector('button').focus(); } return; }
  const li = e.altKey && e.target.closest?.('.mini.q li');
  if (li && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const i = [...li.parentElement.children].indexOf(li), to = i + (e.key === 'ArrowUp' ? -1 : 1); if (S.queue[to]) { reorder(i, to); $('.mini.q').children[to].firstChild.focus(); } return; }
  if (e.code === 'Space' && !typing && !e.target.closest('.pop') && !(e.target.closest('button,input') && !e.target.byHand)) { e.preventDefault(); if (!e.repeat) ACT.toggle(); }
});
let wasWide = wide();
addEventListener('resize', () => { if (S.mini) corner(mp.cx, mp.cy, true); if (wide() !== wasWide) { wasWide = wide(); S.panel = wasWide; render(); } });

function tick(only) {
  if (idle()) return level(only);
  const t = TRACKS[S.now], s = $('#seek');
  if (S.pos >= t.sec) { if (S.remote || S.free) S.pos = t.sec - .05; else { S.pos = 0; if (S.repeat !== 'track') return next(); } }
  if (!only && !s.matches(':active')) s.value = S.pos;
  $('#pos').textContent = mmss(S.pos); clearTimeout(tick.next); if (S.playing) tick.next = setTimeout(() => { if (!idle()) $('#pos').textContent = mmss(Math.min(S.pos, TRACKS[S.now].sec)); }, (1 - S.pos % 1) * 1000 + 12);
  level(only); if (only) { syncLyrics(!L.glide); window.told?.(); }
}
window.addEventListener('load', render);
addEventListener('load', () => setInterval(() => { if (S.playing) tick(); insist(); keepGoing(); drowsy(); }, 500));
$('#back').innerHTML = ic('back'); $('#fwd').innerHTML = ic('fwd'); $('.find').insertAdjacentHTML('afterbegin', ic('search'));

$('.quicklaunch kbd').textContent = HERE === 'This Mac' ? '⌘K' : 'Ctrl K';
$('#ll').addEventListener('click', e => { if (e.target.closest('button')) $('#launch').close(); }, true);
$('#ll').addEventListener('pointermove', e => { const all = [...$('#ll').querySelectorAll('button')], i = all.indexOf(e.target.closest('button')); if (i < 0 || i === sel) return; all[sel]?.classList.remove('sel'); all[i].classList.add('sel'); sel = i; });
$('.panel').addEventListener('scroll', e => {
  const s = e.target, all = S.tab === 'queue' ? S.queue : S.recent, from = depth(), ul = s.querySelector?.('.mini'); if (!ul || S.tab === 'moments' || from >= Math.min(MOST_UP, all.length) || s.scrollTop + s.clientHeight * 1.8 < s.scrollHeight) return;
  reach = from + 8; ul.insertAdjacentHTML('beforeend', all.slice(from, depth()).map(lineOf).join('')); if (depth() === MOST_UP) paint('.panel', panel()); else $('.panel').html = panel();
}, { capture: true, passive: true });
