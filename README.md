# Alun

A light, good-looking music app for your Spotify library. Built with Rust, for Windows and macOS.

The colors, the sea and the sun or moon follow the song that's playing. There are synced lyrics, a quick launcher and a mini player, and the whole app is about 6 MB.

![Alun before you log in](docs/alun.jpg)

## Download

Get the latest version from [Releases](https://github.com/beduldul/alun/releases/latest).

- **Windows 10 and 11:** open the `.exe`. If Windows warns you, choose **More info**, then **Run anyway**.
- **macOS 13 or later, Apple silicon:** open the `.dmg` and drag Alun to Applications. The first time, go to **System Settings > Privacy & Security** and choose **Open Anyway**.

You see those warnings because the app isn't signed yet.

## Log in

Choose **Log in with Spotify** and sign in on Spotify's own page. That's all the setup there is.

Spotify limits this app to five people, and each one has to be added first. If your login is refused, ask the owner to add the email of your Spotify account.

| Account | What you get |
|---|---|
| Premium | Full songs in Alun, plus control of your other devices |
| Premium with lossless | The same through [Soloist](https://developer.spotify.com/documentation/soloist), Spotify's own player. Optional: open the device list in Alun and choose **Get lossless sound**. Spotify asks each person for their own key |
| Free | Your library, search, lyrics and the launcher. Songs play in Alun through Spotify's own player, with Spotify's ads. Spotify decides whether you hear the full song or a preview |

## Shortcuts

| | macOS | Windows |
|---|---|---|
| Quick search from any app | `⌥ Space` | `Alt Shift Space` |
| Quick search in Alun | `⌘ K` | `Ctrl K` |
| Play or pause | `Space` | `Space` |

Closing the window keeps the music playing. To quit, use the menu bar or tray icon.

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

Alun is a personal, non-commercial project. It isn't made or endorsed by Spotify.
