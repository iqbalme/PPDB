# STATE.md | Last Update: 22 Desember 2026

## 🎯 Active Task: Barcode QR & pemindai di halaman Cek Status + perbaikan layout timeline
## 📍 Status: DONE
## 📂 File Aktif: -

## ✅ Done (3 Terakhir):
- Halaman sukses `/sukses/:ref`: kartu Cek Status Cepat berisi QR barcode (data URL PNG), tombol Unduh Barcode (`barcode-<ref>.png`), link cek status absolut, dan Salin Link
- Halaman `/status`: pemindai barcode (unggah gambar atau kamera via `getUserMedia` + `jsQR`); payload QR berupa URL `/status?ref=...&nisn=...` atau teks `PPDB-...|NISN`; setelah terbaca form terisi dan langsung menampilkan hasil
- Layout timeline status diperbaiki: desktop garis penghubung di baris titik dengan judul/keterangan di bawah titik; mobile ≤860px garis vertikal di kiri di bawah titik — tidak lagi memotong teks

## 🔨 Todo Aktif:
- [ ] (opsional) ganti nama madrasah & tahun ajaran di menu Pengaturan
- [ ] (opsional) ganti ADMIN_PASSWORD di .env sebelum produksi
- [ ] (opsional) tambah fitur cetak bukti pendaftaran / manajemen akun admin

## 🧠 Konteks Penting:
- Database aktif: PostgreSQL (Neon) via DATABASE_URL di .env
- Akun admin awal: admin / admin123 (dari env ADMIN_USERNAME/ADMIN_PASSWORD, disinkronkan saat start)
- Kategori `status_sekolah` terkunci: hanya Negeri & Swasta
- Wilayah: master di tabel `wilayah` (sumber seed `data/wilayah_rows.csv.gz`, tidak diedit dari menu Kelola Pilihan); `pendaftar` menyimpan kode + nama snapshot
- Tanggal lahir & jenis kelamin dari NIK: digit 7-12 NIK = DDMMYY (tanggal + 40 = perempuan → jenis kelamin P); pengaturan `tanggal_lahir_aktif` default `'1'`
- Wali = Ayah/Ibu: data wali selalu disamakan dengan ayah/ibu (klien & server); hubungan lain bebas
- Barcode: `qrcode` (server) + `jsqr` (klien, di-vendor di `public/vendor/jsQR.js`); QR memuat URL absolut sesuai host request. Kamera butuh HTTPS atau localhost; unggah gambar barcode bekerja di semua host
- Data dummy (jangan dihapus): Ahmad Rizky Pratama (`PPDB-20262027-12CEC2`, NISN `0099887701`) & Siti Nur Aisyah (`PPDB-20262027-4B8634`, NISN `0099887702`), keduanya status 0
- Tes: E2E 71/71, CDP barcode/scan/timeline 25/25, server-side NIK 35/35, CDP NIK 32/32, foto 8/8, CDP wilayah 14/14, CDP pratinjau foto 6/6 (22 Des 2026)

## ⏭️ Next Step:
Jalankan `npm run dev`, buka http://localhost:3000, lalu login admin di /admin dan sesuaikan Pengaturan situs.
