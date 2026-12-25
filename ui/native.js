const TA = window.__TAURI__, invoke = TA?.core.invoke;
if (TA) {
  const win = TA.window.getCurrentWindow(), root = document.documentElement, mac = /Mac/.test(navigator.userAgent);
  root.classList.add('native', mac ? 'mac' : 'win');
  const visitUrl = u => TA.opener.openUrl(u); window.open = u => { visitUrl(u); return null; };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^=http]'); if (a) { e.preventDefault(); visitUrl(a.href); } });
  if (!mac) {
    const box = document.createElement('div'); box.className = 'winctl';
    box.innerHTML = [['minimize', 'Minimize', 'M3 8h10'], ['toggleMaximize', 'Maximize', 'M3.500 3.500h9v9h-9z'], ['close', 'Close', 'm3.500 3.500 9 9M12.500 3.500l-9 9']].map(([a, l, d]) => `<button data-win="${a}" tabindex="-1" aria-label="${l}" title="${l}"><svg viewBox="0 0 16 16"><path class="l" d="${d}"/></svg></button>`).join('');
    box.addEventListener('click', e => { const b = e.target.closest('[data-win]'); if (b) win[b.dataset.win](); }); document.body.append(box);
    const big = box.children[1]; window.sized = async () => { const on = await win.isMaximized(), l = on ? 'Restore' : 'Maximize'; big.title = l; big.setAttribute('aria-label', l); big.querySelector('path').setAttribute('d', on ? 'M3.500 5.500h7v7h-7zM5.500 5.500v-2h7v7h-2' : 'M3.500 3.500h9v9h-9z'); };
  }
  let sizeT; const sized = async () => { window.sized?.(); const on = await win.isFullscreen(); if (on === !!S.full) return; S.full = on; root.classList.toggle('full', on); render(); if (on) toast('Press Esc to leave full screen'); };
  win.onResized(() => { clearTimeout(sizeT); sizeT = setTimeout(sized, 120); }); setTimeout(sized, 600);
  ACT.fullscreen = async () => { try { await win.setFullscreen(!await win.isFullscreen()); } catch { toast('Couldn’t change the window'); } };
  let used = false; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { used = true; }, { capture: true, once: true });
  document.addEventListener('focusin', e => { if (!used && e.target.id === 'q') e.target.blur(); });
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
}

let session = null;
window.nativeNet = TA && {
  start: async () => session = await invoke('session'), session: () => session,
  login: async id => { try { return session = await invoke('login', { clientId: id }); } catch (e) { throw Error(e); } },
  leave: async () => { session = null; store.set('web', false); await invoke('logout'); location.reload(); },
  request: async (method, path, body) => { const r = await invoke('spotify', { method, path, body: body ?? null }); if (r.status === 401) session = null; return r; },
};

let sounds0 = null, SND = { installed: false, keyed: false, running: false, logged_in: false, active: false, expired: false };
const TIERS = { low: 'Low', normal: 'Normal', high: 'High', very_high: 'Very high', lossless: 'Lossless' };
const soloist = { key: null, get active() { return SND.active; }, get ready() { return SND.logged_in && !SND.expired; }, get best() { return this.ready && store.get('solo') === 'fine'; }, get due() { return !this.late && SND.installed && SND.keyed && !SND.expired && store.get('solo') === 'fine'; }, late: false, get id() { return this.key; }, forget() { this.key = null; },
  async find() { const l = (await api('/me/player/devices').catch(() => null))?.devices || []; this.key = l.find(d => d.name === 'Alun Lossless')?.id || null; if (!this.key) { this.send('activate'); throw Object.assign(Error(), { status: 404 }); } return this.key; },
  wake() { return this.send('activate'); }, send: (command, args) => invoke('player_send', { command, args: args ?? null }) };
function steps() {
  const [a, b, c, d] = document.querySelectorAll('.steps li'), set = (li, ok, later) => { li.classList.toggle('ok', ok); li.classList.toggle('later', later); };
  set(a, SND.installed && !SND.expired, false); set(b, SND.keyed, !SND.installed); set(c, SND.logged_in, !SND.keyed || SND.expired); set(d, soloist.best, !soloist.ready);
  $('#s4t').innerHTML = TIERS[S.tier] ? `Right now it plays in <b>${TIERS[S.tier]}</b>.` : 'Play a song to see how it sounds now.';
  $('#s1b').textContent = SND.expired ? 'Update' : 'Download'; if (SND.expired) $('#s1t').textContent = 'Spotify’s player has to be updated every 90 days. Your key and login stay as they are.';
  if (soloist.best) $('#somsg').textContent = `You’re set. Alun plays through Soloist now${TIERS[S.tier] ? `, in ${TIERS[S.tier]}` : ''}.`;
}
if (TA) {
  const { listen } = TA.event;
  const news = async s => { const was = SND; SND = s; steps(); if (!SND.logged_in) soloist.key = null;
    if (SND.expired && !was.expired) toast('Lossless sound needs an update', 'Update', ACT.sound);
    if (SND.logged_in && !was.logged_in && $('#sound').open) invoke('player_send', { command: 'activate', args: null });
    if (soloist.best) { if (sdk.active && S.playing) { soloist.send('activate'); setTimeout(() => soloist.best && sdk.stop(), 2500); } else sdk.stop(); if (S.live && !was.logged_in) { if (!S.remote || !S.wasOn) { S.device = window.speaker.label; settle(); } follow(); } } else if (was.logged_in && S.live) speakUp(); if (SND.active !== was.active && S.live) SND.active ? invoke('player_send', { command: 'state', args: null }) : follow(); };
  listen('player-status', e => news(e.payload)); sounds0 = invoke('player_status').then(news).catch(() => {});
  listen('player-download', e => { $('.meter b').style.transform = `scaleX(${e.payload / 100})`; });
  listen('player', e => hear(e.payload));
  ACT.sound = () => { $('#devices').hidePopover(); $('#somsg').textContent = ''; steps(); if (!$('#sound').open) $('#sound').showModal(); };
  $('#s1b').addEventListener('click', async () => { const b = $('#s1b'), m = $('.meter'); b.hidden = true; m.hidden = false; m.firstChild.style.transform = ''; $('#somsg').textContent = ''; try { await invoke('player_install'); } catch (e) { $('#somsg').textContent = e; } b.hidden = false; m.hidden = true; });
  $('#s2f').addEventListener('submit', async e => { e.preventDefault(); const i = $('#s2k'), key = i.value; i.value = ''; $('#somsg').textContent = ''; try { await invoke('player_key', { key }); } catch (x) { $('#somsg').textContent = x; } });
}
function rate(q) {
  const tier = TIERS[q?.tier] ? q.tier : '', hifi = tier === 'lossless' ? q.source_bit_depth ? `Lossless, ${q.source_bit_depth}-bit` : 'Lossless' : TIERS[tier] || '';
  if (['very_high', 'lossless'].includes(tier) && !soloist.best) { store.set('solo', 'fine'); sdk.stop(); if ($('#sound').open) setTimeout(() => $('#sound').close(), 3000); else toast(`Alun plays in ${TIERS[tier]} now`); }
  if (tier !== S.tier || hifi !== S.hifi) { S.tier = tier; S.hifi = hifi; steps(); settle(); }
}
function hear(v) {
  if (!S.live || clock.held) return; const now = performance.now(), at = p => (p.position_ms + (p.speed ? Math.max(0, Date.now() - p.timestamp_ms) * p.speed : 0));
  if (v.type === 'playback_state') {
    if (!v.is_active) return; const id = v.item?.uri?.split(':').pop(); if (!TRACKS[id]) { heardAt = -1e9; hush = 0; return void follow(); }
    rate(v.audio_quality);
    heardAt = now; adopt({ known: id, progress_ms: at(v.position), is_playing: v.status === 'playing' || v.status === 'buffering', device: { name: 'Alun Lossless', type: 'Computer', volume_percent: v.volume }, shuffle_state: v.options?.shuffle, repeat_state: v.options?.repeat, context: v.context?.uri ? { uri: v.context.uri } : null }, 0);
  }
  if (!SND.active) return;
  if (v.type === 'position_sync') { heardAt = now; const s = at(v.position) / 1000; if (!stale && Math.abs(S.pos - s) > .6) { S.pos = s; tick(true); } }
  if (v.type === 'volume_changed' && !$('#vol')?.matches(':active')) { S.vol = v.volume; render(); }
  if (v.type === 'options_changed') { S.mixed = !!v.options.shuffle; if (!S.own) S.shuffle = S.mixed; else straighten(); S.repeat = v.options.repeat || 'off'; render(); }
}

const sdk = {
  id: null, active: false, blocked: false, coming: false, player: null,
  get ready() { return !!this.id; },
  forget() {}, async find() { throw Object.assign(Error(), { status: 404 }); },
  async wake() { for (let i = 0; i < 4 && this.id && !this.active && !S.playing; i++) try { return await command('PUT', '/me/player', { device_ids: [this.id], play: false }); } catch { await new Promise(ok => setTimeout(ok, 900)); } },
  async start() {
    await sounds0; if (soloist.due && !soloist.ready) { setTimeout(() => { if (!soloist.ready) { soloist.late = true; speakUp(); } }, 8000); return; }
    if (this.player || soloist.best || S.free) return; if (ME?.product && ME.product !== 'premium') return free.start(); if (!ME && store.get('free') !== false) return; if (ME?.product) { store.set('free', false); if (free.box) free.stop(); } if (!session?.scope?.includes('streaming')) return;
    this.coming = true;
    if (!window.Spotify) await new Promise((ok, no) => { window.onSpotifyWebPlaybackSDKReady = ok; const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => { s.remove(); this.coming = false; no(); }; document.head.append(s); });
    const p = this.player = new Spotify.Player({ name: 'Alun', volume: store.get('vol', 60) / 100, getOAuthToken: async ok => { const t = await invoke('token'); if (t) ok(t); } });
    p.addListener('ready', e => { this.id = e.device_id; this.coming = false; follow(); }); p.addListener('not_ready', () => { this.id = null; this.active = false; });
    p.addListener('player_state_changed', s => this.hear(s));
    p.addListener('initialization_error', () => { this.blocked = true; this.stop(); if (!SND.logged_in) toast('Sound can’t play in Alun on this computer. Songs play on your other Spotify devices.'); });
    p.addListener('authentication_error', () => { if (this.player !== p) return; this.stop(); setTimeout(speakUp, 15000); });
    p.addListener('account_error', () => { this.stop(); store.set('free', true); if (S.live) free.start(); });
    p.addListener('playback_error', () => toast('Spotify couldn’t play that one'));
    if (!await p.connect() && this.player === p) { this.stop(); throw Error(); }
  },
  stop() { this.player?.disconnect(); this.player = this.id = null; this.active = this.coming = false; },
  hear(s) {
    const was = this.active; this.active = !!s; if (!S.live) return; if (!s) { if (was) follow(); return; } if (clock.held) return;
    const t = s.track_window?.current_track, tail = u => u?.split(':').pop(); if (!t) return;
    const item = { ...t, id: t.id || tail(t.uri), type: t.type === 'episode' ? 'episode' : 'track', artists: t.artists.map(a => ({ id: tail(a.uri), name: a.name })), album: { id: tail(t.album.uri), name: t.album.name, images: t.album.images }, show: { id: tail(t.album.uri), name: t.album.name, images: t.album.images }, duration_ms: t.duration_ms || s.duration };
    heardAt = performance.now(); adopt({ item: TRACKS[item.id] ? null : item, known: TRACKS[item.id] && item.id, from: t.linked_from?.id || tail(t.linked_from?.uri), progress_ms: s.position, is_playing: !s.paused, device: { name: 'Alun', type: 'Computer', volume_percent: S.device === 'Alun' ? S.vol : store.get('vol', 60) }, shuffle_state: s.shuffle, repeat_state: ['off', 'context', 'track'][s.repeat_mode], context: s.context?.uri ? { uri: s.context.uri } : null }, 0);
  },
  async send(what, a) {
    const p = this.player, go = { resume: () => p.resume(), pause: () => p.pause(), next: () => p.nextTrack(), prev: () => p.previousTrack(), seek: () => p.seek(a), vol: () => { store.set('vol', a); return p.setVolume(a / 100); } }[what];
    if (!go) return false; try { await go(); return true; } catch { return false; }
  },
};
window.speaker = TA && { get on() { return SND.active || soloist.best || soloist.due && !sdk.player ? soloist : sdk; }, get label() { return this.on === soloist ? 'Alun Lossless' : 'Alun'; }, find() { return this.on.find(); }, wake() { return this.on.wake(); }, forget() { this.on.forget(); }, retry() { if (this.on === sdk && !sdk.active) { sdk.stop(); speakUp(); } }, get lossless() { return soloist.best; }, get better() { return SND.active && !soloist.best && S.chosen !== 'Alun Lossless' && TIERS[S.tier] ? sdk.id : null; }, get active() { return this.on.active; }, get ready() { return this.on.ready; }, get blocked() { return sdk.blocked; }, get id() { return this.on.id; }, async wait(ms) { const end = performance.now() + ms; while ((sdk.coming || soloist.due || ME?.product === 'premium' && !sdk.blocked) && !this.ready && !S.free && performance.now() < end) await new Promise(ok => setTimeout(ok, 100)); }, send(w, a) { return this.on.send(w, a); } };
const speakUp = () => { if (TA) sdk.start().catch(() => setTimeout(speakUp, 15000)); };

if (TA) document.addEventListener('pointerdown', () => sdk.player?.activateElement?.()?.catch?.(() => {}), { capture: true, once: true });

const EMBED = 'https://open.spotify.com';
const nameFrames = () => { const t = TRACKS[S.now], song = S.ad ? { title: 'Advertisement', artist: 'Spotify' } : { title: t.title, artist: t.artist, cover: COVERS[t.cover].hd || null }; document.querySelectorAll('iframe').forEach(f => f !== free.spare?.frame && f.contentWindow?.postMessage({ alun: song }, '*')); };
let shared = false;
const free = {
  box: null, frame: null, spare: null, uri: null, ready: false, last: 0, dur: 0, told: false, began: 0, over: 0,
  url: uri => `${EMBED}/embed/${uri.split(':').slice(1).join('/')}?utm_source=iframe-api`,
  make() {
    this.box = document.createElement('div'); this.box.className = 'spot';
    [this.frame, this.spare] = [0, 1].map(() => { const f = document.createElement('iframe'); f.title = 'Spotify player'; f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture'; this.box.append(f); return f; });
    this.spare = { frame: this.spare, uri: null, ready: false }; this.frame.className = 'on'; $('.app').append(this.box);
  },
  warm() { const uri = store.get('last-song'); if (!TA || this.box || !store.get('free') || !uri) return; this.make(); this.uri = uri; this.frame.src = this.url(uri); },
  prepare(id) {
    const s = this.spare, uri = S.free && !S.ad && TRACKS[id]?.uri; if (!s || !uri || uri === this.uri || uri === s.uri) return;
    s.uri = uri; s.ready = false; s.frame.src = this.url(uri);
  },
  hold(on) {
    clearTimeout(this.tired); if (on) this.tired = setTimeout(() => this.hold(false), 12000);
    if (!!clock.wait === on) return; const at = S.pos; clock.wait = on; S.pos = at; $('.app').classList.toggle('loading', on); if (!on) tick(true);
  },
  start() {
    if (S.free) return; clearTimeout(polling); (S.types ||= {}).Alun = 'Computer'; Object.assign(S, { free: true, remote: false, playing: false, device: 'Alun', chosen: 'Alun', novol: true, devs: [{ id: 'alun', name: 'Alun', type: 'Computer' }] });
    if (!this.box) this.make(); store.set('free', true); document.documentElement.classList.add('free'); render(); if (this.uri !== uriOf(S.now)) this.load();
  },
  stop() { this.hold(false); this.box?.remove(); this.box = this.frame = this.spare = this.uri = null; S.free = S.off = S.ad = false; document.documentElement.classList.remove('free'); },
  say(command, more) { this.frame?.contentWindow.postMessage({ command, ...more }, EMBED); },
  load() {
    const uri = uriOf(S.now), s = this.spare; this.named = false; this.last = this.dur = 0; S.ad = S.off = false; this.began = performance.now(); this.hold(S.playing);
    if (uri === s.uri && uri !== this.uri) {
      const old = this.frame; this.frame = s.frame; this.ready = s.ready; Object.assign(s, { frame: old, uri: null, ready: false }); old.className = ''; this.frame.className = 'on'; old.src = 'about:blank';
      if (this.ready && S.playing) this.say('play');
    } else { this.ready = false; this.frame.src = this.url(uri); }
    this.uri = uri;
  },
  async send(what, a) {
    if (S.ad && ['next', 'prev', 'play', 'context', 'seek'].includes(what)) toast('Your music is back after this ad');
    if (what === 'device' || what === 'vol' || what === 'shuffle' || what === 'repeat' || what === 'add') return;
    if (what === 'seek') { if (S.ad) return; if (S.off) a = Math.min(a, this.dur / 1000 - 1); return this.say('seek', { timestamp: Math.max(0, Math.round(a)) }); }
    if (uriOf(S.now) !== this.uri) return S.ad ? undefined : this.load();
    if (!S.playing || !this.last) this.hold(S.playing);
    if (this.ready) { this.began = performance.now(); this.say(S.playing ? 'resume' : 'pause'); }
  },
  ended() { this.last = 0; this.over = performance.now() + 900;
    if (S.repeat === 'track') { S.pos = 0; S.playing = true; this.began = performance.now(); return this.say('play_from_start'); } S.pos = TRACKS[S.now].sec; next(); if (S.playing) this.send('play'); },
  hear({ type, payload: p }) {
    if (type === 'ready') { this.ready = true; this.say('load_complete_ack'); if (S.playing) { this.began = performance.now(); this.say('play'); } return; }
    if (type !== 'playback_update' || !p || !this.ready || performance.now() < this.over) return;
    const ad = !!p.playingURI?.startsWith('spotify:ad'), was = S.ad;
    if (ad !== was) { S.ad = ad; S.off = ad || S.off; nameFrames(); document.documentElement.classList.toggle('ad', ad); if (ad) toast('Your music is back after this ad'); else { S.off = false; if (uriOf(S.now) !== this.uri) return this.load(); } }
    if (!this.named) { this.named = true; nameFrames(); }
    if (ad || !p.duration || p.isBuffering) return;
    const pos = p.position / 1000, sec = TRACKS[S.now].sec, cut = p.duration < sec * 600; this.dur = p.duration;
    if (cut !== !!S.off) { S.off = cut; syncLyrics(true); }
    if (cut && !this.told) { this.told = true; store.get('web') ? toast('Spotify only gives this account a preview') : toast('This is a 30 second preview', 'Hear full songs', ACT.webin); }
    if (S.playing && (p.position >= p.duration - 60 || (p.isPaused && this.last > p.duration - 1500))) return this.ended();
    if (clock.wait && !p.isPaused && p.position > 0) { this.hold(false); S.pos = pos; tick(true); }
    this.last = p.position; if (S.playing && S.repeat !== 'track' && p.duration - p.position < 25000) this.prepare(S.queue[0]); if (clock.held) return;
    if (Math.abs(S.pos - pos) > .6) { S.pos = pos; tick(true); }
    if (p.isPaused === S.playing && performance.now() - this.began > (clock.wait ? 9000 : 2500)) { S.playing = !p.isPaused; render(); }
  },
};
window.freeNet = free;
if (TA) {
  addEventListener('message', e => { if (['next', 'prev'].includes(e.data?.alunAct) && [...document.querySelectorAll('iframe')].some(f => f.contentWindow === e.source)) ACT[e.data.alunAct](); });
  addEventListener('message', e => {
    if (e.origin !== EMBED || !free.frame || !e.data?.type) return; const s = free.spare;
    if (e.source === free.frame.contentWindow) free.hear(e.data); else if (e.source === s.frame.contentWindow && e.data.type === 'ready') { s.ready = true; s.frame.contentWindow.postMessage({ command: 'load_complete_ack' }, EMBED); }
  });
  const meant = e => { const [a, i] = (e.target.closest?.('[data-act^="play:"],[data-act^="jump:"],.player [data-act=next]')?.dataset.act || '').split(':'); return a === 'play' ? i : a === 'jump' ? S.queue[+i] : a ? S.queue[0] : null; };
  document.addEventListener('pointerdown', e => { const id = !e.button && meant(e); if (id) free.prepare(id); }, true);
  let aimT; document.addEventListener('pointerover', e => { clearTimeout(aimT); if (!S.free || S.playing) return; const id = meant(e); if (id) aimT = setTimeout(() => free.prepare(id), 250); }, { passive: true });
  ACT.webin = () => invoke('web_login').catch(e => toast(String(e)));
  TA.event.listen('web-login', () => { store.set('web', true); free.told = false; if (S.free) { S.playing = true; free.load(); render(); } });
}

if (TA) {
  const { listen, emitTo } = TA.event, VARS = ['field', 'glow', 'ink', 'soft', 'acc', 'sea2'];
  let lastNow = '', asked = null;
  const theme = () => { const c = getComputedStyle(document.documentElement); return { mode: document.documentElement.dataset.mode, vars: Object.fromEntries(VARS.map(v => [v, document.documentElement.style.getPropertyValue('--' + v) || c.getPropertyValue('--' + v)])) }; };
  const face = () => { const t = TRACKS[S.now]; return { ...theme(), id: S.now, title: t.title, artist: t.idle ? S.live ? 'Pick a song to start' : S.loading ? '' : 'Log in to start' : t.artist, src: new URL(COVERS[t.cover].src, location.href).href, sec: t.sec, pos: t.idle ? 0 : S.pos, playing: S.playing, ad: !!S.ad, at: Date.now(), way }; };
  const list = () => asked != null && emitTo('launcher', 'float-list', { q: asked, items: launchItems(asked).map(([act, c, n, sub]) => ({ act, src: new URL(COVERS[c].src, location.href).href, n, sub })) });
  window.appear = () => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = window.awash || getComputedStyle(document.documentElement).getPropertyValue('--field'); c.fillRect(0, 0, 1, 1); invoke('ready', { color: [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)] }).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { window.seen?.(); if (window.relay) invoke('landed'); }))); };
  window.told = () => {
    const f = face(), key = [f.id, f.artist, S.free, sdk.active, SND.active, S.remote, f.playing, f.mode, f.ad, f.vars.field, Math.round(f.playing ? f.pos - performance.now() / 1000 : f.pos)].join(); if (key === lastNow) return; lastNow = key;
    const inside = S.free || sdk.active && !SND.active; shared = !inside && !!(shared || SND.active || (S.remote && S.playing)); if (inside) nameFrames();
    if (!idle() && S.free) store.set('last-song', uriOf(S.now)); if (!idle()) invoke('now', { now: { shared, title: f.title, artist: f.artist, cover: f.src.startsWith('https:') ? f.src : null, seconds: f.sec, position: Math.max(0, f.pos), playing: f.playing } });
    if (window.afloat) emitTo('mini', 'float-state', f); if (asked != null) emitTo('launcher', 'float-state', f);
  };
  window.found = list;
  const floatMini = on => { S.mini = window.afloat = on; render(); return invoke('mini', { on, at: store.get('mini-at', null) }).catch(e => toast(String(e))); };
  ACT.mini = () => floatMini(!S.mini);
  const DO = {
    hello: w => { emitTo(w, 'float-state', face()); if (w === 'launcher') { asked = ''; list(); } },
    find: q => { asked = q; remote(q); list(); }, gone: () => { asked = null; },
    resume: () => S.playing || ACT.toggle(), pause: () => S.playing && ACT.toggle(),
    seek: s => { S.pos = clamp(+s, 0, TRACKS[S.now].sec - 1); tick(true); render(); out('seek', S.pos); }, nudge: s => nudge(+s),
    connect: () => { invoke('show'); ACT.connect(); }, open: id => { invoke('show'); ACT.open(id); }, raise: () => invoke('show'), 'mini-at': at => store.set('mini-at', at.split(',').map(Number)),
  };
  listen('float-do', ({ payload: { act } }) => { const i = act.indexOf(':'), name = i < 0 ? act : act.slice(0, i), rest = i < 0 ? [] : [act.slice(i + 1)]; if (asked?.trim()) setTimeout(jot, 0, act); DO[name] ? DO[name](...rest) : ACT[name]?.(...rest.flatMap(r => r.split(':'))); });
  invoke('shortcut').then(k => { if (!k && !store.get('told-key')) { store.set('told-key', true); toast('Another app already uses the quick search shortcut. Press ' + (/Mac/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K') + ' in Alun instead.'); } });
}
