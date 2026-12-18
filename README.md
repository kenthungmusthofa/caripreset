# CariPreset — Pencari Preset 5 MB & XML Video

Aplikasi web pencari tautan preset **Alight Motion (di bawah 5 MB)** dan **file XML** dari caption/deskripsi, bio kreator, serta komentar pada video **TikTok** maupun **YouTube**. Dirancang menyatu dengan sistem desain **Liquid Glass** pada [Portofolio Haikal Fadhili](https://haikalfadhili.pages.dev).

## Fitur Utama
- **Tempel 1-Klik**: Tombol **Tempel** untuk mengambil link video TikTok atau YouTube langsung dari clipboard, dilengkapi deteksi platform otomatis.
- **Pemindaian 3 Sumber**: Memeriksa **Caption/Deskripsi**, **Bio Kreator** (termasuk tautan Link-in-Bio publik), dan **Komentar Video** (memprioritaskan komentar kreator / pin).
- **Klasifikasi Cerdas Preset vs XML**: Menormalisasi teks bergaya Unicode (*small-caps* & huruf tebal matematika), membuka tautan pemendek (*shortener*), serta memisahkan tautan **Preset** (5 MB / `alight.link` / `alightcreative.com`) dari **XML** (`Google Drive`, `MediaFire`, `Sfile.mobi`, `.xml`).
- **Daftar Kartu Interaktif**: Setiap tautan ditampilkan sebagai kartu Liquid Glass dengan label **Preset** atau **XML**, penanda sumber (`Caption`, `Bio`, `Komentar`), tombol **Salin**, dan tombol **Buka**.
- **Sinkronisasi Tema Portofolio**: Berbagi preferensi `hf-tampilan` (Terang/Gelap, 3 karakter kaca `Clear / Frosted / Blur`, dan 4 atmosfer `Lautan / Hutan / Senja / Malam`).

## Menjalankan Lokal & Deployment
- **Laragon / PHP Lokal**: Buka `http://localhost/caripreset/` atau `http://caripreset.test/` (otomatis memakai `api/search.php`).
- **Cloudflare Pages**: Deploy repositori ini ke Cloudflare Pages — endpoint serverless `functions/api/search.js` otomatis aktif di `/api/search`.
