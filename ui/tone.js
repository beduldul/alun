Object.assign(I, { tone: '<path class="l" d="M3 15.500c2.500 0 3-7 5.500-7s2.700 9 5.200 9 2.600-11 7.300-11"/><circle cx="8.500" cy="8.500" r="1.900"/><circle cx="13.900" cy="17.400" r="1.900"/>' });
const tuning = (() => {
  const root = document.documentElement;
  const low = (hz, db, q = .65) => ({ shape: 'low', hz, db, q }), bell = (hz, db, q = .8) => ({ shape: 'bell', hz, db, q }), high = (hz, db, q = .6) => ({ shape: 'high', hz, db, q });
  const SOUNDS = {
    alun: ['Alun', .35, [low(140, 6.2, .7), bell(400, -2.4, .75), bell(1000, 0), bell(3200, 2.2, .7), high(9000, 5.2, .65)]],
    deep: ['Deep', .2, [low(120, 9, .75), bell(360, -2.4, .7), bell(1000, 0), bell(3000, 1.6), high(10000, 3, .65)]],
    warm: ['Warm', .15, [low(170, 4.6, .7), bell(420, 1.4), bell(1100, 0), bell(3600, -2.6), high(8000, -3.6)]],
    voice: ['Voices', 0, [low(130, -4.5, .7), bell(300, -2.4), bell(1700, 3.6, .7), bell(4000, 2.2), high(11000, 1)]],
    bright: ['Bright', .4, [low(110, 2, .7), bell(380, -2), bell(1200, 0), bell(4200, 3), high(8000, 6.4, .65)]],
    unplugged: ['Acoustic', .45, [low(130, 3.4, .7), bell(230, 1.2), bell(700, -1.8), bell(2600, 2.2), high(9000, 4.8, .65)]],
    late: ['Late night', .1, [low(150, 4, .7), bell(300, 0), bell(1200, 1.6), bell(3400, -2.6), high(7500, -4.6)]],
    flat: ['Flat', 0, [low(80, 0), bell(260, 0), bell(1000, 0), bell(3000, 0), high(10000, 0)]],
  };
  const ZONES = [['Deep', 20, 55], ['Bass', 55, 180], ['Body', 180, 700], ['Voice', 700, 2800], ['Clarity', 2800, 7500], ['Air', 7500, 20001]], RANGE = 13, FEW = 8;
  const kept = store.get('tone', {}), copy = l => l.map(b => ({ ...b })), TUNE = { on: true, pick: 'alun', mine: [], adapt: true, full: true, met: false, proven: false, muted: false, room: 1, ...kept };
  const ready = SOUNDS[TUNE.pick]; TUNE.bands = !ready && Array.isArray(kept.bands) && kept.bands.length ? kept.bands.map(TUNER.safe) : copy((ready || SOUNDS.alun)[2]); if (ready) TUNE.space = ready[1]; TUNE.space ??= SOUNDS.alun[1];
  const keep = () => { const { on, pick, mine, adapt, full, met, proven, bands, space, muted, room } = TUNE; store.set('tone', { on, pick, mine, adapt, full, met, proven, bands, space, muted, room }); };
  const TB = window.__TAURI__, onMac = root.classList.contains('mac') || /Mac/.test(navigator.userAgent); let state = 'ready', original = false, sent = '', due = 0, saving = 0;
  const armed = () => TUNE.on && (!TB || !onMac || TUNE.met) && !(TUNE.muted && !onMac);
  const sound = () => ({ on: armed() && !original, bands: TUNE.bands, space: TUNE.space, room: TUNE.room, adapt: TUNE.adapt, full: TUNE.full, volume: S.novol ? 100 : S.vol });
  const lossless = () => typeof SND !== 'undefined' && !!SND.active, here = () => !!(S.free || typeof sdk !== 'undefined' && sdk.active || lossless()), frames = () => [...document.querySelectorAll('iframe')];
  const cast = word => frames().forEach(f => f.contentWindow?.postMessage({ alunTone: word }, '*'));
  function tell() {
    due = 0; if (!TB) return; const s = sound(), playing = S.playing && here(), key = JSON.stringify([s, onMac && playing, TUNE.proven]); if (key === sent) return; sent = key;
    onMac ? TB.core.invoke('tone_set', { wish: { sound: s, playing, proven: TUNE.proven } }).catch(() => {}) : cast({ sound: s });
  }
  const soon = () => { due ||= requestAnimationFrame(tell); clearTimeout(saving); saving = setTimeout(keep, 300); };
  const watch = (on, pulse) => { if (!TB) return; onMac ? TB.core.invoke('tone_watch', { on, pulse }).catch(() => {}) : cast({ watch: on }); };

  function says() {
    if (!TUNE.on) return ['Songs play exactly as Spotify sends them.'];
    if (TB && onMac && !TUNE.met) return ['macOS asks once before an app can shape its own sound.', 'tonemeet', 'Turn on'];
    if (state === 'old') return ['Alun EQ needs macOS 14.2 or later.'];
    if (S.live && !idle() && S.playing && TB && !here()) return [`Playing on ${S.device}. Alun EQ works on songs that play in Alun.`];
    if (!onMac && lossless()) return ['On Windows, lossless plays in Spotify’s own player, where Alun EQ can’t reach it.', 'tonehere', 'Use Alun’s player'];
    if (TUNE.muted && !onMac) return ['Alun EQ couldn’t work on this computer, so songs play the normal way.', 'toneagain', 'Try again'];
    if (state === 'blocked') return ['Waiting for macOS. Allow Alun under Screen & System Audio Recording.', 'toneallow', 'Open System Settings'];
    if (state === 'device') return ['This output doesn’t work with Alun EQ. The song plays the normal way.'];
    return [S.playing ? 'Shaping every song Alun plays.' : 'Press play and drag a point to hear the difference.'];
  }
  const sounds = () => Object.entries(SOUNDS).map(([k, [name]]) => [k, name]).concat(TUNE.mine.map(m => [m.id, m.name]));
  const slider = (id, label, v, note) => `<li><div><b>${label}</b><p>${note}</p></div><input class="eqslide" id="${id}" type="range" min="0" max="100" value="${v}" style="--p:${v}%" aria-label="${label}" data-k="${id}"></li>`;
  PAGES.eq = () => {
    const [text, act, label] = says(), own = TUNE.pick === 'own', saved = TUNE.mine.some(m => m.id === TUNE.pick);
    return `<div class="eqtop"><h1>Alun EQ</h1>${flick('toneon', TUNE.on, 'Alun EQ')}</div>
    <p class="eqsay" role="status">${esc(text)}${act ? ` <button class="morebtn" data-act="${act}" data-k="eq-${act}">${esc(label)}</button>` : ''}</p>
    <div class="eqsea${TUNE.on ? '' : ' off'}" role="group" aria-label="Sound curve"></div>
    <div class="chips eqpicks">${sounds().map(([k, name]) => chip(`tone:${k}`, esc(name), TUNE.pick === k)).join('')}${own ? `<button class="chip own" data-act="tonesave" data-k="tonesave">${ic('plus')}Save this sound</button>` : ''}${saved ? `<button class="chip" data-act="tonedrop" data-k="tonedrop">Delete</button>` : ''}</div>
    <p class="fine eqhow">Drag a point to change the sound. Scroll on it to make it wider or narrower. Double-click to add or remove one.</p>
    <section class="prefs"><ul>
      ${line3('Around you', 'Puts the band in front of you and lets the walls answer. It works on every song, and sounds best on headphones.', seg('toneroom', String(TUNE.room), [['0', 'Off'], ['1', 'Room'], ['2', 'Hall'], ['3', 'Arena']]))}
      ${slider('eqspace', 'Space', Math.round(TUNE.space * 100), 'Pulls the sides of the song further apart.')}
      ${line3('Listens to the song', 'Balances songs that are too dull, thin or boomy, and softens harsh moments.', flick('toneadapt', TUNE.adapt, 'Listens to the song'))}
      ${line3('Full at low volume', 'Keeps the bass and the detail when you turn it down.', flick('tonefull', TUNE.full, 'Full at low volume'))}
      ${line3('Compare', 'Both are equally loud, so you hear the sound and not the volume.', `<button class="quiet eqhold" data-k="eqhold" ${TUNE.on ? '' : 'disabled'}>Hold for the original</button>`)}</ul></section>`;
  };

  const X = hz => Math.log(hz / 20) / Math.log(1000), H = x => 20 * 1000 ** Math.min(1, Math.max(0, x)), N = 160, line = Float64Array.from({ length: N + 1 }, (_, i) => H(i / N));
  const dB = (bands, hz) => bands.reduce((s, b) => s + 10 * Math.log10(TUNER.power(b, hz)), 0), zone = hz => ZONES.find(z => hz < z[2])[0], hertz = hz => hz < 1000 ? `${Math.round(hz)} Hz` : `${(hz / 1000).toFixed(hz < 10000 ? 1 : 0)} kHz`, signed = v => `${v > .04 ? '+' : v < -.04 ? '−' : ''}${Math.abs(v).toFixed(1)} dB`;
  let box = null, cv = null, x2 = null, tip = null, W = 0, HH = 0, dots = [], goal = new Float64Array(N + 1), wave = new Float64Array(N + 1), bars = new Float64Array(48), heard = new Float64Array(48), when = 0, raf = 0, last = 0, clock = 0, ink = null, inkAt = 0, held = null, told = 0;
  const Y = db => HH * .46 - db / RANGE * HH * .38, back = y => (HH * .46 - y) / (HH * .38) * RANGE;
  const aim = () => { const b = TUNE.on ? TUNE.bands : []; for (let i = 0; i <= N; i++) goal[i] = dB(b, line[i]); wakeUp(); };
  const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function dyes(vars) { const c = !vars && getComputedStyle(root), past = vars && Object.fromEntries(vars), find = n => vars ? past[n] : c.getPropertyValue('--' + n), rgb = n => { swatch.clearRect(0, 0, 1, 1); swatch.fillStyle = (find(n) || '').trim() || '#888'; swatch.fillRect(0, 0, 1, 1); return [...swatch.getImageData(0, 0, 1, 1).data.slice(0, 3)]; }; const acc = rgb('acc'); return { sea1: rgb('sea1'), sea2: rgb('sea2'), deep: rgb('deep'), acc, shine: blend(acc, [255, 255, 255], .55), ink: rgb('ink') }; }
  const paintOf = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`, blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const swell2 = new Float64Array(N + 1), pass2 = new Float64Array(N + 1);
  function soften() { for (let i = 0; i <= N; i++) { const at = i / N * 47, k = at | 0, t = (1 - Math.cos((at - k) * Math.PI)) / 2; swell2[i] = bars[k] + ((bars[k + 1] ?? bars[k]) - bars[k]) * t; } for (let r = 0; r < 2; r++) { for (let i = 0; i <= N; i++) { let sum = 0, n = 0; for (let k = Math.max(0, i - 4); k <= Math.min(N, i + 4); k++) { sum += swell2[k]; n++; } pass2[i] = sum / n; } swell2.set(pass2); } }
  const rise = (i, by) => { const y = Y(wave[i]), room = Math.max(4, y - 6); return y - room * (1 - Math.exp(-by / room)); };
  const trace = (y, close) => { x2.beginPath(); for (let i = 0; i <= N; i++) { const px = i / N * W, py = y(i, px); i ? x2.lineTo(px, py) : x2.moveTo(px, py); } if (close) { x2.lineTo(W, HH); x2.lineTo(0, HH); x2.closePath(); } };
  const down = (from, stops) => { const g = x2.createLinearGradient(0, from, 0, HH); for (const [at, c, a] of stops) g.addColorStop(at, paintOf(c, a)); return g; };
  function water() {
    const { sea1, sea2, deep, acc, shine } = ink, day = isDay(), lit = blend(sea1, acc, day ? .3 : .42), crest = Y(Math.max(...wave));
    trace((i, px) => rise(i, 12 + swell2[i] * HH * .52 + 5 * Math.sin(px * .011 + clock * .9) + 3 * Math.sin(px * .023 - clock * .6)), true); x2.fillStyle = down(6, [[0, lit, day ? .42 : .34], [.6, sea1, .16], [1, sea1, 0]]); x2.fill();
    trace((i, px) => rise(i, 5 + swell2[i] * HH * .27 + 4 * Math.sin(px * .014 - clock * 1.15 + 2)), true); x2.fillStyle = down(crest - 60, [[0, lit, day ? .55 : .5], [.6, sea2, .24], [1, sea2, 0]]); x2.fill();
    trace(i => Y(wave[i]), true); x2.fillStyle = down(crest, [[0, lit, .97], [.42, sea2, .86], [.86, deep, .1], [1, deep, 0]]); x2.fill();
    x2.save(); x2.clip(); for (let k = 1; k < 6; k++) { trace((i, px) => Y(wave[i]) + k * 17 + k * k * 2.6 + (2.5 + swell2[i] * 15) * Math.sin(px * (.017 - k * .0016) + clock * (.85 - k * .1) + k * 1.7)); x2.strokeStyle = paintOf(shine, (day ? .5 : .3) * (1 - k / 6)); x2.lineWidth = 1.7; x2.stroke(); } x2.restore();
    trace(i => Y(wave[i])); x2.strokeStyle = paintOf(blend(shine, [255, 255, 255], .45), .96); x2.lineWidth = 2.6; x2.stroke();
  }
  const looms = [], TURN = 8192, ROUND = Float32Array.from({ length: TURN }, (_, i) => Math.cos((i + .5) / TURN * Math.PI * 2)), SPIN = TURN / Math.PI / 2, cosOf = a => ROUND[(a * SPIN) & (TURN - 1)], MELT = Float32Array.from({ length: 4097 }, (_, i) => 252 * (i / 4096) ** 1.3);
  function cloth(turn = 0) {
    const { sea2, deep, acc, shine } = ink, day = isDay(), body = blend(sea2, acc, day ? .45 : .62), dim = day ? blend(body, deep, .38) : body.map(v => v * .24), w = 300, h = Math.max(8, Math.round(w * HH / W * .8));
    const loom = looms[turn] ||= { at: document.createElement('canvas') }, loomed = loom.at, lx2 = loom.ctx ||= loomed.getContext('2d'); if (loomed.width !== w || loomed.height !== h) { loomed.width = w; loomed.height = h; loom.threads = lx2.createImageData(w, h); }
    const threads = loom.threads, px = threads.data, end = HH * .97, tall = end / h;
    for (let x = 0; x < w; x++) {
      const at = x / (w - 1) * N, k = Math.min(N - 1, at | 0), t = at - k, top = Y(wave[k] + (wave[k + 1] - wave[k]) * t), loud = swell2[k] + (swell2[k + 1] - swell2[k]) * t, real = x / (w - 1) * W, base = real * .058 + 2.1 * Math.sin(real * .0083 + clock * .2) + 1.1 * Math.sin(real * .0191 - clock * .13 + 2) + loud * 1.3, fan = 2.3 * Math.sin(real * .0047 + 1.1) + .9, sway = real * .0052 - clock * .42 - Math.PI / 2, from = Math.max(0, ((top - 6) / tall) | 0);
      for (let y = 0; y < from; y++) px[(y * w + x) * 4 + 3] = 0;
      for (let y = from; y < h; y++) {
        const u = Math.min(1, Math.max(0, (y * tall - top) / (end - top))), a = base + fan * u + .7 * cosOf(u * 2.6 + sway), slope = cosOf(a) + .42 * cosOf(a * .5 + 1.3 + u * .8), deepest = .3 + .7 * Math.sqrt(u), lit = Math.min(1, Math.max(0, .56 + .36 * slope * deepest + loud * .16 * (1 - u))), hot = Math.max(0, slope - .7 + loud * .22) * deepest, sheen = Math.min(.9, hot * hot * (day ? 2 : 2.3)), o = (y * w + x) * 4;
        for (let n = 0; n < 3; n++) { const v = dim[n] + (body[n] - dim[n]) * lit; px[o + n] = v + (shine[n] - v) * sheen; } const fade = 1 - u; px[o + 3] = MELT[Math.min(1, fade * 2.6) * 4096 | 0];
      }
    }
    lx2.putImageData(threads, 0, 0);
    trace((i, p) => rise(i, 6 + swell2[i] * HH * .46 + 4 * Math.sin(p * .012 + clock * .8)), true); x2.fillStyle = down(6, [[0, acc, day ? .3 : .26], [.55, body, .12], [1, body, 0]]); x2.fill();
    x2.save(); trace(i => Y(wave[i]), true); x2.clip(); x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = 'high'; x2.drawImage(loomed, 0, 0, W, end); x2.restore();
    trace(i => Y(wave[i]) + 7); x2.setLineDash([4, 5]); x2.strokeStyle = paintOf(shine, day ? .8 : .5); x2.lineWidth = 1.2; x2.stroke(); x2.setLineDash([]);
    trace(i => Y(wave[i])); x2.strokeStyle = paintOf(blend(shine, [255, 255, 255], .45), .96); x2.lineWidth = 2.6; x2.stroke();
  }
  function place() { for (const [i, d] of dots.entries()) { const b = TUNE.bands[i]; if (!b) continue; const at = X(b.hz) * N, k = Math.min(N - 1, at | 0), t = at - k; d.style.transform = `translate3d(${(at / N * W).toFixed(2)}px,${Y(wave[k] + (wave[k + 1] - wave[k]) * t).toFixed(2)}px,0)`; if (held === i) { tip.style.transform = `translate3d(${Math.min(W - 110, Math.max(110, at / N * W)).toFixed(2)}px,${(Y(wave[k]) < 74 ? Y(wave[k]) + 78 : Y(wave[k]) - 26).toFixed(2)}px,0)`; } } }
  function drawSea(now) {
    raf = 0; if (!box?.isConnected || S.stage || document.hidden) return stopDrawing(); const dt = Math.min(50, now - last || 8), quick = still(); last = now; if (!quick) clock += dt / 1000 * (S.playing ? 1 : .55);
    let moving = false; const k = quick ? 1 : 1 - Math.exp(-dt / (held == null ? 95 : 26)); for (let i = 0; i <= N; i++) { const d = goal[i] - wave[i]; if (Math.abs(d) > .002) { wave[i] += d * k; moving = true; } else wave[i] = goal[i]; }
    const fresh = S.playing && now - when < 260; for (let i = 0; i < 48; i++) { const to = fresh ? heard[i] : 0, d = to - bars[i]; bars[i] += d * (1 - Math.exp(-dt / (d > 0 ? 40 : 210))); if (Math.abs(d) > .002) moving = true; }
    if (!ink || now - inkAt > 180) { ink = dyes(); inkAt = now; }
    x2.setTransform(cv.width / W, 0, 0, cv.height / HH, 0, 0); x2.clearRect(0, 0, W, HH); x2.setLineDash([2, 7]); x2.lineCap = 'round'; x2.strokeStyle = paintOf(ink.ink, .34); x2.lineWidth = 1.5; x2.beginPath(); x2.moveTo(0, Y(0)); x2.lineTo(W, Y(0)); x2.stroke(); x2.setLineDash([]); x2.lineCap = 'butt';
    soften(); const now2 = ink, draws = silk.on ? cloth : water; draws(); if (waves.length) { const r = cv.getBoundingClientRect(); let turn = 0; for (const w of [...waves].reverse()) { if (!w.front) continue; const was = w.ink ||= dyes(w.vars); x2.save(); x2.beginPath(); const end2 = w.way > 0 ? -50 : HH + 50; x2.moveTo(0, end2); for (let i = 0; i <= 24; i++) x2.lineTo(i / 24 * W, w.front(r.left + i / 24 * W) - r.top); x2.lineTo(W, end2); x2.closePath(); x2.clip(); x2.clearRect(0, 0, W, HH); ink = was; draws(++turn); x2.restore(); } ink = now2; } place(); if (!quick || moving) wakeUp();
  }
  function wakeUp() { if (box?.isConnected && !raf) raf = requestAnimationFrame(drawSea); }
  function stopDrawing() { tuneIn(0); last = 0; }
  const fitSea = () => { if (!box) return; const b = cv.getBoundingClientRect(); if (!b.width) return; W = cv.offsetWidth; HH = cv.offsetHeight; const d = Math.min(2, devicePixelRatio); cv.width = Math.round(W * d); cv.height = Math.round(HH * d); wakeUp(); };
  const sizes2 = new ResizeObserver(fitSea);
  const describe = (d, b) => { d.setAttribute('aria-label', `${zone(b.hz)}, ${hertz(b.hz)}`); d.setAttribute('aria-valuenow', b.db.toFixed(1)); d.setAttribute('aria-valuetext', signed(b.db)); };
  function buoys() {
    while (dots.length > TUNE.bands.length) dots.pop().remove();
    while (dots.length < TUNE.bands.length) { const d = document.createElement('button'); d.className = 'eqdot'; d.setAttribute('role', 'slider'); d.setAttribute('aria-valuemin', -12); d.setAttribute('aria-valuemax', 12); d.innerHTML = '<i></i>'; d.addEventListener('wheel', widen, { passive: false }); box.append(d); dots.push(d); if (box.made && !still()) d.firstChild.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' }); }
    dots.forEach((d, i) => { describe(d, TUNE.bands[i]); d.disabled = !TUNE.on; });
  }
  function build(el) {
    box = el; el.made = false; dots = []; held = null; cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); x2 = cv.getContext('2d'); tip = document.createElement('span'); tip.className = 'eqtip'; tip.setAttribute('aria-hidden', 'true'); tip.innerHTML = '<span><b></b><i></i><b></b></span>';
    const scale = document.createElement('ul'); scale.className = 'eqzones'; scale.setAttribute('aria-hidden', 'true'); scale.innerHTML = ZONES.map(([n, a, b]) => `<li style="left:${((X(a) + X(Math.min(b, 20000))) / 2 * 100).toFixed(1)}%">${n}</li>`).join(''); el.append(cv, scale); buoys(); el.append(tip); el.made = true; wave.fill(0); sizes2.disconnect(); sizes2.observe(cv); fitSea(); aim();
  }
  const changed = () => { if (!TUNE.bands.length) TUNE.bands = [bell(1000, 0)]; if (SOUNDS[TUNE.pick] || TUNE.mine.some(m => m.id === TUNE.pick)) { TUNE.pick = 'own'; render(); } aim(); soon(); };
  const label = i => { const b = TUNE.bands[i]; [zone(b.hz), hertz(b.hz), signed(b.db)].forEach((t, k) => { tip.firstChild.children[k].textContent = t; }); describe(dots[i], b); };
  const share2 = b => b.shape === 'bell' ? 1 : 2;
  function drag(i, px, py) { const b = TUNE.bands[i], hz = H(px / W), others = TUNE.bands.filter((_, k) => k !== i); b.hz = Math.round(hz * 10) / 10; let db = (back(py) - dB(others, b.hz)) * share2(b); if (Math.abs(db) < .22) db = 0; b.db = Math.round(Math.min(12, Math.max(-12, db)) * 10) / 10; label(i); changed(); }
  document.addEventListener('pointerdown', e => {
    const hold = e.target.closest?.('.eqhold'); if (hold && !e.button && !hold.disabled) { original = true; hold.classList.add('held'); hold.textContent = 'This is the original'; tell(); const over = () => { original = false; hold.classList.remove('held'); hold.textContent = 'Hold for the original'; tell(); removeEventListener('pointerup', over); removeEventListener('pointercancel', over); removeEventListener('blur', over); }; addEventListener('pointerup', over); addEventListener('pointercancel', over); addEventListener('blur', over); return; }
    const d = e.target.closest?.('.eqdot'); if (!d || e.button || d.disabled) return; e.preventDefault(); d.focus({ preventScroll: true }); const i = dots.indexOf(d), r = cv.getBoundingClientRect(), m = new DOMMatrix(d.style.transform), off = [e.clientX - r.left - m.e, e.clientY - r.top - m.f]; let went = false;
    d.setPointerCapture(e.pointerId); held = i; label(i); box.classList.add('held'); d.classList.add('up'); wakeUp();
    const go2 = v => { const px = v.clientX - r.left - off[0], py = v.clientY - r.top - off[1]; if (!went && Math.hypot(px - m.e, py - m.f) < 2) return; went = true; drag(i, px, py); };
    const end = () => { held = null; box.classList.remove('held'); d.classList.remove('up'); d.removeEventListener('pointermove', go2); d.removeEventListener('pointerup', end); d.removeEventListener('pointercancel', end); };
    d.addEventListener('pointermove', go2); d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
  });
  document.addEventListener('dblclick', e => {
    const sea = e.target.closest?.('.eqsea'); if (!sea || !TUNE.on) return; const d = e.target.closest('.eqdot');
    if (d) { if (TUNE.bands.length < 2) return; const i = dots.indexOf(d); TUNE.bands.splice(i, 1); dots.splice(i, 1); const x = d.firstChild.animate([{ transform: 'none' }, { transform: 'scale(0)' }], { duration: still() ? 0 : 160, fill: 'both' }); d.inert = true; x.finished.finally(() => d.remove()); changed(); buoys(); return; }
    if (TUNE.bands.length >= FEW) return toast(`${FEW} points is the most Alun EQ can use`); const r = cv.getBoundingClientRect(), hz = H((e.clientX - r.left) / W); TUNE.bands.push(bell(Math.round(hz), 0, 1)); buoys(); drag(TUNE.bands.length - 1, e.clientX - r.left, e.clientY - r.top); dots.at(-1).focus({ preventScroll: true });
  });
  let tipT = 0; const flash = i => { held = i; label(i); box.classList.add('held'); wakeUp(); clearTimeout(tipT); tipT = setTimeout(() => { held = null; box?.classList.remove('held'); }, 900); };
  const widen = e => { const d = e.currentTarget; if (d.disabled) return; e.preventDefault(); const i = dots.indexOf(d), b = TUNE.bands[i]; b.q = Math.min(6, Math.max(.3, b.q * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0035))); changed(); flash(i); };
  document.addEventListener('keydown', e => {
    const d = e.target.closest?.('.eqdot'); if (!d) return; const i = dots.indexOf(d), b = TUNE.bands[i], big = e.shiftKey ? 4 : 1, k = e.key; if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Delete', 'Backspace', 'Home'].includes(k)) return; e.preventDefault(); e.stopPropagation();
    if (k === 'Delete' || k === 'Backspace') { if (TUNE.bands.length < 2) return; TUNE.bands.splice(i, 1); d.remove(); dots.splice(i, 1); changed(); buoys(); dots[Math.min(i, dots.length - 1)]?.focus(); return; }
    if (k === 'Home') b.db = 0; else if (k === 'ArrowUp' || k === 'ArrowDown') b.db = Math.round(Math.min(12, Math.max(-12, b.db + (k === 'ArrowUp' ? .5 : -.5) * big)) * 10) / 10; else b.hz = Math.round(Math.min(20000, Math.max(20, b.hz * 2 ** ((k === 'ArrowRight' ? 1 : -1) * big / 12)))); changed(); flash(i);
  }, true);
  document.addEventListener('input', e => { if (e.target.id !== 'eqspace') return; TUNE.space = e.target.value / 100; e.target.style.setProperty('--p', `${e.target.value}%`); if (TUNE.pick !== 'own') { TUNE.pick = 'own'; render(); } soon(); });

  const wear2 = k => { const own = TUNE.mine.find(m => m.id === k), [space, bands] = own ? [own.space, own.bands] : SOUNDS[k]?.slice(1) || []; if (!bands) return false; TUNE.pick = k; TUNE.space = space; TUNE.bands = copy(bands); return true; };
  const turned = () => { render(); if (box?.isConnected) buoys(); aim(); soon(); };
  Object.assign(ACT, {
    eq: () => { const to = () => { S.stage = false; if (view().v === 'eq') return paintAll(); go({ v: 'eq' }); }; if (S.stage) return glide(to); view().v === 'eq' ? ACT.back() : to(); },
    tone: k => { if (['on', 'off'].includes(k)) { if (TUNE.on !== (k === 'on')) ACT.toneon(); return; } if (!wear2(k)) return; TUNE.on ||= true; turned(); },
    toneon: () => { TUNE.on = !TUNE.on; if (TUNE.on && TUNE.muted) { TUNE.muted = false; } if (TUNE.on && TB && onMac && !TUNE.met) return ACT.tonemeet(); turned(); },
    toneroom: v => { TUNE.room = +v; turned(); }, toneadapt: () => { TUNE.adapt = !TUNE.adapt; turned(); }, tonefull: () => { TUNE.full = !TUNE.full; turned(); },
    tonesave: () => ask('Save this sound', 'Save', '', name => { const id = 'my' + Date.now().toString(36); TUNE.mine.push({ id, name: name.slice(0, 40), space: TUNE.space, bands: copy(TUNE.bands) }); TUNE.pick = id; turned(); toast(`Saved “${name.slice(0, 40)}”`); }),
    tonedrop: () => { const i = TUNE.mine.findIndex(m => m.id === TUNE.pick); if (i < 0) return; const [gone] = TUNE.mine.splice(i, 1); wear2('alun'); turned(); toast(`Deleted “${gone.name}”`, 'Undo', () => { TUNE.mine.splice(i, 0, gone); wear2(gone.id); turned(); }); },
    toneallow: () => window.open('x-apple.systempreferences:com.apple.preference.security?Privacy_AudioCapture', '_blank'),
    toneagain: () => { TUNE.muted = false; keep(); turned(); window.speaker?.revive?.(); },
    tonehere: () => { store.set('solo', 'eq'); toast('Moving the music to Alun’s player'); speakUp(); (async () => { for (let i = 0; i < 40 && !sdk.id; i++) await new Promise(r => setTimeout(r, 300)); if (sdk.id) ACT.device('Alun'); })(); render(); },
    tonemeet: () => { TUNE.on = TUNE.met = true; $('#meettone').open && $('#meettone').close(); keep(); turned(); }, toneskip: () => { TUNE.on = false; TUNE.met = true; $('#meettone').close(); keep(); turned(); toast('Songs play with Spotify’s sound', 'Undo', () => { TUNE.on = true; turned(); }); },
  });
  const learn = to => { if (state === to) return; const was = state; state = to; if (to === 'live' && !TUNE.proven) { TUNE.proven = true; keep(); } if (to === 'live' && was !== 'live') { told = 0; tuneIn(box?.isConnected && !document.hidden ? 1 : 0); } if (view().v === 'eq') render(); };
  const moved = () => TB && silk.on && !!GROUNDS[silk.kind] && !!S.stage && S.playing && !document.hidden && !calm.matches, tuneIn = (v = eyes) => { eyes = v; const own = moved(), want = +!!(eyes || own && !silk.poured) + 2 * !!(own && silk.poured); if (want === told) return; told = want; watch(!!(want & 1), want > 1); }; let eyes = 0, usual = 0;
  const hears = l => {
    when = performance.now(); for (let i = 0; i < 48; i++) heard[i] = l[i] || 0; wakeUp(); if (!moved() || silk.poured) return tuneIn(); let low = 0, high = 0; for (let i = 0; i < 8; i++) low += heard[i] / 8; for (let i = 26; i < 44; i++) high += heard[i] / 18;
    usual += (low - usual) * .05; silk.hear(Math.max(0, Math.min(1, (low - usual) * 5)), Math.max(0, Math.min(1, high * 1.5)));
  };
  if (TB) {
    TB.event.listen('tone', e => learn(e.payload)); TB.event.listen('tone-bars', e => hears(e.payload));
    addEventListener('message', e => { const word = e.data?.alunTone; if (!word || !frames().some(f => f.contentWindow === e.source)) return; if (word === 'hello') { e.source.postMessage({ alunTone: { sound: sound(), watch: !!told } }, '*'); } else if (word === 'live') learn('live'); else if (word === 'silent' || word === 'failed') { TUNE.muted = true; keep(); sent = ''; if (word === 'silent') window.speaker?.revive?.(); if (view().v === 'eq') render(); } else if (word.bars) hears(word.bars); });
  }
  const busy = () => HELLO.on || S.stage || CRATE.on || MONTH.on || REST.on || !!document.querySelector('dialog[open]') || document.documentElement.classList.contains('updating'), LATER = 1600; let queued = 0, asked = false;
  function greet() {
    if (queued || !S.live || idle() && !S.playing && S.loading) return; const tone = TB && !TUNE.met && !(onMac && TUNE.on && (asked || store.get('tone-asked', 0) > 1)), cloth3 = !store.get('met-grounds') && (TB || store.get('try-silk')); if (!tone && !cloth3) return;
    queued = setTimeout(() => { queued = 0; if (busy()) return; if (tone && onMac) { if (TUNE.on) { asked = true; store.set('tone-asked', store.get('tone-asked', 0) + 1); return $('#meettone').showModal(); } TUNE.met = true; keep(); } if (cloth3) { store.set('met-grounds', true); return BEDS.meet(true); } if (tone && !onMac) { TUNE.met = true; keep(); toast('Alun EQ is on', 'Open', () => { if (view().v !== 'eq') ACT.eq(); }); } }, LATER);
  }
  document.addEventListener('close', () => greet(), true);
  Object.assign(ACT, { silkmet: () => $('#meetsilk').close(), silkmore: () => { $('#meetsilk').close(); ACT.settings(); } });
  window.pulsing = () => tuneIn();
  window.tuned = () => {
    const el = view().v === 'eq' && $('.view .eqsea'); if (el && el !== box) build(el); else if (!el && box) { sizes2.disconnect(); box = null; stopDrawing(); } if (el) { el.classList.toggle('off', !TUNE.on); wakeUp(); if (!S.stage && !document.hidden) tuneIn(1); }
    due ||= requestAnimationFrame(tell); tuneIn(); greet();
  };
  document.addEventListener('visibilitychange', () => document.hidden ? tuneIn(0) : window.tuned());
  return { get on() { return TUNE.on; }, get name() { return sounds().find(([k]) => k === TUNE.pick)?.[1] || 'Your sound'; }, get state() { return state; }, set state(v) { learn(v); }, hears, TUNE, sound };
})();
window.tonic = tuning;
