# Alun: launcher musik untuk macOS

Status: menunggu persetujuan
Tanggal: 24 Desember 2026
Nama "Alun" masih nama kerja dan bisa diganti kapan saja.

## Tujuan

Launcher musik dengan login Spotify, tampilan buatan sendiri yang bagus dan elegan, fitur lengkap, dibuat dengan Rust.

Dugaan kami, belum dikonfirmasi: aplikasi ini untuk dipakai sendiri, dan yang dicari adalah cara memutar musik yang lebih cepat dan lebih indah daripada membuka aplikasi Spotify.

## Yang sudah diputuskan pemilik

- Memakai Rust.
- Login memakai akun Spotify.
- Tampilan harus sangat bagus dan elegan, dibantu skill desain dari GitHub.
- macOS dulu.
- Repo di GitHub, private.

## Batasan

**Dari Spotify**

- Pemilik aplikasi harus punya Premium aktif. Maksimal 5 pengguna. Dokumen ini mengasumsikan akunnya Premium.
- Hanya untuk pemakaian pribadi dan non-komersial.
- Tidak boleh meniru atau menggantikan pengalaman inti Spotify, dan tampilannya harus jelas berbeda.
- Nama tidak boleh diawali "Spot" atau mirip Spotify, jadi "Rustify" tidak dipakai.
- Cover ditampilkan utuh: tidak dipotong, diblur, dianimasikan, atau ditimpa teks dan tombol. Sudutnya 4 px (kecil) atau 8 px (besar). Mengambil warna cover untuk latar diperbolehkan.
- Konten selalu disertai logo Spotify dan tautan ke halaman aslinya.
- Tidak ada lirik dari layanan lain, visualizer yang disinkronkan ke lagu, crossfade buatan sendiri, kontrol suara, atau analisis kebiasaan mendengar.
- Pencarian maksimal 10 hasil per permintaan. Isi playlist milik orang lain tidak tersedia, jadi yang tampil hanya nama, cover, tombol putar, dan tautan.

**Dari macOS**

- Aplikasi Spotify harus terpasang karena suara keluar dari sana.

## Pilihan pendekatan

| Pendekatan | Kelebihan | Kekurangan |
|---|---|---|
| **A. Tauri: inti Rust, tampilan web** (usulan) | Animasi dan tipografi paling leluasa, skill desain GitHub terpakai penuh | Tampilannya bukan Rust |
| B. Rust murni (GPUI atau iced) | Semuanya Rust, sangat ringan | Tampilan halus jauh lebih lama dibuat, skill desain web hampir tidak terpakai |
| C. Tauri dengan librespot | Suara diputar sendiri tanpa aplikasi Spotify | Tidak resmi dan berisiko untuk akun |

Usulan kami A. Pendekatan ini diajukan di percakapan dan disetujui bersama dokumen ini.

## Fitur versi pertama

### Launcher
- Dibuka dan ditutup dengan `⌥ Space` dari aplikasi mana pun, dan pintasannya bisa diganti.
- Melayang di atas aplikasi yang sedang dipakai, termasuk yang layar penuh. `Esc` menutupnya dan fokus kembali ke aplikasi semula.
- Saat kosong menampilkan lagu yang sedang diputar, terakhir diputar, playlist, dan antrean.
- Saat mengetik menampilkan lagu, artis, album, dan playlist.
- Keyboard: `↑ ↓` memilih, `↵` memutar, `⌘↵` menambah ke antrean, `⌘L` menyukai, `⌘O` membuka di Spotify.

### Jendela penuh
- Beranda, pencarian, lagu yang disukai, album, artis yang diikuti, playlist, antrean, dan lagu atau artis teratas.
- Membuat playlist, mengubah detailnya, serta menambah, menghapus, dan mengurutkan lagu di playlist sendiri.

### Mini player dan menu bar
- Mini player kecil yang selalu di atas dan bisa digeser.
- Menu bar menampilkan judul lagu dan kontrol dasar.

### Pemutaran
- Putar, jeda, maju, mundur, geser posisi, volume, acak, ulang, dan pindah perangkat.

### Pengaturan
- Pintasan, tema gelap/terang/ikut sistem, buka saat login, dan putuskan akun. Memutuskan akun menghapus token dan semua data lokal.

## Arah tampilan

- Tidak memakai gaya hijau-hitam, tata letak, atau huruf Spotify.
- Latar mengambil warna dari cover dan berubah lembut saat lagu berganti. Kontras teks selalu dijaga.
- Satu huruf berkarakter untuk judul dan satu huruf yang mudah dibaca untuk daftar.
- Gerakan singkat, bisa disela, dan mengikuti setelan Reduce Motion.
- Sebelum menulis kode tampilan, dibuat 2 sampai 3 mockup untuk dipilih pemilik.

Skill yang dipakai: `taste-skill` untuk arah visual, `emilkowalski/skills` untuk gerakan, dan `impeccable` untuk kritik akhir. Isi setiap skill dibaca dulu sebelum dipasang, dan pemasangannya hanya di proyek ini.

## Susunan teknis

- **Inti Rust:** login, token, permintaan ke Spotify, status pemutaran, cache, pintasan, dan jendela.
- **Tampilan:** React dan TypeScript. Tampilan tidak pernah memegang token dan hanya meminta data ke inti Rust.
- **Login:** Authorization Code dengan PKCE di browser bawaan, kembali ke `http://127.0.0.1:<port>/callback`. Tidak ada Client Secret. Token disimpan di Keychain macOS.
- **Client ID:** dibuat pemilik di dashboard Spotify, lalu dimasukkan saat pertama kali membuka aplikasi. Tidak disimpan di repo.
- **API Spotify:** klien kecil buatan sendiri, mengikuti endpoint setelah perubahan Februari 2026.
- **Status pemutaran:** satu sumber di inti Rust untuk semua jendela. Pengecekan lebih sering saat jendela terlihat dan jarang saat tersembunyi.

## Jika ada masalah

| Kondisi | Yang dilihat pengguna |
|---|---|
| Aplikasi Spotify tertutup atau tidak ada perangkat aktif | Tombol "Buka Spotify", lalu lagu diputar setelah siap |
| Akun bukan Premium | Penjelasan singkat bahwa kontrol pemutaran butuh Premium |
| Login kedaluwarsa atau dicabut | Permintaan masuk lagi, tanpa menghapus pengaturan |
| Terlalu banyak permintaan | Menunggu sesuai waktu dari Spotify, data terakhir tetap tampil |
| Tidak ada internet | Data terakhir dengan tanda offline |

## Dianggap berhasil jika

- Launcher muncul dalam 100 ms setelah pintasan ditekan.
- Memutar lagu bisa dilakukan hanya dengan keyboard.
- Setelah login pertama, membuka ulang aplikasi tidak meminta login lagi selama akses belum kedaluwarsa atau dicabut.
- Pemilik puas dengan tampilannya setelah melihat aplikasi yang berjalan, bukan hanya mockup.

## Pengujian

- Inti Rust diuji dengan server Spotify tiruan: login, pembaruan token, batas permintaan, dan setiap kondisi masalah di atas.
- Tampilan diuji untuk navigasi keyboard, mode gelap dan terang, serta Reduce Motion.
- Uji akhir memakai akun Spotify asli. Pemilik yang login sendiri.

## Tidak termasuk versi pertama

Windows, Linux, iPhone, App Store, lirik, equalizer, unduhan offline, dan pemutaran suara langsung.

## Urutan pengerjaan

1. Mockup dan pemilihan arah tampilan.
2. Login dan kontrol pemutaran.
3. Launcher dan pencarian.
4. Jendela penuh dan playlist.
5. Mini player, menu bar, dan pengaturan.
6. Pemolesan dan uji akhir.
