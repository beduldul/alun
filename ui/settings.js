Object.assign(I, { gear: '<circle class="l" cx="12" cy="12" r="3"/><path class="l" d="M12 3.500v2.700M12 17.800v2.700M3.500 12h2.700M17.800 12h2.700M6 6l1.900 1.900M16.100 16.100 18 18M18 6l-1.900 1.900M7.900 16.100 6 18"/>' });
I.leave = '<path class="l" d="M14 4.500h4.500v15H14M4.500 12H15M11.500 8.500 15 12l-3.500 3.500"/>';
const saveSet = () => store.set('set', SET);
const stillness = () => { document.documentElement.classList.toggle('calm', calm.matches); silk.stillness(); };
stillness(); quiet.addEventListener('change', stillness); silk.dress();
let startsUp = null;
const seg = (act, now, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<button data-act="${act}:${v}" data-k="${act}-${v}" aria-pressed="${now === v}">${l}</button>`).join('')}</div>`;
const flick = (act, on, label) => `<button class="switch" role="switch" data-act="${act}" data-k="${act}" aria-checked="${!!on}" aria-label="${label}"><i></i></button>`;
const line3 = (t, s, c) => `<li><div><b>${t}</b>${s ? `<p>${s}</p>` : ''}</div>${c}</li>`;
const specimen = ([k, [head, , weight, track, , wide = 100]]) => `<button role="radio" data-act="font:${k}" data-k="font-${k}" aria-checked="${k === FONT}"><b style="font-family:${esc(stack(head))};font-weight:${weight};letter-spacing:${track};font-stretch:${wide}%">${esc(idle() ? 'Every song' : parts(TRACKS[S.now].title)[0])}</b><span>${head}</span></button>`;
PAGES.settings = () => {
  const songs = Object.entries(BLOCK.songs), artists = Object.entries(BLOCK.artists), mac = HERE === 'This Mac';
  return `<h1>Settings</h1>
  <section class="prefs"><h2>Look</h2><ul>
    ${line3('Colors', 'Day and night can follow the cover of the song.', seg('look', S.mode, [['auto', 'Follow the cover'], ['day', 'Day'], ['night', 'Night']]))}
    <li class="wide"><div><b>Background</b><p>Each one takes its colors from the cover, and brings it back behind the lyrics in its own way.</p></div>${BEDS.picker()}</li>
    <li class="wide"><div><b>Font</b><p>Titles, lyrics and everything else change together.</p></div><div class="fonts" role="radiogroup" aria-label="Font">${Object.entries(FONTS).map(specimen).join('')}</div></li>
    ${line3('Rest view', 'Leave the mouse alone while music plays, and the song fills the screen. Move it to come back.', seg('restin', String(SET.rest), [['0', 'Off'], ['2', '2 min'], ['5', '5 min'], ['15', '15 min']]))}
    ${line3('Lyrics size', '', seg('lyricsize', String(S.lsize), [['0.8', 'Small'], ['1', 'Medium'], ['1.25', 'Large']]))}
    ${line3('Reading under lyrics', 'Shows how Japanese and Korean lyrics sound, in Latin letters.', flick('read', SET.read, 'Reading under lyrics'))}
    ${window.nativeNet ? line3('Desktop lyrics', 'The line being sung floats over your other apps. When it’s locked, clicks go through it.', seg('float', SET.words, [['off', 'Off'], ['on', 'On'], ['lock', 'Locked']])) : ''}
    ${line3('Animations', 'Turn this off to keep everything still.', flick('still', !calm.matches, 'Animations'))}</ul></section>
  <section class="prefs"><h2>Playing</h2><ul>
    ${line3('Sound', 'Alun EQ makes every song fuller and clearer. Standard is what Spotify sends.', `<div class="both"><button class="quiet" data-act="eq" data-k="set-eq">Adjust</button>${seg('tone', window.tonic?.on ? 'on' : 'off', [['on', 'Alun EQ'], ['off', 'Standard']])}</div>`)}
    ${line3('Explicit songs', 'When this is off, Alun skips songs marked E.', flick('explicit', SET.explicit, 'Explicit songs'))}
    ${line3('Keep playing', 'Alun follows a single song, or the end of a list, with songs like it.', flick('keepon', SET.more, 'Keep playing'))}
    ${songs.length || artists.length ? `<li class="tall"><div><b>Never play</b><p>Alun skips these.</p></div><ul class="barred">${artists.map(([id, x]) => `<li><span class="nm">${esc(x.name)}</span><span class="sub">Artist</span><button class="morebtn" data-act="unbar:artists:${id}">Allow</button></li>`).join('')}${songs.map(([id, x]) => `<li><span class="nm">${esc(x.name)}</span><span class="sub">${esc(x.by)}</span><button class="morebtn" data-act="unbar:songs:${id}">Allow</button></li>`).join('')}</ul></li>` : ''}</ul></section>
  <section class="prefs"><h2>This computer</h2><ul>
    ${startsUp == null ? '' : line3(`Open Alun when you log in to ${mac ? 'your Mac' : 'Windows'}`, '', flick('startup', startsUp, 'Open at login'))}
    ${window.nativeNet && mac ? line3('Song in the menu bar', 'Shows the title next to the Alun icon while music plays.', flick('bar', SET.bar, 'Song in the menu bar')) : ''}
    ${window.nativeNet && DISCORD_ID ? line3('Discord status', 'Shows the song you’re playing on your Discord profile, while Discord is open.', flick('discord', SET.discord, 'Discord status')) : ''}
    ${line3('Listening journal', 'Your tide and play counts stay on this computer. Alun never sends them anywhere.', '<button class="quiet" data-act="cleartide" data-k="cleartide">Clear</button>')}
    ${line3('Shortcuts', window.nativeNet ? 'Change any of them, and choose which ones work from other apps.' : 'Change any of them.', '<button class="quiet" data-act="keys" data-k="set-keys">Change</button>')}
    ${window.updater ? line3('Updates', 'Alun looks for new versions by itself.', '<button class="quiet" data-act="setcheck" data-k="setcheck">Check now</button>') : ''}
    ${line3(S.live ? `Logged in as ${esc(S.me)}` : 'Spotify', '', S.live ? '<button class="quiet" data-act="leave" data-k="set-leave">Log out</button>' : '<button class="quiet" data-act="login" data-k="set-login">Log in</button>')}</ul></section>`;
};
Object.assign(ACT, {
  settings: () => { if ($('#connect').open) $('#connect').close(); if (view().v === 'settings' && !S.stage) return; const to = () => { S.stage = false; view().v === 'settings' ? paintAll() : go({ v: 'settings' }); }; S.stage ? glide(to) : to(); },
  look: v => { if (v === S.mode) return; S.mode = v; store.set('mode', v); render(); alunAfter(); },
  myprofile: () => { $('#connect').close(); window.open(`https://open.spotify.com/user/${encodeURIComponent(ME.id)}`, '_blank', 'noopener'); },
  font: async id => {
    if (!FONTS[id] || id === (store.get('font') || FONT)) return; store.set('font', id); await fontReady(id); if (store.get('font') !== id) return; const all = ['.top', '.side', '.view', '.panel', '.cur', '.ctl', '.ext2'].map($).filter(Boolean);
    const out = still() ? [] : all.map(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-in', fill: 'forwards' })); await Promise.all(out.map(a => a.finished)).catch(() => {});
    if (store.get('font') === id) { wear(id); sizes.clear(); render(); fit(); underline(); gauge(); syncLyrics(true); } out.forEach((a, i) => { a.cancel(); move(all[i], [{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); });
  },
  lyricsize: v => { S.lsize = +v; store.set('lsize', S.lsize); $('.lyrics').style.setProperty('--ls', S.lsize); gauge(); syncLyrics(true); render(); },
  discord: () => { SET.discord = !SET.discord; saveSet(); render(); window.shared0?.(); },
  bar: () => { SET.bar = !SET.bar; saveSet(); render(); },
  read: () => { SET.read = !SET.read; saveSet(); if (L.read) build(); render(); },
  still: () => { SET.still = !calm.matches; saveSet(); stillness(); render(); },
  ground: v => { if (v === SET.ground || v !== 'sea' && v !== 'silk' && !GROUNDS[v]?.make) return; SET.ground = v; saveSet(); silk.dress(); render(); if (v === 'sea') { sky = null; level(); if (S.stage) shimmer(); print(); } },
  explicit: () => { SET.explicit = !SET.explicit; saveSet(); if (!SET.explicit) thin(playable); render(); if (S.playing && barred(S.now)) ACT.next(); },
  keepon: () => { SET.more = !SET.more; saveSet(); if (!SET.more) S.radio = null; render(); if (SET.more) topUp(); },
  startup: async () => { try { startsUp = await invoke('startup', { on: !startsUp }); } catch { toast('Couldn’t change that setting'); } render(); },
  cleartide: () => sure('Clear your listening journal?', 'Your tide and play counts go back to zero. Your Spotify account doesn’t change.', 'Clear', () => { TIDE.log = { days: {}, songs: {} }; localStorage.removeItem('alun-' + byMe('tide')); invoke?.('journal_clear', { who: byMe('tide') }).catch(() => {}); render(); toast('Journal cleared'); }),
  setcheck: async () => { toast('Checking…'); await ACT.checkup(); const w = $('.ver span').textContent; if (!/available/.test(w)) toast(w); },
  sleepin: m => { S.sleep = m === 'song' ? 'song' : Date.now() + m * 6e4; render(); toast(m === 'song' ? 'Music stops after this song' : `Music stops in ${m} minutes`); },
});
if (window.__TAURI__) window.__TAURI__.core.invoke('startup', { on: null }).then(v => { startsUp = v; if (view().v === 'settings') render(); }).catch(() => {});

const ORDERS = [['sleepin:15', 'Sleep in 15 minutes'], ['sleepin:30', 'Sleep in 30 minutes'], ['sleepin:60', 'Sleep in 1 hour'], ['sleepin:song', 'Sleep after this song'], ['seaoff', 'Sea sounds on or off'], ['moment', 'Save this moment'], ['loop', 'Loop a part of this song'], ['next', 'Next song'], ['prev', 'Previous song'], ['toggle', 'Pause or play'], ['shuffle', 'Shuffle on or off'], ['look:day', 'Day colors'], ['look:night', 'Night colors'], ['look:auto', 'Colors follow the cover'], ['rest', 'Rest view'], ['read', 'Reading under lyrics on or off'], ['playlist:mix-low', 'Play something forgotten'], ['playlist:mix-lost', 'Play Washed ashore'], ['month', 'Your month in Alun'], ['crate', 'Record crate'], ['go:blend', 'Blend with a friend'], ['eq', 'Alun EQ'], ['newcollab', 'New collaborative playlist']];
const orders = key => key.length < 3 ? [] : ORDERS.filter(([a, n]) => n.toLowerCase().split(' ').some((_, i, w) => w.slice(i).join(' ').startsWith(key)) && (!a.startsWith('playlist:') || LISTS[a.slice(9)])).slice(0, 2).map(([a, n]) => [a, idle() ? 'dawn' : TRACKS[S.now].cover, n, 'Command']);
Promise.all(Object.values(FONTS).map(([head, , weight]) => document.fonts.load(`${weight} 20px "${head}"`))).then(() => setTimeout(warmFonts, 6000)).catch(() => {});
function proofs(face) { const el = document.createElement('div'); el.className = 'fonts proofs'; el.inert = true; if (face) { el.innerHTML = specimen(face); document.body.append(el); } return el; }
if (FONTS.newyork) { const first = proofs(['newyork', FONTS.newyork]); setTimeout(() => first.remove(), 1500); }
async function warmFonts() {
  const press = proofs();
  for (const face of Object.entries(FONTS)) {
    while (document.hidden || waves.length || S.stage) await new Promise(r => setTimeout(r, 1000));
    if (view().v === 'settings') break; press.innerHTML = specimen(face); if (!press.isConnected) document.body.append(press); await new Promise(r => setTimeout(r, 70));
  }
  press.remove();
}
