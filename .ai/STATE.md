# STATE.md | Last Update: 22 Desember 2026

## 🎯 Active Task: SEO friendly (metadata dinamis, JSON-LD, robots.txt, sitemap.xml, performa)
## 📍 Status: DONE
## 📂 File Aktif: -

## ✅ Done (3 Terakhir):
- **Mesin SEO** `src/lib/seo.js`: `buatSeo`, `terapkanSeo`, `middlewareSeo`, `buatRobotsTxt`, `buatSitemapXml`, `ROBOTS`; metadata otomatis untuk semua halaman via pembungkus `res.render` (judul, deskripsi <=160, canonical, robots, Open Graph, Twitter Card, theme-color, JSON-LD `EducationalOrganization`/`WebSite`/`WebPage`/`BreadcrumbList`)
- **Route & template**: `/robots.txt` + `/sitemap.xml` dinamis (`routes/public.js`), metadata eksplisit `/daftar`, `/statistik`, `/status`, `/sukses/:ref`; `head.ejs` menuliskan seluruh tag + JSON-LD; tautan admin di footer `rel="nofollow"`; basis URL `SITE_URL`/`APP_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → host request
- **Performa & aturan crawl**: `compression` (ambang 4 KB), cache `/static` 30 hari `immutable` (semua aset template `?v=`), redirect 301 trailing slash (query dipertahankan, path protocol-relative dinetralkan), `noindex` untuk `/admin*`, `/sukses/:ref`, `/status?query`, halaman tutup, 404/error, plus `X-Robots-Tag`; error handler melengkapi locals minimum agar error dini tetap terender valid

## 🔨 Todo Aktif:
- [ ] (opsional) isi `SITE_URL` di produksi, mis. `https://ppdb.sekolah.sch.id`, agar canonical/sitemap memakai domain final
- [ ] (opsional) unggah logo madrasah di Pengaturan agar `og:image`/Twitter image aktif
- [ ] (opsional) ganti nama madrasah & tahun ajaran di menu Pengaturan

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
- Tabel `users` punya kolom `role`; tabel `audit_log` menyimpan `user_id, username, role, aksi, detail, ip, user_agent, created_at`
- SEO: `robots.txt` memblokir `/admin`, `/api/`, `/sukses/`, `/status?`, `/uploads/`; sitemap hanya memuat `/daftar` + `/status` saat pendaftaran dibuka; JSON-LD tidak dirender untuk halaman noindex/tanpa canonical
- Live DB terverifikasi tidak berubah setelah tes SEO: pendaftar total 2 (id 38/39 utuh), periode 2026/2027 & 2027/2028, `audit_log` 0 baris
- Tes SEO: 102/102 lulus (metadata, OG/Twitter, JSON-LD, noindex admin/sukses/status-query/404/403, robots.txt, sitemap, 301 trailing slash, gzip, cache, `SITE_URL`, fallback `VERCEL_PROJECT_PRODUCTION_URL`, halaman tutup, logo); uji wrapper admin & 404 serta mini-app pendaftaran tutup lulus
- Server live: `node src/server.js` PID 16348 di port 3000, log `C:\Users\USER\AppData\Local\Temp\opencode\ppdb-server7.log`; smoke test `/`, `/robots.txt`, `/sitemap.xml`, `/admin/login` (noindex), CSS (gzip + cache 30 hari) OK

## ⏭️ Next Step:
Commit & push perubahan SEO ke `origin/main`, lalu (opsional) isi `SITE_URL` di environment produksi/Vercel dan daftarkan sitemap di Google Search Console.
