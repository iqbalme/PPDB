'use strict';

require('dotenv').config({ quiet: true });
const knex = require('knex');

/**
 * Menentukan driver Knex dari DB_TYPE atau dari protokol DATABASE_URL.
 * Didukung: PostgreSQL (pg), MySQL & MariaDB (mysql2).
 */
function resolveClient(databaseUrl, dbType) {
  const type = String(dbType || '').toLowerCase().trim();
  if (type) {
    if (['postgres', 'postgresql', 'pg', 'cockroachdb'].includes(type)) return 'pg';
    if (['mysql', 'mariadb', 'mysql2'].includes(type)) return 'mysql2';
    throw new Error(`DB_TYPE "${dbType}" tidak dikenali. Gunakan: postgres, mysql, atau mariadb.`);
  }
  if (!databaseUrl) throw new Error('DATABASE_URL belum diatur di file .env');
  if (/^postgres(ql)?:\/\//i.test(databaseUrl)) return 'pg';
  if (/^(mysql|mariadb):\/\//i.test(databaseUrl)) return 'mysql2';
  throw new Error('Protokol DATABASE_URL tidak dikenali. Gunakan postgresql://, mysql://, atau mariadb://');
}

function normalizeConnectionString(databaseUrl, client) {
  // mysql2 hanya mengenali protokol mysql://, jadi mariadb:// dinormalkan.
  if (client === 'mysql2') return databaseUrl.replace(/^mariadb:\/\//i, 'mysql://');
  return databaseUrl;
}

const rawUrl = (process.env.DATABASE_URL || '').trim();
const rawType = (process.env.DB_TYPE || '').trim();
const client = resolveClient(rawUrl, rawType);
const connection = normalizeConnectionString(rawUrl, client);

const db = knex({
  client,
  connection,
  // Serverless (Vercel) memakai lebih sedikit koneksi per instance agar tidak memenuhi batas database.
  pool: { min: 0, max: process.env.VERCEL ? 3 : 8 },
  acquireConnectionTimeout: 15000,
});

module.exports = {
  db,
  client,
  databaseUrl: rawUrl,
  isPg: client === 'pg',
  isMysql: client === 'mysql2',
};
