'use strict';

const { normalisasiHp } = require('./helpers');
const { parseNik, isTanggalValid } = require('./nik');

const MAPEL = ['bhs_indo', 'ipa', 'ips', 'matematika'];
const SEMESTER = [1, 2, 3, 4, 5];

const MAPEL_LABEL = {
  bhs_indo: 'Bahasa Indonesia',
  ipa: 'IPA',
  ips: 'IPS',
  matematika: 'Matematika',
};

function isEmailValid(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

/**
 * Validasi & bersihkan data formulir pendaftaran.
 * @param {object} raw isi req.body
 * @param {object} opsiMap { kategori: [{nilai}] }
 * @param {object} konteks { tahunAjaran }
 * @returns {{ errors: object, data: object }}
 */
function validatePendaftar(raw, opsiMap, konteks = {}) {
  const errors = {};
  const body = raw || {};
  const data = {};
  // Pengaturan admin: bila false, tanggal lahir tidak bisa diisi manual dan selalu dihitung dari NIK.
  const tanggalLahirAktif = konteks.tanggalLahirAktif !== false;

  const teks = (key) => (typeof body[key] === 'string' ? body[key].trim() : '');
  const gagal = (key, pesan) => { if (!errors[key]) errors[key] = pesan; };

  const wajib = (key, label, max = 256, min = 1) => {
    const v = teks(key);
    data[key] = v;
    if (!v) gagal(key, `${label} wajib diisi.`);
    else if (v.length < min) gagal(key, `${label} minimal ${min} karakter.`);
    else if (v.length > max) gagal(key, `${label} maksimal ${max} karakter.`);
    return v;
  };

  const opsional = (key, max = 256) => {
    const v = teks(key);
    data[key] = v;
    if (v.length > max) gagal(key, `Maksimal ${max} karakter.`);
    return v;
  };

  const angkaBulat = (key, label, min, max) => {
    const v = teks(key);
    data[key] = v;
    if (v === '') { gagal(key, `${label} wajib diisi.`); return; }
    if (!/^-?\d+$/.test(v)) { gagal(key, `${label} harus berupa angka bulat.`); return; }
    const n = Number(v);
    if (n < min || n > max) gagal(key, `${label} harus antara ${min} dan ${max}.`);
  };

  const pilihan = (key, label, kategori) => {
    const v = teks(key);
    data[key] = v;
    const daftar = (opsiMap[kategori] || []).map((o) => o.nilai);
    if (!v) gagal(key, `${label} wajib dipilih.`);
    else if (!daftar.includes(v)) gagal(key, `Pilihan ${label} tidak valid. Silakan pilih dari daftar.`);
    return v;
  };

  const periksaTanggal = (key, label, v, minTahun) => {
    if (!isTanggalValid(v)) { gagal(key, `${label} tidak valid.`); return; }
    const [y, m, d] = v.split('-').map(Number);
    const tgl = new Date(Date.UTC(y, m - 1, d));
    const hariIni = new Date();
    if (tgl.getTime() > hariIni.getTime()) gagal(key, `${label} tidak boleh di masa depan.`);
    else if (y < minTahun) gagal(key, `${label} tidak wajar (tahun minimal ${minTahun}).`);
  };

  /**
   * Validasi tanggal lahir. Jika `dariNik` berisi hasil parseNik yang valid:
   * - saat pengaturan tanggal lahir nonaktif -> nilai selalu dihitung dari NIK (isian manual diabaikan);
   * - saat aktif -> isian manual dipakai bila ada, jika kosong dihitung dari NIK.
   */
  const tanggal = (key, label, { wajib: harus = true, minTahun = 1940, dariNik = null, pakaiNik = false } = {}) => {
    let v = teks(key);
    const hasilNik = dariNik && dariNik.valid ? dariNik.tanggal : '';

    if (pakaiNik && !tanggalLahirAktif) {
      v = hasilNik;
      data[key] = v;
      if (!v) {
        if (harus) gagal(key, `${label} tidak dapat dihitung karena NIK belum valid.`);
        return;
      }
      periksaTanggal(key, label, v, minTahun);
      return;
    }

    if (pakaiNik && !v && hasilNik) v = hasilNik;
    data[key] = v;
    if (!v) { if (harus) gagal(key, `${label} wajib diisi.`); return; }
    periksaTanggal(key, label, v, minTahun);
  };

  const nik = (key, label, harus = true) => {
    const v = teks(key);
    data[key] = v;
    if (!v) { if (harus) gagal(key, `${label} wajib diisi.`); return { valid: false }; }
    if (!/^\d{16}$/.test(v)) { gagal(key, `${label} harus 16 digit angka.`); return { valid: false }; }
    const hasil = parseNik(v);
    if (!hasil.valid) { gagal(key, `${label} tidak valid: ${hasil.alasan}`); return { valid: false }; }
    return hasil;
  };

  const hp = (key, label, harus = false) => {
    const v = normalisasiHp(teks(key));
    data[key] = v;
    if (!v) { if (harus) gagal(key, `${label} wajib diisi.`); return; }
    if (!/^0\d{9,14}$/.test(v)) gagal(key, `${label} tidak valid. Contoh: 081234567890.`);
  };

  // ===== Data pribadi =====
  wajib('nama_lengkap', 'Nama lengkap', 256, 3);
  {
    const v = teks('email');
    data.email = v;
    if (v && (v.length > 100 || !isEmailValid(v))) gagal('email', 'Format email tidak valid. Contoh: nama@email.com.');
  }
  {
    const v = teks('nisn').replace(/\s/g, '');
    data.nisn = v;
    if (!v) gagal('nisn', 'NISN wajib diisi.');
    else if (!/^\d{10}$/.test(v)) gagal('nisn', 'NISN harus 10 digit angka.');
  }
  const nikSiswa = nik('nik', 'NIK');
  wajib('tempat_lahir', 'Tempat lahir', 256, 2);
  tanggal('tanggal_lahir', 'Tanggal lahir', { wajib: true, minTahun: 1980, dariNik: nikSiswa, pakaiNik: true });
  pilihan('agama', 'Agama', 'agama');
  {
    let v = teks('jenis_kelamin');
    if (!tanggalLahirAktif) {
      // Saat tanggal lahir nonaktif, jenis kelamin ikut terkunci dan ditentukan dari NIK.
      v = nikSiswa.valid ? nikSiswa.jenisKelamin : '';
      data.jenis_kelamin = v;
      if (!v && !errors.nik) gagal('jenis_kelamin', 'Jenis kelamin tidak dapat ditentukan karena NIK belum valid.');
    } else {
      // Saat tanggal lahir aktif, pilihan manual dihormati; bila kosong ambil dari NIK.
      if (!v && nikSiswa.valid) v = nikSiswa.jenisKelamin;
      data.jenis_kelamin = v;
      if (!['L', 'P'].includes(v)) gagal('jenis_kelamin', 'Jenis kelamin wajib dipilih.');
    }
  }
  pilihan('hobi', 'Hobi', 'hobi');
  pilihan('cita_cita', 'Cita-cita', 'cita_cita');
  angkaBulat('jumlah_saudara', 'Jumlah saudara', 0, 20);
  angkaBulat('anak_ke', 'Anak ke-', 1, 20);
  pilihan('jenis_tempat_tinggal', 'Jenis tempat tinggal', 'jenis_tempat_tinggal');
  wajib('alamat_tinggal', 'Alamat tinggal', 1000, 5);
  {
    const v = teks('kode_pos');
    data.kode_pos = v;
    if (v && !/^\d{5}$/.test(v)) gagal('kode_pos', 'Kode pos harus 5 digit angka.');
  }
  pilihan('transportasi', 'Transportasi', 'transportasi');
  pilihan('jarak_rumah_madrasah', 'Jarak rumah dengan madrasah', 'jarak_rumah');
  {
    const v = teks('no_kip');
    data.no_kip = v;
    if (v && !/^\d{6,30}$/.test(v)) gagal('no_kip', 'No. KIP hanya boleh berisi angka (6-30 digit).');
  }
  {
    const v = teks('no_kk');
    data.no_kk = v;
    if (!v) gagal('no_kk', 'No. KK wajib diisi.');
    else if (!/^\d{16}$/.test(v)) gagal('no_kk', 'No. KK harus 16 digit angka.');
  }
  pilihan('penghasilan_perbulan', 'Penghasilan per bulan', 'penghasilan');

  // ===== Data ayah =====
  wajib('nama_ayah', 'Nama ayah', 256, 2);
  const nikAyah = nik('nik_ayah', 'NIK ayah', false);
  tanggal('tgl_lahir_ayah', 'Tanggal lahir ayah', { wajib: false, dariNik: nikAyah, pakaiNik: true });
  pilihan('agama_ayah', 'Agama ayah', 'agama');
  wajib('pekerjaan_ayah', 'Pekerjaan ayah', 256, 2);
  pilihan('pendidikan_ayah', 'Pendidikan ayah', 'pendidikan');
  hp('no_hp_ayah', 'No. HP ayah', false);

  // ===== Data ibu =====
  wajib('nama_ibu', 'Nama ibu', 256, 2);
  const nikIbu = nik('nik_ibu', 'NIK ibu', false);
  tanggal('tgl_lahir_ibu', 'Tanggal lahir ibu', { wajib: false, dariNik: nikIbu, pakaiNik: true });
  pilihan('agama_ibu', 'Agama ibu', 'agama');
  wajib('pekerjaan_ibu', 'Pekerjaan ibu', 256, 2);
  pilihan('pendidikan_ibu', 'Pendidikan ibu', 'pendidikan');
  hp('no_hp_ibu', 'No. HP ibu', false);

  // ===== Data wali =====
  const hubungan = pilihan('hubungan_dengan_wali', 'Hubungan dengan wali', 'hubungan_wali');
  const waliIkut = hubungan === 'Ayah' || hubungan === 'Ibu';

  if (waliIkut) {
    // Wali adalah Ayah/Ibu: seluruh data wali disamakan dengan data ayah/ibu yang dipilih.
    const sumber = hubungan === 'Ayah' ? 'ayah' : 'ibu';
    for (const f of ['nama', 'nik', 'tgl_lahir', 'agama', 'pekerjaan', 'pendidikan', 'no_hp']) {
      const kunciWali = `${f}_wali`;
      const kunciSumber = `${f}_${sumber}`;
      data[kunciWali] = data[kunciSumber] !== undefined ? data[kunciSumber] : '';
      delete errors[kunciWali];
    }
  } else {
    const waliWajib = hubungan !== '';
    {
      const v = teks('nama_wali');
      data.nama_wali = v;
      if (waliWajib && !v) gagal('nama_wali', 'Nama wali wajib diisi karena hubungan wali bukan Ayah/Ibu.');
      else if (v && v.length < 2) gagal('nama_wali', 'Nama wali minimal 2 karakter.');
    }
    const nikWali = nik('nik_wali', 'NIK wali', false);
    tanggal('tgl_lahir_wali', 'Tanggal lahir wali', { wajib: false, dariNik: nikWali, pakaiNik: true });
    {
      const v = teks('agama_wali');
      data.agama_wali = v;
      if (v && !(opsiMap.agama || []).some((o) => o.nilai === v)) gagal('agama_wali', 'Agama wali tidak valid.');
    }
    {
      const v = teks('pekerjaan_wali');
      data.pekerjaan_wali = v;
      if (v && v.length > 256) gagal('pekerjaan_wali', 'Pekerjaan wali maksimal 256 karakter.');
    }
    {
      const v = teks('pendidikan_wali');
      data.pendidikan_wali = v;
      if (v && !(opsiMap.pendidikan || []).some((o) => o.nilai === v)) gagal('pendidikan_wali', 'Pendidikan wali tidak valid.');
    }
    hp('no_hp_wali', 'No. HP wali', false);
  }

  // ===== Nilai semester 1-5 =====
  for (const mapel of MAPEL) {
    let jumlah = 0;
    let lengkap = true;
    for (const smt of SEMESTER) {
      const key = `nilai_smst${smt}_${mapel}`;
      const v = teks(key);
      data[key] = v;
      if (v === '') { gagal(key, `Nilai ${MAPEL_LABEL[mapel]} semester ${smt} wajib diisi.`); lengkap = false; continue; }
      if (!/^\d{1,3}$/.test(v)) { gagal(key, `Nilai ${MAPEL_LABEL[mapel]} semester ${smt} harus angka 0-100.`); lengkap = false; continue; }
      const n = Number(v);
      if (n < 0 || n > 100) { gagal(key, `Nilai ${MAPEL_LABEL[mapel]} semester ${smt} harus antara 0 dan 100.`); lengkap = false; continue; }
      jumlah += n;
    }
    const rataKey = `rata2_${mapel}`;
    data[rataKey] = lengkap ? Math.round((jumlah / SEMESTER.length) * 100) / 100 : 0;
  }

  // ===== Sekolah asal & peminatan =====
  pilihan('pilihan_peminatan', 'Pilihan peminatan', 'peminatan');
  {
    const v = teks('npsn_sekolah');
    data.npsn_sekolah = v;
    if (!v) gagal('npsn_sekolah', 'NPSN sekolah wajib diisi.');
    else if (!/^\d{8}$/.test(v)) gagal('npsn_sekolah', 'NPSN sekolah harus 8 digit angka.');
  }
  wajib('nama_sekolah', 'Nama sekolah asal', 256, 3);
  pilihan('status_sekolah', 'Status sekolah', 'status_sekolah');
  wajib('alamat_sekolah', 'Alamat sekolah asal', 1000, 5);
  data.tahun_ajaran = String(konteks.tahunAjaran || '').slice(0, 9) || '2026/2027';

  // Paksa status sekolah hanya Negeri / Swasta, apa pun isi daftar opsinya.
  if (data.status_sekolah && !['Negeri', 'Swasta'].includes(data.status_sekolah)) {
    errors.status_sekolah = 'Status sekolah hanya boleh Negeri atau Swasta.';
  }

  return { errors, data };
}

module.exports = { validatePendaftar, MAPEL, SEMESTER, MAPEL_LABEL };
