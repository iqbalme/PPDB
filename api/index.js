'use strict';

/**
 * Entry point untuk Vercel Functions.
 * Semua request non-file-statis diarahkan ke sini lewat vercel.json.
 * Pada VPS, entry point tetap src/server.js (memakai app.listen).
 */
require('dotenv').config({ quiet: true });
const app = require('../src/app');
const { ensureDatabase } = require('../src/db/setup');

let siap = null;

/** Siapkan database sekali per instance (cold start); aman karena semua langkah idempoten. */
function siapkanDatabase() {
  if (!siap) {
    siap = ensureDatabase({ log: false }).catch((err) => {
      siap = null;
      throw err;
    });
  }
  return siap;
}

module.exports = async (req, res) => {
  try {
    await siapkanDatabase();
  } catch (err) {
    console.error('[vercel] Gagal menyiapkan database:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Database belum siap. Periksa variabel DATABASE_URL di pengaturan Vercel lalu coba lagi.');
    return;
  }
  return app(req, res);
};
