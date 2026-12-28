{
  const news = document.createElement('section'), flood = document.createElement('div'), pill = document.createElement('button');
  const HUES = ['field', 'glow', 'sea1', 'sea2', 'ink', 'soft', 'acc', 'onacc'];
  const HOURS = 3600e3, PAGE = 'https://github.com/beduldul/alun/releases/latest';
  const updater = window.updater ??= TA && {
    peek: () => invoke('update_peek'), check: () => invoke('update_check'), fetch: () => invoke('update_fetch'), install: () => invoke('update_install'),
    version: () => TA.app.getVersion(), heard: fn => TA.event.listen('update-progress', e => fn(e.payload)),
  };
  const swells = (...l) => l.map(c => `<i${c && ` class="${c}"`}>${Array.from({ length: Math.ceil(Math.max(innerWidth, screen.width) / 800) + 1 }, (_, i) => `<s style="--n:${i}"></s>`).join('')}</i>`).join('');
  const up = { found: null, part: 0, ready: false, busy: false, error: '', fetching: null, shown: false, mine: '' };

  pill.className = 'fresh'; pill.dataset.act = 'update'; pill.hidden = true;
  pill.innerHTML = '<span class="tank" aria-hidden="true"><i></i></span><b></b>';
  $('.me').before(pill);
  news.className = 'news'; news.setAttribute('aria-label', 'Update'); news.inert = true;
  flood.className = 'flood'; flood.hidden = true; flood.setAttribute('role', 'status'); flood.dataset.tauriDragRegion = '';
  flood.innerHTML = `<div class="rise"><div class="buoy"><i></i></div>${swells('f1', 'f2')}<b></b><div class="f3">${swells('')}</div><div class="f4">${swells('')}</div>${Array.from({ length: 14 }, (_, i) => `<u style="left:${(i * 37 + 9) % 97}%;--s:${5 + i * 5 % 13}px;--d:${-(i * 1.7 % 6).toFixed(1)}s;--t:${(4.4 + i * .9 % 3.6).toFixed(1)}s"></u>`).join('')}</div><div class="say"><h1></h1><p></p></div>`;
  document.body.append(news, flood);

  const head = (v, title) => `<div class="cove" aria-hidden="true"><div class="buoy"><i></i></div><strong>${esc(v)}</strong>${swells('f1', 'f2')}</div><div class="tell"><h2>${title}</h2>`;
  const notes = list => list.length ? `<ul tabindex="0">${list.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '';

  let pane = null, stripT = 0; const strip = () => { pane?.end(); pane = null; }, later = ms => { clearTimeout(stripT); stripT = setTimeout(strip, ms); };
  const risen = (p, then) => p.el.style.opacity && !p.lost && p === pane ? setTimeout(risen, 50, p, then) : then();
  const coat = () => {
    clearTimeout(stripT); const box = news.querySelector('.cove'), kind = silk.on && silk.kind, seen = news.classList.contains('on'); if (!box) return; const old = pane && (pane.lost || pane.kind !== kind) ? pane : null; if (old) pane = null;
    if (kind) { pane ||= silk.peep(348, 132, nowCover(), isDay(), kind, true); if (pane.el.parentNode !== box) { const under = [...box.querySelectorAll('canvas')].at(-1); under ? under.after(pane.el) : box.prepend(pane.el); } }
    const cloth = () => box.classList.toggle('cloth', !!pane && !pane.lost); if (!old && box.classList.contains('cloth') === !!kind) return; if (!seen || old?.lost) { old?.end(); return cloth(); }
    if (kind) return void risen(pane, () => { cloth(); if (old) setTimeout(old.end, 520); }); cloth(); const bye = move(old.el, [{ opacity: getComputedStyle(old.el).opacity }, { opacity: 0 }], { duration: 480, fill: 'forwards' }); bye ? bye.finished.catch(() => {}).finally(old.end) : old.end();
  };
  function draw() {
    const f = up.found; if (!f) return;
    pill.querySelector('b').textContent = up.ready ? 'Update ready' : 'Update';
    pill.style.setProperty('--fill', up.ready ? 1.6 : .12 + up.part / 100 * .7); pill.classList.toggle('ready', up.ready);
    const note = up.error || (f.stuck ? 'Move Alun to your Applications folder, open it from there, and update again.' : 'Alun closes and opens again by itself. Your music pauses for a moment.');
    const html = `${head(f.version, up.ready || f.stuck || up.error ? 'A new Alun is ready' : 'A new Alun is on its way')}${notes(f.notes)}<p>${note}</p>
      <div class="dacts"><button class="quiet" data-act="updatelater">Later</button>${f.stuck || up.error.includes('GitHub') ? '<button class="main-play" data-act="updatepage">Open GitHub</button>' : `<button class="main-play" data-act="updatego">${up.error ? 'Try again' : 'Update now'}</button>`}</div></div>`;
    if (news.dataset.for !== html) { news.dataset.for = html; news.innerHTML = html; if (news.classList.contains('on') || pane) coat(); }
  }

  let hide = 0, wet = false;
  const warm = on => { if (wet) return; if (on) { wash(hues()); water.at = water.v = 0; put(); clearTimeout(laying); if (silk.on) laying = setTimeout(() => lay(silk.cloth(), -.3), 700); } else fold(); flood.hidden = !on; };
  const show = (on, linger) => {
    clearTimeout(hide); warm(on); on ? coat() : later(700); news.classList.toggle('on', on); news.inert = !on; pill.setAttribute('aria-expanded', on);
    if (on && linger) hide = setTimeout(() => news.matches(':hover,:focus-within') ? show(true, linger) : show(false), linger);
  };
  const busy = () => S.stage || document.hidden || wet || document.querySelector('dialog[open]');
  const announce = () => { if (up.shown || !up.found) return; if (busy()) return setTimeout(announce, 4000); coat(); later(4000); setTimeout(() => { if (up.shown) return; if (busy()) return announce(); up.shown = true; show(true, 12000); }, silk.on ? 500 : 0); };
  function arrive() {
    if (!pill.hidden) return;
    const near = [...pill.parentElement.children].filter(el => el !== pill && el.offsetWidth), was = near.map(el => el.getBoundingClientRect().left);
    pill.hidden = false;
    near.forEach((el, i) => { const d = was[i] - el.getBoundingClientRect().left; if (d) move(el, [{ transform: `translate3d(${d}px,0,0)` }, { transform: 'none' }], { duration: 620 }); });
    move(pill, [{ opacity: 0, transform: 'translate3d(0,-22px,0) scale(.8)' }, { opacity: 1, transform: 'translate3d(0,3px,0) scale(1.03)', offset: .55 }, { opacity: 1, transform: 'none' }], { duration: 720, delay: 120, fill: 'backwards' });
  }

  const fetchIt = () => (up.fetching ??= updater.fetch().then(() => { up.ready = true; up.part = 100; up.error = ''; }).finally(() => { up.fetching = null; draw(); }));
  async function look() {
    const f = await updater.check(); if (!f) return null;
    if (f.version !== up.found?.version) Object.assign(up, { found: f, part: 0, ready: false, error: '', shown: false });
    draw(); arrive(); if (!f.stuck && !up.ready) fetchIt().then(announce, () => {}); else announce();
    return f;
  }

  let sheet = null, laying = 0;
  const lay = (cloth, hem) => { clearTimeout(laying); if (sheet || !cloth) return; sheet = silk.sheet(cloth, hem); if (!sheet) return; flood.classList.add('cloth'); flood.lastChild.before(sheet.el); put(); };
  const fold = () => { clearTimeout(laying); sheet?.end(); sheet = null; flood.classList.remove('cloth'); silk.rest(false); };
  const water = { at: 0, to: 0, v: 0, on: false, done: null };
  function flow(t0) {
    const step = t => {
      const dt = Math.min((t - t0) / 1000, .032); t0 = t;
      water.v += ((water.to - water.at) * 13 - water.v * 6.6) * dt; water.at += water.v * dt;
      if (Math.abs(water.to - water.at) < .002 && Math.abs(water.v) < .01) { water.at = water.to; water.v = 0; }
      put(); if (Math.abs(water.to - water.at) < .012) { water.done?.(); water.done = null; }
      if (water.at !== water.to) return requestAnimationFrame(step);
      water.on = false;
    };
    requestAnimationFrame(step);
  }
  const put = () => { if (sheet?.lost) fold(); if (sheet) return sheet.hem(water.at * 1.24 - .14, Math.min(.03, Math.abs(water.v) * .016)); flood.firstChild.style.transform = `translate3d(0,${((1 - water.at) * (innerHeight + 170) - 170).toFixed(2)}px,0)`; };
  const rise = to => new Promise(done => {
    water.to = to; water.done?.(); water.done = done;
    if (calm.matches) { water.at = to; water.v = 0; put(); water.done = null; return done(); }
    if (!water.on) { water.on = true; flow(performance.now()); }
  });
  addEventListener('resize', () => { if (!flood.hidden) put(); });
  const tell = (h, p) => {
    const a = flood.querySelector('h1:not(.gone)'), b = flood.querySelector('.say p'); if (b.textContent !== p) b.textContent = p; if (a.textContent === h) return; const was = a.textContent; a.textContent = h; if (!was || calm.matches || !flood.classList.contains('deep')) return;
    const old = a.cloneNode(); old.className = 'gone'; old.textContent = was; a.before(old); const o = { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' };
    move(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(0,-22px,0)' }], { ...o, fill: 'forwards' })?.finished.finally(() => old.remove()); move(a, [{ opacity: 0, transform: 'translate3d(0,22px,0)' }, { opacity: 1, transform: 'none' }], o);
  };
  const beat = () => flood.getAnimations({ subtree: true }).forEach(a => { if (a.animationName) a.currentTime = Date.now() % 36e5; });
  const wash = hues => { for (const k in hues) flood.style.setProperty('--' + k, hues[k]); };
  const hues = () => { const c = getComputedStyle(document.documentElement), h = Object.fromEntries(HUES.map(k => [k, c.getPropertyValue('--' + k)])), cloth = silk.cloth(); if (cloth) h.sea2 = cloth.plain; return h; };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const drain = async () => { flood.classList.remove('deep', 'full', 'brim'); silk.rest(false); await rise(0); fold(); flood.hidden = true; flood.classList.remove('wet'); wet = false; };

  pill.addEventListener('pointerenter', () => { if (news.classList.contains('on')) return; coat(); later(8000); }); { const lay = ACT.ground; ACT.ground = v => { lay(v); if (news.classList.contains('on')) coat(); }; }
  ACT.update = () => { draw(); show(!news.classList.contains('on')); };
  ACT.updatelater = () => show(false);
  ACT.updatepage = () => { show(false); window.open(PAGE); };
  ACT.updatego = async () => {
    if (up.busy || !up.found) return; up.busy = true; up.error = ''; show(false);
    const skin = hues(), cloth = silk.cloth(), v = up.found.version;
    wet = true; wash(skin); water.at = water.v = 0; lay(cloth, -.3); put(); flood.hidden = false; flood.classList.add('wet'); beat(); silk.rest(true);
    if (S.playing && !S.remote) ACT.toggle();
    tell('Updating Alun', up.ready ? `Version ${v}` : `Downloading ${up.part}%`);
    try {
      const lift = rise(.66); await pause(520); flood.classList.add('deep'); await lift;
      if (!up.ready) await fetchIt();
      tell('Updating Alun', `Version ${v}`); flood.classList.add('full'); await rise(1);
      store.set('updated', { version: v, notes: up.found.notes, hues: skin, cloth });
      tell('Opening the new Alun', `Version ${v}`); await pause(1400);
      flood.classList.add('brim'); if (HERE !== 'This Mac' || await TA?.window.getCurrentWindow().isFullscreen()) { flood.classList.add('dusk'); await pause(460); } await updater.install();
    } catch (e) {
      store.set('updated', null); up.error = String(e.message || e); flood.classList.remove('dusk'); await drain(); draw(); show(true);
    }
    up.busy = false;
  };

  const word = $('.ver span'), ask = $('.ver button');
  ACT.checkup = async () => {
    ask.disabled = true; word.textContent = 'Checking…';
    try { const f = await look(); word.textContent = f ? `Alun ${f.version} is available` : `Alun ${up.mine} is up to date`; if (f) { $('#connect').close(); up.shown = true; show(true); } }
    catch (e) { word.textContent = String(e.message || e); }
    ask.disabled = false;
  };

  const landed = v => [...flood.querySelector('.say').children].forEach((el, i) => { el.textContent = ['Opening the new Alun', `Version ${v}`][i]; });
  async function greet(last) {
    wash(last.hues); water.at = water.to = 1; put(); flood.hidden = false; flood.classList.add('deep', 'full');
    landed(last.version);
    const until = performance.now() + 4500; await pause(1100);
    while (S.loading && performance.now() < until) await pause(80);
    await pause(300); await drain();
    news.dataset.for = ''; news.innerHTML = `${head(last.version, 'You’re up to date')}${notes(last.notes)}<div class="dacts"><button class="main-play" data-act="updatelater">Done</button></div></div>`; show(true, 14000);
  }

  document.addEventListener('pointerdown', e => { if (news.classList.contains('on') && !e.target.closest('.news,.fresh')) show(false); });
  addEventListener('keydown', e => { if (wet) { e.preventDefault(); return e.stopImmediatePropagation(); } if (e.key === 'Escape' && news.classList.contains('on')) { e.stopImmediatePropagation(); show(false); } }, true);

  if (updater) {
    const last = store.get('updated'), quiet = () => { if (up.busy) return; tried = Date.now(); look().catch(() => {}); };
    let tried = 0, peeked = 0; const peek = async () => {
      if (up.busy || document.hidden || Date.now() - peeked < 9000) return; peeked = Date.now(); const v = await updater.peek?.().catch(() => null);
      if (v && (v !== up.found?.version || !up.ready && !up.fetching && Date.now() - tried > 3e5)) quiet();
    };
    store.set('updated', null);
    if (last?.hues) { wet = true; flood.hidden = false; flood.classList.add('wet', 'brim', 'deep', 'full'); wash(last.hues); landed(last.version); water.at = water.to = 1; if (last.cloth && silk.on) { lay(last.cloth, 1.1); silk.rest(true); } put(); beat(); window.awash = last.hues.sea2; if (TA && !window.relay) { flood.classList.add('dusk'); window.seen = () => flood.classList.remove('dusk'); setTimeout(window.seen, 5000); } }
    updater.version().then(v => {
      up.mine = v; word.textContent = `Alun ${v}`; $('.ver').hidden = false;
      if (last?.version === v) greet(last); else if (last) drain();
    });
    updater.heard(part => { up.part = part; draw(); if (up.busy && !up.ready) { tell('Updating Alun', `Downloading ${part}%`); if (flood.classList.contains('deep')) rise(.66 + part / 100 * .2); } });
    setTimeout(quiet, 5000); setInterval(quiet, 3 * HOURS); setInterval(peek, 30000); document.addEventListener('visibilitychange', peek); addEventListener('focus', peek); addEventListener('online', () => setTimeout(quiet, 3000));
  }
}
