# Alun

A light, good-looking music app for your Spotify library. Built with Rust, for Windows and macOS.

The colors, the sea and the sun or moon follow the song that's playing. If you'd rather have something other than sea, there's silk, liquid metal, a turning record, strings, ribbons, cut paper and thick paint, and each one brings the cover back behind the lyrics in its own way. There are synced lyrics that light up word by word, a quick launcher and a mini player, and the whole app is about 6 MB.

[![Watch the Alun film](docs/img/film-play.webp)](https://beduldul.github.io/alun/#film)

[Watch the film](https://beduldul.github.io/alun/#film). It lasts 80 seconds and has sound.

![Alun playing a song](docs/img/home.webp)

## Download

Get the latest version from [Releases](https://github.com/beduldul/alun/releases/latest).

- **Windows 10 and 11:** open the `.exe`. If Windows warns you, choose **More info**, then **Run anyway**.
- **macOS 13 or later, Apple silicon:** open the `.dmg` and drag Alun to Applications. The first time, go to **System Settings > Privacy & Security** and choose **Open Anyway**.

You see those warnings because the app isn't signed yet.

## Updates

Alun checks this page for a new version when it opens and every three hours. When there is one, **Update** appears at the top right. Choose **Update now** and Alun installs it, opens again and keeps your login. You can also check yourself from the account window.

## Log in

You sign in on Spotify's own page.

The first time, Alun walks you through it. Spotify asks everyone to bring their own free Client ID, which takes about two minutes and needs Spotify Premium. **[The guide](https://beduldul.github.io/alun/)** has a picture for every step, and the short version is:

1. Open the [Spotify dashboard](https://developer.spotify.com/dashboard) and create an app. Any name works.
2. Add `http://127.0.0.1:4173/callback` as the redirect URI, tick **Web API** and **Web Playback SDK**, then save.
3. In Alun, choose **I have a Client ID** and paste it. Never paste the secret.

With a free account, ask someone who has done this to [add your email](https://beduldul.github.io/alun/#friends) under **User Management** in their dashboard, then use their Client ID.

[![A step from the guide](docs/img/dashboard.webp)](https://beduldul.github.io/alun/)

| Account | What you get |
|---|---|
| Premium | Full songs in Alun in the best quality of its built-in player, plus control of your other devices |
| Premium with lossless | The same through [Soloist](https://developer.spotify.com/documentation/soloist), Spotify's own player. Optional: open the device list in Alun and choose **Get lossless sound**. Spotify asks each person for their own key, and the plan has to include lossless. In some countries that's only Premium Platinum |
| Free | Your library, search, lyrics and the launcher. Songs play in Alun through Spotify's own player, with Spotify's ads. Spotify decides whether you hear the full song or a preview |

## Songs like this one

Play a single song and Alun fills the queue with songs like it. It looks them up in Deezer's open catalog, so the title and artist of that song go to Deezer. Lyrics come from [LRCLIB](https://lrclib.net) the same way. Nothing about you or your account is sent. Turn off **Keep playing** in Settings to stop the similar songs.

## Share a song

![The five share card designs](docs/img/share.webp)

Open the lyrics and press **Share**, or right-click any song, album or playlist. Pick one of five designs, a shape for stories or posts, and the lines you want. Choose **Video** and the same card moves for a few seconds: the silk flows and each line lights up when it's sung. It has no sound, so you add the song in the app you post it to. Then save or copy the picture, or send it to Instagram, WhatsApp, X, Telegram, Threads or Facebook. Alun opens the site in your browser with the song's link filled in where the site allows it. You add the picture there, because none of these sites let another app attach it for you.

## Listen together

**Blend** in the sidebar makes one playlist from your music and a friend's, says how well the two match, and brings a new pick from both of you every day. You both need Alun 0.7.9 or newer. Copy your invite link and send it. Your friend opens it in Alun and sends one back, and the same playlist is on both Spotify accounts, with both of your photos on it. The link itself holds your name, your profile photo and the 50 songs you play most, so nothing goes through a server. Spotify doesn't show its own Blends to other apps, but you can add one with its link and Alun can pin and play it.

**Collaborative playlists** work too. Make one with **+** in the library or turn one of your own into one, and Alun shows who added each song. The invitation itself goes through the Spotify app.

## Your month

Alun keeps a listening journal on your computer and turns every month into a short look back: how long you listened, the songs that stayed, the artist you came back to and the hour you listen the most. Open it from **Your top**. The last page makes a card to share, or a playlist. Nothing in the journal leaves your computer, and Settings can clear it.

## Record crate

Press **Flip through them** next to Saved albums on Home. Your albums stand one behind the other like in a record shop. Scroll, drag or use the arrow keys to flip through them, and click the front one to pull it out and play it.

## Lyrics anywhere

**Desktop lyrics** in Settings puts the line being sung over your other apps. Drag it where you like, or lock it so clicks go through it. Japanese and Korean lyrics show how they sound in Latin letters, and that can be turned off too.

## Alun EQ

Every song plays through Alun's own equalizer: deeper bass, clearer voices and more room, without getting louder than the original. Open it from the player bar, pick one of eight sounds or drag the curve, and Alun remembers it. **Settings > Sound > Standard** brings back exactly what Spotify sends.

**Around you** places the band in a room, a hall or an arena. Alun works it out from any stereo song, so it isn't Dolby Atmos and doesn't need a special version of the song. It's best on headphones.

On a Mac it needs macOS 14.2 or later. macOS asks once whether Alun may record system audio, because that is how an app gets to shape its own sound. Alun only hears itself and never saves or sends any audio. On Windows it works right away, except with lossless through Soloist, which plays unchanged.

## Make it yours

Settings has eight moving backgrounds, Sea, Silk, Mercury, Grooves, Strings, Ribbons, Paper and Paint. All of them take their colors from the cover, change with every song in their own way, and dress up share cards, the mini player and quick search to match.

![Six of the backgrounds behind the lyrics](docs/img/backgrounds.webp)

There are also 23 fonts (26 on a Mac, with Apple's San Francisco, SF Rounded and New York), day and night, and the size of the lyrics. The font you pick is used everywhere, from song titles and lyrics to share cards.

Right-click a song and choose **Pin song** to keep it in the library and on Home. Wrapped and Your Top Songs playlists stay at the top of the library. Spotify doesn't tell other apps what else you've pinned, so for anything more press **+** in the library, choose **Pin from a Spotify link** and paste the link.

## Shortcuts

| | macOS | Windows |
|---|---|---|
| Quick search from any app | `⌥ Space` | `Alt Shift Space` |
| Quick search in Alun | `⌘ K` | `Ctrl K` |
| Play or pause | `Space` | `Space` |
| Full screen | `F11` | `F11` |

**Settings > Shortcuts** lists them all. Change any of them, and choose which ones work from other apps.

On Windows, closing the window quits Alun and stops the music. On macOS it keeps playing in the menu bar, and `⌘ Q` quits. To keep listening while you do something else, minimize the window or open the mini player.

## Build it yourself

You need Rust, Node and a Client ID from the [Spotify dashboard](https://developer.spotify.com/dashboard), with `http://127.0.0.1:4173/callback` as the redirect URI. Put the ID in `ui/local.js`:

```js
window.CLIENT_ID = 'your client id';
```

Then:

```bash
npm install
npx tauri dev
```

Run the tests with `cargo test` in `app/`, and make an installer with `npx tauri build`.

## Publish a version

1. Raise the version in `app/tauri.conf.json` and `app/Cargo.toml`.
2. Add a section for it to `CHANGELOG.md`. Those lines are what people see in the update card.
3. Push to `main`. GitHub builds both apps, runs the tests and publishes the release.

Updates are signed. The private key is the `TAURI_SIGNING_PRIVATE_KEY` secret of this repository.

## License

The code is under the [MIT License](LICENSE). The fonts have their own license, the [SIL Open Font License](ui/fonts/licenses).

Alun is a personal, non-commercial project. It isn't made or endorsed by Spotify.
