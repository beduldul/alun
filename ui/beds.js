const BEDS = (() => {
  const ALL = {
    sea: ['Sea', 'Waves that rise as the song plays'], silk: ['Silk', 'Soft cloth, with the cover woven in'], mercury: ['Mercury', 'Liquid metal the cover rises out of'], grooves: ['Grooves', 'A turning record, seen up close'],
    strings: ['Strings', 'Fine threads that draw the cover'], ribbons: ['Ribbons', 'Wide bands that carry the cover'], paper: ['Paper', 'The cover, cut layer by layer'], paint: ['Paint', 'Thick oil, brushed by every song'],
  };
  const dlg = $('#meetsilk'), latest = {}, album = new Map(); let asked = '', live = null, soon = 0, near = '', ready = false;
  const worn = k => latest[k] ? `background-image:url("${latest[k]}")` : '', pane = k => `<span class="gview" data-bed="${k}" style="${esc(worn(k))}" aria-hidden="true"></span>`;
  function coast(c, day) {
    const p = palette(c, day), x = Object.assign(document.createElement('canvas'), { width: 720, height: 450 }).getContext('2d', { willReadFrequently: true }), fade = (g, ...stops) => { for (const [at, color] of stops) g.addColorStop(at, color); return g; };
    const disc = (r, fill) => { x.fillStyle = fill; x.beginPath(); x.arc(338, 92, r, 0, 7); x.fill(); }, wave = (y, h, left, fill) => { x.save(); x.translate(left, 0); x.fillStyle = fill; x.fill(new Path2D(`M-60 ${y}q90 ${-h} 180 0t180 0 180 0 180 0V300H-60z`)); x.restore(); };
    x.scale(1.5, 1.5); x.fillStyle = fade(x.createLinearGradient(0, 0, 0, 300), [0, p.sky], [.7, p.field]); x.fillRect(0, 0, 480, 300);
    disc(150, fade(x.createRadialGradient(338, 92, 0, 338, 92, 150), [0, p.glow], [1, p.glow.replace(')', ' / 0)')])); disc(day ? 40 : 32, p.tone); wave(186, 26, 0, p.mist); wave(212, 30, -50, p.sea1); wave(246, 26, -110, p.sea2);
    return new Promise(ok => x.canvas.toBlob(b => ok(b && URL.createObjectURL(b)), 'image/jpeg', .95));
  }
  async function show(k) {
    const url = latest[k], shot = Object.assign(new Image(), { className: 'gshot', alt: '', src: url }); await shot.decode().catch(() => {}); if (latest[k] !== url) return;
    for (const el of document.querySelectorAll(`[data-bed="${k}"]`)) {
      if (still() || el.getAttribute('style') === worn(k)) { el.setAttribute('style', worn(k)); continue; } const top = shot.cloneNode(); el.append(top); await top.decode().catch(() => {});
      top.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }).finished.catch(() => {}).then(() => { if (latest[k] === url) el.setAttribute('style', worn(k)); setTimeout(() => top.remove(), 60); });
    }
  }
  const seen = () => dlg.open || view().v === 'settings' && !S.stage;
  async function fresh() {
    const c = nowCover(), day = isDay(), key = [day, c.src, c.h, c.star?.h].join(); if (key === asked) return; asked = key; ready = false; const order = [SET.ground, ...Object.keys(ALL).filter(k => k !== SET.ground)];
    for (const k of order) {
      if (!seen()) { asked = ''; return; }
      const id = k + key; if (!album.has(id)) album.set(id, k === 'sea' ? await coast(c, day) : await silk.still(k, c, day)); if (asked !== key) return; const url = album.get(id); if (!url) { album.delete(id); continue; }
      latest[k] = url; show(k);
    }
    ready = true; if (near) awake(near);
    for (const [id, url] of album) { if (album.size <= 24) break; if (Object.values(latest).includes(url)) continue; if (url?.startsWith('blob:')) URL.revokeObjectURL(url); album.delete(id); }
  }
  const asleep = () => { clearTimeout(soon); live?.end(); live = null; };
  function awake(k) {
    near = k; clearTimeout(soon); if (!dlg.open || !ready || live?.k === k) return;
    soon = setTimeout(() => {
      asleep(); const el = dlg.querySelector(`[data-bed="${k}"]`); if (!dlg.open || !el || still()) return; const made = k === 'sea' ? pond(el, nowCover()) : silk.peep(el.clientWidth, el.clientHeight, nowCover(), isDay(), k); if (!made) return;
      el.append(made.el); if (k === 'sea') made.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: 'ease-out' }); live = { k, end: () => { made.end(); made.el.remove(); } };
    }, 140);
  }
  const pressed = () => dlg.querySelectorAll('.grounds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.act === `ground:${SET.ground}`));
  dlg.querySelector('.grounds').innerHTML = Object.entries(ALL).map(([k, [name, say]]) => `<button data-act="ground:${k}">${pane(k)}<b>${name}</b><small>${say}</small></button>`).join('');
  const over = e => { const b = e.target.closest('.grounds button'); awake(b ? b.dataset.act.slice(7) : SET.ground); };
  dlg.addEventListener('pointerover', over); dlg.addEventListener('focusin', over); dlg.addEventListener('close', () => { near = ''; asleep(); });
  ORDERS.push(['beds', 'Change the background'], ...Object.entries(ALL).map(([k, [name]]) => [`ground:${k}`, `${name} background`])); ACT.beds = () => BEDS.meet();
  const lay = ACT.ground; ACT.ground = v => { lay(v); pressed(); };
  return {
    fresh, name: k => ALL[k]?.[0] || 'Silk',
    picker: () => (setTimeout(fresh, 60), `<div class="grounds small" role="radiogroup" aria-label="Background">${Object.entries(ALL).map(([k, [name]]) => `<button role="radio" data-act="ground:${k}" data-k="ground-${k}" aria-checked="${k === SET.ground}">${pane(k)}<b>${name}</b></button>`).join('')}</div>`),
    meet(first) { dlg.querySelector('.newly').hidden = !first || !store.get('met-silk'); pressed(); dlg.showModal(); near = SET.ground; fresh(); awake(near); },
  };
})();
