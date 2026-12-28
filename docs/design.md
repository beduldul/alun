# Design

Alun is a full music app for a Spotify library: library, home, search, queue, lyrics and player in one window. The launcher and mini player are extras. It has to stay light, run at 120 fps, and look like nothing else.

## Look

- The current song sets the colors. Alun finds the main colors of the cover and blends them into the sky and the sea. A gray cover gives a gray sea. By day the sea carries a sun, by night a moon.
- Behind the lyrics, the cover is engraved in waves, across the sky and the sea. Lines get thicker where the cover stands out from its background.
- In the full view the title sits right under the cover. The sun or moon leaves a path of light on the water, and slow swells move below the surface.
- Lyric lines move on springs that keep their speed when the next line comes early. Words follow the song's own word timing when there is one.
- Lyrics without timing get an estimate from the length of the song and its lines. Clicking a line corrects it.
- On a song change the content never disappears. New colors rise behind it as a wave, and each piece of text changes color as the wave passes. Going back to the previous song sends the wave down from the top instead.
- The moon and sun light the water below them. The path of light is drawn once from the shape of small waves, then two different layers of it slide against each other so it glitters without being redrawn.
- Covers are shown whole, without crops, blur or text on top.
- All text is short, plain English.
- Animations run on the GPU, pause when the window is hidden, and respect Reduce Motion.

## Structure

| Part | Job |
|---|---|
| `ui/` | The interface in plain HTML, CSS and JavaScript. The same files run in the app and in a browser |
| `app/src/auth.rs`, `api.rs`, `store.rs` | Login with PKCE, requests to Spotify, and the saved session |
| `app/src/player.rs` | Installs and controls Spotify Soloist, the optional lossless player |
| `app/src/shell.rs` | Launcher, mini player, tray, media keys and the global shortcut |
| `ui/welcome.js` | The first-run login, shown until someone has logged in once |
| `app/src/parcel.rs`, `pair.rs` | Blend: packs a name, a photo and 50 songs into a link, opens `alun://` links, and mixes two people's songs |
| `app/src/wide.rs` | Full screen on Windows, checked against what is really on the screen |
| `docs/blend.html` | The page a Blend link opens. It reads the link in the browser and hands it to Alun |
| `docs/index.html` | The website at beduldul.github.io/alun, with the film and the guide |
| `docs/silk.js` | The live silk on the website. It draws in WebGL, matches the display up to 120 fps and lowers its own detail when a computer is busy |
| `docs/grounds.js` | The six other backgrounds on the website |
| `docs/rooms.m4a` | The song of the film as it sounds in no room, a small room, a hall and an arena |
| `app/src/smooth.rs` | Lifts WebKit's 60 fps limit on macOS |

The refresh token stays in Rust and is saved in Keychain or Credential Manager. No client secret is used. The interface can only ask for paths inside Spotify's Web API.

## Sound

Every path uses a player made by Spotify. Alun picks one from the account type.

| Path | For | Notes |
|---|---|---|
| Web Playback SDK | Premium | Gets an access token that lasts up to an hour |
| Spotify Embed | Free | Always visible, and ads are never skipped. Alun keeps the queue, shuffle and repeat. Hearing full songs takes a second login on Spotify's page |
| Spotify Soloist | Lossless with Premium, and a backup | Optional. Alun switches to it only after it has played in Very high or Lossless once, because Spotify starts it lower. Needs a key for each person and an update every 90 days. The key goes through stdin and is never logged |

## When something goes wrong

| Case | What happens |
|---|---|
| Offline | The library stays on screen and Alun tries again by itself |
| Session ended | Alun asks for a new login and keeps the settings |
| Too many requests | Alun waits as long as Spotify asks, up to five seconds |
| Soloist stops | It restarts, with growing pauses up to 30 seconds |

## Limits

- Spotify lets the owner and five added people use a personal app. Everyone else logs in with their own Client ID, which needs Premium.
- Search returns 10 results per request.
- Made For You, Top Mixes, Jam and new releases aren't available to new apps.
