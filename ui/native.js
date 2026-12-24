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
