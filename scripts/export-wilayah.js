'use strict';

/**
 * Ekspor tabel wilayah dari database menjadi seed terkompresi data/wilayah_rows.csv.gz.
 * Jalankan ulang hanya bila data master wilayah di database berubah:
 *   node scripts/export-wilayah.js
 */
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { db } = require('../src/db/knex');

const TUJUAN = path.join(__dirname, '..', 'data', 'wilayah_rows.csv.gz');

function kutipCsv(teks) {
  const s = String(teks);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

(async () => {
  try {
    const rows = await db('wilayah').select('kode', 'nama').orderBy('kode', 'asc');
    if (rows.length === 0) throw new Error('Tabel wilayah kosong; tidak ada yang diekspor.');
    const baris = ['id,kode,nama'];
    rows.forEach((r, i) => baris.push(`${i + 1},${r.kode},${kutipCsv(r.nama)}`));
    const csv = `${baris.join('\n')}\n`;
    fs.mkdirSync(path.dirname(TUJUAN), { recursive: true });
    const gz = zlib.gzipSync(Buffer.from(csv, 'utf8'), { level: 9 });
    fs.writeFileSync(TUJUAN, gz);
    console.log(`[export] ${rows.length} data wilayah ditulis ke ${path.relative(process.cwd(), TUJUAN)} (${(gz.length / 1024).toFixed(1)} KB).`);
    await db.destroy();
    process.exit(0);
  } catch (err) {
    console.error('[export] Gagal:', err.message);
    try { await db.destroy(); } catch (e) { /* abaikan */ }
    process.exit(1);
  }
})();
