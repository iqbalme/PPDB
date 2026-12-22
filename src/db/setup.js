'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const bcrypt = require('bcryptjs');
const { db, client } = require('./knex');
const { KATEGORI_DEFAULTS, PENGATURAN_DEFAULTS } = require('../lib/options');

const MATA_PELAJARAN = ['bhs_indo', 'ipa', 'ips', 'matematika'];
const NILAI_SEMESTER = [1, 2, 3, 4, 5];

// Seed wilayah bawaan (terkompresi) + fallback file CSV mentah di root project bila ada.
const WILAYAH_SEED_GZ = path.join(__dirname, '..', '..', 'data', 'wilayah_rows.csv.gz');
const WILAYAH_CSV = path.join(__dirname, '..', '..', 'wilayah_rows.csv');
const UKURAN_BATCH_WILAYAH = 1500;

// Kolom wilayah di pendaftar: [nama kolom, panjang]. Kode = kunci wilayah, nama = snapshot teks.
const KOLOM_WILAYAH_PENDAFTAR = [
  ['provinsi_kode', 10], ['provinsi', 128],
  ['kabupaten_kode', 10], ['kabupaten', 128],
  ['kecamatan_kode', 10], ['kecamatan', 128],
  ['kelurahan_kode', 10], ['kelurahan', 128],
];

const BUILDERS = {
  // Master wilayah Indonesia (provinsi -> kabupaten/kota -> kecamatan -> kelurahan/desa).
  // kode mengikuti Kemendagri: 2 digit provinsi, 4 kabupaten/kota, 6 kecamatan, 10 kelurahan/desa.
  wilayah: (t) => {
    t.string('kode', 10).primary();
    t.string('nama', 128).notNullable();
    t.integer('tingkat').notNullable(); // 1 provinsi, 2 kabupaten/kota, 3 kecamatan, 4 kelurahan/desa
    t.string('kode_induk', 10).nullable();
    t.index(['kode_induk', 'nama']);
    t.index(['tingkat']);
  },
  opsi_kategori: (t) => {
    t.string('kode', 50).primary();
    t.string('label', 128).notNullable();
    t.boolean('terkunci').notNullable().defaultTo(false);
    t.integer('urutan').notNullable().defaultTo(0);
  },
  opsi: (t) => {
    t.increments('id');
    t.string('kategori_kode', 50).notNullable()
      .references('kode').inTable('opsi_kategori').onDelete('CASCADE').onUpdate('CASCADE');
    t.string('nilai', 255).notNullable();
    t.integer('urutan').notNullable().defaultTo(0);
    t.timestamp('created_at').defaultTo(db.fn.now());
    t.index(['kategori_kode', 'urutan']);
  },
  users: (t) => {
    t.increments('id');
    t.string('username', 64).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('nama', 128).notNullable();
    // admin = akses penuh, operator = hanya mengelola data pendaftar.
    t.string('role', 20).notNullable().defaultTo('admin');
    t.timestamp('created_at').defaultTo(db.fn.now());
  },
  // Catatan aksi admin/operator (login, ubah data, pengaturan, dsb.).
  audit_log: (t) => {
    t.increments('id');
    t.integer('user_id').nullable();
    t.string('username', 64).nullable();
    t.string('role', 20).nullable();
    t.string('aksi', 100).notNullable();
    t.text('detail').nullable();
    t.string('ip', 45).nullable();
    t.string('user_agent', 500).nullable();
    t.timestamp('created_at').defaultTo(db.fn.now());
    t.index(['created_at']);
    t.index(['username']);
    t.index(['aksi']);
  },
  pengaturan: (t) => {
    t.string('kunci', 64).primary();
    t.text('nilai');
  },
  // Daftar periode/tahun ajaran PPDB. Periode aktif disimpan di pengaturan.tahun_ajaran.
  periode: (t) => {
    t.increments('id');
    t.string('tahun_ajaran', 9).notNullable().unique();
    t.timestamp('created_at').defaultTo(db.fn.now());
  },
  pendaftar: (t) => {
    t.increments('id');
    // Data pribadi
    t.string('nama_lengkap', 256).notNullable();
    t.string('email', 100).nullable();
    // NISN & NIK unik per tahun ajaran (lihat migrasiUnikPendaftarPerPeriode).
    t.string('nisn', 10).notNullable();
    t.string('nik', 16).notNullable();
    t.string('tempat_lahir', 256).notNullable();
    t.string('tanggal_lahir', 10).notNullable(); // YYYY-MM-DD, disimpan sebagai teks agar konsisten di semua database
    t.string('agama', 50).notNullable();
    t.string('jenis_kelamin', 1).notNullable();
    t.string('hobi', 256).notNullable();
    t.string('cita_cita', 256).notNullable();
    t.integer('jumlah_saudara').notNullable().defaultTo(0);
    t.integer('anak_ke').notNullable().defaultTo(1);
    t.string('jenis_tempat_tinggal', 256).notNullable();
    // Wilayah tempat tinggal (kode + nama snapshot, diisi dari master tabel wilayah)
    t.string('provinsi_kode', 10).nullable();
    t.string('provinsi', 128).nullable();
    t.string('kabupaten_kode', 10).nullable();
    t.string('kabupaten', 128).nullable();
    t.string('kecamatan_kode', 10).nullable();
    t.string('kecamatan', 128).nullable();
    t.string('kelurahan_kode', 10).nullable();
    t.string('kelurahan', 128).nullable();
    t.text('alamat_tinggal').notNullable();
    t.string('kode_pos', 5).nullable();
    t.string('transportasi', 256).notNullable();
    t.string('jarak_rumah_madrasah', 256).notNullable();
    t.string('no_kip', 30).nullable();
    t.string('no_kk', 16).notNullable();
    t.string('penghasilan_perbulan', 256).notNullable();
    // Data ayah
    t.string('nama_ayah', 256).notNullable();
    t.string('nik_ayah', 16).nullable();
    t.string('tgl_lahir_ayah', 10).nullable();
    t.string('agama_ayah', 50).notNullable();
    t.string('pekerjaan_ayah', 256).notNullable();
    t.string('pendidikan_ayah', 256).notNullable();
    t.string('no_hp_ayah', 20).nullable();
    // Data ibu
    t.string('nama_ibu', 256).notNullable();
    t.string('nik_ibu', 16).nullable();
    t.string('tgl_lahir_ibu', 10).nullable();
    t.string('agama_ibu', 50).notNullable();
    t.string('pekerjaan_ibu', 256).notNullable();
    t.string('pendidikan_ibu', 256).notNullable();
    t.string('no_hp_ibu', 20).nullable();
    // Data wali
    t.string('hubungan_dengan_wali', 50).notNullable();
    t.string('nama_wali', 256).nullable();
    t.string('nik_wali', 16).nullable();
    t.string('tgl_lahir_wali', 10).nullable();
    t.string('agama_wali', 50).nullable();
    t.string('pekerjaan_wali', 256).nullable();
    t.string('pendidikan_wali', 256).nullable();
    t.string('no_hp_wali', 20).nullable();
    // Nilai semester 1-5 + rata-rata
    for (const mapel of MATA_PELAJARAN) {
      for (const smt of NILAI_SEMESTER) {
        t.integer(`nilai_smst${smt}_${mapel}`).notNullable().defaultTo(0);
      }
      t.decimal(`rata2_${mapel}`, 5, 2).notNullable().defaultTo(0);
    }
    // Sekolah asal & peminatan
    t.text('pilihan_peminatan').notNullable();
    t.string('foto', 256).nullable();
    t.string('npsn_sekolah', 8).notNullable();
    t.string('nama_sekolah', 256).notNullable();
    t.string('status_sekolah', 7).notNullable();
    t.text('alamat_sekolah').notNullable();
    t.string('tahun_ajaran', 9).notNullable();
    // Meta pendaftaran
    t.integer('status_pendaftar').notNullable().defaultTo(0);
    t.string('reference_id', 50).notNullable().unique();
    t.timestamp('waktu_pendaftaran').defaultTo(db.fn.now());
    t.string('ip_user', 45).nullable();
    t.string('agen_user', 258).nullable();
    t.index(['status_pendaftar']);
    t.index(['tahun_ajaran']);
  },
};

async function seedOptions() {
  const existing = await db('opsi_kategori').select('kode');
  const ada = new Set(existing.map((r) => r.kode));

  for (let i = 0; i < KATEGORI_DEFAULTS.length; i++) {
    const kat = KATEGORI_DEFAULTS[i];
    if (ada.has(kat.kode)) continue;
    await db('opsi_kategori').insert({
      kode: kat.kode,
      label: kat.label,
      terkunci: kat.terkunci ? true : false,
      urutan: (i + 1) * 10,
    });
    const rows = kat.opsi.map((nilai, idx) => ({
      kategori_kode: kat.kode,
      nilai,
      urutan: (idx + 1) * 10,
    }));
    if (rows.length) await db('opsi').insert(rows);
  }
}

async function seedSettings() {
  const existing = await db('pengaturan').select('kunci', 'nilai');
  const nilaiAda = new Map(existing.map((r) => [r.kunci, r.nilai]));
  const rows = [];
  for (const [kunci, nilai] of Object.entries(PENGATURAN_DEFAULTS)) {
    if (nilaiAda.has(kunci)) continue;
    let isi = String(nilai);
    // Database lama: status_pendaftaran mengikuti pendaftaran_dibuka yang tersimpan.
    if (kunci === 'status_pendaftaran' && nilaiAda.has('pendaftaran_dibuka')) {
      isi = nilaiAda.get('pendaftaran_dibuka') === '0' ? 'ditutup' : 'dibuka';
    }
    rows.push({ kunci, nilai: isi });
    nilaiAda.set(kunci, isi);
  }
  if (rows.length) await db('pengaturan').insert(rows);
}

async function ensureAdmin({ log = true } = {}) {
  const username = (process.env.ADMIN_USERNAME || 'admin').trim();
  const password = process.env.ADMIN_PASSWORD || 'admin123';
  const nama = (process.env.ADMIN_NAMA || 'Administrator').trim();

  const user = await db('users').where({ username }).first();
  if (!user) {
    const hash = await bcrypt.hash(password, 10);
    await db('users').insert({ username, password_hash: hash, nama, role: 'admin' });
    if (log) console.log(`[init] Akun admin "${username}" dibuat.`);
    return;
  }
  const cocok = await bcrypt.compare(password, user.password_hash);
  if (!cocok) {
    const hash = await bcrypt.hash(password, 10);
    await db('users').where({ id: user.id }).update({ password_hash: hash, nama, role: 'admin' });
    if (log) console.log(`[init] Password admin "${username}" disinkronkan dengan .env.`);
    return;
  }
  // Akun dari .env selalu admin, meski sebelumnya pernah diubah rolenya.
  if (user.role !== 'admin' || user.nama !== nama) {
    await db('users').where({ id: user.id }).update({ role: 'admin', nama });
  }
}

/** Database lama: tambahkan kolom users.role (akun lama dianggap admin). */
async function tambahKolomRoleUsers({ log = true } = {}) {
  if (await db.schema.hasColumn('users', 'role')) return;
  await db.schema.alterTable('users', (t) => {
    t.string('role', 20).notNullable().defaultTo('admin');
  });
  if (log) console.log('[init] Kolom "users.role" ditambahkan (akun lama menjadi admin).');
}

/** Baca wilayah_rows.csv (kolom: id,kode,nama) menjadi baris tabel wilayah. */
function parseWilayahCsv(teks) {
  const baris = teks.replace(/^\uFEFF/, '').split(/\r?\n/);
  const rows = [];
  for (let i = 1; i < baris.length; i++) {
    const line = baris[i];
    if (!line.trim()) continue;
    const m = /^(\d+),(\d+),(.*)$/.exec(line);
    if (!m) throw new Error(`Baris CSV wilayah tidak valid (baris ${i + 1}).`);
    let nama = m[3];
    if (nama.startsWith('"') && nama.endsWith('"')) nama = nama.slice(1, -1).replace(/""/g, '"');
    nama = nama.trim();
    const kode = m[2];
    const panjang = kode.length;
    const tingkat = panjang === 2 ? 1 : panjang === 4 ? 2 : panjang === 6 ? 3 : panjang === 10 ? 4 : 0;
    if (!tingkat) throw new Error(`Panjang kode wilayah tidak dikenali (baris ${i + 1}): ${kode}`);
    const indukLen = { 4: 2, 6: 4, 10: 6 }[panjang] || 0;
    rows.push({ kode, nama, tingkat, kode_induk: indukLen ? kode.slice(0, indukLen) : null });
  }
  return rows;
}

/** Impor data wilayah dari seed bawaan (data/wilayah_rows.csv.gz) atau CSV root bila tabel masih kosong. */
async function seedWilayah({ log = true } = {}) {
  const hitung = await db('wilayah').count({ total: 'kode' });
  if (Number(hitung[0]?.total || 0) > 0) return;
  const sumber = fs.existsSync(WILAYAH_SEED_GZ) ? WILAYAH_SEED_GZ : (fs.existsSync(WILAYAH_CSV) ? WILAYAH_CSV : null);
  if (!sumber) {
    if (log) console.warn('[init] File seed wilayah (data/wilayah_rows.csv.gz) tidak ditemukan; data wilayah belum diimpor.');
    return;
  }
  const mentah = fs.readFileSync(sumber);
  const teks = sumber.endsWith('.gz') ? zlib.gunzipSync(mentah).toString('utf8') : mentah.toString('utf8');
  const rows = parseWilayahCsv(teks);
  const namaSumber = path.relative(path.join(__dirname, '..', '..'), sumber).replace(/\\/g, '/');
  if (log) console.log(`[init] Mengimpor ${rows.length} data wilayah dari ${namaSumber}...`);
  await db.transaction(async (trx) => {
    for (let i = 0; i < rows.length; i += UKURAN_BATCH_WILAYAH) {
      await trx('wilayah').insert(rows.slice(i, i + UKURAN_BATCH_WILAYAH));
    }
  });
  if (log) console.log(`[init] ${rows.length} data wilayah (provinsi s.d. kelurahan/desa) berhasil diimpor.`);
}

/** Menambahkan kolom wilayah ke tabel pendaftar yang sudah ada (database lama). */
async function tambahKolomWilayahPendaftar({ log = true } = {}) {
  for (const [nama, panjang] of KOLOM_WILAYAH_PENDAFTAR) {
    if (await db.schema.hasColumn('pendaftar', nama)) continue;
    await db.schema.alterTable('pendaftar', (t) => { t.string(nama, panjang).nullable(); });
    if (log) console.log(`[migrate] Kolom "pendaftar.${nama}" ditambahkan.`);
  }
}

/**
 * Pastikan daftar periode memuat tahun ajaran aktif dan seluruh tahun ajaran
 * yang sudah dipakai data pendaftar lama.
 */
async function seedPeriode({ log = true } = {}) {
  const aktifRow = await db('pengaturan').where({ kunci: 'tahun_ajaran' }).first();
  const aktif = aktifRow ? aktifRow.nilai : PENGATURAN_DEFAULTS.tahun_ajaran;
  const ada = new Set((await db('periode').select('tahun_ajaran')).map((r) => r.tahun_ajaran));
  const kandidat = [aktif];
  try {
    const dipakai = await db('pendaftar').distinct('tahun_ajaran');
    for (const r of dipakai) kandidat.push(r.tahun_ajaran);
  } catch (e) { /* abaikan */ }
  for (const ta of kandidat) {
    const tahun = String(ta || '').trim();
    if (!tahun || ada.has(tahun) || !/^\d{4}\/\d{4}$/.test(tahun)) continue;
    await db('periode').insert({ tahun_ajaran: tahun });
    ada.add(tahun);
    if (log) console.log(`[init] Periode PPDB "${tahun}" ditambahkan.`);
  }
}

/**
 * NISN & NIK unik per periode (tahun_ajaran), bukan global, agar periode baru
 * bisa menerima pendaftar dengan NISN/NIK yang sama bila diperlukan.
 * Database lama memiliki unique index global `pendaftar_nisn_unique` / `pendaftar_nik_unique`.
 */
async function migrasiUnikPendaftarPerPeriode({ log = true } = {}) {
  const pasangan = [
    ['pendaftar_periode_nisn_unique', 'nisn', 'pendaftar_nisn_unique'],
    ['pendaftar_periode_nik_unique', 'nik', 'pendaftar_nik_unique'],
  ];
  if (client === 'pg') {
    for (const [baru, kolom, lama] of pasangan) {
      await db.raw(`ALTER TABLE pendaftar DROP CONSTRAINT IF EXISTS ${lama}`);
      await db.raw(`CREATE UNIQUE INDEX IF NOT EXISTS ${baru} ON pendaftar (tahun_ajaran, ${kolom})`);
    }
    return;
  }
  // MySQL / MariaDB: DROP INDEX tidak mengenal IF EXISTS, jadi lewati bila tidak ada.
  for (const [baru, kolom, lama] of pasangan) {
    try { await db.raw(`ALTER TABLE pendaftar DROP INDEX ${lama}`); } catch (e) { /* index lama tidak ada */ }
    try { await db.raw(`CREATE UNIQUE INDEX ${baru} ON pendaftar (tahun_ajaran, ${kolom})`); } catch (e) {
      if (!/duplicate key name/i.test(String(e.message || ''))) throw e;
    }
  }
  if (log) { /* tidak ada log tambahan agar output tetap ringkas */ }
}

/** Membuat tabel yang belum ada lalu mengisi data awal. Aman dipanggil berulang kali. */
async function ensureDatabase({ log = true } = {}) {
  for (const [name, build] of Object.entries(BUILDERS)) {
    if (!(await db.schema.hasTable(name))) {
      await db.schema.createTable(name, build);
      if (log) console.log(`[init] Tabel "${name}" dibuat.`);
    }
  }
  await tambahKolomWilayahPendaftar({ log });
  await migrasiUnikPendaftarPerPeriode({ log });
  await tambahKolomRoleUsers({ log });
  await seedWilayah({ log });
  await seedOptions();
  await seedSettings();
  await seedPeriode({ log });
  await ensureAdmin({ log });
}

async function dropAll() {
  // Urutan drop memperhatikan foreign key (anak lebih dulu).
  for (const name of ['audit_log', 'pendaftar', 'opsi', 'opsi_kategori', 'users', 'pengaturan', 'periode', 'wilayah']) {
    await db.schema.dropTableIfExists(name);
  }
}

module.exports = {
  ensureDatabase,
  dropAll,
  parseWilayahCsv,
  MATA_PELAJARAN,
  NILAI_SEMESTER,
  BUILDERS,
};
