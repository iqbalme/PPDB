'use strict';

const crypto = require('crypto');
const { db } = require('../db/knex');
const { STATUS_PENDAFTAR, PENGATURAN_DEFAULTS } = require('./options');
const {
  DEFAULT_ZONA, labelZona, localKeUtc, localValid, zonaValid,
  formatTanggal, formatWaktu, formatWaktuPanjang,
} = require('./waktu');

const TIMEZONE = DEFAULT_ZONA;

function statusInfo(kode) {
  return STATUS_PENDAFTAR[Number(kode)] || STATUS_PENDAFTAR[0];
}

function statusList() {
  return Object.entries(STATUS_PENDAFTAR).map(([kode, v]) => ({ kode: Number(kode), ...v }));
}

/** Ambil seluruh pengaturan sebagai objek { kunci: nilai }. */
async function ambilPengaturan() {
  const rows = await db('pengaturan').select('kunci', 'nilai');
  const hasil = { ...PENGATURAN_DEFAULTS };
  const ada = new Set();
  for (const r of rows) { hasil[r.kunci] = r.nilai; ada.add(r.kunci); }
  // Database lama belum punya status_pendaftaran: turunkan dari pendaftaran_dibuka.
  if (!ada.has('status_pendaftaran')) {
    hasil.status_pendaftaran = hasil.pendaftaran_dibuka === '0' ? 'ditutup' : 'dibuka';
  }
  if (!zonaValid(hasil.zona_waktu)) hasil.zona_waktu = DEFAULT_ZONA;
  return hasil;
}

/**
 * Tentukan apakah pendaftaran sedang dibuka berdasarkan pengaturan.
 * Mode:
 * - dibuka   : selalu terbuka
 * - ditutup  : selalu tertutup
 * - terjadwal: mengikuti jadwal_buka / jadwal_tutup pada zona waktu pengaturan.
 *   Keduanya terisi  -> buka di antara jadwal buka dan tutup.
 *   Hanya buka       -> tertutup sebelum jadwal buka, terbuka sesudahnya sampai ditutup manual.
 *   Hanya tutup      -> terbuka terus sampai jadwal tutup tercapai.
 */
function cekStatusPendaftaran(pengaturan, sekarang = new Date()) {
  const p = pengaturan || {};
  const tz = zonaValid(p.zona_waktu) ? p.zona_waktu : DEFAULT_ZONA;
  let mode = p.status_pendaftaran;
  if (!['dibuka', 'ditutup', 'terjadwal'].includes(mode)) {
    mode = p.pendaftaran_dibuka === '0' ? 'ditutup' : 'dibuka';
  }
  const jadwalBuka = localValid(p.jadwal_buka) ? localKeUtc(p.jadwal_buka, tz) : null;
  const jadwalTutup = localValid(p.jadwal_tutup) ? localKeUtc(p.jadwal_tutup, tz) : null;

  let buka = false;
  let alasan = 'manual_dibuka';
  let label = 'Dibuka';

  if (mode === 'dibuka') {
    buka = true;
    alasan = 'manual_dibuka';
    label = 'Dibuka';
  } else if (mode === 'ditutup') {
    buka = false;
    alasan = 'manual_ditutup';
    label = 'Ditutup';
  } else if (!jadwalBuka && !jadwalTutup) {
    buka = false;
    alasan = 'tanpa_jadwal';
    label = 'Ditutup';
  } else if (jadwalBuka && !jadwalTutup) {
    if (sekarang.getTime() < jadwalBuka.getTime()) {
      buka = false; alasan = 'belum_dibuka'; label = 'Dijadwalkan';
    } else {
      buka = true; alasan = 'jadwal_buka_tercapai'; label = 'Dibuka (terjadwal)';
    }
  } else if (!jadwalBuka && jadwalTutup) {
    if (sekarang.getTime() < jadwalTutup.getTime()) {
      buka = true; alasan = 'menunggu_jadwal_tutup'; label = 'Dibuka (terjadwal)';
    } else {
      buka = false; alasan = 'sudah_ditutup'; label = 'Ditutup (terjadwal)';
    }
  } else if (sekarang.getTime() < jadwalBuka.getTime()) {
    buka = false; alasan = 'belum_dibuka'; label = 'Dijadwalkan';
  } else if (sekarang.getTime() < jadwalTutup.getTime()) {
    buka = true; alasan = 'dalam_jadwal'; label = 'Dibuka (terjadwal)';
  } else {
    buka = false; alasan = 'sudah_ditutup'; label = 'Ditutup (terjadwal)';
  }

  return {
    buka,
    mode,
    alasan,
    label,
    tz,
    labelZona: labelZona(tz),
    jadwalBuka,
    jadwalTutup,
    jadwalBukaTeks: jadwalBuka ? formatWaktuPanjang(jadwalBuka, tz) : '',
    jadwalTutupTeks: jadwalTutup ? formatWaktuPanjang(jadwalTutup, tz) : '',
  };
}

/**
 * Ambil seluruh opsi aktif dikelompokkan per kategori:
 * { agama: [{id, nilai}], hobi: [...] }
 */
async function ambilOpsi() {
  const rows = await db('opsi').select('id', 'kategori_kode', 'nilai').orderBy('urutan', 'asc').orderBy('id', 'asc');
  const map = {};
  for (const r of rows) {
    if (!map[r.kategori_kode]) map[r.kategori_kode] = [];
    map[r.kategori_kode].push({ id: r.id, nilai: r.nilai });
  }
  return map;
}

/** Daftar kategori + opsinya untuk halaman admin & form. */
async function ambilKategoriLengkap() {
  const kategori = await db('opsi_kategori').select('*').orderBy('urutan', 'asc').orderBy('kode', 'asc');
  const opsi = await db('opsi').select('*').orderBy('urutan', 'asc').orderBy('id', 'asc');
  return kategori.map((k) => ({
    ...k,
    terkunci: Boolean(k.terkunci),
    opsi: opsi.filter((o) => o.kategori_kode === k.kode),
  }));
}

/** Buat nomor pendaftaran unik, contoh: PPDB-20262027-A1B2C3 (awalan mengikuti istilah program). */
async function buatReferenceId(tahunAjaran, istilah = 'PPDB') {
  const tahun = String(tahunAjaran || '2026/2027').replace(/[^0-9]/g, '').slice(0, 8) || '2026';
  const prefiks = String(istilah || 'PPDB').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) || 'PPDB';
  for (let coba = 0; coba < 10; coba++) {
    const acak = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
    const ref = `${prefiks}-${tahun}-${acak}`;
    const ada = await db('pendaftar').where({ reference_id: ref }).first('id');
    if (!ada) return ref;
  }
  return `${prefiks}-${tahun}-${Date.now().toString(36).toUpperCase()}`;
}

/** Normalisasi nomor HP: hanya angka, awalan 62 -> 0, plus dihapus. */
function normalisasiHp(nilai) {
  let s = String(nilai || '').trim().replace(/[\s\-().]/g, '');
  if (s.startsWith('+62')) s = `0${s.slice(3)}`;
  else if (s.startsWith('62')) s = `0${s.slice(2)}`;
  return s.replace(/[^0-9]/g, '');
}

/** Ambil IP klien (aman untuk proxy umum). */
function ambilIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(fwd) ? fwd[0] : (fwd || '').split(',')[0]).trim() || req.ip || req.socket?.remoteAddress || '';
  return ip.replace(/^::ffff:/, '').slice(0, 45);
}

/** Ubah angka ke format Indonesia dengan pemisah ribuan. */
function angka(n) {
  return new Intl.NumberFormat('id-ID').format(Number(n) || 0);
}

module.exports = {
  formatTanggal,
  formatWaktu,
  formatWaktuPanjang,
  statusInfo,
  statusList,
  ambilPengaturan,
  cekStatusPendaftaran,
  ambilOpsi,
  ambilKategoriLengkap,
  buatReferenceId,
  normalisasiHp,
  ambilIp,
  angka,
  TIMEZONE,
};
