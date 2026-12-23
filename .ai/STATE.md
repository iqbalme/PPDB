# STATE.md | Last Update: 23 Desember 2026

## 🎯 Active Task: Dialog konfirmasi kustom (pengganti window.confirm bawaan browser)
## ✅ Status: DONE (siap commit & push)
## 📝 File Aktif: -

## 🏆 Done (3 Terakhir):
- **Dialog konfirmasi kustom**: `window.confirm` di `public/js/main.js` diganti modal `role="alertdialog"` dengan backdrop blur, ikon peringatan, judul/pesan/label dinamis (`data-confirm-title`, `data-confirm-ok`, `data-confirm-cancel`), fokus awal ke tombol Batal, trap Tab, tutup via Escape/klik backdrop, restore fokus saat batal, dan `form.requestSubmit(submitter)` agar `formaction` tombol (termasuk hapus massal) tetap terjaga. CSS `.confirm-backdrop`/`.confirm-card`/`.btn-danger` + varian mobile & `prefers-reduced-motion` di `public/css/style.css`. Atribut judul/label ditambahkan pada 5 form konfirmasi admin. Verifikasi Chrome headless: modal tampil (judul Hapus Pengguna, tombol Batal/Hapus Pengguna), Batal menutup modal tanpa hapus, konfirmasi mengirim POST hapus → 303 → GET 200 tanpa 404; tes Informasi HTTP 46/46 & SEO 102/102 lulus; data live utuh.
- **Perbaikan redirect POST di admin & publik (Vercel 404)**: seluruh `res.redirect` di `src/routes/admin.js` (58 titik) dan redirect setelah `POST /daftar` di `src/routes/public.js` (3 titik) kini memakai HTTP **303 See Other** agar browser selalu melanjutkan dengan GET; ditambahkan fallback `router.all('/')` dan middleware akhir `router.use` non-GET di `src/routes/admin.js` yang mengarahkan POST/PUT tanpa handler ke GET URL yang sama (bukan 404); middleware `Cache-Control: no-store` di `src/app.js` untuk semua `/admin`. Verifikasi lokal: login 303 → Dashboard 200; tambah pengguna 303 `/admin/pengguna` → GET 200 dan data muncul; POST ke URL GET-only `/admin/pengguna` → 303 → GET 200; hapus pengguna 303 → GET 200; curl/Chrome headless 200; tes Informasi HTTP 46/46 lulus, SEO 102/102 lulus; data live utuh (users admin + operator Budianto, pendaftar id 38 & 39, audit max id 65).
- **Halaman Informasi & editor rich text**: route publik `GET /informasi` (SEO eksplisit, canonical `/informasi`, breadcrumb Beranda → Informasi Pendaftaran, selalu masuk sitemap), halaman admin `GET/POST /admin/informasi` untuk admin & operator (`wajibLogin` + CSRF), konten tersimpan di `pengaturan.informasi_html` dan `pengaturan.dokumen_data_html`. Default di `src/lib/informasi.js` + `PENGATURAN_DEFAULTS`; `bersihkanHtml`/`teksDariHtml` memakai `sanitize-html` white-list; section "Dokumen & data" beranda kini dinamis (`dokumenDataHtml`). Navigasi publik: Beranda, Informasi, Statistik, Cek Status, Isi Formulir.
- **SEO teknis & metadata** (`src/lib/seo.js`, `src/routes/public.js`, `src/views/partials/head.ejs`): judul unik per halaman, meta description, canonical, Open Graph, Twitter Card, `theme-color`, JSON-LD (`EducationalOrganization`, `WebSite`, `WebPage`, `BreadcrumbList`), dan header `X-Robots-Tag`; `middlewareSeo` membungkus `res.render` agar semua halaman (termasuk admin baris otomatis) selalu punya metadata
- **Halaman noindex & crawl**: `/admin*`, `/sukses/:ref`, `/status?query`, halaman pendaftaran ditutup, 404, dan error selalu `noindex`; `GET /robots.txt` dan `GET /sitemap.xml` dinamis (sitemap selalu memuat `/`, `/informasi`, `/statistik`; `/daftar` + `/status` hanya saat pendaftaran dibuka); tautan admin footer `rel="nofollow"`
- **Performa & URL**: redirect 301 trailing slash (GET/HEAD, query dipertahankan, path protocol-relative dinetralkan), kompresi `compression` ambang 4 KB, aset `/static` cache 30 hari `immutable` dengan `?v=<versi>` di semua template, favicon SVG inline, `og:image` dari logo sekolah bila ada; `SITE_URL`/`APP_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → host request
- Role pengguna: `admin` (akses penuh) dan `operator` (Data Pendaftar + Informasi); guard server + menu sidebar/quick action menyesuaikan role, sesi disegarkan dari DB tiap request agar perubahan role/penghapusan akun langsung berlaku
- Menu **Kelola Pengguna** (admin): tambah operator/admin, ubah nama & role, reset password, hapus akun; akun `.env`, akun sendiri, dan admin terakhir dilindungi
- **Log Audit** (admin): login berhasil/gagal, logout, akses ditolak, aksi pendaftar/CSV/pilihan/pengaturan/informasi/periode/pengguna; best-effort via `src/lib/audit.js`, tanpa password

## 🚀 Todo Aktif:
- [ ] Commit & push dialog konfirmasi kustom ke `origin/main`
- [ ] (opsional) isi `SITE_URL` di `.env` produksi dengan domain publik final (mis. `https://ppdb.sekolah.sch.id`) agar canonical/sitemap tidak mengikuti host preview
- [ ] (opsional) ganti nama madrasah & tahun ajaran di menu Pengaturan
- [ ] (opsional) ganti ADMIN_PASSWORD di .env sebelum produksi
- [ ] (opsional) unggah logo sekolah di Pengaturan agar `og:image`/Twitter image tampil

## 💡 Konteks Penting:
- Database aktif: PostgreSQL (Neon) via DATABASE_URL di .env
- Akun admin awal: admin / admin123 (dari env ADMIN_USERNAME/ADMIN_PASSWORD, disinkronkan saat start; selalu role admin)
- Role baru dibuat lewat menu Kelola Pengguna; **operator** boleh membuka Data Pendaftar dan Informasi, tetapi menu Pengaturan/Kelola Pilihan/Periode/Pengguna/Log tetap ditolak server (bukan hanya disembunyikan)
- Kategori `status_sekolah` terkunci: hanya Negeri & Swasta
- Wilayah: master di tabel `wilayah` (sumber seed `data/wilayah_rows.csv.gz`, tidak diedit dari menu Kelola Pilihan); `pendaftar` menyimpan kode + nama snapshot
- Tanggal lahir & jenis kelamin dari NIK: digit 7-12 NIK = DDMMYY (tanggal + 40 = perempuan → jenis kelamin P); pengaturan `tanggal_lahir_aktif` default `'1'`
- Wali = Ayah/Ibu: data wali selalu disamakan dengan ayah/ibu (klien & server); hubungan lain bebas
- Barcode: `qrcode` (server) + `jsqr` (klien, di-vendor di `public/vendor/jsQR.js`); QR memuat URL absolut sesuai host request. Kamera butuh HTTPS atau localhost; unggah gambar barcode bekerja di semua host
- Data dummy (jangan dihapus): Ahmad Rizky Pratama (`PPDB-20262027-12CEC2`, NISN `0099887701`, id 38, status 0) & Siti Nur Aisyah (`PPDB-20262027-4B8634`, NISN `0099887702`, id 39, status 1)
- Tabel `users` punya kolom `role`; tabel `audit_log` menyimpan `user_id, username, role, aksi, detail, ip, user_agent, created_at`
- **Informasi**:
  - Kunci `pengaturan`: `informasi_html` (halaman `/informasi`) dan `dokumen_data_html` (section "Dokumen & data" beranda). Nilai awal di `src/lib/informasi.js` (`INFORMASI_BAWAAN`, `DOKUMEN_DATA_BAWAAN`); `seedSettings` menambah baris yang belum ada saat start.
  - `sanitize-html` di-pin **tepat `2.17.0`** di `package.json` (tanpa `^`). Versi 2.19.x menarik `htmlparser2@12` yang ESM-only sehingga gagal di runtime CJS Vercel (`ERR_REQUIRE_ESM`); `sanitize-html@2.17.0` memakai `htmlparser2@^8` (CJS, terpasang 8.0.2). Jangan ubah ke `^` tanpa memastikan rantai dependensi tetap CJS.
  - `bersihkanHtml` memakai `sanitize-html` (`allowedTags`: `p br hr strong b em i u s strike del h2 h3 h4 ul ol li blockquote a span div`; atribut `style` dibatasi `font-family, font-size, color, background-color, text-align, font-weight, font-style, text-decoration`; skema tautan `http/https/mailto/tel/` + relatif `/` atau `#`). Tautan luar mendapat `target="_blank" rel="noopener noreferrer"`; tautan berbahaya diubah menjadi `<span>`.
  - `GET/POST /admin/informasi` memakai `wajibLogin` + CSRF. Validasi: informasi maks 150.000 karakter, dokumen maks 50.000, keduanya wajib berisi teks (`teksDariHtml`); gagal → 422 tanpa mengubah DB. Sukses → flash + redirect + audit `Simpan informasi` (detail hanya panjang konten).
  - `simpanPengaturanHandler` mengecualikan `informasi_html` dan `dokumen_data_html` lewat array `khusus` agar form Pengaturan tidak menimpanya.
  - Editor: `src/views/partials/editor.ejs` (toolbar + `contenteditable` + hidden input) dan `public/js/editor.js` (dimuat via `aset.editor` di `admin-end.ejs`). Perintah: undo/redo, bold, italic, underline, strikeThrough, daftar poin/nomor, perataan, formatBlock (p/h2/h3/h4/blockquote), fontName, fontSize, foreColor, createLink/unlink, insertHorizontalRule, removeFormat. `<font>` dinormalisasi menjadi `<span style>` sebelum dikirim karena `<font>` tidak masuk whitelist. Tanpa CDN.
  - CSS: `.prose`, `.prose-docs`, `.info-article`, `.info-actions`, `.editor-*`, `.info-form` di `public/css/style.css`.
- **SEO**: `src/lib/seo.js` mengekspor `ROBOTS`, `THEME_COLOR`, `ambilBasisUrl`, `absolutkan`, `ringkas`, `buatSeo`, `terapkanSeo`, `middlewareSeo`, `buatRobotsTxt`, `buatSitemapXml`. Route publik memanggil `terapkanSeo(req,res,{...})`; `middlewareSeo` dipasang paling awal di `src/app.js` dan membungkus `res.render` (status >=400 atau `/admin*` otomatis noindex). Basis URL: `SITE_URL`/`APP_URL` → `https://VERCEL_PROJECT_PRODUCTION_URL` → request host/protocol
- `robots.txt` memblokir `/admin`, `/api/`, `/sukses/`, `/uploads/`, `/status?`; sitemap memuat `/`, `/informasi`, `/statistik` selalu + `/daftar`, `/status` saat buka
- Error handler `src/app.js` mengisi lokal minimum (`pengaturan`, `aset`, `flash`, `currentPath`) agar error sebelum middleware lokal (mis. body terlalu besar) tetap merender halaman noindex valid
- Tes:
  - **SEO: 102/102 lulus** via `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-seo-test.js` setelah perubahan (sitemap tetap valid, `/informasi` ikut masuk)
  - **Informasi HTTP: 46/46 lulus** via `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-info-http-test.js` (navigasi, konten bawaan, canonical/breadcrumb/sitemap, akses tanpa login, admin & operator via akun operator sementara, sanitasi script/gaya/tautan, validasi 422, CSRF 403, audit admin/operator, operator tetap ditolak di Pengaturan). Pembersihan otomatis: akun operator sementara dihapus, audit tes dihapus, pengaturan dipulihkan
  - Unit `bersihkanHtml`/`teksDariHtml` via `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-info-unit.js` lulus
  - Data live terverifikasi tidak berubah: pendaftar = 2 (id 38 & 39 utuh), periode 2026/2027 & 2027/2028, `audit_log` = 0 baris, users hanya admin
- Server live: `node src/server.js` di port 3000, PID **17604** (log `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-server15.out.log` / `.err.log`). Dialog konfirmasi kustom terverifikasi di Chrome headless (modal alertdialog, Escape/Batal/OK, hapus pengguna via POST → 303 → GET 200). Tes HTTP Informasi 46/46 & SEO 102/102 lulus; data live utuh (users admin + operator Budianto, pendaftar id 38 & 39, audit max id 88 dari aktivitas produksi).

## 👉 Next Step:
Commit & push dialog konfirmasi kustom (file: `public/js/main.js`, `public/css/style.css`, `src/views/admin/detail.ejs`, `pendaftar.ejs`, `pengaturan.ejs`, `pengguna.ejs`, `pilihan.ejs`, `.ai/STATE.md`) ke `origin/main`, lalu redeploy Vercel dan cek tampilan dialog di desktop/mobile.
