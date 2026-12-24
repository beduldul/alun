# Alun

Aplikasi musik ringan untuk koleksi Spotify, dibuat dengan Rust (Tauri). Jalan di macOS dan Windows.

## Memakai

1. Buka Alun, klik **Connect Spotify**, lalu **Log in with Spotify**.
2. Putar lagunya. Tidak ada key atau pengaturan lain.

| Akun | Yang didapat |
|---|---|
| Premium | Suara penuh di Alun, kendali perangkat lain, antrean, volume, acak, ulang |
| Gratis | Koleksi, pencarian, lirik, launcher. Lagu diputar pemutar resmi Spotify di dalam Alun. Lagu penuh atau cuplikan ditentukan Spotify, dan iklannya tetap jalan |

`⌥Space` (Windows: `Alt+Shift+Space`) membuka launcher dari aplikasi mana pun. Menutup jendela tidak menghentikan musik; keluar lewat menu bar.

## Menambah teman

Aplikasi Spotify mode pengembangan dibatasi 5 orang. Tambahkan nama dan email akun Spotify mereka di [dashboard](https://developer.spotify.com/dashboard), bagian User Management. Tanpa itu loginnya ditolak Spotify.

Pemasangnya ada di tab **Actions**, pada build terakhir: `Alun-Windows` atau `Alun-macOS`. Aplikasi belum ditandatangani:

- Windows: pilih **More info**, lalu **Run anyway**.
- macOS: buka **System Settings > Privacy & Security**, lalu **Open Anyway**.

## Mengembangkan

Perlu Rust, Node, dan `ui/local.js` berisi `window.CLIENT_ID = '…';` (tidak ikut ke git). Redirect URI di dashboard: `http://127.0.0.1:4173/callback`. Di GitHub, Client ID diambil dari variabel repo `SPOTIFY_CLIENT_ID`.

```bash
npm install
npx tauri dev                 # menjalankan
cd app && cargo test          # menguji
npx tauri build               # membuat pemasang
```

`ui/` adalah tampilannya, `app/src/` bagian Rust-nya: login dan token (`auth`, `api`, `store`), Soloist sebagai cadangan suara (`player`), launcher dan menu bar (`shell`), 120 fps (`smooth`).
