# Website PPDB

Website **Penerimaan Peserta Didik Baru (PPDB)** berbasis Node.js untuk madrasah/sekolah. Pendaftar mengisi formulir secara daring, mendapatkan nomor pendaftaran unik, dan dapat mengecek status seleksi. Panitia mengelola data, status, pilihan formulir, dan pengaturan situs melalui panel admin.

Satu basis kode dapat digunakan dengan **PostgreSQL, MySQL, atau MariaDB** — cukup ganti `DATABASE_URL` di `.env`.

## Fitur

**Halaman publik**
- Beranda dengan informasi madrasah, alur pendaftaran, section **Dokumen & data** yang dapat diedit, pilihan peminatan, dan kontak panitia
- Halaman **Informasi Pendaftaran** publik (`/informasi`): konten bebas yang dikelola admin/operator dengan editor teks kaya (judul, paragraf, tebal/miring/garis bawah/coret, jenis & ukuran font, warna, daftar, perataan, tautan, garis pemisah)
- Halaman **Statistik** publik (`/statistik`): jumlah pendaftar tahun ajaran aktif (total + rincian per status) dan grafik jumlah pendaftar per asal sekolah
- Navigasi atas: Beranda, Informasi, Statistik, Cek Status, dan satu tombol **Isi Formulir**
- Formulir pendaftaran 5 bagian: data diri, tempat tinggal & ekonomi, orang tua & wali, nilai rapor semester 1–5 (rata-rata otomatis), sekolah asal & peminatan
- Pilihan wilayah bertingkat di bagian tempat tinggal: **Provinsi → Kabupaten/Kota → Kecamatan → Kelurahan/Desa** (data master Kemendagri dari seed bawaan `data/wilayah_rows.csv.gz`, diimpor ke tabel `wilayah`)
- Validasi lengkap di server (NISN 10 digit, NIK/KK 16 digit, nilai 0–100, keunikan NISN & NIK, kecocokan kode wilayah dengan induknya, dsb.)
- **Tanggal lahir & jenis kelamin otomatis dari NIK**: NIK siswa, ayah, ibu, dan wali divalidasi (16 digit + tanggal lahir yang dikodekan); bila valid, tanggal lahir terisi otomatis, dan untuk siswa jenis kelamin ikut terpilih otomatis. Admin dapat mengatur apakah tanggal lahir (dan jenis kelamin siswa) boleh diedit atau dikunci sepenuhnya mengikuti NIK
- **Data wali mengikuti Ayah/Ibu**: bila hubungan wali dipilih Ayah atau Ibu, seluruh data wali tersalin otomatis dari data ayah/ibu dan terkunci; bila hubungan lain, data wali bebas diisi
- Upload pas foto opsional (JPG/PNG/WEBP) dengan pratinjau foto contoh `public/img/pratinjau-foto.png` yang berganti ke foto pilihan pendaftar. File disimpan di folder lokal `uploads/` atau ke object storage S3-compatible (Neon Object Storage, Supabase Storage, AWS S3, R2, MinIO) lewat `.env`
- Halaman sukses berisi nomor pendaftaran yang bisa disalin, **link cepat cek status** (`/status?ref=...&nisn=...`), serta **barcode QR** yang bisa diunduh (PNG) atau dibuka langsung dari ponsel
- Cek status pendaftaran menggunakan nomor pendaftaran + NISN secara manual, atau **pindai barcode QR**: unggah gambar barcode yang tersimpan, atau arahkan kamera (tombol **Pindai dengan Kamera**). Garis waktu status (dikirim → verifikasi → hasil seleksi) tersusun rapi di desktop maupun ponsel
- Saat pendaftaran ditutup (manual atau di luar jadwal), halaman `/daftar` **dan** `/status` menampilkan halaman pemberitahuan yang sama (termasuk informasi jadwal buka/tutup bila dijadwalkan)
- Logo sekolah dapat diunggah di Pengaturan dan otomatis menggantikan logo bawaan pada header, footer, halaman login admin, dan sidebar admin
- Pustaka QR: `qrcode` (membuat QR di server) dan `jsqr` (memindai QR di browser; disalin ke `public/vendor/jsQR.js`)
- **SEO ramah mesin pencari**: judul & deskripsi unik per halaman, canonical, Open Graph/Twitter Card, JSON-LD (organisasi pendidikan, situs, halaman, breadcrumb), `robots.txt` dan `sitemap.xml` dinamis, redirect 301 trailing slash, serta `noindex` untuk admin, halaman sukses, hasil cek status ber-query, halaman ditutup, 404, dan error. Kompresi gzip/Brotli dan cache aset statis 30 hari (`?v=`) untuk performa lebih baik

**Panel admin (`/admin`)**
- Login multi-pengguna dengan password ter-hash (bcrypt) dan **role**: **Admin** (akses penuh) atau **Operator** (Data Pendaftar + Informasi)
- **Informasi** (admin & operator): editor teks kaya untuk mengisi halaman `/informasi` dan section **Dokumen & data** di beranda. HTML disanitasi di server (`sanitize-html`): hanya tag/gaya aman yang diizinkan, script/event handler/tautan berbahaya dibuang, tautan luar otomatis `target="_blank" rel="noopener noreferrer"`. Perubahan dicatat di Log Audit
- Dashboard statistik pendaftar per status
- Data pendaftar: pencarian, filter status, paginasi, detail lengkap, ubah status (Menunggu Verifikasi / Terverifikasi / Diterima / Ditolak), hapus, **aksi massal** (centang beberapa data lalu **Ubah Status Terpilih** ke salah satu dari 4 status atau **Hapus Terpilih**), export CSV. Semua data yang tampil mengikuti periode aktif
- **Kelola Pengguna** (khusus admin): tambah akun operator/admin, ubah nama & role, reset password, hapus akun. Akun admin dari `.env`, akun sendiri, dan admin terakhir dilindungi dari penghapusan/penurunan role
- **Log Audit** (khusus admin): catatan setiap aksi admin/operator (login berhasil/gagal, logout, akses ditolak, perubahan data pendaftar, export CSV, pilihan, pengaturan, periode, pengguna) lengkap dengan waktu, role, IP, dan detail. Password tidak pernah dicatat
- **Kelola Pilihan** (khusus admin): tambah, edit, hapus, dan urutkan semua pilihan formulir (agama, hobi, cita-cita, jenis tempat tinggal, transportasi, jarak rumah, hubungan wali, pendidikan, penghasilan, peminatan). Hanya **Status Sekolah** yang terkunci: Negeri & Swasta. Pilihan bersifat global untuk semua periode
- **Periode PPDB (Tahun Ajaran)** (khusus admin): tambah periode baru (langsung aktif dan datanya kosong), aktifkan periode lain, hapus periode kosong. Data pendaftar, dashboard, dan statistik selalu mengikuti periode aktif; NISN/NIK unik per periode
- **Pengaturan situs** (khusus admin): nama madrasah, alamat, kontak, **logo sekolah**, **istilah/singkatan program** (mis. PPDB, PMB, SPMB — dipakai di logo, judul, admin, dan awalan nomor pendaftaran), **zona waktu** (WIB/WITA/WIT), **status pendaftaran Dibuka / Ditutup / Terjadwal** dengan jadwal buka & tutup, aktif/nonaktif edit tanggal lahir, catatan pengumuman

## Teknologi

- Node.js 18+ · Express 5 · EJS
- Knex (query builder + schema builder portabel) · `pg` · `mysql2`
- `cookie-session` (sesi stateless) · `bcryptjs` · `multer` · `dotenv` · `qrcode` (QR server-side) · `jsqr` (pemindai QR di browser, di-vendor di `public/vendor/jsQR.js`) · `sanitize-html` (pembersih HTML editor)
- Tanpa build step / framework frontend; CSS & JS ditulis langsung di `public/` · `compression` (gzip/deflate/Brotli)

## Mulai Cepat

```bash
npm install
# salin .env.example menjadi .env lalu isi DATABASE_URL
npm run migrate      # membuat tabel + data awal (opsional, otomatis juga saat start)
npm run dev          # http://localhost:3000
```

- Panel admin: `http://localhost:3000/admin` (default `admin` / `admin123` dari `.env`)
- Ganti password admin melalui `ADMIN_PASSWORD` di `.env`, lalu restart aplikasi.
- Seed wilayah `data/wilayah_rows.csv.gz` (data Kemendagri, sudah termasuk di project) diimpor otomatis ke tabel `wilayah` saat `migrate`/start pertama kali (34 provinsi, 514 kabupaten/kota, 7.230 kecamatan, 83.441 kelurahan/desa). Setelah terimpor, start berikutnya tidak mengimpor ulang. Bila ada file `wilayah_rows.csv` mentah di root project, file itu dipakai sebagai fallback.

## Struktur Folder

```
src/
  server.js            entry point VPS (app.listen)
  app.js               middleware, routes, error handler
  db/knex.js           koneksi & deteksi driver database
  db/setup.js          definisi tabel + seed idempoten (termasuk impor wilayah dari CSV)
  lib/                 opsi default, validasi, wilayah, helper, upload, audit, seo
  routes/public.js     halaman publik
  routes/admin.js      panel admin
  routes/wilayah.js    API pilihan wilayah bertingkat (/api/wilayah)
  views/               template EJS (public/, admin/, partials/)
api/index.js             entry point Vercel Functions (database disiapkan sekali per cold start)
vercel.json              konfigurasi deploy Vercel (rewrite static, region, includeFiles)
public/                css/, js/, img/, vendor/ (jsQR.js)
data/wilayah_rows.csv.gz  seed data master wilayah (sumber impor tabel wilayah)
scripts/               migrate.js, seed.js
data/wilayah_rows.csv.gz  seed data master wilayah (sumber impor tabel wilayah)
uploads/               foto pendaftar & logo (mode penyimpanan lokal; mode S3 memakai bucket)
docs/                  dokumentasi lengkap
.ai/                   catatan kerja agen (GUIDE.md, STATE.md)
```

## Dokumentasi

- [docs/INSTALL.md](docs/INSTALL.md) — instalasi dari nol
- [docs/CONFIG.md](docs/CONFIG.md) — semua variabel `.env` & cara ganti database
- [docs/DEPLOY.md](docs/DEPLOY.md) — deploy ke VPS / Vercel / Render / platform lain
- [docs/USER-GUIDE.md](docs/USER-GUIDE.md) — panduan klik demi klik untuk pendaftar & admin
