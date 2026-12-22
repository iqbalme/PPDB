'use strict';

require('dotenv').config({ quiet: true });
const app = require('./app');
const { db, client, isPg } = require('./db/knex');
const { ensureDatabase } = require('./db/setup');
const { storageInfo } = require('./lib/upload');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

async function main() {
  try {
    await db.raw('select 1');
    console.log(`[db] Terhubung (${client})`);
    console.log(`[storage] Penyimpanan file: ${storageInfo()}`);
    await ensureDatabase();
  } catch (err) {
    console.error('[db] Gagal terhubung / menyiapkan database:', err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`[server] PPDB berjalan di http://localhost:${PORT}`);
    console.log(`[server] Panel admin: http://localhost:${PORT}/admin`);
  });

  const shutdown = async (sinyal) => {
    console.log(`\n[server] Menerima ${sinyal}, menutup koneksi...`);
    server.close(async () => {
      try { if (isPg || true) await db.destroy(); } catch (e) { /* abaikan */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
