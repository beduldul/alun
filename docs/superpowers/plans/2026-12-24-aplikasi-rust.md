# Aplikasi Alun (Rust) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplikasi desktop Alun untuk macOS dan Windows dengan tampilan dan animasi yang sama persis dengan mockup, dan suara yang keluar di aplikasi sendiri.

**Architecture:** Satu tampilan web (`ui/`) dipakai di browser (untuk uji) dan di Tauri. Semua yang rahasia atau berat ada di Rust: login, token, permintaan ke Spotify, dan pengelolaan pemutar. Suara diputar Spotify Soloist yang dijalankan sebagai proses anak bernama "Alun" dan dikendalikan lewat WebSocket lokal.

**Tech Stack:** Tauri 2.13, tokio, reqwest (rustls), tokio-tungstenite, keyring 3, souvlaki, objc2. Tampilan tetap HTML/CSS/JS tanpa framework.

**Spec:** `docs/superpowers/specs/2026-12-24-launcher-musik-design.md`

## Global Constraints

- macOS 13+ Apple Silicon dan Windows 10/11 x86_64.
- Tampilan dan animasi tidak dikurangi. Target 120 fps di layar 120 Hz.
- Target: memori di bawah 300 MB, CPU di bawah 5% saat memutar dengan jendela terlihat, di bawah 1% saat tersembunyi.
- Teks aplikasi berbahasa Inggris, singkat. Komentar dan commit berbahasa Indonesia, tanpa baris co-author.
- Client Secret tidak pernah dipakai. API key Soloist tidak pernah masuk repo, log, argumen proses, atau tampilan setelah disimpan.
- Token hanya ada di Rust. Refresh token disimpan di Keychain (macOS) atau Credential Manager (Windows).
- Soloist tidak ikut dibagikan. Pengguna menekan tombol, lalu Alun mengunduhnya dari `https://soloist-builds.spotifycdn.com/`.
- Redirect URI: `http://127.0.0.1:4173/callback`.
- WebSocket Soloist hanya di `127.0.0.1` dengan port acak.

## Review Focus

1. Port 4173 sedang dipakai saat login: pesan yang jelas, bukan menunggu selamanya. (Task 2)
2. Token habis saat beberapa permintaan jalan bersamaan: hanya satu perpanjangan, semua permintaan berhasil. (Task 2)
3. Build Soloist kedaluwarsa (kode keluar 10) atau mati mendadak: Alun menawarkan pembaruan atau menyalakannya lagi, tidak berputar tanpa henti. (Task 3)
4. Laptop tidur atau internet putus: aplikasi tetap terbuka dan pulih sendiri. (Task 2, 3)
5. Login dibatalkan atau jendela browser ditutup: tombol login bisa ditekan lagi. (Task 2)

## Susunan file

| File | Tugas |
|---|---|
| `ui/` | Tampilan (pindahan `docs/mockups/`) |
| `ui/native.js` | Penghubung tampilan ke Rust, hanya aktif di Tauri |
| `ui/float.html`, `ui/float.js` | Isi launcher dan mini player melayang |
| `app/src/lib.rs` | Perakitan aplikasi dan daftar perintah |
| `app/src/auth.rs` | PKCE, menunggu callback, tukar dan perpanjang token |
| `app/src/store.rs` | Simpan sesi di Keychain atau Credential Manager |
| `app/src/api.rs` | Permintaan ke Spotify |
| `app/src/player.rs` | Pasang, nyalakan, awasi, dan kendalikan Soloist |
| `app/src/shell.rs` | Menu bar, pintasan global, launcher, mini player, tombol media |
| `app/src/smooth.rs` | Membuka batas 60 fps WebKit di macOS |
| `.github/workflows/build.yml` | Uji dan bungkus untuk macOS dan Windows |

### Task 1: Jendela aplikasi

**Files:** Create `app/Cargo.toml`, `app/build.rs`, `app/tauri.conf.json`, `app/capabilities/main.json`, `app/src/{main,lib,smooth}.rs`, `app/icons/`. Move `docs/mockups` ke `ui`.

**Interfaces:** Produces `alun_lib::run()`, `smooth::unlock(&tauri::WebviewWindow)`.

- [ ] Pindahkan tampilan ke `ui/`, sesuaikan `.gitignore` dan `.claude/launch.json`
- [ ] Jendela 1280x820, minimum 760x560, latar `#1b2430`, judul menyatu dengan aplikasi. macOS memakai tombol asli, Windows memakai tombol sendiri di kanan atas
- [ ] `smooth::unlock` mematikan fitur WebKit `PreferPageRenderingUpdatesNear60FPSEnabled`
- [ ] Verifikasi: aplikasi terbuka, fps diam 120 di layar 120 Hz, tidak ada galat di konsol
- [ ] Commit

### Task 2: Login dan koneksi Spotify di Rust

**Files:** Create `app/src/{auth,store,api}.rs`, `ui/native.js`. Modify `ui/spotify.js`.

**Interfaces:**
- `auth::Pkce::new() -> Pkce { verifier, challenge, state }`, `auth::authorize_url(&str, &Pkce) -> String`, `auth::wait_code(port: u16, state: &str, limit: Duration) -> Result<String, String>`
- `api::Spotify::request(&self, method: &str, path: &str, body: Option<Value>) -> Result<Reply, String>` dengan `Reply { status: u16, body: Value }`
- `store::Store` dengan `load`, `save`, `clear` untuk `Saved { refresh, client_id, scope }`
- Perintah Tauri: `session`, `login`, `logout`, `spotify`
- Di tampilan: objek `net` dengan `session()`, `login(id)`, `request(method, path, body)`, `leave()`

- [ ] Uji `challenge_cocok_dengan_rfc7636`: verifier contoh RFC menghasilkan `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`
- [ ] Uji `callback_state_salah_ditolak`, `callback_dibatalkan`, `port_dipakai_memberi_pesan`, `callback_waktu_habis`
- [ ] Uji `perpanjang_sekali_untuk_banyak_permintaan`: 8 permintaan bersamaan dengan token habis, server tiruan menerima tepat 1 perpanjangan
- [ ] Uji `ulang_sekali_saat_401`, `tunggu_saat_429`, `refresh_ditolak_menghapus_sesi`, `putus_internet_tidak_menghapus_sesi`
- [ ] Uji `hanya_jalur_spotify`: jalur yang tidak diawali `/` atau berisi `//`, `..`, `@` ditolak
- [ ] Implementasi sampai semua uji lolos
- [ ] Verifikasi: aplikasi memuat koleksi dari server Spotify tiruan
- [ ] Commit

### Task 3: Suara di Alun

**Files:** Create `app/src/player.rs`. Modify `ui/index.html`, `ui/native.js`, `ui/spotify.js`.

**Interfaces:**
- Perintah Tauri: `player_status -> Status { installed, keyed, running, logged_in, active, expired, days_left }`, `player_install`, `player_key(key)`, `player_send(command, args)`
- Kejadian: `player` berisi pesan JSON dari Soloist, `player-status` berisi `Status`

- [ ] Uji `kunci_lewat_stdin`: Soloist tiruan mencatat stdin dan argumennya, kunci hanya ada di stdin
- [ ] Uji `kunci_tidak_sah_ditolak`: kosong, berspasi, atau lebih dari 4096 karakter
- [ ] Uji `kode_10_dianggap_kedaluwarsa` dan tidak dinyalakan ulang
- [ ] Uji `mati_mendadak_dinyalakan_lagi`: jeda 1, 2, 4 detik sampai 30 detik
- [ ] Uji `ulang_dan_perintah`: `repeat` `track`, `context`, `off` menjadi dua perintah sesuai urutan di dokumen Soloist
- [ ] Jendela "Play sound in Alun" tiga langkah: unduh pemutar, tempel API key, pilih "Alun" sekali di aplikasi Spotify
- [ ] Kalau perangkat aktif adalah Alun, putar, jeda, lompat, geser, volume, acak, dan ulang dikirim lewat WebSocket. Selain itu lewat Web API
- [ ] Tanpa perangkat aktif, lagu diputar di "Alun"
- [ ] Verifikasi dengan Soloist tiruan. Uji dengan akun asli dilakukan pemilik
- [ ] Commit

### Task 4: Launcher, menu bar, mini player, tombol media

**Files:** Create `app/src/shell.rs`, `ui/float.html`, `ui/float.js`. Modify `ui/native.js`.

**Interfaces:** Kejadian `float-state` (utama ke melayang: lagu, warna, hasil cari), `float-do` (melayang ke utama: aksi)

- [ ] `⌥Space` (Windows: `Alt+Shift+Space`, karena `Alt+Space` milik sistem) membuka dan menutup launcher di atas aplikasi lain
- [ ] Mini player selalu di atas, bisa digeser, sudutnya diingat
- [ ] Menu bar: judul lagu, putar atau jeda, berikutnya, sebelumnya, buka Alun, keluar
- [ ] Tombol media keyboard dan Control Center atau panel media Windows
- [ ] Menutup jendela utama menyembunyikannya, musik tetap jalan. Hanya satu Alun yang berjalan
- [ ] Verifikasi: potret launcher dan mini player
- [ ] Commit

### Task 5: Ukur, bungkus, Windows

**Files:** Create `.github/workflows/build.yml`, `README.md`.

- [ ] Ukur fps dan CPU aplikasi rilis dengan skrip yang sama seperti mockup, catat di dokumen desain
- [ ] Bungkus `.app` dan `.dmg` di Mac ini
- [ ] GitHub Actions: uji Rust di macOS dan Windows, hasilkan installer Windows (NSIS)
- [ ] README: cara memasang, menambah teman di dashboard, dan membuat API key Soloist
- [ ] Commit dan push
