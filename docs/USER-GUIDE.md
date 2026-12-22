# Panduan Pengguna

Panduan ini menjelaskan cara memakai website PPDB langkah demi langkah, untuk **pendaftar** dan **panitia/admin**.

---

## Bagian 1 — Untuk Pendaftar

### 1.1 Melihat informasi di beranda

1. Buka alamat website PPDB (mis. `http://localhost:3000`).
2. Di bagian atas Anda akan melihat nama madrasah, tahun ajaran, serta menu **Beranda**, **Informasi**, **Statistik**, **Cek Status**, dan tombol **Isi Formulir**. Di bagian utama beranda tersedia tombol **Daftar Sekarang** dan **Cek Status Pendaftaran**.
3. Gulir ke bawah untuk melihat:
   - **Pilihan Peminatan** yang tersedia
   - **Hal yang perlu disiapkan** (daftar data yang harus disiapkan, termasuk section **Dokumen & data** yang dapat diperbarui panitia)
   - **Informasi penting** dan kontak panitia
4. Klik menu **Informasi** untuk membuka halaman **Informasi Pendaftaran** (`/informasi`) berisi penjelasan lengkap jadwal, dokumen, dan alur pendaftaran.

Jika pendaftaran sedang ditutup, tombol berubah menjadi tanda "Pendaftaran Sedang Ditutup" dan halaman formulir akan menampilkan pemberitahuan.

### 1.2 Mengisi formulir pendaftaran

1. Klik tombol **Daftar Sekarang** di beranda (atau **Isi Formulir** di menu atas).
2. Formulir terdiri dari 5 bagian. Anda bisa melompat ke bagian tertentu dengan klik tombol bernomor di bawah judul halaman.
3. Lengkapi semua kolom bertanda bintang merah `*`:

   **Bagian 1 — Data Diri**
   - Nama Lengkap, NISN (10 angka), NIK (16 angka)
   - Tempat & Tanggal Lahir, Email (boleh dikosongkan)
     - Saat NIK valid (16 digit dan tanggal lahir di dalamnya wajar), **Tanggal Lahir terisi otomatis** dari NIK. Contoh: NIK `3201011205100001` → 12 Mei 2010; untuk perempuan tanggal pada NIK ditambah 40 (mis. `53` → tanggal 13).
     - Pada NIK yang sama, **Jenis Kelamin** juga terpilih otomatis (Laki-laki untuk tanggal biasa, Perempuan untuk tanggal + 40).
     - Jika di Pengaturan **Tanggal Lahir Bisa Diedit = Aktif**, tanggal lahir dan jenis kelamin masih bisa diubah manual. Jika **Nonaktif**, keduanya tidak bisa diedit dan isian Data Diri selain NIK baru terbuka setelah NIK valid.
   - Agama, Hobi, Cita-cita
   - Jumlah Saudara dan Anak Ke-

   **Bagian 2 — Tempat Tinggal & Ekonomi**
   - **Provinsi → Kabupaten/Kota → Kecamatan → Kelurahan/Desa**: pilih berurutan dari atas ke bawah. Kolom bawah baru bisa dipilih setelah kolom di atasnya dipilih. Bila provinsi diganti, pilihan kabupaten/kecamatan/kelurahan akan dikosongkan otomatis.
   - Jenis Tempat Tinggal, Alamat Tinggal (jalan, nomor rumah, RT/RW), Kode Pos (opsional)
   - Transportasi ke Madrasah, Jarak Rumah dengan Madrasah
   - Penghasilan Orang Tua/Wali per Bulan
   - Nomor KK (16 angka), Nomor KIP (opsional)

   **Bagian 3 — Orang Tua & Wali**
   - Data Ayah: nama, NIK, tanggal lahir, agama, pekerjaan, pendidikan, no. HP. Jika NIK Ayah diisi valid, tanggal lahir Ayah terisi otomatis dari NIK.
   - Data Ibu: sama seperti ayah; NIK Ibu yang valid juga mengisi tanggal lahir Ibu otomatis.
   - Data Wali: pilih **Hubungan dengan Wali** terlebih dahulu.
     - Jika memilih **Ayah** atau **Ibu**, seluruh kolom data wali (nama, NIK, tanggal lahir, agama, pekerjaan, pendidikan, no. HP) **terisi otomatis mengikuti data Ayah/Ibu** dan tidak dapat diubah. Perubahan pada data Ayah/Ibu langsung tersalin ke data wali.
     - Jika memilih **Paman, Bibi, Kakek, Nenek, atau Saudara**, kolom wali bebas diisi dan nama wali **wajib** diisi. NIK Wali yang valid tetap mengisi tanggal lahir wali otomatis.

   **Bagian 4 — Nilai Rapor Semester 1–5**
   - Isi nilai 0–100 untuk Bahasa Indonesia, IPA, IPS, dan Matematika pada setiap semester.
   - Kolom **Rata-rata** terisi otomatis.

   **Bagian 5 — Sekolah Asal & Peminatan**
   - NPSN Sekolah Asal (8 angka), Nama Sekolah Asal
   - **Status Sekolah Asal**: pilih **Negeri** atau **Swasta**
   - **Pilihan Peminatan**: pilih salah satu
   - Alamat Sekolah Asal
   - Pas Foto (opsional): di bawah kolom tampil **pratinjau foto contoh** (`pratinjau-foto.png`). Klik **Choose File**, pilih foto JPG/PNG/WEBP maksimal 2 MB — pratinjau langsung berganti menampilkan foto yang Anda pilih. Jika file dibatalkan atau terlalu besar, pratinjau kembali ke foto contoh.
4. Centang pernyataan kebenaran data di bagian bawah.
5. Klik **Kirim Pendaftaran**.

Jika ada isian yang salah atau kosong, halaman akan kembali ke formulir dengan keterangan merah di kolom yang bermasalah. Perbaiki lalu klik **Kirim Pendaftaran** lagi.

### 1.3 Setelah berhasil mengirim

1. Anda akan diarahkan ke halaman **Pendaftaran Berhasil Dikirim**.
2. Catat **Nomor Pendaftaran** Anda (contoh: `PPDB-20262027-A1B2C3`). Klik tombol **Salin** untuk menyalinnya.
3. Di kartu **Cek Status Cepat** Anda mendapat tiga cara mengecek status nanti:
   - **Barcode QR** — pindai dengan kamera ponsel untuk langsung membuka halaman status Anda, atau klik **Unduh Barcode** untuk menyimpan gambarnya (`barcode-<nomor pendaftaran>.png`).
   - **Link cek status** lengkap (`/status?ref=...&nisn=...`) — klik **Buka Link Cek Status** atau **Salin Link**.
   - Catat nomor pendaftaran dan NISN Anda untuk pengecekan manual.
4. Klik **Kembali ke Beranda** jika sudah selesai.
5. NISN dan NIK yang sama tidak dapat didaftarkan dua kali. Jika terjadi kesalahan data, hubungi panitia.

> Catatan: barcode dan link cek status memuat alamat situs yang sedang Anda buka. Barcode yang dibuat saat membuka situs lewat `http://localhost:3000` hanya berlaku di komputer/server itu; untuk dipakai di ponsel, buka situs lewat alamat domain/IP yang bisa diakses ponsel lalu unduh ulang barcode-nya.

### 1.4 Melihat statistik pendaftar

1. Klik menu **Statistik** di bagian atas.
2. Halaman menampilkan kartu ringkasan: **Total Pendaftar**, **Menunggu Verifikasi**, **Terverifikasi**, **Diterima**, dan **Ditolak** untuk tahun ajaran yang sedang aktif.
3. Di bawahnya ada **Grafik Pendaftar per Asal Sekolah** (batang horizontal) beserta tabel rincian jumlah dan persentase tiap sekolah asal.
4. Statistik diperbarui otomatis setiap ada pendaftar baru.

### 1.5 Mengecek status pendaftaran

1. Klik menu **Cek Status** di bagian atas (atau tombol **Cek Status Pendaftaran** di beranda).
2. Ada dua cara mengisi data:
   - **Manual**: isi **Nomor Pendaftaran** dan **NISN** Anda, lalu klik **Cek Status**.
   - **Pindai Barcode**: buka kartu **Pindai Barcode Cek Status**:
     - **Unggah Gambar Barcode** — pilih file gambar barcode yang sudah Anda unduh/simpan (PNG/JPG). Bila terbaca, formulir terisi dan status langsung ditampilkan.
     - **Pindai dengan Kamera** — izinkan akses kamera, lalu arahkan kamera ke barcode. Pindai otomatis berhenti setelah barcode terbaca (bisa juga dihentikan dengan **Hentikan Kamera**). Kamera browser hanya aktif di `https://` atau `localhost`.
3. Hasil akan menampilkan:
   - Status terbaru: **Menunggu Verifikasi**, **Terverifikasi**, **Diterima**, atau **Ditolak**
   - Garis waktu proses (dikirim → verifikasi → hasil seleksi)
   - Ringkasan data Anda (nama, NISN, asal sekolah, peminatan, waktu daftar)

Jika data tidak ditemukan, periksa kembali nomor pendaftaran dan NISN. Jika gambar tidak memuat barcode yang dikenali, akan muncul pesan kesalahan dan Anda tetap berada di halaman Cek Status.

---

## Bagian 2 — Untuk Admin / Panitia

### 2.1 Masuk ke panel admin

1. Buka `http://localhost:3000/admin` (atau klik tautan **Masuk Admin** di bagian bawah halaman).
2. Isi **Username** dan **Password** (default dari `.env`: `admin` / `admin123`).
3. Klik **Masuk**.
4. Setelah berhasil, Anda berada di halaman **Dashboard**.

> **Role pengguna:** **Admin** dapat membuka semua menu (Data Pendaftar, Informasi, Kelola Pilihan, Pengaturan, Kelola Pengguna, Log Audit). **Operator** dapat mengelola **Data Pendaftar** (detail, ubah status, hapus, aksi massal, export CSV) dan **Informasi** (halaman `/informasi` serta section Dokumen & data di beranda). Menu lain otomatis disembunyikan dan tetap ditolak server bila diakses langsung.

> Mengganti password admin dari `.env`: ubah `ADMIN_PASSWORD` di file `.env`, lalu restart aplikasi. Password akun lain dapat direset dari menu **Kelola Pengguna**.

### 2.2 Melihat dashboard

Dashboard menampilkan:
- **Total Pendaftar**, **Menunggu Verifikasi**, **Terverifikasi**, dan **Diterima** (beserta jumlah ditolak)
- **Pendaftar Terbaru** — klik nama atau nomor pendaftaran untuk membuka detail
- **Ringkasan & Pintasan** — tombol cepat ke verifikasi, kelola informasi, kelola pilihan, pengaturan, dan export CSV

### 2.3 Mengelola data pendaftar

1. Klik menu **Data Pendaftar** di sidebar.
2. Gunakan kotak pencarian untuk mencari berdasarkan nama, NISN, NIK, nomor pendaftaran, sekolah asal, atau nama orang tua.
3. Gunakan dropdown **Status** untuk menyaring berdasarkan status, lalu klik **Terapkan** (atau **Reset** untuk menghapus filter). Daftar hanya menampilkan pendaftar dari **periode aktif**; untuk melihat periode lain, aktifkan periodenya dulu di menu Pengaturan.
4. **Aksi massal**: centang kotak di kiri beberapa baris (atau centang judul kolom untuk memilih semua di halaman itu), lalu:
   - **Ubah Status Terpilih** — pilih status tujuan (Menunggu Verifikasi / Terverifikasi / Diterima / Ditolak) pada dropdown di samping tombol, lalu klik **Ubah Status Terpilih**. Semua data terpilih langsung berubah status.
   - **Hapus Terpilih (N)** — klik lalu setujui konfirmasi. Data beserta fotonya dihapus permanen.
4. Klik **Detail** pada salah satu baris untuk membuka data lengkap pendaftar.
5. Di halaman detail:
   - **Mengubah status**: pilih status pada dropdown di panel **Tindakan** lalu klik **Simpan Status**. Status berubah menjadi **Menunggu Verifikasi / Terverifikasi / Diterima / Ditolak** dan langsung terlihat oleh pendaftar di halaman Cek Status.
   - **Melihat foto**: klik gambar pas foto untuk membuka ukuran penuh.
   - **Menghapus pendaftar**: klik **Hapus Pendaftar** di panel kanan bawah, lalu setujui konfirmasi. Data dan foto akan dihapus permanen.
   - **Kembali**: klik **← Kembali ke Daftar**.
6. **Export CSV**: pada halaman Data Pendaftar, klik **⬇ Export CSV**. File CSV berisi seluruh data pendaftar periode aktif sesuai filter aktif (termasuk kolom Provinsi, Kabupaten/Kota, Kecamatan, Kelurahan/Desa) dan dapat dibuka di Excel.

### 2.4 Menambah, mengubah, menghapus, dan mengurutkan pilihan formulir

1. Klik menu **Kelola Pilihan** di sidebar.
2. Anda akan melihat kartu-kartu kategori: Agama, Hobi, Cita-cita, Jenis Tempat Tinggal, Transportasi, Jarak Rumah dengan Madrasah, Hubungan dengan Wali, Pendidikan Terakhir, Penghasilan per Bulan, Status Sekolah, dan Pilihan Peminatan.
3. Untuk **menambah** pilihan: ketik nama pilihan pada kolom "Tambah pilihan baru..." di bawah daftar kategori, lalu klik **+ Tambah**.
4. Untuk **mengubah** pilihan: ubah teks pada kolom pilihan, lalu klik **Simpan**.
5. Untuk **menghapus** pilihan: klik **Hapus**, lalu setujui konfirmasi.
6. Untuk **mengurutkan**: klik tombol panah **↑** atau **↓** di sebelah kiri pilihan.
7. Setiap berhasil/gagal, muncul pesan notifikasi di pojok kanan atas.
8. **Status Sekolah** bertanda 🔒 **Tetap**: hanya berisi **Negeri** dan **Swasta**, tidak bisa ditambah, diubah, dihapus, atau diurutkan.

Catatan:
- Perubahan pilihan langsung berlaku pada formulir pendaftaran.
- Nama pilihan tidak boleh sama dalam satu kategori.
- Menghapus atau mengubah pilihan tidak mengubah data pendaftar yang sudah masuk (data lama tersimpan sebagai teks).

### 2.5 Mengelola halaman Informasi (admin & operator)

1. Klik menu **Informasi** di sidebar (tersedia untuk admin dan operator).
2. Di panel **Halaman Informasi Pendaftaran**, sunting isi utama halaman publik `/informasi` memakai toolbar editor:
   - **Urungkan / Ulangi**, **Gaya paragraf** (Paragraf, Teks biasa, Judul 2–4, Kutipan)
   - **Jenis font** dan **Ukuran font**
   - **Tebal**, *miring*, <u>garis bawah</u>, ~~coret~~, dan **warna teks**
   - **Daftar poin**, **daftar bernomor**, serta perataan kiri/tengah/kanan/rata
   - **Sisipkan tautan** (hanya `http/https`, `mailto:`, `tel:`, `/`, atau `#`), **putus tautan**, **garis pemisah**, dan **hapus format**
3. Di panel **Section “Dokumen & data” di Beranda**, sunting konten kartu **Dokumen & data** yang tampil di bagian “Alur & Ketentuan” beranda. Biasanya berupa daftar poin.
4. Klik **Simpan Informasi**. Perubahan langsung tampil di halaman publik. Jika isi kosong, penyimpanan ditolak dan pesan kesalahan ditampilkan.
5. Demi keamanan, HTML disaring di server: tag yang tidak diizinkan, script, atribut event, dan tautan berbahaya dibuang otomatis; tautan luar diberi `target="_blank" rel="noopener noreferrer"`.
6. Gunakan tombol **Lihat Halaman Informasi ↗** dan **Lihat Beranda ↗** untuk memeriksa hasil setelah menyimpan.

### 2.6 Mengubah pengaturan situs

1. Klik menu **Pengaturan** di sidebar.
2. Di panel **Periode PPDB (Tahun Ajaran)**:
   - **Menambah periode**: isi tahun ajaran baru (format `YYYY/YYYY` dan berurutan, contoh `2027/2028`) lalu klik **+ Tambah & Aktifkan Periode**. Periode baru langsung aktif dan datanya kosong; data periode lama tetap tersimpan dan tampil lagi bila periodenya diaktifkan kembali. Pilihan formulir tetap global.
   - **Mengaktifkan periode lain**: klik **Aktifkan** pada baris periode.
   - **Menghapus periode**: klik **Hapus** pada periode yang belum memiliki data pendaftar. Periode yang masih berisi data tidak dapat dihapus — aktifkan periode itu, hapus datanya lewat hapus massal di Data Pendaftar, lalu hapus periodenya.
3. Di panel **Identitas Madrasah**:
   - **Logo Sekolah** — unggah file JPG/PNG/WEBP untuk menggantikan logo bawaan di header, footer, halaman login admin, dan sidebar admin. Centang **Hapus logo sekolah** untuk kembali ke logo bawaan.
   - **Nama Madrasah / Sekolah**, **Alamat**, **Telepon**, **Email** — tampil di beranda, footer, dan halaman lain
4. Di panel **Pendaftaran**:
   - **Istilah / Singkatan Program** — singkatan yang tampil di logo, judul, halaman admin, dan awalan nomor pendaftaran baru (mis. `PPDB`, `PMB`, `SPMB`). Hanya huruf dan angka, 2–16 karakter; otomatis huruf kapital. Nomor pendaftaran yang sudah terbuat tidak berubah
   - **Zona Waktu** — pilih WIB/WITA/WIT; semua tampilan waktu (waktu daftar, jadwal, CSV) mengikuti zona ini
   - **Status Pendaftaran** — **Dibuka** (selalu buka), **Ditutup** (halaman `/daftar` dan `/status` menampilkan pemberitahuan bahwa pendaftaran sedang ditutup), atau **Terjadwal**
   - **Jadwal Buka / Jadwal Tutup** (khusus Terjadwal, mengikuti zona waktu): bila keduanya terisi, pendaftaran buka di antara jadwal buka dan tutup. Bila hanya jadwal buka yang terisi, pendaftaran tertutup sebelum waktunya lalu terbuka sampai Anda menutupnya manual. Bila hanya jadwal tutup yang terisi, pendaftaran terbuka terus sampai jadwal tutup tercapai. Minimal salah satu jadwal harus diisi, dan jadwal tutup harus setelah jadwal buka.
   - **Tanggal Lahir Bisa Diedit** — **Aktif**: tanggal lahir siswa, ayah, ibu, dan wali terisi otomatis dari NIK yang valid namun tetap bisa diedit. **Nonaktif**: kolom tanggal lahir dikunci dan selalu dihitung dari NIK; di bagian Data Diri, isian selain NIK baru terbuka setelah NIK siswa valid.
   - **Catatan / Informasi untuk Pendaftar** — tampil di beranda dan halaman sukses
5. Klik **Simpan Pengaturan**.
6. Jika format tidak valid (mis. jadwal tutup sebelum jadwal buka, atau zona waktu tidak dikenal), pesan kesalahan merah akan muncul dan pengaturan tidak disimpan.

### 2.7 Kelola pengguna (khusus admin)

1. Klik menu **Kelola Pengguna** di sidebar.
2. Halaman ini menampilkan semua akun panel beserta role-nya.
3. Untuk **menambah akun**: isi **Nama Lengkap**, **Username** (3–32 karakter huruf kecil/angka/titik/garis bawah/tanda hubung), **Password** (minimal 6 karakter), pilih role **Operator** (Data Pendaftar & Informasi) atau **Admin** (akses penuh), lalu klik **+ Tambah Pengguna**.
4. Untuk **mengubah** akun: klik **Ubah** pada baris pengguna. Anda dapat mengganti nama, role, dan mengisi **Password Baru** bila ingin mereset password (kosongkan bila tidak diubah).
5. Untuk **menghapus** akun: klik **Hapus** lalu setujui konfirmasi. Akun sendiri, akun admin dari `.env`, dan admin terakhir tidak dapat dihapus/diturunkan role-nya.
6. Perubahan role langsung berlaku pada permintaan berikutnya, sehingga operator yang baru dijadikan admin tidak perlu menunggu lama (disarankan login ulang untuk memastikan).

### 2.8 Melihat log audit (khusus admin)

1. Klik menu **Log Audit** di sidebar.
2. Setiap aksi admin/operator tercatat: waktu, pengguna, role, aksi, detail, dan IP.
3. Gunakan kotak pencarian (username/aksi/detail) dan filter **Role**, lalu klik **Terapkan**.
4. Catatan meliputi login berhasil/gagal, logout, akses menu yang ditolak, perubahan status/hapus/aksi massal pendaftar, export CSV, perubahan pilihan, pengaturan, periode, pengguna, dan penyimpanan **Informasi** (hanya panjang konten, bukan isi teksnya). Password tidak pernah disimpan di log.

### 2.9 Keluar dari panel admin

Klik tombol **Keluar** di bagian kiri bawah sidebar. Anda akan kembali ke halaman login.

---

## Alur Kerja Panitia yang Disarankan

1. Atur **Pengaturan** (nama madrasah, tahun ajaran, kontak) dan lengkapi menu **Informasi** (halaman `/informasi` serta section Dokumen & data di beranda) sebelum membuka pendaftaran.
2. Periksa **Kelola Pilihan** dan sesuaikan daftar pilihan dengan kebijakan madrasah.
3. Buka pendaftaran (Status Pendaftaran = **Dibuka**).
4. Pantau dashboard setiap hari; buka pendaftar berstatus **Menunggu Verifikasi** untuk diperiksa.
5. Ubah status menjadi **Terverifikasi**, lalu **Diterima** atau **Ditolak** setelah seleksi.
6. Unduh **Export CSV** untuk arsip atau laporan.
