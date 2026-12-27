(() => {
  Object.assign(I, {
    photo: '<rect class="l" x="4" y="5" width="16" height="14" rx="3"/><circle class="l" cx="9" cy="10" r="1.600"/><path class="l" d="m5 17 4.500-4 3.500 3 3-2.500 4 3.500"/>',
    share: '<path class="l" d="M12 14.500V4M8 7.500 12 3.700l4 3.800M7 11H6a1.500 1.500 0 0 0-1.500 1.500v6A1.500 1.500 0 0 0 6 20h12a1.500 1.500 0 0 0 1.500-1.500v-6A1.500 1.500 0 0 0 18 11h-1"/>',
    github: `<path transform="translate(2.400 2.400) scale(.8)" d="${CARD.octo}"/>`,
    insta: '<rect class="l" x="4" y="4" width="16" height="16" rx="4.800"/><circle class="l" cx="12" cy="12" r="3.700"/><circle cx="16.600" cy="7.400" r="1.150"/>',
    wapp: '<path class="l" d="M4.300 19.700l1.100-4A8 8 0 1 1 8.400 18.600z"/><path d="M9.300 8.100c-.9.500-1 1.500-.7 2.500.6 2 2.700 4.100 4.800 4.700 1 .3 2 .1 2.500-.8.2-.5 0-.8-.3-1l-1.300-.7c-.4-.2-.7 0-.9.300l-.4.500c-1.200-.5-2.100-1.400-2.600-2.600l.5-.4c.3-.2.500-.500.300-.9l-.7-1.300c-.300-.400-.700-.500-1.200-.300z"/>',
    xsoc: '<path transform="translate(3.600 3.600) scale(.7)" d="M18.901 1.153h3.680l-8.040 9.190L24 22.846h-7.406l-5.800-7.584-6.638 7.584H.474l8.600-9.830L0 1.154h7.594l5.243 6.932ZM17.610 20.644h2.039L6.486 3.240H4.298Z"/>',
    tgram: '<path d="M20.300 4.600 3.400 11.200c-.8.300-.8 1.400 0 1.700l4.200 1.400 1.600 4.700c.2.700 1.100.8 1.600.300l2.300-2.200 4.100 3c.600.400 1.400.100 1.500-.6l2.700-13.700c.100-.800-.500-1.400-1.100-1.200zM9.700 14.200l7.400-6.200-5.900 7.100-.300 2.200z" fill-rule="evenodd"/>',
    fbook: '<path d="M13.400 20.500v-7.300h2.500l.4-2.900h-2.900V8.500c0-.8.2-1.400 1.400-1.400h1.600V4.500a20 20 0 0 0-2.300-.100c-2.300 0-3.800 1.400-3.800 3.900v2H7.800v2.900h2.500v7.300z"/>',
    thrds: '<path class="l" d="M17.500 9.200C17 6 15 4.300 12 4.300c-3.800 0-6 2.700-6 7.700s2.200 7.700 6 7.700c3.300 0 5.500-1.800 5.500-4.300 0-2.700-2.300-4-5.200-4-2.100 0-3.500.9-3.500 2.400 0 1.300 1.100 2.200 2.700 2.200 2.300 0 3.500-1.500 3.500-4 0-2.400-1.200-3.700-3.100-3.700-1.200 0-2.100.5-2.700 1.400"/>',
  });
  const GOES = {
    insta: ['Instagram', () => 'https://www.instagram.com/', 'Saved to your Downloads folder. In Instagram, press Create and choose it'],
    wapp: ['WhatsApp', (s, u) => `https://wa.me/?text=${s}%20${u}`, 'Picture copied. Paste it in the chat'],
    xsoc: ['X', (s, u) => `https://x.com/intent/post?text=${s}&url=${u}`, 'Picture copied. Paste it in your post'],
    tgram: ['Telegram', (s, u) => `https://t.me/share/url?url=${u}&text=${s}`, 'Picture copied. Paste it in the chat'],
    thrds: ['Threads', (s, u) => `https://www.threads.com/intent/post?text=${s}%20${u}`, 'Picture copied. Paste it in your post'],
    fbook: ['Facebook', (s, u) => `https://www.facebook.com/sharer/sharer.php?u=${u}`, 'Picture copied. Paste it in your post'],
  };
  const SHOWS = { words: 'Lyrics', song: 'Title', picture: 'Picture only' }, TONES = { day: 'Light', night: 'Dark', bold: 'Bold' };
  const KINDS = { picture: 'Picture', video: 'Video' };
  const pic = { kind: 'picture', times: [], id: null, look: 'moon', size: 'story', tone: 'night', show: 'words', octo: true, lines: [], from: 0, to: -1, canvas: null, busy: false, ...store.get('card', {}) };
  const dlg = document.createElement('dialog'); dlg.id = 'photo'; dlg.setAttribute('aria-labelledby', 'phtitle');
  dlg.innerHTML = `<div class="easel"><div class="frame"></div></div><div class="desk"><header><h2 id="phtitle">Share</h2><div class="kinds"></div>${btn('shut', 'close', 'Close', { k: 'ph-x' })}</header><div class="setup"></div><div class="goes"></div><div class="dacts"><p class="hush"></p><button class="quiet" data-photo="copy">Copy picture</button><button class="main-play" data-photo="save"><i></i><span>Save picture</span></button></div></div>`;
  document.body.append(dlg);
  const box = dlg.querySelector('.frame'), setup = dlg.querySelector('.setup');
  const image = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const free = cv => { cv.remove(); cv.width = cv.height = 0; };
  const chosen = () => pic.lines.slice(pic.from, pic.to + 1);
  const moving = () => pic.kind === 'video' && canFilm, woven = () => silk.on || moving(); let canFilm = false; REEL.able().then(c => { canFilm = !!c; });
  const looks = () => Object.keys(CARD.looks).filter(l => !!pic.month === (CARD.looks[l][2] === 'month') && (l !== 'words' || pic.show !== 'picture') && (l !== 'moon' || !woven())).sort((a, b) => woven() ? 0 : (a === 'silk') - (b === 'silk'));
  const about = id => { const t = TRACKS[id]; if (t) return { title: parts(t.title)[0], by: t.artist, cover: t.cover, url: linkOf(t.ep ? 'episode' : 'track', id), song: !t.ep }; const p = LISTS[id]; if (id.startsWith('month-')) return { title: `My ${p.name}`, by: 'Alun', cover: p.cover, url: '' }; return { title: p.name, by: p.by || kindOf(p), cover: p.cover, url: KIND[p.kind] && id !== 'liked' ? linkOf(KIND[p.kind], id) : '' }; };
  const recipe = () => ({ month: pic.month, size: pic.size, show: pic.show, octo: pic.octo, title: pic.title, by: pic.by, words: chosen(), art: pic.art, c: COVERS[pic.cover], silk: woven(), tone: pic.tone, p: CARD.tone(COVERS[pic.cover], pic.tone) });
  const seg = (key, all) => `<div class="seg" role="group">${Object.entries(all).map(([k, v]) => `<button data-photo="${key}:${k}" aria-pressed="${pic[key] === k}">${v}</button>`).join('')}</div>`;

  function controls() {
    const shows = Object.fromEntries(Object.entries(SHOWS).filter(([k]) => k !== 'words' || pic.lines.length));
    const kept = setup.querySelector('.verses')?.scrollTop, film = moving(); dlg.querySelector('.kinds').innerHTML = canFilm ? seg('kind', KINDS) : ''; dlg.querySelector('[data-photo=copy]').hidden = film; dlg.querySelector('.hush').textContent = film ? 'The video has no sound. Add the song in the app you post it to.' : ''; dlg.querySelector('.dacts .main-play span').textContent = film ? 'Save video' : 'Save picture';
    setup.innerHTML = `<ul class="looks">${looks().map(l => `<li><button data-photo="look:${l}" aria-pressed="${pic.look === l}"><span class="mini-card ${pic.size}"></span>${l === 'silk' && silk.on ? BEDS.name(silk.kind) : CARD.looks[l][0]}</button></li>`).join('')}</ul>
      <div class="pair"><div><h3>Shape</h3>${seg('size', Object.fromEntries(Object.entries(CARD.sizes).map(([k, v]) => [k, v[0]])))}</div><div><h3>Color</h3>${seg('tone', TONES)}</div></div>
      <div class="pair"><div${pic.month ? ' hidden' : ''}><h3>Show</h3>${seg('show', shows)}</div><div><h3 id="octo">GitHub link</h3><button class="switch" role="switch" aria-labelledby="octo" aria-checked="${pic.octo && pic.show !== 'picture'}" data-photo="octo"${pic.show === 'picture' ? ' disabled' : ''}><i></i></button></div></div>
      ${pic.show === 'words' ? `<h3>Choose up to six lines</h3><div class="verses">${pic.lines.map((l, i) => `<button data-photo="line:${i}" aria-pressed="${i >= pic.from && i <= pic.to}">${esc(l)}</button>`).join('')}</div>` : ''}`;
    const v = setup.querySelector('.verses'); if (v) { if (kept != null) v.scrollTop = kept; else { const on = v.querySelector('[aria-pressed=true]'); if (on) v.scrollTop = on.offsetTop - v.offsetTop - 40; } }
  }
  let small = 0;
  async function thumbs() {
    const mine = ++small, r = recipe(), spots = [...setup.querySelectorAll('.mini-card')], l = looks();
    for (let i = 0; i < l.length; i++) { await new Promise(ok => setTimeout(ok, 16)); if (mine !== small || !spots[i].isConnected) return; const cv = CARD.draw(l[i], r, .2), old = spots[i].firstChild; spots[i].append(cv); if (old) free(old); }
  }
  const SMALL = Math.min(.62, 592 * Math.min(2, devicePixelRatio || 1) / 1920); let big = 0, reel = null, making = 0;
  const unreel = () => { const r = reel; reel = null; if (r) r.end(making && SMALL); }, timed = () => pic.times.slice(pic.from, pic.to + 1);
  async function roll(mine) {
    unreel(); const now = REEL.open(pic.look, recipe(), timed(), SMALL); if (!now) return false; reel = now; const cv = Object.assign(document.createElement('canvas'), { width: Math.round(now.W * .62), height: Math.round(now.H * .62) }), x = cv.getContext('2d', { alpha: false }), old = [...box.children], began = performance.now(); pic.canvas = cv; box.dataset.size = pic.size; now.paint(x, still() ? now.long : 0); box.append(cv);
    move(cv, [{ opacity: 0 }, { opacity: 1 }], { duration: 340 }); setTimeout(() => old.forEach(free), still() ? 0 : 350); if (still()) return true;
    (function on(t) { if (mine !== big || reel !== now) return; if (!making && !document.hidden) now.paint(x, Math.max(0, t - began) / 1000 % (now.long + .6)); requestAnimationFrame(on); })(began); return true;
  }
  async function paper() {
    const mine = ++big, c = COVERS[pic.cover]; if (dlg.querySelector('.frame canvas')) await nextFrame(); else await new Promise(ok => setTimeout(ok, 60)); if (pic.look === 'etch' && !c.deep) await (c.carving ||= carve(c)); if (mine !== big) return;
    if (moving() && await roll(mine)) return; unreel(); const cv = CARD.draw(pic.look, recipe()), old = [...box.children]; pic.canvas = cv; cv.dataset.size = pic.size; box.dataset.size = pic.size; box.append(cv);
    move(cv, [{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 340 }); setTimeout(() => old.forEach(free), still() ? 0 : 350);
  }
  let parcel = null;
  function redo(all = true) { parcel = null; if (!looks().includes(pic.look)) pic.look = pic.month ? 'month' : silk.on ? 'silk' : 'cover'; store.set('card', { ...Object.fromEntries(['look', 'size', 'tone', 'octo', 'kind'].map(k => [k, pic[k]])), ...(pic.month && { look: store.get('card', {}).look }) }); controls(); paper(); if (all) thumbs(); else setup.querySelectorAll('.mini-card').forEach((s, i) => { if (!s.firstChild) s.append(...(kept[i] ? [kept[i]] : [])); }); }
  let kept = [];
  const change = (all, fn) => { if (!all) kept = [...setup.querySelectorAll('.mini-card')].map(s => s.firstChild); fn(); redo(all); };

  async function verses(id) {
    if (!TRACKS[id] || TRACKS[id].ep) return [];
    const got = L.id === id && L.state === 'synced' ? L : L.cache.get(id) || await fetchLyrics(TRACKS[id], () => pic.id === id && dlg.open).catch(() => null);
    const all = got?.lines || []; if (pic.id === id) pic.times = all.flatMap((l, i) => l.text ? [{ t: l.t, text: l.text.trim(), gap: (all[i + 1]?.t ?? l.t + 5) - l.t, sing: l.words?.length ? l.words.at(-1).end - l.t : 0 }] : []); return all.filter(l => l.text).map(l => l.text.trim());
  }
  function pickLine(i) {
    const { from, to } = pic; if (i === from - 1 && to - i < 6) pic.from = i; else if (i === to + 1 && i - from < 6) pic.to = i; else if (from === to && i === from) return false; else if (i === from) pic.from++; else if (i === to) pic.to--; else pic.from = pic.to = i; return true;
  }
  const blob = () => new Promise((ok, no) => pic.canvas.toBlob(b => b ? ok(b) : no(Error('empty')), 'image/png'));
  const label = () => `${pic.title} by ${pic.by}`;
  const file = (kind = '.png') => label().replace(/[^\p{L}\p{N} ]+/gu, '').trim().slice(0, 80) + kind;
  const toClip = () => navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]);
  const bar = dlg.querySelector('.dacts .main-play i'), word = dlg.querySelector('.dacts .main-play span');
  async function develop() {
    const mine = ++making, from = reel, now = REEL.open(pic.look, recipe(), timed(), 1, from), view = pic.canvas?.getContext('2d'); if (!now) throw Error('no cloth'); let shown = 0; dlg.classList.add('making');
    try { return await REEL.film(now, (k, cv) => { bar.style.transform = `scale3d(${k},1,1)`; const n = Math.round(k * 100); if (n !== shown) { shown = n; word.textContent = `Making your video, ${n}%`; view?.drawImage(cv, 0, 0, view.canvas.width, view.canvas.height); } }, () => dlg.open && mine === making); }
    finally { now.end(from && SMALL); if (from && from !== reel) from.cloth.end(); making = 0; dlg.classList.remove('making'); bar.style.transform = ''; word.textContent = 'Save video'; }
  }
  async function keepFilm(quiet) {
    const b = await develop(); if (!b) return false; if (TA) { await invoke('save_picture', new Uint8Array(await b.arrayBuffer()), { headers: { name: encodeURIComponent(file('.mp4')), quiet: quiet ? '1' : '' } }); return true; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file('.mp4'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); return true;
  }
  async function toDisk(quiet) {
    if (TA) return invoke('save_picture', new Uint8Array(await (await blob()).arrayBuffer()), { headers: { name: encodeURIComponent(file()), quiet: quiet ? '1' : '' } });
    const a = document.createElement('a'); a.href = URL.createObjectURL(await blob()); a.download = file(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function send(where) {
    const [name, link, tip] = GOES[where]; if (moving()) { if (!await keepFilm(true)) return; window.open(link(encodeURIComponent(label()), encodeURIComponent(pic.url || 'https://github.com/' + CARD.repo)), '_blank', 'noopener'); dlg.close(); return toast(where === 'insta' ? tip : `Saved to your Downloads folder. Add it in ${name}`); } const copied = await toClip().then(() => true, () => false); if (where === 'insta' || !copied) await toDisk(true);
    window.open(link(encodeURIComponent(label()), encodeURIComponent(pic.url || 'https://github.com/' + CARD.repo)), '_blank', 'noopener'); dlg.close(); toast(copied || where === 'insta' ? tip : `Saved to your Downloads folder. Add it in ${name}`);
  }
  dlg.addEventListener('click', async e => {
    const b = e.target.closest('[data-photo]'), [what, v] = b?.dataset.photo.split(':') || []; if (!what || !pic.canvas || b.disabled || making) return;
    if (what === 'line') { if (pickLine(+v)) change(true, () => {}); return; }
    if (what === 'octo') return change(true, () => { pic.octo = !pic.octo; });
    if (v) { if (pic[what] === v) return; return change(what !== 'look', () => { pic[what] = v; }); }
    if (pic.busy) return; pic.busy = true;
    try {
      if (what === 'copy') { await toClip(); dlg.close(); toast('Picture copied'); }
      else if (what === 'save') { if (moving()) { if (!await keepFilm()) return void (pic.busy = false); } else await toDisk(); dlg.close(); toast('Saved to your Downloads folder'); }
      else if (what === 'more') {
        const film = moving(); if (film && !parcel) { const b = await develop(); if (!b) return void (pic.busy = false); parcel = new File([b], file('.mp4'), { type: 'video/mp4' }); }
        await navigator.share({ files: [film ? parcel : new File([await blob()], file(), { type: 'image/png' })], title: label() }).then(() => dlg.close(), x => { if (film && x.name === 'NotAllowedError') return toast('Your video is ready. Press More again to send it'); if (x.name !== 'AbortError') throw x; });
      }
      else await send(what);
    } catch { toast(what === 'copy' ? 'Couldn’t copy the picture. Try Save picture instead.' : moving() ? 'Couldn’t make the video. Try a picture instead.' : what === 'save' ? 'Couldn’t save the picture' : 'Couldn’t share the picture. Try Save picture instead.'); }
    pic.busy = false;
  });
  dlg.addEventListener('close', () => { big++; small++; parcel = null; unreel(); pic.canvas = pic.art = null; setTimeout(() => { if (!dlg.open) [...dlg.querySelectorAll('canvas')].forEach(free); }, 240); });
  const canShare = () => { try { return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }); } catch { return false; } };
  ACT.picture = async id => {
    id = typeof id === 'string' && (TRACKS[id] || LISTS[id]) ? id : S.now; if (TRACKS[id]?.idle) return toast('Play a song first, then share it'); Object.assign(pic, { id, ...about(id), lines: [], times: [], from: 0, to: -1, canvas: null, art: null, busy: false, month: null });
    const cached = L.id === id && L.state === 'synced' || L.cache.has(id); if (cached) { pic.lines = await verses(id); startLines(); } pic.show = pic.lines.length ? 'words' : 'song';
    dlg.querySelector('.goes').innerHTML = [...Object.entries(GOES).map(([k, [n]]) => [k, n, k]), ...(canShare() ? [['more', 'More', 'share']] : [])].map(([k, n, i]) => `<button data-photo="${k}">${ic(i)}<span>${n}</span></button>`).join('');
    if (!dlg.open) dlg.showModal(); if (!id.startsWith('month-')) controls(); else setup.replaceChildren(); const c = COVERS[pic.cover], art = await image(c.hd || c.src) || await image(c.src); await c.job; await Promise.all([true, false].map(w => document.fonts.load(`780 60px "${cardFace(w)}"`))); if (pic.id !== id || !dlg.open) return;
    if (id.startsWith('month-')) { const m = MONTH.read(id.slice(6)), l = m.best.slice(0, 5), imgs = await Promise.all(l.map(s => { const c = COVERS[TRACKS[s.id].cover]; return image(c.hd || c.src); })); if (pic.id !== id || !dlg.open) return; pic.month = { name: m.name, time: MONTH.span(m), artists: m.artists.map(a => a[0]), songs: l.map((s, i) => ({ title: parts(TRACKS[s.id].title)[0], by: TRACKS[s.id].artist, n: s.n, img: imgs[i] })) }; } pic.art = art; redo(); (c.carving ||= c.deep ? null : carve(c))?.then?.(() => { if (pic.id === id && dlg.open) thumbs(); });
    if (!cached) { const l = await verses(id); if (pic.id !== id || !dlg.open || !l.length) return; pic.lines = l; startLines(); pic.show = 'words'; redo(); }
  };
  function startLines() { const now = L.id === pic.id && L.lines[Math.max(0, L.i)]?.text?.trim(), i = Math.max(0, now ? pic.lines.indexOf(now) : 0); pic.from = i; pic.to = Math.min(pic.lines.length - 1, i + 1); }
  $('#github').innerHTML = ic('github'); ACT.github = () => window.open('https://github.com/' + CARD.repo, '_blank', 'noopener');
})();
