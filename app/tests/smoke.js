// Dipakai GitHub Actions: buka Alun sungguhan di Windows dan macOS, lalu laporkan keadaannya.
// Berakhir dengan SELESAI kalau tampilan utama, mini player, dan launcher jalan tanpa galat.
if (self === top) {
  const T = window.__TAURI__, L = T.window.getCurrentWindow().label, wait = ms => new Promise(r => setTimeout(r, ms));
  const say = (...t) => T.core.invoke('report', { text: t.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') });
  addEventListener('error', e => say('GALAT', L, e.message, `${e.filename}:${e.lineno}`));
  addEventListener('unhandledrejection', e => say('GALAT', L, String(e.reason)));
  addEventListener('securitypolicyviolation', e => say('GALAT CSP', e.violatedDirective, e.blockedURI));
  addEventListener('load', async () => {
    if (L !== 'main') { await wait(1500); return say(L, document.getElementById('card').textContent.slice(0, 60) || 'kosong'); }
    await wait(2500); await say('tampilan', document.documentElement.className, document.querySelectorAll('.lib li').length, 'baris');
    for (const k of ['com.widevine.alpha', 'com.microsoft.playready', 'com.apple.fps']) {
      const ok = await navigator.requestMediaKeySystemAccess(k, [{ initDataTypes: ['cenc', 'sinf', 'skd'], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] }]).then(() => 'ada', e => 'tidak: ' + e.name);
      await say('perlindungan suara', k, ok);
    }
    const before = S.now; ACT.next(); await wait(1500); await say('ganti lagu', before !== S.now);
    let n = 0, on = true; const t0 = performance.now(); (function f() { n++; if (on) requestAnimationFrame(f); })(); await wait(2000); on = false; await say('fps', Math.round(n / (performance.now() - t0) * 1000));
    await ACT.mini(); await wait(2500); await T.core.invoke('launcher'); await wait(3500); await say('SELESAI'); await wait(9000);
  });
}
