const HELLO = { on: false, at: 0, note: '' };
const FILL = { name: 'My Alun', about: 'My music player', get uri() { return REDIRECT; } };
const hcopy = k => `<button class="hcopy" data-act="hcopy:${k}" aria-label="Copy ${esc(FILL[k])}"><code>${esc(FILL[k])}</code><span>Copy</span></button>`;
const HSTEPS = [
  () => `<h1>Welcome to Alun</h1><p>Your Spotify library, on ${{ sea: 'a sea', silk: 'silk', mercury: 'liquid metal', grooves: 'a record', strings: 'strings', ribbons: 'ribbons', paper: 'cut paper', paint: 'thick paint' }[SET.ground] || 'a sea'} that takes its colors from every song.</p>
    <p>To log in, Spotify asks you to bring your own free Client ID. You make it once, in about two minutes, and it needs Spotify Premium.</p>
    <div class="hacts"><button class="main-play" data-act="hello:1" data-k="hgo">Set up my login</button><button class="quiet" data-act="hello:4">I have a Client ID</button></div>
    <ul class="hmore">${window.CLIENT_ID ? '<li>The owner of Alun added your email? <button data-act="hbuilt">Log in with Alun’s own ID</button></li>' : ''}<li>On a free plan? <a href="https://beduldul.github.io/alun/#friends">See how a friend can add you</a></li></ul>`,
  () => `<h1>Open the dashboard</h1><p>This is Spotify’s own page. Log in with your usual account and accept the terms if it asks.</p><p>Then choose <b>Create app</b>.</p>
    <div class="hacts"><a class="main-play" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Open the dashboard</a><button class="quiet" data-act="hello:2">Next</button></div>`,
  () => `<h1>Fill in the form</h1><ol><li><b>App name</b>${hcopy('name')}</li><li><b>App description</b>${hcopy('about')}</li><li><b>Redirect URI</b>${hcopy('uri')}</li><li>Tick <b>Web API</b> and <b>Web Playback SDK</b>.</li><li>Read and accept the terms, then choose <b>Save</b>.</li></ol>
    <div class="hacts"><button class="main-play" data-act="hello:3">Next</button></div>`,
  () => `<h1>Copy your Client ID</h1><p>You’ll find it on your new app’s page. It’s 32 letters and numbers.</p><p>Leave the client secret where it is. Alun never asks for it.</p>
    <div class="hacts"><button class="main-play" data-act="hello:4">I copied it</button></div>`,
  () => `<h1>Paste it here</h1><form id="hform"><label for="hid">Client ID</label><input id="hid" value="${esc(WHO.own)}" autocomplete="off" spellcheck="false"><div class="hacts"><button class="main-play">Log in with Spotify</button></div></form>
    <p>Your browser opens Spotify’s page. Choose <b>Agree</b>, then come back. Alun remembers you from then on.</p>`,
];
const HPICS = [null, ['dashboard', 'Spotify’s dashboard with the Create app button circled'], ['form', 'The Create app form, filled in, with the five steps numbered'], ['clientid', 'The app’s page with the Client ID circled'], ['agree', 'Spotify’s permission page with the Agree button circled']];

function hello(at = HELLO.at) {
  const app = $('.app'), box = $('.hello'), was = HELLO.at / 4, dir = at < HELLO.at ? -1 : 1, first = !HELLO.on; HELLO.on = true; HELLO.at = at; box.hidden = false; app.classList.add('greeting'); app.style.setProperty('--at', at);
  const pic = HPICS[at];
  $('.hbody').innerHTML = `<div class="hwords">${HSTEPS[at]()}<p class="hmsg" role="status">${esc(HELLO.note)}</p></div><div class="hpic">${pic ? `<img src="guide/${pic[0]}.webp" alt="${pic[1]}" draggable="false">` : rec('dawn', true)}</div>`;
  $('.hfoot').innerHTML = `${at ? `<button class="quiet" data-act="hello:${at - 1}">Back</button>` : '<span></span>'}<div class="hway" role="img" aria-label="${at ? `Step ${at} of 4` : 'Four steps'}"><i style="--p:${at / 4}"></i></div><span>${at ? `Step ${at} of 4` : 'Four short steps'}</span>`;
  const wet = p => ({ clipPath: `inset(0 ${100 - p * 100}% 0 0)` }); if (!first) move($('.hway i'), [wet(was), wet(at / 4)], { duration: 900 });
  move($('.hwords'), [{ opacity: 0, transform: `translateX(${first ? 0 : dir * 34}px)` }, { opacity: 1, transform: 'none' }], { duration: 480 }); move($('.hpic'), [{ opacity: 0, transform: `translateX(${first ? 0 : dir * 70}px)` }, { opacity: 1, transform: 'none' }], { duration: 620 });
  ($('#hid') || $('.hwords .main-play')).focus({ preventScroll: true, focusVisible: at === 4 });
}
function helloOff() {
  if (!HELLO.on) return; HELLO.on = false; HELLO.note = ''; const box = $('.hello'), app = $('.app');
  const end = () => { if (HELLO.on) return; box.hidden = true; box.querySelector('.hbody').replaceChildren(); app.classList.remove('greeting'); for (const x of ['.top', '.side', '.main', '.player']) move($(x), [{ opacity: 0 }, { opacity: 1 }], { duration: 420 }); };
  const a = move(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
  if (a) a.finished.then(() => { end(); a.cancel(); }, end); else end();
}
const newcomer = () => !S.live && !store.get('been', false);
if (newcomer()) { $('.app').classList.add('greeting'); for (const p of HPICS) if (p) load(`guide/${p[0]}.webp`); }
Object.assign(ACT, {
  hello: n => { HELLO.note = ''; hello(+n); }, bye: helloOff,
  hcopy: k => { const b = document.querySelector(`[data-act="hcopy:${k}"] span`), done = t => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy'; }, 1600); }; navigator.clipboard.writeText(FILL[k]).then(() => done('Copied'), () => done('Select it')); },
  hbuilt: () => enterWith(window.CLIENT_ID, false),
});
document.addEventListener('submit', e => { if (e.target.id !== 'hform') return; e.preventDefault(); enterWith($('#hid').value.trim(), true); });
document.addEventListener('keydown', e => { if (HELLO.on && e.key === 'Escape' && !document.querySelector('dialog[open]')) helloOff(); });
