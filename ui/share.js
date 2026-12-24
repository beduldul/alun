{
  Object.assign(I, { photo: '<rect class="l" x="4" y="5" width="16" height="14" rx="3"/><circle class="l" cx="9" cy="10" r="1.600"/><path class="l" d="m5 17 4.500-4 3.500 3 3-2.500 4 3.500"/>' });
  const W = 1080, H = 1350, shot = { id: null, words: true, canvas: null };
  const dlg = document.createElement('dialog'); dlg.id = 'photo'; dlg.setAttribute('aria-labelledby', 'phtitle');
  dlg.innerHTML = '<h2 id="phtitle">Share as a picture</h2><div class="frame"></div><div class="chips"></div><div class="dacts"><button class="quiet" data-act="shut">Close</button><button class="quiet" data-photo="copy">Copy</button><button class="main-play" data-photo="save">Save</button></div>';
  document.body.append(dlg);
  const image = src => new Promise(ok => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const line = () => L.id === shot.id && L.state === 'synced' ? (() => { let i = Math.max(0, L.i); while (i > 0 && L.lines[i]?.dots) i--; if (L.lines[i]?.dots) i = L.lines.findIndex(x => x.text); return [L.lines[i], L.lines[i + 1]].filter(x => x?.text).map(x => x.text); })() : [];
  function wrap(x, text, max) { const o = []; let s = ''; for (const w of text.split(' ')) { const t = s ? s + ' ' + w : w; if (x.measureText(t).width > max && s) { o.push(s); s = w; } else s = t; } return [...o, s]; }
  function fitText(x, text, max, rows, from, least) { let z = from, l; do { x.font = `800 ${z}px "Mona Sans"`; l = wrap(x, text, max); z -= 4; } while ((l.length > rows || l.some(t => x.measureText(t).width > max)) && z > least); return [z + 4, l.slice(0, rows)]; }
  async function draw() {
    const t = TRACKS[shot.id], c = COVERS[t.cover], css = getComputedStyle(document.documentElement), v = k => css.getPropertyValue('--' + k), art = await image(c.hd || c.src) || await image(c.src), words = shot.words ? shot.line : [];
    await document.fonts.load('800 60px "Mona Sans"'); const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = cv.getContext('2d');
    const sky = x.createLinearGradient(0, 0, 0, H * .6); sky.addColorStop(0, v('sky')); sky.addColorStop(1, v('field')); x.fillStyle = sky; x.fillRect(0, 0, W, H);
    for (const [n, gx, gy, r] of [['mist', 0, H * .85, W], ['glow', W * .95, 0, H * .8]]) { const g = x.createRadialGradient(gx, gy, 0, gx, gy, r); g.addColorStop(0, v(n)); g.addColorStop(1, v(n).replace(')', ' / 0)')); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.arc(W * .84, 190, 130, 0, 7); x.fill();
    const wave = (y, w, off, a, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(off, y); for (let i = 0, p = off; p < W + w; i++, p += w) x.quadraticCurveTo(p + w / 2, y + (i % 2 ? a : -a), p + w, y); x.lineTo(W, H); x.lineTo(0, H); x.fill(); };
    wave(H - 330, 300, -80, 90, v('sea1')); wave(H - 250, 390, -190, 110, v('sea2'));
    const S0 = words.length ? 560 : 760, X = words.length ? 90 : (W - S0) / 2, Y = words.length ? 100 : 130; x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 70; x.shadowOffsetY = 34; x.beginPath(); x.roundRect(X, Y, S0, S0, 26); x.fillStyle = v('sea2'); x.fill(); x.restore();
    if (art) { x.save(); x.beginPath(); x.roundRect(X, Y, S0, S0, 26); x.clip(); x.drawImage(art, X, Y, S0, S0); x.restore(); }
    x.fillStyle = v('ink'); x.textBaseline = 'alphabetic'; const name = parts(t.title)[0];
    if (words.length) { let y = Y + S0 + 104; const [z, l] = fitText(x, words.join(' / ').replaceAll(' / ', ' '), W - 180, 5, 74, 40); for (const s of l) { x.fillText(s, 90, y); y += z * 1.1; } }
    const [z, l] = fitText(x, name, W - 180, words.length ? 1 : 2, words.length ? 46 : 84, words.length ? 26 : 44); let y = H - 96 - 48 - (l.length - 1) * z * 1.02; for (const s of l) { x.fillText(s, 90, y); y += z * 1.02; }
    x.font = '600 34px "Mona Sans"'; x.globalAlpha = .75; const mark = 'Alun', mw = x.measureText(mark).width; let who = t.artist; while (x.measureText(who).width > W - 230 - mw && who.length > 4) who = who.slice(0, -2).trimEnd() + '…'; x.fillText(who, 90, H - 84); x.fillText(mark, W - 90 - mw, H - 84); x.globalAlpha = 1;
    return cv;
  }
  async function show() {
    const box = dlg.querySelector('.frame'), id = shot.id; dlg.querySelector('.chips').innerHTML = shot.line.length ? `<button class="chip" data-photo="words" aria-pressed="${shot.words}">With the lyrics</button>` : '';
    const cv = await draw(); if (id !== shot.id) return; shot.canvas = cv; const was = box.lastElementChild; box.append(cv); move(cv, [{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); if (was) setTimeout(() => was.remove(), 330);
  }
  const blob = () => new Promise((ok, no) => shot.canvas.toBlob(b => b ? ok(b) : no(Error('empty')), 'image/png'));
  dlg.addEventListener('click', async e => {
    const what = e.target.closest('[data-photo]')?.dataset.photo; if (!what || !shot.canvas) return;
    if (what === 'words') { shot.words = !shot.words; return show(); }
    try {
      if (what === 'copy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]); dlg.close(); return toast('Picture copied'); }
      const t = TRACKS[shot.id], name = `${parts(t.title)[0]} by ${t.a0 || t.artist}`.replace(/[^\p{L}\p{N} ]+/gu, '').trim().slice(0, 80) + '.png';
      if (TA) { const b = new Uint8Array(await (await blob()).arrayBuffer()); await invoke('save_picture', b, { headers: { name: encodeURIComponent(name) } }); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(await blob()); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
      dlg.close(); toast('Saved to your Downloads folder');
    } catch { toast(what === 'copy' ? 'Couldn’t copy the picture. Try Save instead.' : 'Couldn’t save the picture'); }
  });
  ACT.picture = id => { shot.id = typeof id === 'string' && TRACKS[id] ? id : S.now; shot.line = line(); shot.words = true; shot.canvas = null; dlg.querySelector('.frame').replaceChildren(); dlg.showModal(); show(); };
}
