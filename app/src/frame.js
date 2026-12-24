if (top !== self && ['open.spotify.com', 'sdk.scdn.co'].includes(location.hostname) && navigator.mediaSession) {
  addEventListener('message', e => {
    const song = e.source === top && e.data?.alun;
    if (!song) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artist, artwork: song.cover ? [{ src: song.cover, sizes: '640x640' }] : [] });
    for (const [action, act] of [['nexttrack', 'next'], ['previoustrack', 'prev']]) navigator.mediaSession.setActionHandler(action, () => top.postMessage({ alunAct: act }, '*'));
  });
}
