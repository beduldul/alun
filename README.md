# Alun

A light, good-looking music app for your Spotify library. Built with Rust, for Windows and macOS.

The colors, the sea and the sun or moon follow the song that's playing. There are synced lyrics, a quick launcher and a mini player, and the whole app is about 6 MB.

![Alun before you log in](docs/alun.jpg)

## Download

Get the latest version from [Releases](https://github.com/beduldul/alun/releases/latest).

- **Windows 10 and 11:** open the `.exe`. If Windows warns you, choose **More info**, then **Run anyway**.
- **macOS 13 or later, Apple silicon:** open the `.dmg` and drag Alun to Applications. The first time, go to **System Settings > Privacy & Security** and choose **Open Anyway**.

You see those warnings because the app isn't signed yet.

## Updates

Alun checks this page for a new version when it opens and every three hours. When there is one, **Update** appears at the top right. Choose **Update now** and Alun installs it, opens again and keeps your login. You can also check yourself from the account window.

## Log in

Choose **Log in with Spotify** and sign in on Spotify's own page.

Spotify only lets the owner of an app and five people they add use its login. That's a rule for every personal app, not just Alun. If your account is refused, use your own Client ID. It's free, takes about two minutes and needs Spotify Premium:

1. Open the [Spotify dashboard](https://developer.spotify.com/dashboard) and create an app. Any name works.
2. Add `http://127.0.0.1:4173/callback` as the redirect URI, tick **Web API** and **Web Playback SDK**, then save.
3. In Alun, choose **Can't get in? Use your own Client ID** in the login window and paste the Client ID. Never paste the secret.

With a free account, ask someone who has done this to add your email under **User Management** in their dashboard, then use their Client ID.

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
| Full screen | `F11` | `F11` |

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

## Publish a version

1. Raise the version in `app/tauri.conf.json` and `app/Cargo.toml`.
2. Add a section for it to `CHANGELOG.md`. Those lines are what people see in the update card.
3. Push to `main`. GitHub builds both apps, runs the tests and publishes the release.

Updates are signed. The private key is the `TAURI_SIGNING_PRIVATE_KEY` secret of this repository.

## License

The code is under the [MIT License](LICENSE). The Mona Sans font has its own license, the [SIL Open Font License](ui/fonts/OFL.txt).

Alun is a personal, non-commercial project. It isn't made or endorsed by Spotify.
