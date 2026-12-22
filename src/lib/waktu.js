'use strict';

/** Pilihan zona waktu yang umum dipakai di Indonesia. */
const DAFTAR_ZONA = [
  { kode: 'Asia/Jakarta', label: 'WIB — Waktu Indonesia Barat (Asia/Jakarta)' },
  { kode: 'Asia/Pontianak', label: 'WIB — Waktu Indonesia Barat (Asia/Pontianak)' },
  { kode: 'Asia/Makassar', label: 'WITA — Waktu Indonesia Tengah (Asia/Makassar)' },
  { kode: 'Asia/Jayapura', label: 'WIT — Waktu Indonesia Timur (Asia/Jayapura)' },
];

const DEFAULT_ZONA = process.env.APP_TIMEZONE || 'Asia/Jakarta';

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Apakah kode zona waktu dikenali oleh Intl. */
function zonaValid(tz) {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: String(tz) });
    return true;
  } catch (e) {
    return false;
  }
}

/** Label singkat zona waktu: WIB / WITA / WIT (atau nama zona bila di luar Indonesia). */
function labelZona(tz) {
  const kode = zonaValid(tz) ? String(tz) : DEFAULT_ZONA;
  if (kode === 'Asia/Jakarta' || kode === 'Asia/Pontianak') return 'WIB';
  if (kode === 'Asia/Makassar') return 'WITA';
  if (kode === 'Asia/Jayapura') return 'WIT';
  return kode;
}

/** Ambil komponen tanggal/jam sebuah Date pada zona waktu tertentu. */
function partsDiZona(date, tz) {
  const zona = zonaValid(tz) ? String(tz) : DEFAULT_ZONA;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    hourCycle: 'h23',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const ambil = (tipe) => (parts.find((p) => p.type === tipe) || {}).value || '';
  const mapHari = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    tahun: Number(ambil('year')),
    bulan: Number(ambil('month')),
    tanggal: Number(ambil('day')),
    jam: Number(ambil('hour')) % 24,
    menit: Number(ambil('minute')),
    detik: Number(ambil('second')),
    hari: mapHari[ambil('weekday')] ?? 0,
  };
}

/** Selisih waktu zona terhadap UTC dalam milidetik (positif untuk zona di timur UTC). */
function offsetZonaMs(date, tz) {
  const p = partsDiZona(date, tz);
  const sebagaiUtc = Date.UTC(p.tahun, p.bulan - 1, p.tanggal, p.jam, p.menit, p.detik);
  return sebagaiUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/**
 * Ubah input datetime-local ("YYYY-MM-DDTHH:mm") yang dipahami sebagai waktu
 * di zona waktu tertentu menjadi Date (instan UTC).
 */
function localKeUtc(local, tz) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(local || '').trim());
  if (!m) return null;
  const y = Number(m[1]);
  const bln = Number(m[2]);
  const tgl = Number(m[3]);
  const jam = Number(m[4]);
  const menit = Number(m[5]);
  if (bln < 1 || bln > 12 || tgl < 1 || tgl > 31 || jam > 23 || menit > 59) return null;
  const zona = zonaValid(tz) ? String(tz) : DEFAULT_ZONA;
  const tebakan = Date.UTC(y, bln - 1, tgl, jam, menit, 0);
  // Dua iterasi cukup untuk menangani perbedaan offset sebelum/sesudah pergantian DST.
  let ts = tebakan - offsetZonaMs(new Date(tebakan), zona);
  ts = tebakan - offsetZonaMs(new Date(ts), zona);
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/** Apakah string datetime-local valid sebagai tanggal & jam sungguhan. */
function localValid(local) {
  const s = String(local || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const bln = Number(m[2]);
  const tgl = Number(m[3]);
  const jam = Number(m[4]);
  const menit = Number(m[5]);
  if (bln < 1 || bln > 12 || jam > 23 || menit > 59) return false;
  const d = new Date(Date.UTC(y, bln - 1, tgl));
  return d.getUTCFullYear() === y && d.getUTCMonth() === bln - 1 && d.getUTCDate() === tgl;
}

/** Format YYYY-MM-DD menjadi "22 Desember 2026". */
function formatTanggal(ymd) {
  if (!ymd) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(ymd));
  if (!m) return String(ymd);
  const bulan = BULAN[Number(m[2]) - 1] || m[2];
  return `${Number(m[3])} ${bulan} ${m[1]}`;
}

/** Format tanggal + waktu dari Date / string DB ke "22 Des 2026, 14.05 WIB" sesuai zona waktu. */
function formatWaktu(value, tz = DEFAULT_ZONA) {
  if (!value) return '-';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  try {
    const zona = zonaValid(tz) ? String(tz) : DEFAULT_ZONA;
    const p = partsDiZona(d, zona);
    const jam = String(p.jam).padStart(2, '0');
    const menit = String(p.menit).padStart(2, '0');
    return `${p.tanggal} ${BULAN_SINGKAT[p.bulan - 1] || p.bulan} ${p.tahun}, ${jam}.${menit} ${labelZona(zona)}`;
  } catch (e) {
    return d.toISOString();
  }
}

/** Format lengkap dengan nama hari, contoh "Senin, 1 Juni 2027 pukul 08.00 WIB". */
function formatWaktuPanjang(value, tz = DEFAULT_ZONA) {
  if (!value) return '-';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  try {
    const zona = zonaValid(tz) ? String(tz) : DEFAULT_ZONA;
    const p = partsDiZona(d, zona);
    const jam = String(p.jam).padStart(2, '0');
    const menit = String(p.menit).padStart(2, '0');
    return `${HARI[p.hari]}, ${p.tanggal} ${BULAN[p.bulan - 1] || p.bulan} ${p.tahun} pukul ${jam}.${menit} ${labelZona(zona)}`;
  } catch (e) {
    return d.toISOString();
  }
}

module.exports = {
  DAFTAR_ZONA,
  DEFAULT_ZONA,
  zonaValid,
  labelZona,
  partsDiZona,
  localKeUtc,
  localValid,
  formatTanggal,
  formatWaktu,
  formatWaktuPanjang,
};
