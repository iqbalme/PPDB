# STATE.md | Last Update: 22 Desember 2026

## 🎯 Active Task: Peran admin/operator, kelola pengguna, dan log audit
## 📍 Status: DONE
## 📂 File Aktif: -

## ✅ Done (3 Terakhir):
- Role pengguna: `admin` (akses penuh) dan `operator` (hanya Data Pendaftar); guard server + menu sidebar/quick action menyesuaikan role, sesi disegarkan dari DB tiap request agar perubahan role/penghapusan akun langsung berlaku
- Menu **Kelola Pengguna** (admin): tambah operator/admin, ubah nama & role, reset password, hapus akun; akun `.env`, akun sendiri, dan admin terakhir dilindungi
- **Log Audit** (admin): login berhasil/gagal, logout, akses ditolak, aksi pendaftar/CSV/pilihan/pengaturan/periode/pengguna; best-effort via `src/lib/audit.js`, tanpa password

## 🔨 Todo Aktif:
- [ ] (opsional) ganti nama madrasah & tahun ajaran di menu Pengaturan
- [ ] (opsional) ganti ADMIN_PASSWORD di .env sebelum produksi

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
- Tes role: 34/34 lulus (admin/operator, guard, CRUD pengguna, reset password, audit, data uji pendaftar dibuat & dibersihkan); handler Vercel 5/5

## ⏭️ Next Step:
Jalankan `npm run dev`, buka http://localhost:3000, lalu login admin di /admin untuk menambah operator lewat menu Kelola Pengguna.
