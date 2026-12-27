const DISCORD_ID = '';
const HERE = /Mac/.test(navigator.userAgent) ? 'This Mac' : 'This PC';

const DAWN = {
  l: .84, h: 28, c: .1, h2: 62, ok: true,
  src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640"><defs><linearGradient id="k" x2="0" y2="1"><stop stop-color="#ffc9b8"/><stop offset="1" stop-color="#ffe9da"/></linearGradient></defs><path fill="url(#k)" d="M0 0h640v640H0z"/><circle cx="320" cy="292" r="142" fill="#c8432f"/><path d="M-60 372q85-78 170 0t170 0 170 0 170 0 170 0v300H-60z" fill="#f2a08e"/><path d="M-20 452q110-96 220 0t220 0 220 0v240H-20z" fill="#d9705c"/><path d="M-90 536q115-98 230 0t230 0 230 0 230 0v160H-90z" fill="#3a1a22"/></svg>'),
};
const SILENCE = { id: 'none', title: 'Nothing playing', artist: '', ars: [], album: '', sec: 240, cover: 'dawn', idle: true };

const COVERS = { dawn: DAWN };
const TRACKS = { none: SILENCE };
const LISTS = {};
const SIDE = [];
const HOME = { quick: [], rows: [['', '', []], ['', '', []], ['', '', []]], top: [] };
