if (top !== self && ['open.spotify.com', 'sdk.scdn.co'].includes(location.hostname)) {
  if (navigator.mediaSession) addEventListener('message', e => {
    const song = e.source === top && e.data?.alun;
    if (!song) return;
    const now = navigator.mediaSession.metadata, cover = song.cover || '';
    if (now?.title !== song.title || now.artist !== song.artist || (now.artwork[0]?.src || '') !== cover) navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artist, artwork: cover ? [{ src: cover, sizes: '640x640' }] : song.bare ? [{ src: 'data:,' }] : [] });
    for (const [action, act] of [['nexttrack', 'next'], ['previoustrack', 'prev']]) navigator.mediaSession.setActionHandler(action, () => top.postMessage({ alunAct: act }, '*'));
  });
  if (!/Chrome\//.test(navigator.userAgent)) {
    const { play } = HTMLMediaElement.prototype, { createElement } = Document.prototype, known = new WeakSet(), meant = new WeakSet(), quiet = new WeakSet();
    let shown = -1e9, woke = null;
    const calm = () => {
      if (!woke || document.hidden || Math.abs(woke.at - shown) > 150) return null;
      const { el } = woke;
      woke = null;
      el.pause();
      return el;
    };
    const know = el => {
      if (known.has(el)) return el;
      known.add(el);
      el.addEventListener('play', e => {
        if (meant.has(el) || el.currentTime < 0.3) return void meant.add(el);
        woke = { el, at: e.timeStamp };
        if (!calm()) return;
        quiet.add(el);
        e.stopImmediatePropagation();
      });
      el.addEventListener('playing', e => { if (el.paused) e.stopImmediatePropagation(); });
      el.addEventListener('pause', e => {
        if (quiet.delete(el)) return e.stopImmediatePropagation();
        if (el.paused) meant.delete(el);
      });
      return el;
    };
    Document.prototype.createElement = function (...a) {
      const el = createElement.apply(this, a);
      return el instanceof HTMLMediaElement ? know(el) : el;
    };
    HTMLMediaElement.prototype.play = function () {
      meant.add(know(this));
      return play.call(this);
    };
    document.addEventListener('visibilitychange', e => {
      if (document.hidden) return;
      shown = e.timeStamp;
      calm();
    });
  }
  addEventListener('keydown', e => {
    if (!e.isTrusted || e.defaultPrevented || e.isComposing || [' ', 'Enter', 'Tab'].includes(e.key) || e.target.closest?.('input,textarea,[contenteditable]')) return;
    if (e.key === 'F11' || (e.ctrlKey || e.metaKey) && ['f', 'k', ','].includes(e.key.toLowerCase())) e.preventDefault();
    const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = e;
    top.postMessage({ alunKey: { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } }, '*');
  });
}
