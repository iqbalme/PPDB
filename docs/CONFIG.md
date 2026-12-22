# Panduan Konfigurasi (.env)

Semua konfigurasi dibaca dari file `.env` di root project. Contoh lengkap ada di `.env.example`.

## Variabel

| Variabel | Wajib | Contoh | Keterangan |
| --- | --- | --- | --- |
| `DATABASE_URL` | Ya | `postgresql://user:pass@host:5432/db?sslmode=require` | Alamat koneksi database. Protokol menentukan driver: `postgresql://` / `postgres://` → PostgreSQL (`pg`), `mysql://` / `mariadb://` → MySQL/MariaDB (`mysql2`). |
| `DB_TYPE` | Tidak | `postgres` / `mysql` / `mariadb` | Opsional. Paksa tipe database bila deteksi otomatis dari URL tidak diinginkan. Kosongkan untuk deteksi otomatis. |
| `PORT` | Tidak | `3000` | Port HTTP aplikasi. Default `3000`. |
| `HOST` | Tidak | `0.0.0.0` | Alamat bind server. Default `0.0.0.0` (bisa diakses jaringan). |
| `SESSION_SECRET` | Disarankan | string acak 64 karakter | Kunci penanda tangan cookie sesi. **Wajib diganti di produksi.** Jika diubah, semua pengguna harus login ulang. |
| `SITE_URL` | Disarankan di produksi | `https://ppdb.sekolah.sch.id` | URL publik situs (origin, tanpa path) untuk `<link rel="canonical">`, Open Graph, JSON-LD, `robots.txt`, dan `sitemap.xml`. Alias: `APP_URL`. Jika kosong, di Vercel memakai `VERCEL_PROJECT_PRODUCTION_URL`, selain itu memakai host request (di belakang reverse proxy pastikan `X-Forwarded-Proto`/`X-Forwarded-Host` benar). |
| `ADMIN_USERNAME` | Tidak | `admin` | Username admin awal. Default `admin`. |
| `ADMIN_PASSWORD` | Tidak | `admin123` | Password admin. Disinkronkan otomatis ke database setiap aplikasi start (jika berbeda dari hash tersimpan, hash diperbarui). Ganti sebelum produksi. |
| `ADMIN_NAMA` | Tidak | `Administrator` | Nama tampilan admin. |
| `UPLOAD_MAX_MB` | Tidak | `2` | Ukuran maksimal foto pendaftar dan logo sekolah yang diunggah (MB). Minimal 1. |
| `STORAGE_DRIVER` | Tidak | `local` / `s3` | Media penyimpanan file: `local` (folder `uploads/`) atau `s3` (S3-compatible). Jika kosong: otomatis `s3` bila variabel S3 di bawah terisi lengkap, selain itu `local`. |
| `AWS_ENDPOINT_URL_S3` | Tidak | `https://xxxx.storage.c-5.ap-southeast-1.aws.neon.tech` | Endpoint S3-compatible (Neon Object Storage, Supabase Storage, AWS S3, Cloudflare R2, MinIO). Alternatif: `S3_ENDPOINT`. |
| `AWS_REGION` | Tidak | `ap-southeast-1` | Region bucket. Alternatif: `S3_REGION`; default `us-east-1`. |
| `AWS_ACCESS_KEY_ID` | Tidak | string | Access key S3. Alternatif: `S3_ACCESS_KEY_ID`. |
| `AWS_SECRET_ACCESS_KEY` | Tidak | string | Secret key S3. Alternatif: `S3_SECRET_ACCESS_KEY`. |
| `STORAGE_BUCKET` | Tidak | `demo-uploads` | Nama bucket tujuan. Alternatif: `S3_BUCKET`. |
| `S3_FORCE_PATH_STYLE` | Tidak | `true` | Pakai path-style URL (`endpoint/bucket/key`). Default `true` (wajib untuk Neon Object Storage); isi `false` hanya bila layanan mengharuskan virtual-hosted style. |
| `APP_TIMEZONE` | Tidak | `Asia/Jakarta` | Zona waktu bawaan (fallback) bila `zona_waktu` belum diatur di panel admin. Pengaturan zona waktu di panel admin (WIB/WITA/WIT) yang dipakai untuk menampilkan waktu pendaftaran dan menghitung jadwal buka/tutup. |

## Contoh Konfigurasi per Database

**PostgreSQL (lokal)**
```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/ppdb
```

**PostgreSQL cloud (Neon)**
```env
DATABASE_URL=postgresql://user:password@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require
```

**MySQL**
```env
DATABASE_URL=mysql://root:password@localhost:3306/ppdb
```

**MariaDB**
```env
DATABASE_URL=mariadb://root:password@localhost:3306/ppdb
```

Jika URL mengandung karakter khusus pada password (mis. `@`, `#`, `:`), encode terlebih dahulu (contoh `@` → `%40`).

## Penyimpanan File (Upload)

- **Mode lokal (default):** foto pendaftar dan logo disimpan di folder `uploads/` dan dilayani langsung oleh Express di `/uploads/<nama-file>`. Folder ini harus persisten dan ikut di-backup.
- **Dukung Vercel**: `api/index.js` (entry Vercel Functions, lazy `ensureDatabase()` sekali per cold start), `vercel.json` (region `sin1`, rewrite `/static/*` ke aset CDN `public/`, catch-all ke function, `includeFiles` views + data, `maxDuration` 60). `src/server.js` tetap untuk VPS. Di Vercel wajib penyimpanan S3-compatible (mode lokal ditolak). Pool DB Vercel maks 3 koneksi.
- **Mode S3-compatible:** isi `STORAGE_DRIVER=s3` (atau biarkan kosong saat variabel S3 lengkap) beserta `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, dan `STORAGE_BUCKET`. Foto dan logo diunggah ke bucket; yang disimpan di database hanya nama objeknya.
- Aplikasi tetap melayani URL `/uploads/<nama-file>` lewat proxy server (mengambil objek dari bucket), jadi bucket **tidak perlu dibuka publik** dan template tidak perlu diubah.
- Contoh endpoint: Neon Object Storage `https://<id>.storage.<region>.aws.neon.tech` (wajib path-style, `S3_FORCE_PATH_STYLE=true`); Supabase Storage `https://<project>.supabase.co/storage/v1/s3`; AWS S3 kosongkan `AWS_ENDPOINT_URL_S3` dan isi `AWS_REGION`; Cloudflare R2 `https://<account>.r2.cloudflarestorage.com`; MinIO `http://host:9000`.
- File baru diunggah **setelah validasi lolos**. Saat logo diganti/dihapus atau pendaftar dihapus, objek lama di bucket ikut dihapus. Jika unggah gagal, pendaftar melihat pesan kesalahan dan tidak ada objek tertinggal.
- Saat server start, log menampilkan mode aktif, mis. `[storage] Penyimpanan file: S3 (demo-uploads @ https://...)` atau `lokal (...)`.

## SEO & Mesin Pencari

- **Metadata dinamis** diatur di `src/lib/seo.js` dan partial `src/views/partials/head.ejs`: judul unik per halaman, meta description, canonical, Open Graph, Twitter Card, `theme-color`, dan JSON-LD (`EducationalOrganization`, `WebSite`, `WebPage`, `BreadcrumbList`). Nama madrasah, istilah program, tahun ajaran, alamat, telepon, email, dan logo mengikuti menu **Pengaturan**.
- **`GET /robots.txt`** dan **`GET /sitemap.xml`** dibuat dinamis. Sitemap selalu memuat `/`, `/informasi`, dan `/statistik`; `/daftar` dan `/status` hanya dimasukkan saat pendaftaran sedang dibuka. Isi `SITE_URL` di produksi agar URL kanonis/sitemap memakai domain publik yang benar.
- **Halaman noindex**: seluruh panel admin (`/admin*`), `/sukses/:ref`, `/status` yang memiliki query pencarian (`/status?ref=...`), halaman pendaftaran ditutup, 404, dan halaman error. Header `X-Robots-Tag` dikirim bersamaan dengan meta robots.
- **robots.txt** memblokir `/admin`, `/api/`, `/sukses/`, `/status?`, dan `/uploads/` (foto pendaftar bersifat pribadi; logo tetap tampil di halaman publik).
- **301 trailing slash**: URL `GET/HEAD` dengan garis miring di akhir (mis. `/statistik/`) dialihkan permanen ke versi tanpa garis miring sambil mempertahankan query string.
- **Performa**: respons teks (HTML/CSS/JS/JSON) dikompresi (`compression`, ambang 4 KB). Aset `/static/*` memakai `Cache-Control: public, max-age=30 hari, immutable`; seluruh referensi aset di template memakai `?v=<versi>` sehingga pembaruan file langsung terambil setelah restart/deploy. Foto/logo di `/uploads/` di-cache 1 hari.
- **Favicon** memakai SVG inline bawaan; **og:image** memakai logo sekolah yang diunggah (bila ada). Jika logo belum diunggah, tag gambar Open Graph/Twitter tidak ditampilkan.

## Catatan Penting

- **Ganti database** cukup dengan mengubah `DATABASE_URL` lalu menjalankan `npm run migrate` dan restart. Tidak ada kode yang perlu diubah.
- **Tanpa `.env`**: aplikasi tetap jalan dengan default (`DATABASE_URL` wajib ada; variabel lain memakai nilai bawaan).
- **Nama madrasah, logo sekolah, istilah/singkatan program (PPDB/PMB/dll.), zona waktu, periode/tahun ajaran, status & jadwal pendaftaran (dibuka / ditutup / terjadwal), pengaturan tanggal lahir (bisa diedit / dikunci mengikuti NIK), dan catatan pengumuman** tidak diatur di `.env`, melainkan dari menu **Pengaturan** di panel admin (tersimpan di tabel `pengaturan`); konten halaman **Informasi** dan **Dokumen & data** diatur dari menu **Informasi** oleh admin/operator. Saat `status_pendaftaran = terjadwal`, `jadwal_buka` dan `jadwal_tutup` (format `YYYY-MM-DDTHH:mm`) ditafsirkan pada `zona_waktu`; kedua jadwal terisi = buka di antara keduanya, hanya `jadwal_buka` = tertutup sebelum waktunya lalu terbuka sampai ditutup manual, hanya `jadwal_tutup` = terbuka sampai jadwal tutup tercapai.
- **Daftar periode PPDB** tersimpan di tabel `periode`; periode aktif disimpan di `pengaturan.tahun_ajaran`. Data pendaftar (`pendaftar.tahun_ajaran`) difilter per periode aktif, sedangkan opsi formulir (`opsi`) tetap global.
- **Daftar pilihan formulir** diatur dari menu **Kelola Pilihan** di panel admin (tersimpan di tabel `opsi_kategori` dan `opsi`).
- **Konten Informasi** (`/informasi` dan section **Dokumen & data** di beranda) diatur dari menu **Informasi** oleh admin maupun operator. Disimpan di tabel `pengaturan` pada kunci `informasi_html` dan `dokumen_data_html`; default bawaan ada di `src/lib/informasi.js` dan otomatis diisi saat start bila belum ada. Editor teks kaya berjalan di browser tanpa CDN (`public/js/editor.js`), dan HTML disanitasi di server dengan `sanitize-html` (whitelist tag/gaya; script, event handler, dan tautan `javascript:`/`data:` dibuang; tautan luar diberi `target="_blank" rel="noopener noreferrer"`). Form Pengaturan situs tidak menimpa kedua kunci ini. Versi `sanitize-html` dipin tepat `2.17.0` (memakai `htmlparser2@^8` yang CJS) agar tidak gagal `ERR_REQUIRE_ESM` di Vercel; jangan longgarkan ke `^` tanpa memeriksa kompatibilitas CommonJS.
- **Akun panel** tersimpan di tabel `users` dengan kolom `role` (`admin` atau `operator`). Akun dari `ADMIN_USERNAME` di `.env` selalu disinkronkan sebagai `admin` saat start. Operator dapat mengakses **Data Pendaftar** dan **Informasi**; menu Pengaturan, Kelola Pilihan, Periode, Kelola Pengguna, dan Log Audit ditolak untuk operator.
- **Log audit** tersimpan di tabel `audit_log` (`user_id`, `username`, `role`, `aksi`, `detail`, `ip`, `user_agent`, `created_at`). Penulisan log bersifat best-effort: kegagalan mencatat log tidak menggagalkan aksi utama, dan password tidak pernah dicatat. Log dapat dilihat admin di menu **Log Audit**.

## Catatan Barcode QR & Pemindai

- QR di halaman sukses (`/sukses/:ref`) dibuat server dengan pustaka `qrcode` dan berisi URL absolut `${protocol}://${host}/status?ref=<reference_id>&nisn=<nisn>` — host mengikuti alamat yang dipakai saat halaman dibuka (mis. `localhost:3000` saat pengembangan). Karena itu QR yang diunduh dari `localhost` hanya cocok untuk host tersebut; di produksi gunakan domain publik agar QR bisa dipindai dari ponsel.
- Pemindai di halaman `/status` memakai `jsQR` (file statis `public/vendor/jsQR.js`, disalin dari `node_modules/jsqr/dist/jsQR.js`). Mendukung unggah gambar barcode (tanpa izin khusus) dan kamera (`getUserMedia`), yang di browser hanya aktif pada HTTPS atau `localhost`.
- Bila memperbarui paket `jsqr`, salin ulang `node_modules/jsqr/dist/jsQR.js` ke `public/vendor/jsQR.js`.

## Data Wilayah (Provinsi s.d. Kelurahan/Desa)

- Sumber data: file seed `data/wilayah_rows.csv.gz` di dalam project (format CSV `id,kode,nama`, kode Kemendagri; fallback `wilayah_rows.csv` di root bila ada).
- Tabel: `wilayah` (`kode` sebagai primary key, `nama`, `tingkat` 1=provinsi / 2=kabupaten/kota / 3=kecamatan / 4=kelurahan/desa, `kode_induk`).
- Impor berjalan otomatis saat `npm run migrate`, `npm run seed`, atau saat aplikasi start, hanya jika tabel `wilayah` masih kosong.
- Formulir pendaftaran memuat pilihan bertingkat lewat API `GET /api/wilayah/:kode/anak` (anak wilayah dari suatu kode). Pilihan disimpan di `pendaftar` sebagai kode + nama snapshot: `provinsi_kode`, `provinsi`, `kabupaten_kode`, `kabupaten`, `kecamatan_kode`, `kecamatan`, `kelurahan_kode`, `kelurahan`.
- Validasi server memastikan kode yang dikirim ada di master dan cocok dengan induknya (kabupaten harus di bawah provinsi terpilih, dst.).
- Data wilayah tidak dikelola dari menu **Kelola Pilihan**; untuk memperbarui master wilayah, perbarui data di database lalu ekspor ulang seed dengan `node scripts/export-wilayah.js` (atau ganti `data/wilayah_rows.csv.gz`), lalu kosongkan tabel `wilayah` (atau `npm run migrate -- --fresh`) dan jalankan migrasi ulang.
