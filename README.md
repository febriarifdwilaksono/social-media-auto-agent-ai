# Social Media Auto Agent Ai

Mesin konten sosmed multi-agen yang jalan di laptop sendiri (local-first). Bisa menangani banyak proyek, banyak akun, dan tiap tahap bisa diatur Full AI, AI + cek kamu, atau Manual.

## Install (pembeli)
Sistem: Windows 10/11 64-bit, RAM minimal 8 GB (disarankan 16 GB), ruang kosong ±10 GB (model subtitle ±1–3 GB + hasil video), internet untuk upload & AI cloud.

### Wajib dipasang
| Aplikasi | Untuk apa | Cara pasang (Command Prompt / PowerShell) |
|---|---|---|
| **Node.js 22.5+** (LTS) | Menjalankan aplikasi & database bawaan | `winget install OpenJS.NodeJS.LTS` atau https://nodejs.org |
| **Git** | Install via clone & update otomatis | `winget install Git.Git` atau https://git-scm.com |
| **ffmpeg** | Semua editing video, subtitle, cover, konten VO | `winget install Gyan.FFmpeg` (tutup & buka lagi Command Prompt setelahnya) |

Cek semuanya terpasang: `node -v` (harus v22.5 ke atas), `git --version`, `ffmpeg -version`.

### Pilih minimal satu mesin AI
| Pilihan | Keterangan |
|---|---|
| **Claude (Anthropic)** — disarankan | API key dari https://console.anthropic.com → isi di Pengaturan |
| **OpenAI (ChatGPT)** | API key dari https://platform.openai.com → isi di Pengaturan |
| **Ollama** (lokal, gratis) | `winget install Ollama.Ollama`, lalu `ollama pull qwen3:4b` (model bawaan). Aplikasi Ollama harus menyala. Kualitas tulisan terbatas. |

### Opsional
- **Kartu grafis AMD** — encode video otomatis pakai GPU (h264_amf) kalau terdeteksi; tanpa GPU tetap jalan pakai CPU (lebih lambat).
- **Google Drive for Desktop** — kalau ingin folder hasil / folder pantauan video tersinkron ke Drive.
- **Akun developer platform** untuk upload otomatis: Google Cloud (YouTube), Meta (Instagram/Facebook), TikTok — lihat bagian *Upload otomatis*.
- **Bot Telegram / WhatsApp (CallMeBot atau WhatsApp Cloud API)** untuk notifikasi.

Komponen Node (`@huggingface/transformers` untuk Whisper & matte MODNet, `mammoth`, `unpdf`) terpasang otomatis oleh `start.bat` saat pertama dijalankan. Model Whisper diunduh otomatis saat video pertama diedit.

Langkah:
1. Buka Command Prompt di folder tujuan, lalu: `git clone <link repo yang diberikan penjual> "Social Media Auto Agent Ai"`
2. Masuk ke folder itu dan klik dua kali **`start.bat`** (pertama kali akan memasang komponen otomatis). Browser terbuka di http://localhost:4317
3. Isi API key di **Pengaturan**, lalu buka **Panduan → Cek kesiapan**.

## Update otomatis
Aplikasi mengecek versi terbaru di GitHub tiap 6 jam (Pengaturan → **Versi & Update otomatis**). Versi baru dipasang sendiri saat mesin sedang tidak mengerjakan konten, lalu aplikasi memulai ulang. Folder `data/` (database, API key, akun, hasil video) tidak pernah tersentuh update. Bisa juga klik **Update sekarang** atau matikan update otomatis.

## Untuk penjual: merilis versi baru
Klik dua kali **`rilis.bat`** → tulis apa yang baru → pilih jenis rilis. Versi naik otomatis, dikirim ke GitHub, dan semua pembeli menerima update.

## Cara menjalankan
1. Klik dua kali **`start.bat`**. Browser akan terbuka di http://localhost:4317
2. Untuk mode AI lokal, aplikasi **Ollama** harus menyala.
3. Untuk OpenAI (ChatGPT) atau Claude (Cloud AI), isi API key di **Pengaturan**. Mesin bisa dipilih di Pengaturan umum, per proyek, dan khusus Balas Komentar.
4. Buka **Panduan → Cek kesiapan** untuk melihat apa yang sudah siap dan apa yang masih perlu dibereskan.

Database memakai SQLite bawaan Node, jadi tidak perlu install database.

## Alur per konten
Riset & Hook → Naskah & Guidebook → QC & Take Video → Editing & Cover → Caption & Hashtag → Upload

| Agen | Status |
|---|---|
| 1 Riset (tren, pesaing, gap & angle, Deep Hook Matrix, Papan Ide CSV) | aktif |
| 2 Content Writing (persona, pembersih filler, pacing limiter, guidebook editing, teleprompter) | aktif |
| 3 Editing: dasar (potong dead-air, 9:16, -14 LUFS) atau sinematik (rantai suara Jurnal Ebi, grading moody HLG→SDR, subtitle per kata amber via Whisper lokal, cover dari momen jeda + teks) | aktif. + teks 3D di belakang kepala (matte MODNet, posisi dari puncak kepala) & kartu glass/pill yang dipilih AI dari transkrip. Backsound per mood (pustaka musik + pad generatif, hening di momen paling nyakit) aktif. Mockup HP (chat, notifikasi, catatan, cari) aktif |
| 4 Copywriter & SEO (caption & hashtag per platform, pinned comment) | aktif |
| 5 Distributor: login OAuth resmi per akun, upload YouTube Shorts / Instagram Reels / Facebook Reels / TikTok, antrean tayang + Smart Timing, coba ulang otomatis | aktif (Fase 3) |
| 6 Notifikasi Telegram + WhatsApp (CallMeBot gratis / WhatsApp Cloud API) | aktif |
| 7 Analis & Auditor: metrik semua video YouTube & Instagram (views, like, komentar, share, save, reach) tiap 3 jam, laporan AI mingguan, pelajaran dipakai Agen Riset | aktif (Fase 4) |
| 8 Balas Komentar: tarik komentar YouTube & Instagram tiap 15 menit, AI susun balasan sesuai persona, spam diabaikan, mode Mati/Manual/AI + cek/Full AI (komentar sensitif selalu menunggu kamu) | aktif (Fase 4) |

## Studio gaya editing & revisi
- Mode & Toggle → **Studio** → **Galeri tema**: 20 tema → 100 sub tema → 622 gaya editing, masing-masing dengan contoh gambar, atau **Otomatis (AI)** / **AI pilih di sub ini**. Tab Kustom: 117 font (data/fonts, lisensi OFL/Apache), 32 gaya subtitle, 31 kinetic typography, 33 motion graphic + ikon vektor, ilustrasi animasi sesuai kata yang diucapkan (Noto Emoji, CC BY 4.0), 16 gerak kamera/3D, 10 grading, transisi dissolve halus di tiap potongan.
- Hasil Editing → tombol **Revisi editing**: tulis catatan bebas pakai detik (buang bagian, ganti gaya/font/subtitle, tambah teks, betulkan kata, cover, backsound). AI mengubahnya jadi perintah edit; versi baru disimpan _v2, _v3 (versi lama tidak ditimpa) dan revisi sebelumnya tetap dipertahankan.

## Sensor folder & Google
- Taruh video di `data/export/<proyek>/_MASUKKAN_VIDEO` (atau folder pantauan tambahan, misalnya folder Google Drive). Video otomatis dipasangkan ke konten yang menunggu Take, atau dibuatkan konten baru, lalu langsung diedit.
- Google Sheets: Pengaturan → Google Sheets → tempel kode Apps Script di Spreadsheet → Deploy Web App → tempel URL-nya. Tab "Papan Ide" dan "Konten" akan terisi otomatis.
- Subtitle memakai Whisper lokal (`npm install` sekali; model ±3 GB ter-download saat pertama dipakai).

## Upload otomatis (Fase 3)
1. Pengaturan → Koneksi Platform: buat aplikasi developer (Google Cloud, Meta, TikTok), daftarkan Redirect URI yang tertera, lalu tempel kredensialnya.
2. Tab Akun Sosmed → Hubungkan (login di halaman resmi; password tidak disimpan).
3. Tahap Upload & Jadwal → Setujui → masuk tab Jadwal Tayang (jam dari Smart Timing, bisa diubah). Mesin harus Jalan dan laptop menyala di jam tayang.
- Batasan resmi: project Google yang belum diaudit → video YouTube privat; app TikTok belum diaudit → hanya privat (Only me); app Meta mode Development → hanya akun admin/tester app.

## Struktur
- `server/index.js`: server lokal + API
- `server/engine.js`: antrean, Start/Jeda/Stop, gerbang persetujuan, generate ulang, jadwal
- `server/agents.js`: otak tiap agen
- `server/ai.js`: Ollama / Anthropic / OpenAI
- `server/editor.js`: editing ffmpeg
- `server/graphics.js`: teks 3D & kartu
- `server/styles.js`: pustaka gaya (font, subtitle, kinetic, motion, kamera, grading, preset)
- `server/tools/matte.mjs`: matte MODNet per frame
- `server/exporter.js`: ekspor ke folder hasil (arahkan ke Google Drive for Desktop)
- `server/notify.js`: Telegram & WhatsApp
- `server/insights.js`: Agen Analis (metrik & laporan)
- `server/comments.js`: Agen Balas Komentar
- `server/readiness.js`: Cek kesiapan
- `server/watcher.js`: sensor folder
- `server/oauth.js`: login resmi per akun
- `server/publisher.js`: upload, antrean tayang, Smart Timing
- `server/sheets.js`: Google Sheets (Apps Script)
- `server/tools/transcribe.mjs`: Whisper per kata
- `public/`: dashboard
- `data/omni.db`: database. `data/export/`: hasil default

## Catatan jujur
- Model lokal 4B cepat dan gratis, tapi kualitas tulisannya terbatas: naskah sering terlalu pendek dan kadang muncul kata aneh. Untuk kualitas produksi, pakai Cloud (Claude) atau model lokal yang lebih besar.
- Agen Riset tidak menyedot data TikTok/IG langsung, karena tidak ada API resmi untuk itu dan scraping melanggar aturan platform. Tempel data pesaing/tren di "Sumber", atau nanti sambungkan layanan pihak ketiga.
- Login sosmed memakai API resmi (OAuth), bukan password/sesi, supaya akun tidak kena banned.
- Balasan komentar tampil publik. Pakai OpenAI atau Claude untuk Agen Balas Komentar; model lokal 4B sering tidak nyambung dan mengarang fakta.
- Selama aplikasi Google masih mode Testing, login YouTube kedaluwarsa tiap 7 hari (klik Hubungkan ulang). Supaya permanen: Google Auth Platform → Audience → Publish app.
- Mesin harus Jalan dan laptop menyala supaya jadwal, upload, analis, dan balas komentar berjalan.
