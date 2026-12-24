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

/* ---------- suara di Alun lewat Soloist ---------- */
let SND = { installed: false, keyed: false, running: false, logged_in: false, active: false, expired: false };
window.soloist = TA && { get active() { return SND.active; }, get ready() { return SND.logged_in && !SND.expired; }, send: (command, args) => invoke('player_send', { command, args: args ?? null }) };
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
    if (SND.active !== was.active && S.live) SND.active ? invoke('player_send', { command: 'state', args: null }) : follow(); };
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
