// Penghubung ke bagian Rust. Di browser biasa file ini tidak melakukan apa-apa.
const TA = window.__TAURI__, invoke = TA?.core.invoke;
if (TA) {
  const win = TA.window.getCurrentWindow(), root = document.documentElement, mac = /Mac/.test(navigator.userAgent);
  root.classList.add('native', mac ? 'mac' : 'win');
  // Tautan dibuka di browser, bukan di dalam jendela Alun
  const visitUrl = u => TA.opener.openUrl(u); window.open = u => { visitUrl(u); return null; };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^=http]'); if (a) { e.preventDefault(); visitUrl(a.href); } });
  if (!mac) {
    const box = document.createElement('div'); box.className = 'winctl';
    box.innerHTML = [['minimize', 'Minimize', 'M3 8h10'], ['toggleMaximize', 'Maximize', 'M3.500 3.500h9v9h-9z'], ['close', 'Close', 'm3.500 3.500 9 9M12.500 3.500l-9 9']].map(([a, l, d]) => `<button data-win="${a}" aria-label="${l}" title="${l}"><svg viewBox="0 0 16 16"><path class="l" d="${d}"/></svg></button>`).join('');
    box.addEventListener('click', e => { const b = e.target.closest('[data-win]'); if (b) win[b.dataset.win](); }); document.body.append(box);
  }
  document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); }); // menu bawaan browser tidak perlu
}

// Login dan token ada di Rust. Tampilan hanya tahu izin apa saja yang diberikan.
let session = null;
window.nativeNet = TA && {
  start: async () => session = await invoke('session'), session: () => session,
  login: async id => { try { return session = await invoke('login', { clientId: id }); } catch (e) { throw Error(e); } },
  leave: async () => { session = null; await invoke('logout'); location.reload(); },
  request: async (method, path, body) => { const r = await invoke('spotify', { method, path, body: body ?? null }); if (r.status === 401) session = null; return r; },
};

/* ---------- cadangan: suara lewat Soloist, untuk komputer yang tidak bisa memakai pemutar utama ---------- */
let SND = { installed: false, keyed: false, running: false, logged_in: false, active: false, expired: false };
const soloist = { get active() { return SND.active; }, get ready() { return SND.logged_in && !SND.expired; }, get id() { return S.devs?.find(d => d.name === 'Alun')?.id; }, send: (command, args) => invoke('player_send', { command, args: args ?? null }) };
function steps() {
  const [a, b, c] = document.querySelectorAll('.steps li'), set = (li, ok, later) => { li.classList.toggle('ok', ok); li.classList.toggle('later', later); };
  set(a, SND.installed && !SND.expired, false); set(b, SND.keyed, !SND.installed); set(c, SND.logged_in, !SND.keyed || SND.expired);
  $('#s1b').textContent = SND.expired ? 'Update' : 'Download'; if (SND.expired) $('#s1t').textContent = 'Spotify’s player has to be updated every 90 days. Your key and login stay as they are.';
  if (SND.logged_in) $('#somsg').textContent = 'Sound plays in Alun now.';
}
if (TA) {
  const { listen } = TA.event;
  const news = async s => { const was = SND; SND = s; steps();
    if (SND.expired && !was.expired) toast('The player needs an update', 'Update', ACT.sound);
    if (SND.logged_in && !was.logged_in && $('#sound').open) { invoke('player_send', { command: 'activate', args: null }); setTimeout(() => $('#sound').close(), 2200); }
    if (s.running) sdk.stop(); if (SND.active !== was.active && S.live) SND.active ? invoke('player_send', { command: 'state', args: null }) : follow(); };
  listen('player-status', e => news(e.payload)); invoke('player_status').then(news);
  listen('player-download', e => { $('.meter b').style.transform = `scaleX(${e.payload / 100})`; });
  listen('player', e => hear(e.payload));
  ACT.sound = () => { $('#devices').hidePopover(); $('#somsg').textContent = ''; steps(); if (!$('#sound').open) $('#sound').showModal(); };
  $('#s1b').addEventListener('click', async () => { const b = $('#s1b'), m = $('.meter'); b.hidden = true; m.hidden = false; m.firstChild.style.transform = ''; $('#somsg').textContent = ''; try { await invoke('player_install'); } catch (e) { $('#somsg').textContent = e; } b.hidden = false; m.hidden = true; });
  $('#s2f').addEventListener('submit', async e => { e.preventDefault(); const i = $('#s2k'), key = i.value; i.value = ''; $('#somsg').textContent = ''; try { await invoke('player_key', { key }); } catch (x) { $('#somsg').textContent = x; } });
}
// Kabar langsung dari pemutar: lebih cepat dan ringan daripada bertanya ke internet
function hear(v) {
  if (!S.live || clock.held) return; const now = performance.now(), at = p => (p.position_ms + (p.speed ? Math.max(0, Date.now() - p.timestamp_ms) * p.speed : 0));
  if (v.type === 'playback_state') {
    if (!v.is_active) return; const id = v.item?.uri?.split(':').pop(); if (!TRACKS[id]) { heardAt = -1e9; hush = 0; return void follow(); }
    heardAt = now; adopt({ known: id, progress_ms: at(v.position), is_playing: v.status === 'playing' || v.status === 'buffering', device: { name: 'Alun', type: 'Computer', volume_percent: v.volume }, shuffle_state: v.options?.shuffle, repeat_state: v.options?.repeat, context: v.context?.uri ? { uri: v.context.uri } : null }, 0);
  }
  if (!SND.active) return;
  if (v.type === 'position_sync') { heardAt = now; const s = at(v.position) / 1000; if (!stale && Math.abs(S.pos - s) > .6) { S.pos = s; tick(true); } }
  if (v.type === 'volume_changed' && !$('#vol')?.matches(':active')) { S.vol = v.volume; render(); }
  if (v.type === 'options_changed') { S.shuffle = !!v.options.shuffle; S.repeat = v.options.repeat || 'off'; render(); }
}

/* ---------- utama: pemutar resmi Spotify di dalam jendela ini. Cukup login, tanpa pengaturan ---------- */
const sdk = {
  id: null, active: false, blocked: false, player: null,
  get ready() { return !!this.id; },
  async start() {
    if (this.player || SND.keyed || !session?.scope?.includes('streaming')) return;
    if (!window.Spotify) await new Promise((ok, no) => { window.onSpotifyWebPlaybackSDKReady = ok; const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js'; s.onerror = () => { s.remove(); no(); }; document.head.append(s); });
    const p = this.player = new Spotify.Player({ name: 'Alun', volume: store.get('vol', 60) / 100, getOAuthToken: async ok => { const t = await invoke('token'); if (t) ok(t); } });
    p.addListener('ready', e => { this.id = e.device_id; }); p.addListener('not_ready', () => { this.id = null; this.active = false; });
    p.addListener('player_state_changed', s => this.hear(s));
    p.addListener('initialization_error', () => { this.blocked = true; this.stop(); });
    p.addListener('account_error', () => { this.blocked = true; this.stop(); toast('Spotify needs Premium to play sound in Alun'); });
    p.addListener('playback_error', () => toast('Spotify couldn’t play that one'));
    await p.connect();
  },
  stop() { this.player?.disconnect(); this.player = this.id = null; this.active = false; },
  hear(s) {
    const was = this.active; this.active = !!s; if (!S.live) return; if (!s) { if (was) follow(); return; } if (clock.held) return;
    const t = s.track_window?.current_track, tail = u => u?.split(':').pop(); if (!t) return;
    const item = { ...t, id: t.id || tail(t.uri), type: t.type === 'episode' ? 'episode' : 'track', artists: t.artists.map(a => ({ id: tail(a.uri), name: a.name })), album: { id: tail(t.album.uri), name: t.album.name, images: t.album.images }, show: { id: tail(t.album.uri), name: t.album.name, images: t.album.images }, duration_ms: t.duration_ms || s.duration };
    heardAt = performance.now(); adopt({ item: TRACKS[item.id] ? null : item, known: TRACKS[item.id] && item.id, progress_ms: s.position, is_playing: !s.paused, device: { name: 'Alun', type: 'Computer', volume_percent: S.device === 'Alun' ? S.vol : store.get('vol', 60) }, shuffle_state: s.shuffle, repeat_state: ['off', 'context', 'track'][s.repeat_mode], context: s.context?.uri ? { uri: s.context.uri } : null }, 0);
  },
  // Acak dan ulang tidak ada di pemutar ini, jadi tetap lewat Web API
  async send(what, a) {
    const p = this.player, go = { resume: () => p.resume(), pause: () => p.pause(), next: () => p.nextTrack(), prev: () => p.previousTrack(), seek: () => p.seek(a), vol: () => { store.set('vol', a); return p.setVolume(a / 100); } }[what];
    if (!go) return false; try { await go(); return true; } catch { return false; }
  },
};
window.speaker = TA && { get on() { return soloist.active || SND.keyed ? soloist : sdk; }, get active() { return this.on.active; }, get ready() { return this.on.ready; }, get blocked() { return sdk.blocked; }, get id() { return this.on.id; }, send(w, a) { return this.on.send(w, a); } };
// Internet putus saat memuat pemutar: coba lagi nanti
const speakUp = () => { if (TA) sdk.start().catch(() => setTimeout(speakUp, 15000)); };
