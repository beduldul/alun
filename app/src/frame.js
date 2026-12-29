if (top !== self && ['open.spotify.com', 'sdk.scdn.co'].includes(location.hostname)) {
  if (navigator.mediaSession) addEventListener('message', e => {
    const song = e.source === top && e.data?.alun;
    if (!song) return;
    const now = navigator.mediaSession.metadata, cover = song.cover || '';
    if (now?.title !== song.title || now.artist !== song.artist || (now.artwork[0]?.src || '') !== cover) navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artist, artwork: cover ? [{ src: cover, sizes: '640x640' }] : [] });
    for (const [action, act] of [['nexttrack', 'next'], ['previoustrack', 'prev']]) navigator.mediaSession.setActionHandler(action, () => top.postMessage({ alunAct: act }, '*'));
  });
  addEventListener('keydown', e => {
    if (!e.isTrusted || e.defaultPrevented || e.isComposing || [' ', 'Enter', 'Tab'].includes(e.key) || e.target.closest?.('input,textarea,[contenteditable]')) return;
    if (e.key === 'F11' || (e.ctrlKey || e.metaKey) && ['f', 'k', ','].includes(e.key.toLowerCase())) e.preventDefault();
    const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = e;
    top.postMessage({ alunKey: { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } }, '*');
  });
}
