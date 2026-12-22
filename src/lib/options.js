'use strict';

const { INFORMASI_BAWAAN, DOKUMEN_DATA_BAWAAN } = require('./informasi');

/**
 * Definisi daftar pilihan (opsi) yang dikelola admin.
 * `terkunci: true` berarti daftar tidak bisa ditambah/dikurangi/diubah (khusus status sekolah).
 */
const KATEGORI_DEFAULTS = [
  {
    kode: 'agama',
    label: 'Agama',
    terkunci: false,
    opsi: ['Islam', 'Kristen Katolik', 'Protestan', 'Hindu', 'Budha', 'Kong Hu Cu'],
  },
  {
    kode: 'hobi',
    label: 'Hobi',
    terkunci: false,
    opsi: ['Jalan-jalan', 'Kesenian', 'Membaca', 'Menulis', 'Olahraga', 'Lainnya'],
  },
  {
    kode: 'cita_cita',
    label: 'Cita-cita',
    terkunci: false,
    opsi: [
      'Agamawan',
      'Dokter',
      'Guru/Dosen',
      'Ilmuwan',
      'PNS',
      'Politikus',
      'Seniman/Artis',
      'TNI/Polri',
      'Wiraswasta',
      'Lainnya',
    ],
  },
  {
    kode: 'jenis_tempat_tinggal',
    label: 'Jenis Tempat Tinggal',
    terkunci: false,
    opsi: ['Rumah Orang Tua', 'Rumah Keluarga', 'Rumah Kontrakan', 'Rumah Sewa', 'Kos', 'Asrama', 'Lainnya'],
  },
  {
    kode: 'transportasi',
    label: 'Transportasi',
    terkunci: false,
    opsi: ['Angkutan Umum', 'Mobil Pribadi', 'Antar Jemput Mobil Sekolah', 'Jalan Kaki', 'Motor', 'Sepeda'],
  },
  {
    kode: 'jarak_rumah',
    label: 'Jarak Rumah dengan Madrasah',
    terkunci: false,
    opsi: ['< 1 Km', '1 - 3 Km', '2 Km', '3 - 5 Km', '5 - 10 Km', '> 10 Km'],
  },
  {
    kode: 'hubungan_wali',
    label: 'Hubungan dengan Wali',
    terkunci: false,
    opsi: ['Ayah', 'Ibu', 'Paman', 'Bibi', 'Kakek', 'Nenek', 'Saudara'],
  },
  {
    kode: 'pendidikan',
    label: 'Pendidikan Terakhir (Ayah / Ibu / Wali)',
    terkunci: false,
    opsi: ['Tidak Sekolah', 'SD/Sederajat', 'SMP/Sederajat', 'SMA/SMK/Sederajat', 'D3', 'S1', 'S2', 'S3'],
  },
  {
    kode: 'penghasilan',
    label: 'Penghasilan per Bulan',
    terkunci: false,
    opsi: [
      'Tidak Berpenghasilan',
      '< Rp 1.000.000',
      'Rp 1.000.000 - Rp 2.000.000',
      'Rp 2.000.001 - Rp 5.000.000',
      'Rp 5.000.001 - Rp 10.000.000',
      '> Rp 10.000.000',
    ],
  },
  {
    kode: 'status_sekolah',
    label: 'Status Sekolah',
    terkunci: true,
    opsi: ['Negeri', 'Swasta'],
  },
  {
    kode: 'peminatan',
    label: 'Pilihan Peminatan',
    terkunci: false,
    opsi: [
      'Matematika dan Ilmu Pengetahuan Alam (Map Merah)',
      'Ilmu Pengetahuan Sosial (Map Hijau)',
      'Ilmu Budaya dan Bahasa (Map Kuning)',
    ],
  },
];

/** Daftar status pendaftar yang dipakai di seluruh aplikasi. */
const STATUS_PENDAFTAR = {
  0: { label: 'Menunggu Verifikasi', kelas: 'amber', deskripsi: 'Pendaftaran sudah masuk dan sedang menunggu diverifikasi panitia.' },
  1: { label: 'Terverifikasi', kelas: 'blue', deskripsi: 'Data pendaftaran sudah diverifikasi oleh panitia.' },
  2: { label: 'Diterima', kelas: 'green', deskripsi: 'Selamat! Peserta didik diterima di madrasah.' },
  3: { label: 'Ditolak', kelas: 'red', deskripsi: 'Mohon maaf, pendaftaran belum dapat diterima.' },
};

/** Pengaturan bawaan situs. Bisa diubah lewat menu Pengaturan di panel admin. */
const PENGATURAN_DEFAULTS = {
  nama_madrasah: 'Madrasah Aliyah Negeri 1 Contoh',
  // Singkatan program yang tampil di logo, judul, dan awalan nomor pendaftaran.
  istilah_ppdb: 'PPDB',
  alamat_madrasah: 'Jl. Pendidikan No. 1, Indonesia',
  telepon: '(021) 000-0000',
  email: 'info@madrasah.sch.id',
  tahun_ajaran: '2026/2027',
  // Dipertahankan untuk kompatibilitas; nilai sebenarnya dihitung dari status_pendaftaran + jadwal.
  pendaftaran_dibuka: '1',
  // 'dibuka' | 'ditutup' | 'terjadwal'
  status_pendaftaran: 'dibuka',
  // Format datetime-local "YYYY-MM-DDTHH:mm" mengikuti zona_waktu; boleh kosong.
  jadwal_buka: '',
  jadwal_tutup: '',
  zona_waktu: 'Asia/Jakarta',
  logo: '',
  // '1' = tanggal lahir (siswa, ayah, ibu, wali) boleh diedit setelah terisi otomatis dari NIK.
  // '0' = tanggal lahir dinonaktifkan dan selalu dihitung dari NIK.
  tanggal_lahir_aktif: '1',
  catatan_pengumuman:
    'Pastikan seluruh data yang diisi benar dan sesuai dokumen resmi. Simpan nomor pendaftaran untuk mengecek status seleksi.',
  // Konten rich text yang dapat diubah admin/operator lewat menu Informasi.
  informasi_html: INFORMASI_BAWAAN,
  dokumen_data_html: DOKUMEN_DATA_BAWAAN,
};

/** Saran isian untuk kolom yang bersifat teks bebas. */
const SARAN_PEKERJAAN = [
  'Petani', 'Pedagang', 'Wiraswasta', 'PNS', 'TNI/Polri', 'Guru', 'Dosen', 'Karyawan Swasta',
  'Buruh', 'Nelayan', 'Sopir', 'Ibu Rumah Tangga', 'Tidak Bekerja', 'Lainnya',
];

module.exports = { KATEGORI_DEFAULTS, STATUS_PENDAFTAR, PENGATURAN_DEFAULTS, SARAN_PEKERJAAN };
