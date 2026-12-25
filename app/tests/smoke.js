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
    store.set('been', false);
    for (const at of [0, 1, 2, 3, 4]) { hello(at); await wait(500); const pic = document.querySelector('.hpic img'), go = document.querySelector('.hwords .main-play').getBoundingClientRect(); await say(pic?.complete && pic.naturalWidth && document.elementFromPoint(go.left + go.width / 2, go.top + go.height / 2)?.closest('.main-play') ? 'welcome ok' : 'FAIL welcome', at); }
    helloOff(); await wait(600); ACT.toggle(); await wait(400); await say(HELLO.on && S.now === 'none' ? 'login asked' : 'FAIL login not asked'); helloOff(); await wait(600);
    for (const v of ['top', 'new', 'mixes', 'settings', 'home']) { ACT.go(v); await wait(500); }
    const songs = Array.from({ length: 30 }, (_, i) => 'zz' + i), kept = [S.now, S.queue, S.ctx, S.shuffle], from = document.querySelector('.player .up');
    songs.forEach((id, i) => { TRACKS[id] = { ...TRACKS.none, id, title: `Song ${i}`, artist: 'Nobody', album: 'Nothing', sec: 200, idle: false }; }); LISTS.zz = { id: 'zz', kind: 'Mix', name: 'Smoke', by: 'Alun', cover: 'dawn', tracks: songs };
    const t1 = performance.now(); ACT.open('zz', from); while (!document.querySelector('.view .hero') && performance.now() - t1 < 3000) await new Promise(r => requestAnimationFrame(r)); const took = Math.round(performance.now() - t1); await say(took < 400 && document.querySelectorAll('.view .tracks li').length ? 'list opens ok' : 'FAIL list opens', took, 'ms'); await wait(900);
    Object.assign(S, { now: 'zz3', ctx: 'zz', queue: [], shuffle: true }); reshuffle(); const mixed = new Set(S.queue); S.shuffle = false; reshuffle(); await say(mixed.size === 29 && !mixed.has('zz3') && S.queue.length === 26 && S.queue[0] === 'zz4' ? 'shuffle ok' : 'FAIL shuffle', mixed.size, S.queue.length);
    const roll = async (sel, name) => { const el = document.querySelector(sel); let n = 0, long = 0, last = performance.now(), on = true; const t2 = last; (function f(t) { long = Math.max(long, t - last); last = t; n++; el.scrollTop = Math.abs((t - t2) * 2 % 2400 - 1200); if (on) requestAnimationFrame(f); })(last); await wait(1500); on = false; el.scrollTop = 0; await say('scroll', name, 'fps', Math.round(n / 1.5), 'longest', Math.round(long), 'ms'); };
    const many = Array.from({ length: 400 }, (_, i) => songs[i % 30]); LISTS.zz.tracks = many; ACT.go('home'); await wait(300); ACT.open('zz', from); await wait(900); await roll('.main', 'songs'); await roll('.side', 'library'); LISTS.zz.tracks = songs;
    store.set('card', null); const live = S.live; S.live = true; const drawn = ACT.picture('zz3'); S.live = live; await drawn; await wait(600); const bad = []; let slow = 0; for (const look of Object.keys(CARD.looks)) { document.querySelector(`[data-photo="look:${look}"]`).click(); await wait(500); const t3 = performance.now(), cv = document.querySelector('.frame canvas:last-child'), png = await new Promise(r => cv.toBlob(r, 'image/png')); slow = Math.max(slow, performance.now() - t3); if (cv.width !== 1080 || cv.height !== 1920 || !(png?.size > 9000)) bad.push(look); }
    await say(bad.length ? 'FAIL share cards' : 'share cards ok', bad, 'slowest', Math.round(slow), 'ms', 'system share', !!navigator.canShare); document.querySelector('#photo').close(); await wait(300);
    const mine = [ME, S.live], field = document.querySelector('#q'), box = document.querySelector('#finds'); ME = { id: 'smoke' }; S.live = true; for (const id of songs.slice(3, 9)) jot(`play:${id}`); const t4 = performance.now(); document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); field.focus(); field.click(); const drew = Math.round(performance.now() - t4), rows = [...box.querySelectorAll('.hit')].length, up = box.matches(':popover-open'), at = box.getBoundingClientRect();
    await wait(400); field.blur(); await wait(400); const shut = !box.matches(':popover-open'); keepPast([]); [ME, S.live] = mine; await say(up && rows === 6 && shut && at.left >= 0 && at.right <= innerWidth ? 'recent searches ok' : 'FAIL recent searches', up, rows, shut, 'opens in', drew, 'ms');
    const mood = S.mode, pour = async (go, want) => { let from = null; S.mode = isDay() ? 'night' : 'day'; way = go; render(); for (let i = 0; i < 60 && from === null; i++) { await wait(10); if (waves.length) from = waves[0].front(); } await wait(2200); const ok = (still() ? from === null : from !== null && (want ? from > innerHeight / 2 : from < innerHeight / 2)) && !waves.length && document.querySelectorAll('.sea').length === 1 && !document.querySelector('.crest,[data-dry]'); return ok; };
    const rose = await pour(1, true), fell = await pour(-1, false); S.mode = mood; way = 1; render(); await wait(2200); await say(rose && fell ? 'song waves ok' : 'FAIL song waves', rose, fell, 'reduced motion', calm.matches, 'hidden', document.hidden);
    [S.now, S.queue, S.ctx, S.shuffle] = kept; S.recent = S.recent.filter(id => !songs.includes(id)); ACT.go('home'); await wait(700); songs.forEach(id => delete TRACKS[id]); delete LISTS.zz;
    S.stage = S.sing = true; render(); await wait(900);
    await Promise.race([shimmer(), wait(9000)]); const lit = document.querySelector('.lane div'), seen = await Promise.all(['--r0', '--r1'].map(n => { const i = new Image(); i.src = document.documentElement.style.getPropertyValue(n).slice(5, -2); return i.decode().then(() => i.naturalWidth === GLADE[0], () => false); })); await say(seen.every(Boolean) && document.documentElement.classList.contains('shimmers') && [lit, lit.firstChild].every(x => calm.matches ? !x.getAnimations().length : x.getAnimations().length) ? 'light on the water ok' : 'FAIL light on the water', seen);
    const covered = [...document.querySelectorAll('.tools button')].filter(b => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') !== b; });
    await say(covered.length ? 'FAIL covered buttons' : 'lyrics buttons ok', covered.map(b => b.dataset.act));
    ACT.panel(); await wait(800); const sheet = document.querySelector('.panel').getBoundingClientRect(), shown = document.elementFromPoint(sheet.left + 60, sheet.top + 80)?.closest('.panel') && S.sheet; ACT.panel(); await wait(800); await say(shown && !S.sheet && !document.querySelector('.leaving') ? 'queue in full view ok' : 'FAIL queue in full view');
    const flood = document.querySelector('.flood'); flood.hidden = false; const wide = Math.max(...[...flood.querySelectorAll('.rise s')].map(x => x.offsetWidth)); flood.hidden = true; await say(wide > 0 && wide < 1000 ? 'update waves ok' : 'FAIL update waves', wide);
    S.stage = false; render(); await wait(300);
    for (const open of [true, false]) {
      let c = 0, run = true; const t = performance.now(); (function f() { c++; if (run) requestAnimationFrame(f); })();
      glide(() => { S.stage = open; paintAll(); }); await wait(1200); run = false;
      const app = document.querySelector('.app'), up = +getComputedStyle(app.querySelector(open ? '.stage' : '.main')).opacity, clean = !document.querySelector('.flight') && app.classList.contains('staged') === open && !app.classList.contains('ebbing');
      await say(up === 1 && clean ? 'lyrics view ok' : 'FAIL lyrics view', open ? 'open' : 'close', 'fps', Math.round(c / (performance.now() - t) * 1000));
    }
    let n = 0, on = true; const t0 = performance.now(); (function f() { n++; if (on) requestAnimationFrame(f); })(); await wait(2000); on = false; await say('fps', Math.round(n / (performance.now() - t0) * 1000));
    await T.core.invoke('mini', { on: true, at: null }); await wait(2500); await T.core.invoke('launcher'); await wait(3500); await say('DONE'); await wait(9000); if (!/Mac/.test(navigator.userAgent)) T.window.getCurrentWindow().close();
  });
}
