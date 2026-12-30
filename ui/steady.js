(() => {
  if (!/AppleWebKit/.test(navigator.userAgent) || /Chrome\/|Chromium/.test(navigator.userAgent)) return;
  const settle = el => { if (!el?.isConnected || !el.style) return; el.style.setProperty('--steady', 0); el.style.removeProperty('--steady'); if (!el.getAttribute('style')) el.removeAttribute('style'); };
  const { animate } = Element.prototype, { cancel } = Animation.prototype;
  const kept = new Set(); let sweeping = 0;
  const spent = run => run.replaceState === 'removed' || !run.effect?.target?.isConnected || !/both|forwards/.test(run.effect.getTiming().fill);
  const sweep = () => {
    sweeping = 0; let n = 0;
    for (const run of kept) {
      if (run.playState === 'idle') kept.delete(run); else if (run.playState === 'finished' && spent(run)) { cancel.call(run); kept.delete(run); if (++n === 40) { sweeping = setTimeout(sweep, 60); return; } }
    }
  };
  const keep = run => { kept.add(run); sweeping ||= setTimeout(sweep, 1200); };
  const ahead = (frames, o) => {
    if (!Array.isArray(frames) || frames.length !== 2 || frames.some(f => f.easing || f.offset != null) || !(o?.delay > 0 && o.delay <= 600) || !(o.duration > 0) || !/both|backwards/.test(o.fill) || o.iterations || o.composite || o.pseudoElement) return [frames, o];
    const { delay, duration, easing = 'linear', ...rest } = o, [from, to] = frames, whole = delay + duration;
    return [[{ ...from, offset: 0, easing: 'linear' }, { ...from, offset: delay / whole, easing }, { ...to, offset: 1 }], { ...rest, duration: whole }];
  };
  Element.prototype.animate = function (frames, o) { const run = animate.apply(this, ahead(frames, o)); run.finished.then(() => { settle(this); keep(run); }, () => {}); return run; };
  Animation.prototype.cancel = function () { const el = this.effect?.target; cancel.call(this); settle(el); };
  for (const ev of ['transitionend', 'animationend']) document.addEventListener(ev, e => settle(e.target), true);
  const vent = document.createElement('style'); vent.textContent = '.vent{color:inherit}';
  let songs = 0, touched = 0, airing = 0;
  const air = () => {
    airing = 0; const away = document.hidden, need = away ? 6 : silk.on && S.playing ? 40 : 12; if (songs < need) return;
    if (!away && (waves.length || filling || readying || performance.now() - touched < 5000)) { airing = setTimeout(air, 5200); return; }
    songs = 0; vent.remove(); setTimeout(() => document.head.append(vent), 1500);
  };
  for (const ev of ['pointermove', 'pointerdown', 'scroll', 'wheel', 'keydown']) addEventListener(ev, () => { touched = performance.now(); }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && songs) air(); });
  const busy = since => performance.now() - touched < 900 || !document.hidden && (waves.length || filling || readying || performance.now() - since < 12000 && S.playing && S.stage && S.sing && L.lines[L.i + 1]?.go - now() < 1);
  window.onLull = act => { const since = touched = performance.now(), due = setInterval(() => { if (busy(since)) return; clearInterval(due); act(); }, 120); return () => clearInterval(due); };
  window.aired = () => { if (!vent.isConnected) document.head.append(vent); songs++; touched = performance.now(); airing ||= setTimeout(air, 5200); };
})();
