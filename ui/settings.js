Object.assign(I, { gear: '<circle class="l" cx="12" cy="12" r="3"/><path class="l" d="M12 3.500v2.700M12 17.800v2.700M3.500 12h2.700M17.800 12h2.700M6 6l1.900 1.900M16.100 16.100 18 18M18 6l-1.900 1.900M7.900 16.100 6 18"/>' });
I.leave = '<path class="l" d="M14 4.500h4.500v15H14M4.500 12H15M11.500 8.500 15 12l-3.500 3.500"/>';
const saveSet = () => store.set('set', SET);
const stillness = () => { document.documentElement.classList.toggle('calm', calm.matches); silk.stillness(); };
stillness(); quiet.addEventListener('change', stillness); silk.dress();
let startsUp = null;
const seg = (act, now, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<button data-act="${act}:${v}" data-k="${act}-${v}" aria-pressed="${now === v}">${l}</button>`).join('')}</div>`;
const flick = (act, on, label) => `<button class="switch" role="switch" data-act="${act}" data-k="${act}" aria-checked="${!!on}" aria-label="${label}"><i></i></button>`;
const line3 = (t, s, c) => `<li><div><b>${t}</b>${s ? `<p>${s}</p>` : ''}</div>${c}</li>`;
PAGES.settings = () => {
  const songs = Object.entries(BLOCK.songs), artists = Object.entries(BLOCK.artists), mac = HERE === 'This Mac';
  return `<h1>Settings</h1>
  <section class="prefs"><h2>Look</h2><ul>
    ${line3('Colors', 'Day and night can follow the cover of the song.', seg('look', S.mode, [['auto', 'Follow the cover'], ['day', 'Day'], ['night', 'Night']]))}
    ${line3('Background', 'Silk is moving cloth, dyed in the colors of the cover.', seg('ground', SET.ground, [['sea', 'Sea'], ['silk', 'Silk']]))}
    <li class="wide"><div><b>Font</b><p>Titles, lyrics and everything else change together.</p></div><div class="fonts" role="radiogroup" aria-label="Font">${Object.entries(FONTS).map(([k, [head, , weight, track, , wide = 100]]) => `<button role="radio" data-act="font:${k}" data-k="font-${k}" aria-checked="${k === FONT}"><b style="font-family:${esc(stack(head))};font-weight:${weight};letter-spacing:${track};font-stretch:${wide}%">${esc(idle() ? 'Every song' : parts(TRACKS[S.now].title)[0])}</b><span>${head}</span></button>`).join('')}</div></li>
    ${line3('Lyrics size', '', seg('lyricsize', String(S.lsize), [['0.8', 'Small'], ['1', 'Medium'], ['1.25', 'Large']]))}
    ${line3('Animations', 'Turn this off to keep everything still.', flick('still', !calm.matches, 'Animations'))}</ul></section>
  <section class="prefs"><h2>Playing</h2><ul>
    ${line3('Sound', 'Alun EQ makes every song fuller and clearer. Standard is what Spotify sends.', `<div class="both"><button class="quiet" data-act="eq" data-k="set-eq">Adjust</button>${seg('tone', window.tonic?.on ? 'on' : 'off', [['on', 'Alun EQ'], ['off', 'Standard']])}</div>`)}
    ${line3('Explicit songs', 'When this is off, Alun skips songs marked E.', flick('explicit', SET.explicit, 'Explicit songs'))}
    ${line3('Keep playing', 'Alun follows a single song, or the end of a list, with songs like it.', flick('keepon', SET.more, 'Keep playing'))}
    ${songs.length || artists.length ? `<li class="tall"><div><b>Never play</b><p>Alun skips these.</p></div><ul class="barred">${artists.map(([id, x]) => `<li><span class="nm">${esc(x.name)}</span><span class="sub">Artist</span><button class="morebtn" data-act="unbar:artists:${id}">Allow</button></li>`).join('')}${songs.map(([id, x]) => `<li><span class="nm">${esc(x.name)}</span><span class="sub">${esc(x.by)}</span><button class="morebtn" data-act="unbar:songs:${id}">Allow</button></li>`).join('')}</ul></li>` : ''}</ul></section>
  <section class="prefs"><h2>This computer</h2><ul>
    ${startsUp == null ? '' : line3(`Open Alun when you log in to ${mac ? 'your Mac' : 'Windows'}`, '', flick('startup', startsUp, 'Open at login'))}
    ${line3('Listening journal', 'Your tide and play counts stay on this computer. Alun never sends them anywhere.', '<button class="quiet" data-act="cleartide" data-k="cleartide">Clear</button>')}
    ${line3('Shortcuts', '', '<button class="quiet" data-act="keys" data-k="set-keys">Show</button>')}
    ${window.updater ? line3('Updates', 'Alun looks for new versions by itself.', '<button class="quiet" data-act="setcheck" data-k="setcheck">Check now</button>') : ''}
    ${line3(S.live ? `Logged in as ${esc(S.me)}` : 'Spotify', '', S.live ? '<button class="quiet" data-act="leave" data-k="set-leave">Log out</button>' : '<button class="quiet" data-act="login" data-k="set-login">Log in</button>')}</ul></section>`;
};
Object.assign(ACT, {
  settings: () => { if ($('#connect').open) $('#connect').close(); if (view().v === 'settings' && !S.stage) return; const to = () => { S.stage = false; view().v === 'settings' ? paintAll() : go({ v: 'settings' }); }; S.stage ? glide(to) : to(); },
  look: v => { if (v === S.mode) return; S.mode = v; store.set('mode', v); render(); alunAfter(); },
  myprofile: () => { $('#connect').close(); window.open(`https://open.spotify.com/user/${encodeURIComponent(ME.id)}`, '_blank', 'noopener'); },
  font: async id => {
    if (id === FONT || !FONTS[id]) return; store.set('font', id); await fontReady(id); if (store.get('font') !== id) return; const all = ['.top', '.side', '.view', '.panel', '.cur', '.ctl', '.ext2'].map($).filter(Boolean);
    const out = still() ? [] : all.map(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-in', fill: 'forwards' })); await Promise.all(out.map(a => a.finished)).catch(() => {});
    if (store.get('font') === id) { wear(id); sizes.clear(); render(); fit(); underline(); gauge(); syncLyrics(true); } out.forEach((a, i) => { a.cancel(); move(all[i], [{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); });
  },
  lyricsize: v => { S.lsize = +v; store.set('lsize', S.lsize); $('.lyrics').style.setProperty('--ls', S.lsize); gauge(); syncLyrics(true); render(); },
  still: () => { SET.still = !calm.matches; saveSet(); stillness(); render(); },
  ground: v => { if (v === SET.ground) return; SET.ground = v; saveSet(); silk.dress(); render(); if (v === 'sea') { sky = null; level(); if (S.stage) shimmer(); print(); } },
  explicit: () => { SET.explicit = !SET.explicit; saveSet(); if (!SET.explicit) S.queue = S.queue.filter(playable); render(); if (S.playing && barred(S.now)) ACT.next(); },
  keepon: () => { SET.more = !SET.more; saveSet(); if (!SET.more) S.radio = null; render(); if (SET.more) topUp(); },
  startup: async () => { try { startsUp = await invoke('startup', { on: !startsUp }); } catch { toast('Couldn’t change that setting'); } render(); },
  cleartide: () => sure('Clear your listening journal?', 'Your tide and play counts go back to zero. Your Spotify account doesn’t change.', 'Clear', () => { TIDE.log = { days: {}, songs: {} }; TIDE.dirty = 1; saveTide(); render(); toast('Journal cleared'); }),
  setcheck: async () => { toast('Checking…'); await ACT.checkup(); const w = $('.ver span').textContent; if (!/available/.test(w)) toast(w); },
  sleepin: m => { S.sleep = m === 'song' ? 'song' : Date.now() + m * 6e4; render(); toast(m === 'song' ? 'Music stops after this song' : `Music stops in ${m} minutes`); },
});
if (window.__TAURI__) window.__TAURI__.core.invoke('startup', { on: null }).then(v => { startsUp = v; if (view().v === 'settings') render(); }).catch(() => {});

const ORDERS = [['sleepin:15', 'Sleep in 15 minutes'], ['sleepin:30', 'Sleep in 30 minutes'], ['sleepin:60', 'Sleep in 1 hour'], ['sleepin:song', 'Sleep after this song'], ['seaoff', 'Sea sounds on or off'], ['moment', 'Save this moment'], ['loop', 'Loop a part of this song'], ['next', 'Next song'], ['prev', 'Previous song'], ['toggle', 'Pause or play'], ['shuffle', 'Shuffle on or off'], ['look:day', 'Day colors'], ['look:night', 'Night colors'], ['look:auto', 'Colors follow the cover'], ['ground:silk', 'Silk background'], ['ground:sea', 'Sea background'], ['playlist:mix-lost', 'Play something forgotten'], ['go:blend', 'Blend with a friend'], ['eq', 'Alun EQ'], ['newcollab', 'New collaborative playlist']];
const orders = key => key.length < 3 ? [] : ORDERS.filter(([a, n]) => n.toLowerCase().split(' ').some((_, i, w) => w.slice(i).join(' ').startsWith(key)) && (!a.startsWith('playlist:') || LISTS[a.slice(9)])).slice(0, 2).map(([a, n]) => [a, idle() ? 'dawn' : TRACKS[S.now].cover, n, 'Command']);
Promise.all(Object.values(FONTS).map(([head, , weight]) => document.fonts.load(`${weight} 20px "${head}"`))).catch(() => {});
