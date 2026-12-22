# Panduan Instalasi

## 1. Persiapan

- **Node.js 18 atau lebih baru** (cek dengan `node -v`)
- Database salah satu:
  - PostgreSQL (lokal atau cloud seperti Neon/Supabase)
  - MySQL 5.7+/8.x
  - MariaDB 10.3+
- Belum perlu membuat tabel secara manual — aplikasi membuatkannya otomatis.

## 2. Ambil kode & install dependency

```bash
cd PPDB
npm install
```

## 3. Siapkan file `.env`

Salin `.env.example` menjadi `.env`, lalu sesuaikan minimal `DATABASE_URL`:

```env
# PostgreSQL
DATABASE_URL=postgresql://user:password@host:5432/nama_db?sslmode=require

# atau MySQL
# DATABASE_URL=mysql://user:password@host:3306/nama_db

# atau MariaDB
# DATABASE_URL=mariadb://user:password@host:3306/nama_db

SESSION_SECRET=string-acak-panjang
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
ADMIN_NAMA=Administrator
PORT=3000
```

Penjelasan lengkap setiap variabel ada di [CONFIG.md](CONFIG.md).

> Untuk Neon/PostgreSQL cloud, sertakan `?sslmode=require` pada `DATABASE_URL`.

## 4. Siapkan database

```bash
npm run migrate
```

Perintah ini akan:
1. Membuat tabel `wilayah`, `opsi_kategori`, `opsi`, `users`, `pengaturan`, `pendaftar` jika belum ada
2. Menambahkan kolom wilayah (`provinsi_kode`, `provinsi`, `kabupaten_kode`, `kabupaten`, `kecamatan_kode`, `kecamatan`, `kelurahan_kode`, `kelurahan`) ke tabel `pendaftar` bila database dibuat sebelum fitur wilayah ada
3. Mengimpor data wilayah dari seed bawaan `data/wilayah_rows.csv.gz` ke tabel `wilayah` bila tabel tersebut masih kosong (34 provinsi, 514 kabupaten/kota, 7.230 kecamatan, 83.441 kelurahan/desa)
4. Mengisi daftar pilihan awal (agama, hobi, cita-cita, dll.)
5. Mengisi pengaturan situs bawaan
6. Membuat akun admin dari `ADMIN_USERNAME` + `ADMIN_PASSWORD`

Perintah ini aman dijalankan berulang kali. Saat `npm start`/`npm run dev`, langkah yang sama juga dijalankan otomatis.

> **Data wilayah:** seed master wilayah sudah disertakan di project pada `data/wilayah_rows.csv.gz` (kolom `id,kode,nama`), jadi instalasi di mesin lain langsung terisi otomatis. Impor pertama kali membutuhkan koneksi database aktif beberapa detik; setelah tabel `wilayah` terisi, impor tidak diulang. Jika ada `wilayah_rows.csv` mentah di root, file itu dipakai sebagai fallback.

**Reset total (hapus semua data):**

```bash
npm run migrate -- --fresh
```

## 5. Jalankan aplikasi

```bash
npm run dev     # mode pengembangan (auto-restart saat file berubah)
# atau
npm start       # mode biasa / produksi
```

Buka:
- Situs publik: http://localhost:3000
- Panel admin: http://localhost:3000/admin

## 6. Ganti ke database lain (MySQL/MariaDB)

Tidak perlu install ulang atau ubah kode. Cukup:

1. Siapkan database kosong di MySQL/MariaDB.
2. Ubah `DATABASE_URL` di `.env` (lihat contoh di langkah 3).
3. Jalankan `npm run migrate`.
4. Restart aplikasi (`npm start`).

## Masalah yang Sering Muncul

| Gejala | Penyebab & solusi |
| --- | --- |
| `[db] Gagal terhubung` | Periksa `DATABASE_URL`, pastikan database berjalan dan bisa diakses dari jaringan Anda. Untuk Neon, pastikan ada `?sslmode=require`. |
| `Protokol DATABASE_URL tidak dikenali` | Awali URL dengan `postgresql://`, `mysql://`, atau `mariadb://`. |
| Login admin gagal setelah ganti password di `.env` | Restart aplikasi — password admin disinkronkan dari `.env` saat start. |
| Port 3000 sudah dipakai | Ubah `PORT` di `.env`. |
| Foto gagal diunggah | Pastikan folder `uploads/` dapat ditulis dan ukuran file ≤ `UPLOAD_MAX_MB`. |
| Dropdown provinsi kosong / data wilayah tidak ada | Pastikan `data/wilayah_rows.csv.gz` ada di project lalu jalankan `npm run migrate` (atau restart aplikasi). Cek tabel `wilayah` berisi 91.219 baris. |
