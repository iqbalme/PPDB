'use strict';

/**
 * Parsing & validasi NIK Indonesia (16 digit).
 * Digit ke-7 s.d. 12 adalah DDMMYY tanggal lahir; tanggal + 40 menandakan perempuan.
 */

function pad2(n) {
  return String(n).padStart(2, '0');
}

function hariIniYmd() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function isTanggalValid(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * @param {string} nilai NIK 16 digit
 * @returns {{ valid: true, tanggal: string, jenisKelamin: 'L'|'P' } | { valid: false, alasan: string }}
 */
function parseNik(nilai) {
  const s = String(nilai ?? '').trim();
  if (!/^\d{16}$/.test(s)) return { valid: false, alasan: 'NIK harus 16 digit angka.' };

  const dd = Number(s.slice(6, 8));
  const mm = Number(s.slice(8, 10));
  const yy = Number(s.slice(10, 12));

  let hari = dd;
  let jenisKelamin = 'L';
  if (dd >= 41 && dd <= 71) {
    hari = dd - 40;
    jenisKelamin = 'P';
  }

  // Pivot abad: dua digit tahun <= tahun berjalan dianggap 20xx, selebihnya 19xx.
  // Contoh (2026): 08 -> 2008, 85 -> 1985, 00 -> 2000, 27 -> 1927.
  const tahunIni = new Date().getFullYear();
  const tahun = yy <= tahunIni % 100 ? 2000 + yy : 1900 + yy;

  const tanggal = `${tahun}-${pad2(mm)}-${pad2(hari)}`;
  if (!isTanggalValid(tanggal)) {
    return { valid: false, alasan: 'tanggal lahir yang dikodekan dalam NIK tidak valid.' };
  }
  if (tahun < 1900) {
    return { valid: false, alasan: 'tahun lahir yang dikodekan dalam NIK tidak wajar.' };
  }
  if (tanggal > hariIniYmd()) {
    return { valid: false, alasan: 'tanggal lahir yang dikodekan dalam NIK berada di masa depan.' };
  }

  return { valid: true, tanggal, jenisKelamin };
}

module.exports = { parseNik, isTanggalValid, hariIniYmd };
