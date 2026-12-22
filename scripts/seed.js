'use strict';

/**
 * Mengisi data awal yang belum ada: opsi formulir, pengaturan situs, dan akun admin dari .env.
 * Tidak menimpa opsi/pengaturan yang sudah diubah admin.
 */
require('dotenv').config({ quiet: true });
const { db } = require('../src/db/knex');
const { ensureDatabase } = require('../src/db/setup');

(async () => {
  try {
    await ensureDatabase();
    console.log('[seed] Data awal sudah dipastikan tersedia.');
    await db.destroy();
    process.exit(0);
  } catch (err) {
    console.error('[seed] Gagal:', err.message);
    try { await db.destroy(); } catch (e) { /* abaikan */ }
    process.exit(1);
  }
})();
