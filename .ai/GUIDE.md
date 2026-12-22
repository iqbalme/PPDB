# GUIDE.md - Project Constitution

## 1. Identity
- Project: Website PPDB (Penerimaan Peserta Didik Baru)
- Stack: Node.js (>=18) + Express 5 + EJS + Knex (PostgreSQL / MySQL / MariaDB) + cookie-session + bcryptjs + multer

## 2. Hard Rules
- JANGAN ubah daftar status sekolah: hanya `Negeri` dan `Swasta` (kategori `status_sekolah` terkunci).
- Semua daftar pilihan di `.brief.md` wajib dapat diedit, ditambah, dikurangi, dan diurutkan dari panel admin.
- JANGAN memakai SQL khusus satu dialek di kode aplikasi; semua query lewat Knex.
- Setiap aksi CRUD wajib memberi umpan balik (flash sukses/gagal).
- JANGAN simpan tanggal sebagai tipe `date` database; gunakan `string(10)` format `YYYY-MM-DD` agar konsisten lintas database.

## 3. Architecture
- `src/server.js` = entry point (cek DB, ensureDatabase, listen)
- `src/app.js` = konfigurasi Express, session, CSRF, flash, error handler
- `src/db/knex.js` = koneksi & deteksi driver (pg / mysql2)
- `src/db/setup.js` = definisi tabel + seed idempoten
- `src/routes/public.js` = halaman publik & pendaftaran
- `src/routes/admin.js` = autentikasi, guard role admin/operator, CRUD admin, pengguna & log audit
- `src/lib/audit.js` = pencatat aksi admin/operator (best-effort, tanpa password)
- `src/routes/wilayah.js` = API pilihan wilayah bertingkat (`/api/wilayah`, `/api/wilayah/:kode/anak`)
- `src/lib/` = opsi default, validasi, wilayah, helper, upload
- `src/views/` = template EJS (public, admin, partials)
- `public/` = CSS & JS statis (termasuk `vendor/jsQR.js` untuk pemindai barcode, dan `img/pratinjau-foto.png`)
- `uploads/` = foto pendaftar (runtime, tidak di-commit)
- `scripts/` = migrate & seed manual

## 4. How to Run
- Install: `npm install`
- Migrasi: `npm run migrate` (atau otomatis saat `npm start`)
- Dev: `npm run dev`
- Produksi: `npm start`
- Reset database: `npm run migrate -- --fresh` (menghapus semua data)

## 5. Keputusan yang Sudah Diambil
- Session disimpan di signed cookie (cookie-session), stateless sehingga cocok untuk deploy multi-instance.
- CSRF token per sesi untuk semua POST; untuk form multipart verifikasi dilakukan setelah multer.
- `status_pendaftar`: 0 Menunggu Verifikasi, 1 Terverifikasi, 2 Diterima, 3 Ditolak.
- `rata2_*` dihitung di server (dan di klien untuk tampilan) dengan skala 2 desimal.
- Opsi disimpan sebagai teks di `pendaftar` (snapshot); mengubah/menghapus opsi tidak mengubah data pendaftar lama.
- Kategori tambahan di luar brief: `pendidikan` dan `penghasilan` (juga dapat dikelola admin).
- Fat-finger guard: foto disimpan di `uploads/` dengan nama acak; file ikut dihapus saat pendaftar dihapus.
- Wilayah Indonesia adalah master data dari seed `data/wilayah_rows.csv.gz` (tabel `wilayah`, kode Kemendagri sebagai PK, `tingkat` 1-4, `kode_induk`), diimpor otomatis saat tabel kosong. Formulir memilih bertingkat via API; server memvalidasi kode + kecocokan induk lalu menyimpan kode dan nama snapshot di `pendaftar`. Master wilayah tidak dikelola lewat menu Kelola Pilihan.
- Tanggal lahir (siswa, ayah, ibu, wali) dihitung dari NIK (`src/lib/nik.js`: digit 7-12 DDMMYY, tanggal + 40 = perempuan, pivot abad 20xx/19xx) di klien (`public/js/daftar.js`) dan server (`src/lib/validate.js`). Pengaturan `tanggal_lahir_aktif` ('1' bawaan = boleh diedit; '0' = dikunci & selalu dari NIK). Bila `0`, isian Data Diri selain NIK terkunci di klien sampai NIK siswa valid. Jenis kelamin siswa juga terpilih otomatis dari NIK; saat `0` radio jenis kelamin selalu disabled & server memaksa nilainya dari NIK (saat `1` pilihan manual dihormati).
- Wali dengan hubungan `Ayah`/`Ibu`: server menyalin seluruh field wali dari data ayah/ibu (mengabaikan kiriman klien) dan klien menyalin + menonaktifkan field wali secara real-time. Hubungan lain: wali bebas diisi.
- Halaman sukses `/sukses/:ref`: kartu cek cepat berisi tautan absolut `/status?ref=<ref>&nisn=<nisn>` dan QR (`qrcode`, EC level M, margin 2, lebar 360, warna `#0a3f2f`/`#ffffff`) sebagai data URL PNG + tombol unduh `barcode-<ref>.png`. QR mengikuti host request saat halaman dibuat.
- `/status`: cek manual ref+NISN, pindai kamera (`getUserMedia`, butuh HTTPS/localhost), atau unggah gambar barcode; dekode di klien dengan `jsQR` (`public/vendor/jsQR.js`, global `jsQR`). Format payload yang diterima: URL `/status?ref=...&nisn=...` atau teks `PPDB-...|NISN`; setelah terbaca form diisi lalu submit GET ke `/status`.
- Aset statis diberi versi `?v=<mtime base36>` lewat `ASET` di `src/app.js` (`aset.status` = `js/status.js` + `vendor/jsQR.js`, `aset.qrlib` = `vendor/jsQR.js`).
- Timeline status (`.timeline`): di desktop tiap `li` flex kolom (baris titik di atas, judul/keterangan di bawah) sehingga garis `::before` di baris titik tidak memotong teks; di ≤860px tiap `li` flex baris dengan garis vertikal di kiri di bawah titik. Jangan kembalikan ke layout sejajar tanpa memeriksa ulang tumpang tindih garis.
- **SEO** (`src/lib/seo.js`): `middlewareSeo` membungkus `res.render` agar semua halaman otomatis punya `res.locals.seo` (dipakai `partials/head.ejs`): judul, deskripsi, canonical, robots, Open Graph/Twitter, JSON-LD (`EducationalOrganization`, `WebSite`, `WebPage`, `BreadcrumbList`), dan header `X-Robots-Tag`. Route publik memanggil `terapkanSeo()` untuk metadata khusus; admin, status 4xx/5xx, `/admin*`, `/sukses/:ref`, `/status?query`, dan halaman tutup selalu `noindex`. `robots.txt` & `sitemap.xml` dinamis di `routes/public.js` (sitemap selalu memuat `/`, `/informasi`, `/statistik`; `/daftar` + `/status` hanya saat pendaftaran dibuka). Basis URL dari `SITE_URL`/`APP_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → host request. Redirect 301 trailing slash, kompresi `compression` ambang 4 KB, dan cache `/static` 30 hari `immutable` karena semua referensi template memakai `?v=<versi>`.
- **Informasi & editor rich text** (`src/lib/informasi.js`, `src/routes/public.js`, `src/routes/admin.js`, `src/views/admin/informasi.ejs`, `src/views/partials/editor.ejs`, `public/js/editor.js`): halaman publik `/informasi` dan section "Dokumen & data" beranda (beranda memakai `dokumenDataHtml`, bukan checklist statis lagi). Konten disimpan di `pengaturan.informasi_html` dan `pengaturan.dokumen_data_html`, default di `src/lib/informasi.js` dan masuk `PENGATURAN_DEFAULTS` (seed otomatis saat start). `bersihkanHtml()` memakai `sanitize-html` dengan whitelist tag (`p br hr strong b em i u s strike del h2 h3 h4 ul ol li blockquote a span div`) + gaya inline terbatas; `teksDariHtml()` untuk validasi non-kosong. Tautan hanya `http(s)/mailto/tel///#`; tautan luar dapat `target="_blank" rel="noopener noreferrer"`, tautan berbahaya jadi `<span>`. Route `/admin/informasi` GET/POST memakai `wajibLogin` (admin & operator) + CSRF; validasi 150k info / 50k dokumen, error 422; sukses redirect + flash + audit `Simpan informasi` (hanya panjang konten). Form Pengaturan situs mengecualikan kedua kunci lewat daftar `khusus`. Editor tanpa CDN: `contenteditable` + `execCommand`, normalisasi `<font>` menjadi `<span style>` sebelum sync ke hidden input, karena `<font>` tidak masuk whitelist. `public/js/editor.js` dimuat di `admin-end.ejs` lewat `aset.editor` (tidak aktif di halaman tanpa `[data-editor]`). Navigasi publik: Beranda, Informasi, Statistik, Cek Status, Isi Formulir.
- Aset statis diberi versi `?v=<mtime base36>` lewat `versiAset()` di `src/app.js` (`res.locals.aset`) agar cache browser tidak menahan file lama.

## 6. Database & Deploy Rules
- Ganti DB hanya via env: `DATABASE_URL` (dan opsional `DB_TYPE`). Driver: `pg` untuk PostgreSQL, `mysql2` untuk MySQL/MariaDB.
- Skema dibuat oleh Knex schema builder (`src/db/setup.js`) agar portabel.
- Jangan pakai fitur khusus PG (mis. `RETURNING`, `ILIKE`, `ON CONFLICT`) atau khusus MySQL di kode aplikasi.
- Deploy: stateless, konfigurasi dari env, folder `uploads/` butuh penyimpanan persisten (atau volume).
