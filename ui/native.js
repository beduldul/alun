const TA = window.__TAURI__, invoke = TA?.core.invoke;
if (TA) {
  const win = TA.window.getCurrentWindow(), root = document.documentElement, mac = /Mac/.test(navigator.userAgent);
  root.classList.add('native', mac ? 'mac' : 'win');
  const visitUrl = u => TA.opener.openUrl(u); window.open = u => { visitUrl(u); return null; };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^=http]'); if (a) { e.preventDefault(); visitUrl(a.href); } });
  let whole; if (!mac) {
    let resting = false, no = 0; const held = new Map(), [ask, drop] = ['requestAnimationFrame', 'cancelAnimationFrame'].map(k => window[k].bind(window)), really = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
    Object.defineProperty(document, 'hidden', { get: () => resting || really.call(document) });
    window.requestAnimationFrame = f => { if (!resting) return ask(f); held.set(--no, f); return no; }; window.cancelAnimationFrame = id => id < 0 ? void held.delete(id) : drop(id);
    TA.event.listen('rest', ({ payload }) => { if (resting === payload) return; resting = payload; if (!resting) for (const [id, f] of held) ask(t => { if (held.delete(id)) f(t); }); document.dispatchEvent(new Event('visibilitychange')); });
    whole = document.createElement('button'); Object.assign(whole, { id: 'fullbtn', className: 'ib', title: 'Full screen', innerHTML: ic('expand') }); whole.dataset.act = 'fullscreen'; whole.setAttribute('aria-label', whole.title); $('#seabtn').after(whole);
    const box = document.createElement('div'); box.className = 'winctl';
    box.innerHTML = [['minimize', 'Minimize', 'M3 8h10'], ['toggleMaximize', 'Maximize', 'M3.500 3.500h9v9h-9z'], ['close', 'Close', 'm3.500 3.500 9 9M12.500 3.500l-9 9']].map(([a, l, d]) => `<button data-win="${a}" tabindex="-1" aria-label="${l}" title="${l}"><svg viewBox="0 0 16 16"><path class="l" d="${d}"/></svg></button>`).join('');
    box.addEventListener('click', e => { const b = e.target.closest('[data-win]'); if (b) win[b.dataset.win](); }); document.body.append(box);
    const big = box.children[1]; window.sized = async () => { const on = await win.isMaximized(), l = on ? 'Restore' : 'Maximize'; big.title = l; big.setAttribute('aria-label', l); big.querySelector('path').setAttribute('d', on ? 'M3.500 5.500h7v7h-7zM5.500 5.500v-2h7v7h-2' : 'M3.500 3.500h9v9h-9z'); };
  }
  let sizeT; const sized = async () => { window.sized?.(); const on = await win.isFullscreen(); if (on === !!S.full) return; S.full = on; root.classList.toggle('full', on); whole?.setAttribute('aria-label', whole.title = on ? 'Leave full screen' : 'Full screen'); render(); if (on) toast('Press Esc to leave full screen'); };
  win.onResized(() => { clearTimeout(sizeT); sizeT = setTimeout(sized, 120); }); setTimeout(sized, 600);
  let wideAt = -1e4; const settling = () => performance.now() - wideAt < 450;
  ACT.fullscreen = async () => { if (settling()) return; wideAt = performance.now(); try { await invoke('wide'); clearTimeout(sizeT); sizeT = setTimeout(sized, 120); } catch { toast('Couldn’t change the window'); } };
  for (const t of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick']) addEventListener(t, e => { if (settling() && t !== 'mouseup' || S.full && /^mouse/.test(t) && e.target.closest?.('[data-tauri-drag-region]') === e.target) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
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
const soloist = { key: null, get active() { return SND.active && !this.numb; }, numb: false, denied: 0, trying: 0, heard: 0, at: 0, get patience() { return this.numb ? -1 : performance.now() - this.at > 12000 ? 1 : 3; }, get ready() { return SND.logged_in && !SND.expired; }, get best() { return this.ready && store.get('solo') === 'fine'; }, get due() { return !this.late && SND.installed && SND.keyed && !SND.expired && store.get('solo') === 'fine'; }, late: false, get id() { return this.key; }, forget() { this.key = null; }, born: -1e9,
  revive() { if (performance.now() - this.born < 15000) return false; this.born = performance.now(); this.key = null; invoke('player_revive').catch(() => {}); return true; },
  async find() { const l = (await api('/me/player/devices').catch(() => null))?.devices || []; this.key = l.find(d => d.name === 'Alun Lossless')?.id || null; if (!this.key) { this.send('activate'); throw Object.assign(Error(), { status: 404 }); } return this.key; },
  wake() { return this.send('activate'); },
  async send(command, args = null) {
    const tell = (command, args = null) => invoke('player_send', { command, args }), from = this.trying = command === 'resume' ? performance.now() : 0, sent = await tell(command, args); if (!from || !sent) { this.trying = 0; return sent; }
    this.denied = 0; for (let asked = 0; this.trying === from && this.heard < from && this.denied < 2 && performance.now() < from + 3000;) { if (performance.now() > from + 900 * (asked + 1)) { asked++; tell('state').catch(() => {}); } await nap(100); }
    if (this.trying !== from) return true; this.trying = 0; if (this.heard >= from) return true; this.numb = true; return false;
  } };
function steps() {
  const [a, b, c, d] = document.querySelectorAll('.steps li'), set = (li, ok, later) => { li.classList.toggle('ok', ok); li.classList.toggle('later', later); };
  set(a, SND.installed && !SND.expired, false); set(b, SND.keyed, !SND.installed); set(c, SND.logged_in, !SND.keyed || SND.expired); set(d, soloist.best, !soloist.ready);
  $('#s4t').innerHTML = TIERS[S.tier] ? `Right now it plays in <b>${TIERS[S.tier]}</b>.` : 'Play a song to see how it sounds now.';
  $('#s1b').textContent = SND.expired ? 'Update' : 'Download'; if (SND.expired) $('#s1t').textContent = 'Spotify’s player has to be updated every 90 days. Your key and login stay as they are.';
  if (soloist.best) $('#somsg').textContent = `You’re set. Alun plays through Soloist now${TIERS[S.tier] ? `, in ${TIERS[S.tier]}` : ''}.`;
}
if (TA) {
  const { listen } = TA.event;
  const news = async s => { const was = SND; SND = s; steps(); if (!SND.logged_in) soloist.key = null; else if (!was.logged_in) soloist.at = performance.now();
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
  if (['very_high', 'lossless'].includes(tier) && !soloist.best && store.get('solo') !== 'eq') { store.set('solo', 'fine'); sdk.stop(); if ($('#sound').open) setTimeout(() => $('#sound').close(), 3000); else toast(`Alun plays in ${TIERS[tier]} now`); }
  if (tier !== S.tier || hifi !== S.hifi) { S.tier = tier; S.hifi = hifi; steps(); settle(); }
}
function hear(v) {
  if (['playing', 'buffering'].includes(v.status) || v.position?.speed > 0) { soloist.heard = performance.now(); soloist.numb = false; } else if (soloist.trying && v.type === 'playback_state') return void soloist.denied++;
  if (!S.live || clock.held) return; rescue.n = 0; const now = performance.now(), at = p => (p.position_ms + (p.speed ? Math.max(0, Date.now() - p.timestamp_ms) * p.speed : 0));
  if (v.type === 'playback_state') {
    if (!v.is_active) return; const id = v.item?.uri?.split(':').pop(); if (!TRACKS[id]) { heardAt = -1e9; hush = 0; return void follow(); }
    rate(v.audio_quality);
    heardAt = now; adopt({ known: id, progress_ms: at(v.position), is_playing: v.status === 'playing' || v.status === 'buffering', device: { name: 'Alun Lossless', type: 'Computer', volume_percent: v.volume }, shuffle_state: v.options?.shuffle, repeat_state: v.options?.repeat, context: v.context?.uri ? { uri: v.context.uri } : null }, 0);
  }
  if (!SND.active) return;
  if (v.type === 'position_sync') { heardAt = now; const s = at(v.position) / 1000; if (!stale && Math.abs(S.pos - s) > .6) { S.pos = s; tick(true); } }
  if (v.type === 'volume_changed' && !$('#vol')?.matches(':active')) { S.vol = v.volume; render(); }
  if (v.type === 'options_changed') { S.mixed = !!v.options.shuffle; if (!S.own) S.shuffle = S.mixed; straighten(); S.repeat = v.options.repeat || 'off'; render(); }
}

const sdk = {
  id: null, active: false, mine: false, blocked: false, coming: false, player: null, run: null, faults: 0, born: -1e9, lost: 0, at: 0, worn: false, script: null, swept: null,
  get ready() { return !!this.id; }, get patience() { return performance.now() - this.at > 12000 ? -1 : 3; },
  forget() {}, async find() { throw Object.assign(Error(), { status: 404 }); },
  async wake() { for (let i = 0; i < 4 && this.id && !this.active && !S.playing; i++) try { return await command('PUT', '/me/player', { device_ids: [this.id], play: false }); } catch { await new Promise(ok => setTimeout(ok, 900)); } },
  async start() {
    await sounds0; if (soloist.due && !soloist.ready) { setTimeout(() => { if (!soloist.ready) { soloist.late = true; speakUp(); } }, 8000); return; }
    if (this.player || this.coming || soloist.best || S.free) return; if (ME?.product && ME.product !== 'premium') return free.start(); if (!ME && store.get('free') !== false) return; if (ME?.product) { store.set('free', false); if (free.box) free.stop(); } if (!session?.scope?.includes('streaming')) return;
    this.coming = true; const mine = this.run = {};
    try { await this.swept; await this.load(); } catch (e) { if (this.run === mine) this.coming = false; throw e; }
    if (this.run !== mine) return; this.born = performance.now();
    const p = this.player = new Spotify.Player({ name: 'Alun', volume: store.get('vol', 60) / 100, getOAuthToken: async ok => { for (let n = 1; this.player === p && n < 40; n++) { const t = await invoke('token').catch(() => null); if (t) return ok(t); await nap(Math.min(5000, 500 * n)); } } });
    const on = (name, fn) => p.addListener(name, e => { if (this.player === p) fn(e); }), again = () => { this.stop(); setTimeout(speakUp, ++this.faults < 3 ? 2000 * this.faults : 15000); };
    on('ready', e => { this.id = e.device_id; this.at = performance.now(); this.coming = false; this.faults = 0; clearTimeout(this.lost); follow(); }); on('not_ready', () => { this.id = null; this.active = false; this.missing(p, 5000); });
    on('player_state_changed', s => this.hear(s));
    on('initialization_error', () => { if (this.faults < 2) return again(); this.blocked = true; this.stop(); if (!SND.logged_in) toast('Sound can’t play in Alun on this computer. Songs play on your other Spotify devices.'); });
    on('authentication_error', again);
    on('account_error', () => { if (ME?.product === 'premium') return again(); this.stop(); store.set('free', true); if (S.live) free.start(); });
    on('playback_error', () => toast('Spotify couldn’t play that one')); on('autoplay_failed', () => { this.awake = null; });
    this.missing(p, 20000); if (!await p.connect() && this.player === p) { this.stop(); throw Error(); }
  },
  load() {
    if (this.script) return this.script; const mine = this.script = new Promise((ok, no) => {
      const s = document.createElement('script'), fail = () => { s.remove(); if (this.script === mine) this.script = null; no(); }, late = setTimeout(fail, 20000);
      window.onSpotifyWebPlaybackSDKReady = () => { clearTimeout(late); s.remove(); ok(); }; s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => { clearTimeout(late); fail(); }; document.head.append(s);
    }); return mine;
  },
  missing(p, ms) {
    clearTimeout(this.lost); const gone = () => this.player !== p || this.id, wait = () => this.missing(p, 5000);
    this.lost = setTimeout(async () => {
      if (gone()) return; if (!navigator.onLine) return wait(); const a = S.playing && await this.state();
      if (a && !a.paused) { await nap(700); const b = await this.state(); if (b?.position > a.position) return wait(); }
      if (!gone() && !(this.mine && S.playing && rescue()) && !this.revive()) wait();
    }, ms);
  },
  revive() {
    if (S.free || performance.now() - this.born < (this.worn ? 5000 : 9000)) return false; const p = this.player; this.born = performance.now(); this.blocked = false; if (!p || !this.at || this.worn) { this.stop(); speakUp(); return true; }
    this.worn = true; this.id = null; this.active = false; p.disconnect(); this.missing(p, 9500); p.connect().catch(() => {}); return true;
  },
  state() { return Promise.race([this.player?.getCurrentState?.().catch(() => null), nap(900).then(() => null)]); },
  stop() {
    const p = this.player, frame = document.querySelector('iframe[alt="Audio Playback Container"]'); clearTimeout(this.lost); this.player = this.id = this.run = null; this.active = this.coming = this.worn = false; this.at = 0; if (!p) return;
    p.disconnect(); this.script = null; this.swept = nap(1200).then(() => frame?.remove());
  },
  hear(s) {
    const was = this.active; this.active = this.mine = !!s; if (s) this.worn = false; if (!S.live) return; if (!s) { if (was) follow(); return; } if (clock.held) return;
    const t = s.track_window?.current_track, tail = u => u?.split(':').pop(); if (!t) return;
    const item = { ...t, id: t.id || tail(t.uri), type: t.type === 'episode' ? 'episode' : 'track', artists: t.artists.map(a => ({ id: tail(a.uri), name: a.name })), album: { id: tail(t.album.uri), name: t.album.name, images: t.album.images }, show: { id: tail(t.album.uri), name: t.album.name, images: t.album.images }, duration_ms: t.duration_ms || s.duration };
    heardAt = performance.now(); adopt({ item: TRACKS[item.id] ? null : item, known: TRACKS[item.id] && item.id, from: t.linked_from?.id || tail(t.linked_from?.uri), progress_ms: s.position, is_playing: !s.paused, device: { name: 'Alun', type: 'Computer', volume_percent: S.device === 'Alun' ? S.vol : store.get('vol', 60) }, shuffle_state: s.shuffle, repeat_state: ['off', 'context', 'track'][s.repeat_mode], context: s.context?.uri ? { uri: s.context.uri } : null }, 0);
  },
  async send(what, a) {
    const p = this.player, go = { resume: () => p.resume(), pause: () => p.pause(), next: () => p.nextTrack(), prev: () => p.previousTrack(), seek: () => p.seek(a), vol: () => { store.set('vol', a); return p.setVolume(a / 100); } }[what];
    if (!go) return false; try { await Promise.race([go(), nap(2500).then(() => { throw Error(); })]); } catch { return false; }
    if (what !== 'resume') return true; for (const end = performance.now() + 2600; performance.now() < end;) { if (this.player !== p) return false; const s = await this.state(); if (!S.playing || s && !s.paused) return true; await nap(200); }
    this.active = false; return false;
  },
};
window.speaker = TA && { get on() { return SND.active || soloist.best || soloist.due && !sdk.player ? soloist : sdk; }, get label() { return this.on === soloist ? 'Alun Lossless' : 'Alun'; }, find() { return this.on.find(); }, wake() { return this.on.wake(); }, forget() { this.on.forget(); }, revive() { return this.on.revive(); }, retry() { this.revive() || speakUp(); }, get lossless() { return soloist.best; }, get better() { return SND.active && !soloist.best && S.chosen !== 'Alun Lossless' && TIERS[S.tier] ? sdk.id : null; }, get active() { return this.on.active; }, get ready() { return this.on.ready; }, get blocked() { return sdk.blocked; }, get patience() { return this.on.patience; }, get stuck() { return sdk.blocked && this.on === sdk && performance.now() - sdk.born > 60000; }, get id() { return this.on.id; }, async wait(ms) { const end = performance.now() + ms; while ((sdk.coming || soloist.due || ME?.product === 'premium' && !sdk.blocked) && !this.ready && !S.free && performance.now() < end) await new Promise(ok => setTimeout(ok, 100)); }, send(w, a) { return this.on.send(w, a); } };
const speakUp = () => { if (!TA) return; clearTimeout(speakUp.t); sdk.start().then(() => { speakUp.n = 0; }, () => { speakUp.n = Math.min(5, (speakUp.n || 0) + 1); speakUp.t = setTimeout(speakUp, 3000 * speakUp.n); }); };

if (TA) document.addEventListener('pointerdown', () => { const p = sdk.player; if (!p || sdk.awake === p) return; sdk.awake = p; p.activateElement?.()?.catch?.(() => { sdk.awake = null; }); }, true);

const vigil = { at: Date.now(), id: null, last: null, still: 0, asked: 0 };
const soundedAt = () => { const at = (vigil.last || 0) / 1000; return vigil.id === S.now && S.pos > at && S.pos - at < 14 ? at : Math.max(0, S.pos); };
const listed = (box, all) => all.some(d => box === sdk ? d.id === sdk.id : d.name === 'Alun Lossless');
async function checkIn(n = 0) {
  await nap(3000); const box = window.speaker?.on; if (window.speaker?.stuck) return sdk.revive(); if (!S.live || S.free || !box?.ready) return; const all = (await api('/me/player/devices').catch(() => null))?.devices;
  if (all && listed(box, all)) return follow(); if (n < 4) return checkIn(n + 1); if (all) box.revive();
}
if (TA) {
  addEventListener('online', () => { invoke('reconnect').catch(() => {}); checkIn(); });
  setInterval(async () => {
    const gone = Date.now() - vigil.at; vigil.at = Date.now(); if (gone > 150000) checkIn();
    if (!S.live || S.free || !S.playing || !S.remote || clock.wait || clock.held || starting || performance.now() < hush + 1500 || !isAlun(S.device)) { vigil.still = 0; vigil.last = null; return; }
    if (window.speaker.on === soloist) { const now = performance.now(); if (!SND.active || now - heardAt < 25000) { vigil.asked = 0; return; } if (!vigil.asked) { vigil.asked = now; soloist.send('state').catch(() => {}); } else if (now - vigil.asked > 7000) { vigil.asked = 0; rescue(); } return; }
    if (!sdk.player || !sdk.mine) return; const id = S.now, s = await sdk.state(); if (!S.playing || S.now !== id || clock.wait || performance.now() < hush + 1500) return;
    if (s?.paused && sdk.active) return sdk.hear(s); if (s && !s.paused && s.position !== vigil.last) { vigil.id = id; vigil.last = s.position; vigil.still = rescue.n = 0; return; } if (s && s.duration - s.position < 2500) return;
    vigil.still += s?.paused ? 2 : 1; if (vigil.still < (s?.loading ? 8 : 3)) return; vigil.still = 0; rescue();
  }, 2500);
  const signs = ['pointermove', 'keydown', 'focus']; let calm = Date.now(), resting = false; const rise = async () => {
    for (const t of signs) removeEventListener(t, rise, true); resting = false; calm = Date.now(); const box = window.speaker?.on; if (!S.live || S.free || S.playing || starting || !box?.ready) return;
    const all = (await api('/me/player/devices').catch(() => null))?.devices; if (all && !S.playing && !starting && !listed(box, all)) box.revive();
  };
  setInterval(() => { if (S.playing) calm = Date.now(); else if (!resting && Date.now() - calm > 9e5) { resting = true; for (const t of signs) addEventListener(t, rise, true); } }, 20000);
}

const EMBED = 'https://open.spotify.com';
let sleeve = null, resew = null, bareTill = 0;
const sleeved = (next, again) => {
  if (!window.onLull || !sleeve || sleeve === next) { resew?.(); resew = null; return sleeve = next; }
  resew ||= onLull(() => { resew = sleeve = null; again(); }); return sleeve;
};
const nameFrames = () => {
  const t = TRACKS[S.now], song = S.ad ? { title: 'Advertisement', artist: 'Spotify' } : { title: t.title, artist: t.artist, cover: COVERS[t.cover].hd || null };
  song.bare = performance.now() < bareTill; song.cover = song.bare ? null : sleeved(song.cover || null, () => { bareTill = performance.now() + 60; setTimeout(nameFrames, 64); nameFrames(); });
  document.querySelectorAll('iframe').forEach(f => f !== free.spare?.frame && f.contentWindow?.postMessage({ alun: song }, '*'));
};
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
  addEventListener('message', e => {
    const { alunAct: act, alunKey: key } = e.data || {}; if (!act && !key || ![...document.querySelectorAll('iframe')].some(f => f.contentWindow === e.source)) return;
    if (['next', 'prev'].includes(act)) ACT[act](); if (key?.key) document.body.dispatchEvent(new KeyboardEvent('keydown', { ...key, bubbles: true, cancelable: true }));
  });
  addEventListener('message', e => {
    if (e.origin !== EMBED || !free.frame || !e.data?.type) return; const s = free.spare;
    if (e.source === free.frame.contentWindow) free.hear(e.data); else if (e.source === s.frame.contentWindow && e.data.type === 'ready') { s.ready = true; s.frame.contentWindow.postMessage({ command: 'load_complete_ack' }, EMBED); }
  });
  const meant = e => { const el = e.target.closest?.('[data-act^="play:"],[data-act=jump],.player [data-act=next]'), [a, i] = (el?.dataset.act || '').split(':'); return a === 'play' ? i : a === 'jump' ? el.closest('li').dataset.id : a ? S.queue[0] : null; };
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
  const list = () => asked != null && emitTo('launcher', 'float-list', { q: asked, none: hollow(asked), wait: !launchItems(asked).length && pending(asked), items: launchItems(asked).map(([act, c, n, sub]) => ({ act, src: new URL(COVERS[c].src, location.href).href, n, sub })) });
  window.appear = async () => { await Promise.race([MOON.up, nap(600)]); const c = document.createElement('canvas').getContext('2d'); c.fillStyle = window.awash || getComputedStyle(document.documentElement).getPropertyValue('--field'); c.fillRect(0, 0, 1, 1); invoke('ready', { color: [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)] }).then(() => requestAnimationFrame(() => requestAnimationFrame(() => { window.seen?.(); if (window.relay) invoke('landed'); }))); };
  let draped = null; const woven = () => silk.on && SET.ground !== 'sea' && silk.kind, flat = new Set(), swatch = (c, day) => silk.shoot(c, day ? 'day' : 'dim', 480, 300, 2, silk.kind, .4)?.toDataURL('image/jpeg', .9) || '';
  const drape = to => { const day = isDay(), c = nowCover(), key = woven() ? [woven(), c.src, c.h, c.star?.h, day].join() : ''; if (!to && key === draped) return; draped = key; for (const w of to ? [to] : [window.afloat && 'mini', asked != null && 'launcher'].filter(Boolean)) emitTo(w, 'float-cloth', { way, ...(woven() && (flat.has(w) ? { src: swatch(c, day) } : { ...silk.fabric(c, day), song: S.now, pace: S.playing ? 1 : .35 })) }); };
  let posted = '', postT = 0;
  window.shared0 = () => {
    if (!DISCORD_ID || !SET.discord && !posted) return; const t = TRACKS[S.now], on = SET.discord && S.playing && !idle() && !S.ad && !clock.wait, at = on ? Date.now() - S.pos * 1000 : 0, key = on ? `${S.now},${Math.round(at / 3000)}` : ''; if (key === posted) return;
    clearTimeout(postT); postT = setTimeout(() => { posted = key; const hd = COVERS[t.cover]?.hd; invoke('presence', { id: DISCORD_ID, song: on ? { title: t.title, artist: t.artist, album: t.album || '', cover: hd?.startsWith('https:') ? hd : null, link: t.uri ? `https://open.spotify.com/${t.uri.split(':').slice(1).join('/')}` : null, start: Math.round(at), end: Math.round(at + t.sec * 1000) } : null }).then(ok => { if (!ok && on) posted = 'later'; }).catch(() => {}); }, 1400);
  };
  let lined = '', lap = 0;
  window.worded = again => {
    if (!window.wordy) return; const t = TRACKS[S.now], here = L.id === S.now, key = [S.now, here && L.state, S.off, SET.read, S.ad, document.documentElement.style.getPropertyValue('--field'), isDay()].join(), same = !again && lined.split(',').slice(0, 5).join() === key.split(',').slice(0, 5).join();
    if (again || key !== lined) { lined = key; if (!same) lap++; const timed = here && L.state === 'synced' && !L.guess && !S.off && !S.ad; emitTo('words', 'float-words', { ...theme(), id: `${S.now}/`, lap, title: idle() ? '' : parts(t.title)[0], artist: idle() ? '' : t.artist, lines: timed ? L.lines.map(l => l.dots ? { t: l.go } : { t: l.go, s: l.t, text: l.text, ws: l.ws, rd: SET.read && L.read?.get(l.text) || '' }) : [] }); }
    emitTo('words', 'float-beat', { pos: S.pos - S.loff, at: Date.now(), playing: S.playing && !clock.wait });
  };
  const floatWords = async () => { const on = SET.words !== 'off'; try { await invoke('words', { on, locked: SET.words === 'lock', at: store.get('words-at', null) }); window.wordy = on; } catch (e) { window.wordy = false; toast(String(e)); } };
  ACT.float = v => { if (v === SET.words || !['off', 'on', 'lock'].includes(v)) return; SET.words = v; saveSet(); render(); floatWords(); if (v === 'lock') toast('Locked. Clicks go through the lyrics now.'); };
  ACT.words = () => ACT.float(SET.words === 'off' ? 'on' : 'off'); if (SET.words !== 'off') setTimeout(floatWords, 2500);
  ORDERS.push(['words', 'Desktop lyrics on or off']);
  window.told = () => {
    const f = face(), key = [f.id, f.artist, S.free, sdk.active, SND.active, S.remote, f.playing, f.mode, f.ad, woven(), f.vars.field, S.loff, SET.bar, !!clock.wait, Math.round(f.playing ? f.pos - performance.now() / 1000 : f.pos)].join(); if (key === lastNow) return; lastNow = key;
    const inside = S.free || sdk.active && !SND.active; shared = !inside && !!(shared || SND.active || (S.remote && S.playing)); if (inside) nameFrames();
    if (!idle() && S.free) store.set('last-song', uriOf(S.now)); const cover = f.src.startsWith('https:') ? f.src : null, dress = !shared || sleeved(cover, () => { lastNow = ''; window.told(); }) === cover;
    if (!idle()) invoke('now', { now: { shared, dress, bar: !SET.bar ? null : S.ad ? 'Advertisement' : parts(f.title)[0], title: f.title, artist: f.artist, cover, seconds: f.sec, position: Math.max(0, f.pos), playing: f.playing } });
    window.worded(); window.shared0(); if (window.afloat) emitTo('mini', 'float-state', f); if (asked != null) emitTo('launcher', 'float-state', f); if (window.afloat || asked != null) setTimeout(drape, 90);
  };
  window.found = list;
  const floatMini = on => { S.mini = window.afloat = on; render(); return invoke('mini', { on, at: store.get('mini-at', null) }).catch(e => toast(String(e))); };
  ACT.mini = () => floatMini(!S.mini);
  const DO = {
    hello: w => { if (w === 'words') return window.worded(true); emitTo(w, 'float-state', face()); drape(w); if (w === 'launcher') { asked = ''; list(); } },
    find: q => { asked = q; remote(q); list(); }, gone: () => { asked = null; }, flat: w => { flat.add(w); drape(w); },
    resume: () => S.playing || ACT.toggle(), pause: () => S.playing && ACT.toggle(),
    seek: s => { S.pos = clamp(+s, 0, TRACKS[S.now].sec - 1); tick(true); render(); out('seek', S.pos); }, nudge: s => nudge(+s),
    connect: () => { invoke('show'); ACT.connect(); }, open: id => { invoke('show'); ACT.open(id); }, raise: () => invoke('show'), 'mini-at': at => store.set('mini-at', at.split(',').map(Number)), 'words-at': at => store.set('words-at', at.split(',').map(Number)),
  };
  listen('float-do', ({ payload: { act } }) => { const i = act.indexOf(':'), name = i < 0 ? act : act.slice(0, i), rest = i < 0 ? [] : [act.slice(i + 1)]; if (asked?.trim()) setTimeout(jot, 0, act); const run = () => DO[name] ? DO[name](...rest) : ACT[name]?.(...rest.flatMap(r => r.split(':'))); if (!/^(month|crate|eq|rest|beds|go|newcollab)$/.test(name)) return run(); const seen = (n = 0) => document.hidden && n < 20 ? setTimeout(seen, 50, n + 1) : run(); invoke('show').finally(() => seen()); });
}
