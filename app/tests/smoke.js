if (self === top) {
  const T = window.__TAURI__, L = T.window.getCurrentWindow().label, wait = ms => new Promise(r => setTimeout(r, ms));
  const say = (...t) => T.core.invoke('report', { text: t.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') });
  addEventListener('error', e => say('FAIL', L, e.message, `${e.filename}:${e.lineno}`));
  addEventListener('unhandledrejection', e => say('FAIL', L, String(e.reason)));
  addEventListener('securitypolicyviolation', e => say('FAIL CSP', e.violatedDirective, e.blockedURI));
  addEventListener('load', async () => {
    if (L !== 'main') { await wait(1500); return say(L, document.getElementById('card').textContent.slice(0, 60) || 'empty'); }
    await wait(2500); await say('view', document.documentElement.className, document.querySelector('.lead h1').textContent);
    for (const k of ['com.widevine.alpha', 'com.microsoft.playready', 'com.apple.fps']) {
      const ok = await navigator.requestMediaKeySystemAccess(k, [{ initDataTypes: ['cenc', 'sinf', 'skd'], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] }]).then(() => 'yes', e => 'no: ' + e.name);
      await say('audio protection', k, ok);
    }
    ACT.toggle(); await wait(400); await say(document.querySelector('#connect').open && S.now === 'none' ? 'login asked' : 'FAIL login not asked'); document.querySelector('#connect').close();
    for (const v of ['top', 'new', 'mixes', 'settings', 'home']) { ACT.go(v); await wait(500); }
    let n = 0, on = true; const t0 = performance.now(); (function f() { n++; if (on) requestAnimationFrame(f); })(); await wait(2000); on = false; await say('fps', Math.round(n / (performance.now() - t0) * 1000));
    await T.core.invoke('mini', { on: true, at: null }); await wait(2500); await T.core.invoke('launcher'); await wait(3500); await say('DONE'); await wait(9000);
  });
}
