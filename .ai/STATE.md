# STATE.md | Last Update: 22 Desember 2026

## 🎯 Active Task: SEO friendly (metadata, JSON-LD, robots.txt, sitemap.xml, performa)
## 📍 Status: DONE
## 📂 File Aktif: -

## ✅ Done (3 Terakhir):
- **SEO teknis & metadata** (`src/lib/seo.js`, `src/routes/public.js`, `src/views/partials/head.ejs`): judul unik per halaman, meta description, canonical, Open Graph, Twitter Card, `theme-color`, JSON-LD (`EducationalOrganization`, `WebSite`, `WebPage`, `BreadcrumbList`), dan header `X-Robots-Tag`; `middlewareSeo` membungkus `res.render` agar semua halaman (termasuk admin baris otomatis) selalu punya metadata
- **Halaman noindex & crawl**: `/admin*`, `/sukses/:ref`, `/status?query`, halaman pendaftaran ditutup, 404, dan error selalu `noindex`; `GET /robots.txt` dan `GET /sitemap.xml` dinamis (sitemap memuat `/daftar` + `/status` hanya saat pendaftaran dibuka); tautan admin footer `rel="nofollow"`
- **Performa & URL**: redirect 301 trailing slash (GET/HEAD, query dipertahankan, path protocol-relative dinetralkan), kompresi `compression` ambang 4 KB, aset `/static` cache 30 hari `immutable` dengan `?v=<versi>` di semua template, favicon SVG inline, `og:image` dari logo sekolah bila ada; `SITE_URL`/`APP_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → host request
- Role pengguna: `admin` (akses penuh) dan `operator` (hanya Data Pendaftar); guard server + menu sidebar/quick action menyesuaikan role, sesi disegarkan dari DB tiap request agar perubahan role/penghapusan akun langsung berlaku
- Menu **Kelola Pengguna** (admin): tambah operator/admin, ubah nama & role, reset password, hapus akun; akun `.env`, akun sendiri, dan admin terakhir dilindungi
- **Log Audit** (admin): login berhasil/gagal, logout, akses ditolak, aksi pendaftar/CSV/pilihan/pengaturan/periode/pengguna; best-effort via `src/lib/audit.js`, tanpa password

## 🔨 Todo Aktif:
- [ ] (opsional) isi `SITE_URL` di `.env` produksi dengan domain publik final (mis. `https://ppdb.sekolah.sch.id`) agar canonical/sitemap tidak mengikuti host preview
- [ ] (opsional) ganti nama madrasah & tahun ajaran di menu Pengaturan
- [ ] (opsional) ganti ADMIN_PASSWORD di .env sebelum produksi
- [ ] (opsional) unggah logo sekolah di Pengaturan agar `og:image`/Twitter image tampil

## 🧠 Konteks Penting:
- Database aktif: PostgreSQL (Neon) via DATABASE_URL di .env
- Akun admin awal: admin / admin123 (dari env ADMIN_USERNAME/ADMIN_PASSWORD, disinkronkan saat start; selalu role admin)
- Role baru dibuat lewat menu Kelola Pengguna; operator tidak bisa membuka Pengaturan/Kelola Pilihan/Periode/Pengguna/Log (ditolak server, bukan hanya disembunyikan)
- Kategori `status_sekolah` terkunci: hanya Negeri & Swasta
- Wilayah: master di tabel `wilayah` (sumber seed `data/wilayah_rows.csv.gz`, tidak diedit dari menu Kelola Pilihan); `pendaftar` menyimpan kode + nama snapshot
- Tanggal lahir & jenis kelamin dari NIK: digit 7-12 NIK = DDMMYY (tanggal + 40 = perempuan → jenis kelamin P); pengaturan `tanggal_lahir_aktif` default `'1'`
- Wali = Ayah/Ibu: data wali selalu disamakan dengan ayah/ibu (klien & server); hubungan lain bebas
- Barcode: `qrcode` (server) + `jsqr` (klien, di-vendor di `public/vendor/jsQR.js`); QR memuat URL absolut sesuai host request. Kamera butuh HTTPS atau localhost; unggah gambar barcode bekerja di semua host
- Data dummy (jangan dihapus): Ahmad Rizky Pratama (`PPDB-20262027-12CEC2`, NISN `0099887701`, id 38, status 0) & Siti Nur Aisyah (`PPDB-20262027-4B8634`, NISN `0099887702`, id 39, status 1)
- Tabel `users` punya kolom `role`; tabel `audit_log` menyimpan `user_id, username, role, aksi, detail, ip, user_agent, created_at` (log awal dikosongkan setelah pengujian)
- **SEO**: `src/lib/seo.js` mengekspor `ROBOTS`, `THEME_COLOR`, `ambilBasisUrl`, `absolutkan`, `ringkas`, `buatSeo`, `terapkanSeo`, `middlewareSeo`, `buatRobotsTxt`, `buatSitemapXml`. Route publik memanggil `terapkanSeo(req,res,{...})`; `middlewareSeo` dipasang paling awal di `src/app.js` (sebelum redirect/static/body parser) dan membungkus `res.render` (status >=400 atau `/admin*` otomatis noindex). Basis URL: `SITE_URL`/`APP_URL` → `https://VERCEL_PROJECT_PRODUCTION_URL` → request host/protocol
- `robots.txt` memblokir `/admin`, `/api/`, `/sukses/`, `/uploads/`, `/status?`; sitemap hanya `/` + `/statistik` saat pendaftaran tutup
- Error handler `src/app.js` mengisi lokal minimum (`pengaturan`, `aset`, `flash`, `currentPath`) agar error sebelum middleware lokal (mis. body terlalu besar) tetap merender halaman noindex valid
- Tes SEO: **102/102 lulus** via `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-seo-test.js` (metadata, JSON-LD, robots/sitemap, noindex admin/error/sukses/status query, redirect 301, gzip + cache, `SITE_URL` override, builder tutup, logo og:image). Uji tambahan: wrapper admin/404, halaman tutup + sitemap mini-app, fallback `VERCEL_PROJECT_PRODUCTION_URL` lulus
- Tes role sebelumnya: 34/34 lulus; handler Vercel 5/5
- Data live terverifikasi tidak berubah setelah tes: pendaftar = 2 (id 38 & 39 utuh), periode 2026/2027 & 2027/2028, `audit_log` = 0 baris
- Server live: `node src/server.js` di port 3000, PID **16348** (log `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-server7.log`). Smoke test: `/` 200 (title PMB 2026/2027 – Madrasah Aliyah Negeri 1 Contoh, `index, follow`), `/robots.txt` 200, `/sitemap.xml` 200 (4 URL saat buka), `/admin/login` 200 `noindex, nofollow`, CSS gzip + `public, max-age=2592000, immutable`

## ⏭️ Next Step:
Commit & push perubahan SEO ke `origin/main` (file: `src/lib/seo.js`, `src/app.js`, `src/routes/public.js`, `src/views/partials/head.ejs`, `src/views/partials/footer.ejs`, `package*.json`, dokumen `.env.example`, `docs/CONFIG.md`, `docs/DEPLOY.md`, `README.md`, `.ai/GUIDE.md`, `.ai/STATE.md`), lalu di produksi isi `SITE_URL` dan submit `sitemap.xml` ke Google Search Console.
