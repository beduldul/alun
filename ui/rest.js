const REST = (() => {
  let since = performance.now(), on = null, x = 0, y = 0, tick0 = 0, quietly = 0, presses = 0;
  const words = () => L.id === S.now && L.state === 'synced', known = () => L.id === S.now && L.state !== 'loading';
  const free = () => S.live && !idle() && !S.ad && !document.hidden && !MONTH.on && !CRATE.on && !HELLO.on && !document.querySelector('dialog[open],:popover-open') && !document.documentElement.classList.contains('updating') && !document.activeElement?.matches('input:not([type=range]),textarea');
  const size = k => $('.lyrics').style.setProperty('--ls', S.lsize * k);
  function enter() {
    if (on || !free() || readying || ebb || waves.length) return false; on = { stage: !!S.stage, sing: !!S.sing, at: performance.now() }; const sing = words();
    if (!S.stage) { S.sing = sing; if (S.sheet) S.sheet = false; glide(() => { S.stage = true; S.sing = sing; size(1.16); paintAll(); syncLyrics(true); }, sing); }
    else if (sing !== !!S.sing) ACT.sing();
    document.documentElement.classList.add('resting'); setTimeout(() => on && $('.app').classList.add('idle'), 1100); clearInterval(tick0); tick0 = setInterval(follow, 1200); return true;
  }
  function follow() { if (!on) return clearInterval(tick0); if (!S.stage) return leave(); if (known() && words() !== !!S.sing && !readying && !ebb && !waves.length) ACT.sing(); else if (!document.querySelector(':popover-open')) $('.app').classList.add('idle'); }
  function leave() {
    if (!on) return; const was = on; on = null; clearInterval(tick0); document.documentElement.classList.remove('resting'); quietly = performance.now() + 700;
    const back = () => { if (on) return; if (readying) return setTimeout(back, 60); size(1); if (!was.stage && S.stage) ACT.stage(); else { if (S.stage && was.sing !== !!S.sing) ACT.sing(); gauge(); syncLyrics(true); } }; back();
  }
  const stir = e => {
    since = performance.now(); if (e.type !== 'pointermove') presses++; if (!on) return; if (e.type === 'pointermove') { if (since - on.at < 1200) { x = e.clientX; y = e.clientY; return; } if (Math.hypot(e.clientX - x, e.clientY - y) < 6) return; }
    if (e.type === 'pointerdown' || e.type === 'keydown' && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } leave();
  };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, stir, { capture: true, passive: ev === 'wheel' || ev === 'pointermove' });
  addEventListener('click', e => { if (performance.now() < quietly) { e.preventDefault(); e.stopImmediatePropagation(); } }, true); addEventListener('blur', () => { since = performance.now(); }); addEventListener('focus', () => { since = performance.now(); });
  setInterval(() => { if (!on && +SET.rest && S.playing && document.hasFocus() && performance.now() - since > SET.rest * 6e4) enter(); }, 4000);
  Object.assign(ACT, {
    rest: () => { const asked = presses, go = n => { if (on || asked !== presses || enter()) return; if (idle()) return toast('Play a song first'); if (n < 40) setTimeout(go, 60, n + 1); }; setTimeout(go, 60, 0); },
    restin: v => { SET.rest = +v; saveSet(); render(); },
  });
  return { get on() { return !!on; }, enter, leave };
})();
