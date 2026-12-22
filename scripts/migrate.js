'use strict';

/**
 * Menyiapkan database: membuat tabel yang belum ada + mengisi opsi, pengaturan, dan akun admin awal.
 * Pemakaian:
 *   npm run migrate            -> aman dijalankan berulang kali
 *   npm run migrate -- --fresh -> HAPUS semua tabel lalu buat ulang (data hilang!)
 */
require('dotenv').config({ quiet: true });
const { db, client } = require('../src/db/knex');
const { ensureDatabase, dropAll } = require('../src/db/setup');

(async () => {
  const fresh = process.argv.includes('--fresh');
  try {
    await db.raw('select 1');
    console.log(`[db] Terhubung (${client})`);
    if (fresh) {
      console.log('[migrate] Mode --fresh: menghapus tabel lama...');
      await dropAll();
    }
    await ensureDatabase();
    console.log('[migrate] Selesai. Database siap digunakan.');
    await db.destroy();
    process.exit(0);
  } catch (err) {
    console.error('[migrate] Gagal:', err.message);
    try { await db.destroy(); } catch (e) { /* abaikan */ }
    process.exit(1);
  }
})();
