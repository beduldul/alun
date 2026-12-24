# Alun: aplikasi musik untuk macOS dan Windows

Status: disetujui 24 Desember 2026 dengan perubahan cakupan: aplikasi penuh seperti Spotify, bukan hanya launcher atau mini player. Tampilan terpilih: gabungan Tide dan Daylight. Aplikasi Rust sudah jadi, belum diuji dengan akun asli
Tanggal: 24 Desember 2026
Nama "Alun" masih nama kerja dan bisa diganti kapan saja.

## Tujuan

Aplikasi musik lengkap dengan login Spotify, tampilan buatan sendiri yang bagus dan elegan, fitur lengkap, dibuat dengan Rust.

Alasannya: aplikasi Spotify terasa berat. Alun harus sangat ringan, tetapi tetap sangat bagus, kaya animasi, dan kaya interaksi. Dipakai pemilik dan beberapa teman.

## Yang sudah diputuskan pemilik

- Memakai Rust.
- Login memakai akun Spotify.
- Tampilan harus sangat bagus dan elegan, dibantu skill desain dari GitHub.
- macOS dan Windows.
- Teman cukup login Spotify, tanpa memasukkan key apa pun.
- Akun gratis dan Premium sama-sama bisa memutar lagu dari Alun. Iklan akun gratis tetap jalan seperti di Spotify.
- Susunan dan kelengkapannya seperti aplikasi Spotify: koleksi, beranda, pencarian, antrean, dan pemutar dalam satu jendela. Launcher dan mini player hanya pelengkap.
- Ringan adalah alasan utama memakai Rust.
- Lagu diputar di Alun sendiri, tanpa aplikasi Spotify.
- Semua teks aplikasi berbahasa Inggris, singkat, dan wajar.
- Desain dan kata-kata tidak boleh terasa generik atau seperti buatan AI.
- Cover, album, dan lagu diambil dari akun Spotify asli.
- Repo di GitHub, private. Commit dan pull request tanpa baris co-author Claude.

## Batasan

**Dari Spotify**

- Pemilik aplikasi harus punya Premium aktif. Maksimal 5 pengguna. Teman boleh memakai akun gratis.
- Hanya untuk pemakaian pribadi dan non-komersial.
- Tidak boleh meniru atau menggantikan pengalaman inti Spotify, dan tampilannya harus jelas berbeda. Aplikasi penuh lebih dekat ke batas ini daripada launcher, jadi aplikasi ini tetap untuk pemakaian pribadi, tidak disebarkan, dan punya identitas visual sendiri.
- Nama tidak boleh diawali "Spot" atau mirip Spotify, jadi "Rustify" tidak dipakai.
- Cover ditampilkan utuh: tidak dipotong, diblur, dianimasikan, atau ditimpa teks dan tombol. Sudutnya 4 px (kecil) atau 8 px (besar). Mengambil warna cover untuk latar diperbolehkan.
- Konten selalu disertai logo Spotify dan tautan ke halaman aslinya.
- Aturan Spotify melarang lirik dari layanan lain. Pemilik meminta lirik, jadi mockup memakai LRCLIB. Ini risiko untuk akun developer dan perlu diputuskan sebelum aplikasi dibagikan ke orang lain.
- Tidak ada visualizer yang disinkronkan ke lagu, crossfade buatan sendiri, kontrol suara, atau analisis kebiasaan mendengar.
- Pencarian maksimal 10 hasil per permintaan. Sejak Desember 2026 isi playlist milik orang lain bisa dibaca lagi. Playlist yang tetap ditutup Spotify hanya bisa diputar.
- Tidak tersedia untuk aplikasi baru: Top Mixes, Made For You, Jam, dan rilisan baru. Beranda diisi terakhir diputar, playlist, album tersimpan, serta artis dan lagu teratas.

**Dari macOS**

- Apple Silicon dengan macOS 13 atau lebih baru.

## Pergantian lagu

Isi layar tidak pernah hilang. Warna baru naik sebagai ombak di belakang isi, dan tiap tulisan berganti warna saat ombak melewatinya. Cover melebur, judul meluncur, piringan masuk lalu keluar lagi. Gambar ulang yang tidak mendesak menunggu ombak selesai. Diperiksa dengan rekaman per frame di Chrome pada beranda, daftar lagu, lirik, dan tampilan penuh.

## Pilihan pendekatan

| Pendekatan | Kelebihan | Kekurangan |
|---|---|---|
| **A. Tauri: inti Rust, tampilan web** (usulan) | Animasi dan tipografi paling leluasa, skill desain GitHub terpakai penuh | Tampilannya bukan Rust |
| B. Rust murni (GPUI atau iced) | Semuanya Rust, sangat ringan | Tampilan halus jauh lebih lama dibuat, skill desain web hampir tidak terpakai |

Yang dipakai A.

## Pemutaran suara

Semua jalur memakai pemutar resmi Spotify. Alun memilihnya sendiri dari jenis akun.

| Jalur | Untuk | Syarat | Batas |
|---|---|---|---|
| **Web Playback SDK** di jendela Alun | Premium | Cukup login | Bergantung pada perlindungan suara (FairPlay atau Widevine) di sistemnya |
| **Pemutar sematan Spotify** di jendela Alun | Gratis | Cukup login. Lagu penuh butuh login sekali lagi di halaman Spotify dalam Alun | Spotify yang menentukan lagu penuh, cuplikan 30 detik, dan iklan. Tidak ada pengatur volume |
| Spotify Soloist | Cadangan kalau dua jalur di atas tidak jalan | API key per orang dan pemasangan sekali | Diperbarui tiap 90 hari, tidak boleh dibagikan bersama aplikasi |

librespot tidak dipakai. Pemilik sudah menerima risikonya, tetapi jalur resmi ternyata cukup.

- Pemutar sematan selalu terlihat dan tidak ditutupi, dan iklannya tidak dilewati. Selama iklan, tombol lewati dan geser ditahan.
- Untuk akun gratis, antrean, acak, dan ulang diurus Alun. Saat Spotify hanya memberi cuplikan, lirik tidak dijalankan karena waktunya tidak cocok.
- WebSocket Soloist hanya di `127.0.0.1` dengan port acak. API key dikirim lewat stdin dan tidak pernah ditulis di repo, log, atau argumen proses.
- Refresh token hanya ada di Rust. Pemutar resmi menerima token sementara yang berlaku paling lama satu jam.

## Target ringan

Diukur di Mac pemilik pada 24 Desember 2026. Mockup dijalankan di WebKit, mesin yang juga dipakai Tauri, dengan data contoh dan tanpa suara. Angka aplikasi jadinya bisa berbeda.

| | Mockup Alun | Aplikasi Spotify |
|---|---|---|
| Memori | 177 sampai 211 MB | 833 MB |
| CPU saat dijeda | 0,2% (jendela tertutup) | 2,0% (keadaan pemutaran tidak dicatat) |
| CPU saat animasi berjalan | 4,3 sampai 4,8% | tidak diukur |

Target aplikasi jadi, termasuk Soloist:

- Memori di bawah 300 MB.
- CPU di bawah 5% saat memutar dengan jendela terlihat, dan di bawah 1% saat jendela tersembunyi.
- Setiap animasi berulang harus ditangani GPU. Diukur ulang di setiap tahap.


## Fitur versi pertama

### Jendela utama
- Kiri: koleksi. Tengah: beranda, pencarian, playlist, album, atau artis. Kanan: antrean dan terakhir diputar, bisa ditutup. Bawah: pemutar.
- Tombol mundur dan maju seperti di browser.
- Beranda, pencarian, lagu yang disukai, album, artis yang diikuti, playlist, antrean, dan lagu atau artis teratas.
- Membuat playlist, mengubah detailnya, serta menambah, menghapus, dan mengurutkan lagu di playlist sendiri.

### Koleksi dan daftar lagu (sudah ada di mockup)
- Filter koleksi (playlist, album, artis, podcast), cari dan urutkan koleksi, buat, ubah, dan hapus playlist.
- Menyukai lagu, menyimpan album, serta mengikuti artis dan podcast langsung ke akun Spotify. Perubahan tampil dulu dan dibatalkan kalau Spotify menolak. Menghapus lagu bisa diurungkan.
- Di dalam daftar: cari, urutkan, seret untuk mengubah urutan, pilih banyak lagu, tanggal ditambahkan. Daftar panjang dimuat per 50 lagu dan hanya baris yang terlihat yang digambar.
- Halaman artis (lagu populer dan diskografi), halaman album, halaman podcast, dan lagu serta artis teratas untuk tiga rentang waktu.
- Pencarian dengan hasil teratas, tab per jenis, dan riwayat pencarian.
- Menu klik kanan, ulang daftar atau satu lagu, bisukan, dan waktu tidur.

### Yang tidak disediakan Spotify untuk aplikasi seperti ini
- Unduhan offline, aktivitas teman, Jam, DJ, radio, playlist buatan Spotify seperti Made For You, halaman jelajah, rilisan baru, jumlah putar, dan mengubah urutan antrean.

### Launcher
- Dibuka dan ditutup dengan `⌥ Space` dari aplikasi mana pun, dan pintasannya bisa diganti.
- Melayang di atas aplikasi yang sedang dipakai, termasuk yang layar penuh. `Esc` menutupnya dan fokus kembali ke aplikasi semula.
- Saat kosong menampilkan lagu yang sedang diputar, terakhir diputar, playlist, dan antrean.
- Saat mengetik menampilkan lagu, artis, album, dan playlist.
- Keyboard: `↑ ↓` memilih, `↵` memutar, `⌘↵` menambah ke antrean, `⌘L` menyukai, `⌘O` membuka di Spotify.

### Mini player dan menu bar
- Mini player kecil yang selalu di atas dan bisa digeser.
- Menu bar menampilkan judul lagu dan kontrol dasar.

### Pemutaran
- Putar, jeda, maju, mundur, geser posisi, volume, acak, ulang, dan pindah perangkat.

### Pengaturan
- Pintasan, tema gelap/terang/ikut sistem, buka saat login, dan putuskan akun. Memutuskan akun menghapus token dan semua data lokal.

## Arah tampilan

Desain dipilih pemilik pada 24 Desember 2026: **Alun**, gabungan Tide dan Daylight. Mockup ada di `docs/mockups`. Arah lain sudah dihapus dan hanya ada di riwayat git.

- Cover terang memunculkan suasana siang, cover gelap memunculkan malam. Bisa juga dikunci lewat tombol di bilah atas.
- Air naik dan matahari atau bulan melintas sepanjang lagu, dalam satu animasi yang dijalankan GPU.
- Ganti lagu: ombak menutup seluruh layar, lalu tema diganti di bawahnya. Jangan pakai View Transitions untuk ini, karena terekam maju mundur dan berkedip.
- Lirik terisi per kata. LRCLIB hanya memberi waktu per baris, jadi waktu per kata adalah perkiraan.
- Animasi hanya memakai transform dan opacity. Lapisan bergerak yang sangat lebar harus dipotong kecil: di WebKit, satu lapisan lebar menaikkan CPU dari sekitar 5% ke 22%.
- WKWebView membatasi halaman ke 60 fps. Untuk 120 fps, fitur `PreferPageRenderingUpdatesNear60FPSEnabled` harus dimatikan lewat API privat.

Terukur di WebKit, layar 120 Hz, data contoh, tanpa suara: diam 120 fps, lirik 119 fps, ganti lagu 114–116 fps, buka playlist 100 fps, buka lirik 103 fps. CPU proses aplikasi di beranda sekitar 5,4%.

- Tidak memakai gaya hijau-hitam, tata letak, atau huruf Spotify.
- Latar mengambil warna dari cover dan berubah lembut saat lagu berganti. Kontras teks selalu dijaga.
- Satu huruf berkarakter untuk judul dan satu huruf yang mudah dibaca untuk daftar.
- Gerakan singkat, bisa disela, dan mengikuti setelan Reduce Motion.
- Judul lagu mengisi ruang yang ada, dan keterangan seperti "feat." dipisah menjadi baris kecil.
- Piringan hitam keluar dari balik cover saat lagu diputar. Covernya sendiri tidak dianimasikan.
- Animasi hanya untuk memberi tahu apa yang berubah, memakai transform dan opacity, dan berhenti saat jendela tidak terlihat.

Skill yang dipakai sebagai acuan: `taste-skill` untuk arah visual, `emilkowalski/skills` untuk gerakan, dan `impeccable` untuk kritik akhir. `taste-skill` tidak dipasang karena membawa hook yang menjalankan skrip otomatis.

## Susunan teknis

- **Inti Rust:** login, token, permintaan ke Spotify, status pemutaran, cache, pintasan, dan jendela.
- **Tampilan:** HTML, CSS, dan JavaScript tanpa kerangka, supaya ringan. Satu sumber untuk aplikasi dan browser. Data diminta lewat inti Rust.
- **Login:** Authorization Code dengan PKCE di browser bawaan, kembali ke `http://127.0.0.1:<port>/callback`. Tidak ada Client Secret. Token disimpan di Keychain macOS atau Credential Manager Windows.
- **Client ID:** dibuat pemilik di dashboard Spotify, lalu ditanam saat aplikasi dibuat dari `ui/local.js` atau variabel repo. Tidak ditulis di repo.
- **API Spotify:** klien kecil buatan sendiri, mengikuti endpoint setelah perubahan Februari 2026.
- **Status pemutaran:** satu sumber di inti Rust untuk semua jendela. Pengecekan lebih sering saat jendela terlihat dan jarang saat tersembunyi.

## Jika ada masalah

| Kondisi | Yang dilihat pengguna |
|---|---|
| Pemutar Soloist mati atau kedaluwarsa | Dijalankan ulang otomatis, atau tautan unduhan versi baru |
| Akun gratis | Pindah sendiri ke pemutar sematan Spotify |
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

Linux, iPhone, App Store, equalizer, dan unduhan offline.

## Urutan pengerjaan

1. Mockup dan pemilihan arah tampilan.
2. Login dan kontrol pemutaran.
3. Jendela utama: koleksi, beranda, pencarian, dan antrean.
4. Halaman album dan artis, serta kelola playlist.
5. Launcher, mini player, menu bar, dan pengaturan.
6. Pemolesan dan uji akhir.
