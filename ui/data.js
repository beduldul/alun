// Data contoh. Semua cover digambar sendiri di sini, bukan cover asli.
// h/c = warna utama cover (oklch hue/chroma), h2 = warna aksen.
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
// Acak yang selalu sama untuk seed yang sama
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const COVERS = {
  still: { l: 0.76, h: 235, c: .07, h2: 75, art: () => `<rect width="300" height="300" fill="#cfdae6"/><circle cx="212" cy="86" r="30" fill="#f6efe0"/><path d="M0 190 70 120 112 158 168 84 232 168 300 128V300H0z" fill="#8ba3bc"/><path d="M0 232 62 178 118 222 190 150 300 238V300H0z" fill="#4d6883"/><path d="M168 84 190 113 172 122 160 108 148 111z" fill="#fff"/><path d="M0 268 90 232 190 262 300 240V300H0z" fill="#22384d"/>` },
  daisies: { l: 0.3, h: 95, c: .06, h2: 95, art: () => `<rect width="300" height="300" fill="#2b2a1c"/>${[[92, 104, 1], [206, 74, .7], [198, 206, 1.15], [70, 236, .6]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})">${rep(12, i => `<ellipse cy="-36" rx="9" ry="25" fill="#f3efdf" transform="rotate(${i * 30})"/>`)}<circle r="15" fill="#e7b43c"/></g>`).join('')}` },
  cold: { l: 0.35, h: 255, c: .12, h2: 215, art: () => `<rect width="300" height="300" fill="#0d2a63"/>${rep(9, i => `<ellipse cx="150" cy="176" rx="${176 - i * 19}" ry="${92 - i * 10}" fill="none" stroke="hsl(${212 - i * 3} 85% ${40 + i * 5}%)" stroke-width="${2 + i * .8}"/>`)}<path d="M150 58c17 30 25 43 25 58a25 25 0 0 1-50 0c0-15 8-28 25-58z" fill="#a9dcff"/>` },
  somebody: { l: 0.5, h: 185, c: .08, h2: 100, art: () => `<rect width="300" height="300" fill="#0f6b6d"/>${rep(8, i => `<rect x="${-120 + i * 58}" y="-80" width="28" height="480" fill="${i % 3 ? '#1f9a94' : '#e9df6f'}" transform="rotate(24 150 150)"/>`)}<circle cx="150" cy="150" r="62" fill="#0a3b40"/>` },
  twoon: { l: 0.38, h: 280, c: .11, h2: 330, art: () => `<rect width="300" height="300" fill="#1d1747"/><circle cx="118" cy="150" r="88" fill="#5b48c9"/><circle cx="182" cy="150" r="88" fill="#ef86bd" style="mix-blend-mode:screen"/>` },
  strike: { l: 0.68, h: 355, c: .13, h2: 60, art: () => `<rect width="300" height="300" fill="#e14f86"/>${rep(3, i => `<path d="M${58 + i * 74} 250c-20-52 6-80 4-112-1-18-8-24-8-40a16 16 0 0 1 32 0c0 16-7 22-8 40-2 32 24 60 4 112z" fill="#fff4e8"/><rect x="${59 + i * 74}" y="118" width="22" height="7" fill="#7c123f"/>`)}` },
  la: { l: 0.76, h: 60, c: .09, h2: 30, art: () => `<rect width="300" height="300" fill="#f4c27a"/><circle cx="150" cy="168" r="78" fill="#ec6f4a"/><rect y="222" width="300" height="78" fill="#6d2e46"/>${[[72, 1], [226, .82]].map(([x, s]) => `<g transform="translate(${x} 234) scale(${s})" stroke="#3b1730" fill="none" stroke-linecap="round"><path d="M0 0c5-60 1-96 8-140" stroke-width="9"/>${[-160, -125, -90, -55, -20].map(a => `<path d="M8-140q30-20 56 12" stroke-width="10" transform="rotate(${a + 60} 8 -140)"/>`).join('')}</g>`).join('')}` },
  blend: { l: 0.86, h: 150, c: .06, h2: 95, art: () => `<rect width="300" height="300" fill="#efe7cf"/><circle cx="118" cy="122" r="72" fill="#d9573f"/><circle cx="184" cy="136" r="72" fill="#3a6fb0" style="mix-blend-mode:multiply"/><circle cx="146" cy="190" r="72" fill="#f0bd45" style="mix-blend-mode:multiply"/>` },
  tears: { l: 0.3, h: 18, c: .13, h2: 40, art: () => { const r = rnd(41); return `<rect width="300" height="300" fill="#5c0d1b"/>${rep(74, () => { const x = r() * 300, y = r() * 300; return `<path d="M0-17c10 11 13 17 13 23a13 13 0 0 1-26 0c0-6 3-12 13-23z" fill="hsl(${350 + r() * 14} 78% ${36 + r() * 20}%)" transform="translate(${x} ${y}) rotate(${r() * 360})"/>`; })}`; } },
  lany: { l: 0.42, h: 325, c: .09, h2: 50, art: () => `<rect width="300" height="300" fill="#3a2a5e"/>${['#5a3672', '#8b4580', '#c65d7b', '#ee8a68', '#f9bf72'].map((f, i) => `<rect y="${48 + i * 27}" width="300" height="28" fill="${f}"/>`).join('')}<rect y="183" width="300" height="117" fill="#1c2147"/>${rep(8, i => `<rect x="${150 - (62 - i * 6)}" y="${194 + i * 12}" width="${124 - i * 12}" height="4" fill="#f9bf72" opacity="${.95 - i * .09}"/>`)}` },
  compton: { l: 0.35, h: 70, c: .09, h2: 85, art: () => `<rect width="300" height="300" fill="#40250f"/>${rep(7, i => `<path d="M${30 + i * 17} 300V${170}a${120 - i * 17} ${120 - i * 17} 0 0 1 ${240 - i * 34} 0V300" fill="none" stroke="hsl(${36 + i * 2} 78% ${38 + i * 6}%)" stroke-width="9"/>`)}` },
  should: { l: 0.66, h: 250, c: .08, h2: 45, art: () => `<rect width="150" height="150" fill="#e8773d"/><rect x="150" width="150" height="150" fill="#22355f"/><rect y="150" width="150" height="150" fill="#22355f"/><rect x="150" y="150" width="150" height="150" fill="#9fb9d8"/><circle cx="150" cy="150" r="96" fill="#f5ead4"/><path d="M150 54a96 96 0 0 1 0 192z" fill="#c8402f"/>` },
  ny: { l: 0.26, h: 25, c: .10, h2: 60, art: () => { const r = rnd(7); return `<rect width="300" height="300" fill="#2a1520"/>${rep(9, i => { const y = 70 + r() * 120; return `<rect x="${i * 34 - 2}" y="${y}" width="31" height="${300 - y}" fill="hsl(345 32% ${16 + r() * 12}%)"/>${rep(9, k => r() > .45 ? `<rect x="${i * 34 + 4 + (k % 3) * 8}" y="${y + 10 + Math.floor(k / 3) * 15}" width="4" height="7" fill="#f6c46c"/>` : '')}`; })}<path d="M0 262Q160 214 300 250" stroke="#ff4d3d" stroke-width="8" fill="none"/><path d="M0 280Q160 236 300 272" stroke="#ff8d5c" stroke-width="4" fill="none"/>`; } },
  drake: { l: 0.8, h: 60, c: .04, h2: 75, art: () => `<rect width="300" height="300" fill="#d9cdbb"/>${rep(6, i => `<path d="M${-10 + i * 6} ${300 - i * 34}C${70 + i * 10} ${120 - i * 14} ${190 + i * 4} ${330 - i * 40} 320 ${96 - i * 22}" fill="none" stroke="${['#2b2420', '#54402f', '#8b6844', '#c08f55', '#2b2420', '#8b6844'][i]}" stroke-width="${26 - i * 3}"/>`)}<circle cx="226" cy="222" r="30" fill="#b8472a"/>` },
  trigga: { l: 0.88, h: 20, c: .05, h2: 25, art: () => `<rect width="300" height="300" fill="#e9e2d8"/><path d="M34 92C110 40 210 44 268 78M150 62C140 130 128 190 98 262M196 150c-40 6-52 52-20 60 38 8 60-50 20-60z" stroke="#a32c1e" stroke-width="25" stroke-linecap="round" fill="none"/>` },
  liked: { l: 0.68, h: 5, c: .11, h2: 30, art: () => `<rect width="300" height="300" fill="#f2684f"/>${rep(5, i => `<path d="M150 236C70 180 62 138 74 112c14-30 56-30 76 4 20-34 62-34 76-4 12 26 4 68-76 124z" fill="${['#f58a6a', '#f9ac84', '#fccfa5', '#fde6cb', '#c93a3f'][i]}" transform="translate(150 160) scale(${1.32 - i * .24}) translate(-150 -160)"/>`)}` },
};
for (const k in COVERS) COVERS[k].src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.500 -.620"/></filter><linearGradient id="l" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-opacity=".2"/></linearGradient></defs>${COVERS[k].art()}<rect width="300" height="300" fill="url(#l)"/><rect width="300" height="300" filter="url(#g)" opacity=".2"/></svg>`);

const T = (id, title, artist, album, sec, cover) => ({ id, title, artist, album, sec, cover });
const TRACKS = Object.fromEntries([
  T('t1', 'Still Got Time (feat. PARTYNEXTDOOR)', 'ZAYN, PARTYNEXTDOOR', 'Still Got Time', 188, 'still'),
  T('t2', 'DAISIES', 'Justin Bieber', 'SWAG', 176, 'daisies'),
  T('t3', 'Cold Water (feat. Justin Bieber & MØ)', 'Major Lazer, Justin Bieber, MØ', 'Cold Water', 185, 'cold'),
  T('t4', 'Somebody', 'Justin Bieber', 'Somebody', 180, 'somebody'),
  T('t5', '2 On (feat. ScHoolboy Q)', 'Tinashe, ScHoolboy Q', 'Aquarius', 227, 'twoon'),
  T('t6', '3 Strikes', 'Terror Jr', '3 Strikes', 200, 'strike'),
  T('t7', 'Malibu Nights', 'LANY', 'Malibu Nights', 286, 'lany'),
  T('t8', 'ILYSB', 'LANY', 'LANY', 211, 'lany'),
  T('t9', 'Passionfruit', 'Drake', 'More Life', 298, 'drake'),
  T('t10', 'Come and See Me (feat. Drake)', 'PARTYNEXTDOOR, Drake', 'PARTYNEXTDOOR 3', 235, 'ny'),
  T('t11', "What's Best for You", 'Trey Songz', 'Trigga Reloaded', 209, 'trigga'),
  T('t12', 'Slow Motion', 'Trey Songz', 'Trigga Reloaded', 206, 'trigga'),
].map(t => [t.id, t]));

const P = (id, name, by, cover, tracks, own = true, kind = 'Playlist') => ({ id, name, by, cover, tracks, own, kind });
const LISTS = Object.fromEntries([
  P('liked', 'Liked songs', 'bedul', 'liked', ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't9', 't10', 't12']),
  P('chasing', 'chasing up', 'bedul', 'should', ['t9', 't10', 't1', 't5', 't11']),
  P('la', 'stroll around LA', 'bedul', 'la', ['t8', 't7', 't5', 't9', 't2', 't12']),
  P('blend', 'bedul + 9 others', 'Spotify', 'blend', [], false),
  P('tears', 'the tears also need to fall', 'bedul', 'tears', ['t7', 't10', 't2', 't8']),
  P('compton', 'compton goat', 'bedul', 'compton', ['t11', 't9', 't5', 't12', 't10']),
  P('should', 'you should', 'bedul', 'somebody', ['t4', 't3', 't6', 't1']),
  P('ny', 'lost angeles new york', 'bedul', 'ny', ['t10', 't9', 't8', 't1', 't11']),
  P('a-trigga', 'Trigga Reloaded', 'Trey Songz', 'trigga', ['t11', 't12'], true, 'Album'),
  P('a-malibu', 'Malibu Nights', 'LANY', 'lany', ['t7'], true, 'Album'),
  P('a-cold', 'Cold Water', 'Major Lazer', 'cold', ['t3'], true, 'Album'),
  P('a-swag', 'SWAG', 'Justin Bieber', 'daisies', ['t2'], true, 'Album'),
  P('a-aq', 'Aquarius', 'Tinashe', 'twoon', ['t5'], true, 'Album'),
  P('r-lany', 'LANY', 'Artist', 'lany', ['t8', 't7'], true, 'Artist'),
  P('r-drake', 'Drake', 'Artist', 'drake', ['t9', 't10'], true, 'Artist'),
  P('r-pnd', 'PARTYNEXTDOOR', 'Artist', 'ny', ['t10', 't1'], true, 'Artist'),
  P('r-jb', 'Justin Bieber', 'Artist', 'daisies', ['t2', 't4', 't3'], true, 'Artist'),
  P('r-tinashe', 'Tinashe', 'Artist', 'twoon', ['t5'], true, 'Artist'),
].map(p => [p.id, p]));

const SIDE = ['liked', 'chasing', 'la', 'blend', 'tears', 'compton', 'should', 'ny', 'a-trigga', 'a-malibu', 'r-drake'];
const HOME = {
  quick: ['liked', 'la', 'blend', 'tears', 'r-lany', 'ny', 'r-drake', 'a-trigga'],
  rows: [
    ['Recently played', 'Playlist', ['la', 'chasing', 'ny', 'tears', 'compton', 'should']],
    ['Artists you play most', 'Artist', ['r-pnd', 'r-lany', 'r-drake', 'r-jb', 'r-tinashe']],
    ['Saved albums', 'Album', ['a-malibu', 'a-cold', 'a-swag', 'a-aq', 'a-trigga']],
  ],
};
const DEVICES = ['This Mac', 'iPhone', 'Bedroom speaker'];
