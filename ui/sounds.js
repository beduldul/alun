{
  Object.assign(I, {
    waves: '<path class="l" d="M3 9q3-3.500 6 0t6 0 6 0M3 15q3-3.500 6 0t6 0 6 0"/>', rain: '<path class="l" d="M7 13a4 4 0 0 1 .500-8 5 5 0 0 1 9.300 1.500A3.300 3.300 0 0 1 17 13M8 16.500 7 19.500M12.500 16.500l-1 3M17 16.500l-1 3"/>',
    wind: '<path class="l" d="M3 9.500h10.500a2.500 2.500 0 1 0-2.400-3.200M3 13.500h14.500a2.500 2.500 0 1 1-2.400 3.200M3 17.500h7"/>', fire: '<path class="l" d="M12 20.500c-3.600 0-6-2.300-6-5.500 0-3.500 3-5 3.500-9.500 3 1.500 4 4 4 6 1-.500 1.500-1.500 1.500-2.500 2 1.500 3 3.700 3 6 0 3.200-2.400 5.500-6 5.500z"/>',
  });
  const KINDS = { waves: 'Waves', rain: 'Rain', wind: 'Wind', fire: 'Campfire' }, amount = { waves: 0, rain: 0, wind: 0, fire: 0 };
  const last = store.get('sea', { waves: 60 });
  let ctx = null, master = null, on = {}, sleepy = 0;

  const noise = brown => {
    const n = ctx.sampleRate * 7, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; v = (v + .02 * w) / 1.02; d[i] = brown ? v * 3.5 : w * .5; } const f = ctx.sampleRate / 4 | 0; for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); } }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = 6.75; s.start(0, Math.random() * 5); return s;
  };
  const filter = (type, frequency, Q = .7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = Q; return f; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const sway = (param, hz, depth) => { const o = ctx.createOscillator(), g = gain(depth); o.frequency.value = hz; o.connect(g).connect(param); o.start(ctx.currentTime, 0); return o; };
  const MAKE_SOUND = {
    waves: to => { const live = []; for (const [hz, pan, tone] of [[.083, -.45, 520], [.061, .5, 760], [.113, 0, 340]]) { const n = noise(true), f = filter('lowpass', tone), g = gain(.42), p = ctx.createStereoPanner(); p.pan.value = pan; live.push(n, sway(g.gain, hz, .36), sway(f.frequency, hz, tone * .55)); n.connect(f).connect(g).connect(p).connect(to); } return live; },
    rain: to => { const n = noise(false), h = filter('highpass', 900), l = filter('lowpass', 7600), g = gain(.17), low = noise(true), k = gain(.22); n.connect(h).connect(l).connect(g).connect(to); low.connect(k).connect(to); return [n, low, sway(g.gain, .05, .035)]; },
    wind: to => { const n = noise(true), f = filter('bandpass', 420, 1.3), g = gain(.9); n.connect(f).connect(g).connect(to); return [n, sway(f.frequency, .07, 190), sway(f.frequency, .19, 70), sway(g.gain, .05, .5)]; },
    fire: to => { const n = noise(true), f = filter('lowpass', 260), g = gain(.6); n.connect(f).connect(g).connect(to); const bed = [n, sway(g.gain, .3, .12)]; let t; const crack = () => { const b = ctx.createBufferSource(), len = ctx.sampleRate * .03 | 0, a = ctx.createBuffer(1, len, ctx.sampleRate), d = a.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / len * 7); b.buffer = a; const h = filter('bandpass', 1200 + Math.random() * 3800, 1.2), v = gain(.12 + Math.random() * .5); b.connect(h).connect(v).connect(to); b.start(); t = setTimeout(crack, 40 + Math.random() ** 2 * 620); }; crack(); bed.push({ stop: () => clearTimeout(t) }); return bed; },
  };
  const any = () => Object.values(amount).some(Boolean);
  function set(kind, v) {
    amount[kind] = v; clearTimeout(sleepy);
    if (any() && !ctx) { ctx = new AudioContext(); master = gain(.9); master.connect(ctx.destination); }
    if (!ctx) return; if (any()) { ctx.resume(); master.gain.cancelScheduledValues(0); master.gain.setTargetAtTime(.9, ctx.currentTime, .2); }
    if (v && !on[kind]) { const g = gain(0); g.connect(master); on[kind] = { g, live: MAKE_SOUND[kind](g) }; }
    const x = on[kind]; if (!x) return; x.g.gain.setTargetAtTime((v / 100) ** 1.6, ctx.currentTime, v ? .5 : .35);
    if (!v) { delete on[kind]; setTimeout(() => { x.live.forEach(n => n.stop()); x.g.disconnect(); }, 2200); }
    if (!any()) sleepy = setTimeout(() => ctx.suspend(), 2600);
  }
  const look = () => { document.querySelectorAll('[data-act=sounds]').forEach(x => x.setAttribute('aria-pressed', any())); $('#seabtn').classList.toggle('lit', any()); };
  const box = document.createElement('div'); box.id = 'seabox'; box.className = 'pop'; box.popover = 'auto'; document.body.append(box);
  const b = document.createElement('button'); b.id = 'seabtn'; b.className = 'ib'; b.dataset.act = 'sounds'; b.title = 'Sea sounds'; b.setAttribute('aria-label', 'Sea sounds'); b.innerHTML = ic('waves'); $('#mode').after(b); look();
  const fill = () => { box.innerHTML = `<h3>Sea sounds</h3><p>Play them under your music, or on their own.</p>${Object.entries(KINDS).map(([k, l]) => `<label class="mixer">${ic(k)}<span>${l}</span><input type="range" min="0" max="100" value="${amount[k]}" data-sea="${k}" style="--p:${amount[k]}%" aria-label="${l}"></label>`).join('')}<button data-act="seaoff" class="off">${ic(any() ? 'pause' : 'play')}${any() ? 'Stop' : 'Start'}</button>`; };
  const keep = () => { if (any()) store.set('sea', { ...amount }); };
  box.addEventListener('input', e => { const k = e.target.dataset.sea; if (!k) return; const v = +e.target.value; e.target.style.setProperty('--p', v + '%'); const was = any(); set(k, v); keep(); look(); if (any() !== was) box.querySelector('.off').innerHTML = `${ic(any() ? 'pause' : 'play')}${any() ? 'Stop' : 'Start'}`; });
  const all = go => { if (go) for (const k in KINDS) set(k, last[k] || 0); else { Object.assign(last, { waves: 0, rain: 0, wind: 0, fire: 0 }, amount); for (const k in KINDS) set(k, 0); } if (go && !any()) set('waves', 60); look(); };
  ACT.sounds = () => { if (box.matches(':popover-open')) return box.hidePopover(); fill(); box.showPopover(); const r = (S.stage && $('[data-k=stage-sea]') || b).getBoundingClientRect(), shown = r.width > 0; box.style.top = (shown ? r.bottom + 10 : 62) + 'px'; box.style.left = clamp((shown ? r.right : innerWidth - 60) - box.offsetWidth, 8, innerWidth - box.offsetWidth - 8) + 'px'; };
  ACT.seaoff = () => { all(!any()); if (box.matches(':popover-open')) fill(); };
  window.hushSea = () => { if (!any()) return; master.gain.setTargetAtTime(0, ctx.currentTime, 2.5); clearTimeout(sleepy); sleepy = setTimeout(() => all(false), 9000); };
  window.seaOn = any;
}
