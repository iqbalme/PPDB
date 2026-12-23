'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const compression = require('compression');
const cookieSession = require('cookie-session');
const multer = require('multer');

const { db } = require('./db/knex');
const {
  ambilPengaturan, formatTanggal, formatWaktu, formatWaktuPanjang, statusInfo, ambilIp,
  cekStatusPendaftaran,
} = require('./lib/helpers');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const wilayahRoutes = require('./routes/wilayah');
const { UPLOAD_DIR, ambilFile, STORAGE_DRIVER } = require('./lib/upload');
const { middlewareSeo } = require('./lib/seo');

const app = express();
const ROOT = path.join(__dirname, '..');

// Versi aset statis dari waktu modifikasi file, dipakai sebagai ?v=... agar browser
// langsung mengambil JS/CSS terbaru setelah pembaruan (tidak tertahan cache lama).
function versiAset(...files) {
  let terbaru = 0;
  for (const rel of files) {
    try { terbaru = Math.max(terbaru, fs.statSync(path.join(ROOT, 'public', rel)).mtimeMs); } catch (e) { /* abaikan */ }
  }
  return Math.round(terbaru).toString(36) || '1';
}
const ASET = {
  css: versiAset('css/style.css'),
  main: versiAset('js/main.js'),
  daftar: versiAset('js/daftar.js', 'js/main.js'),
  admin: versiAset('js/admin.js', 'js/main.js'),
  editor: versiAset('js/editor.js'),
  status: versiAset('js/status.js', 'vendor/jsQR.js'),
  qrlib: versiAset('vendor/jsQR.js'),
  foto: versiAset('img/pratinjau-foto.png'),
};

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Metadata SEO (judul, deskripsi, kanonis, robots, Open Graph, JSON-LD) untuk semua halaman.
// Dipasang paling awal agar halaman error sebelum middleware data pun tetap mendapat metadata.
app.use(middlewareSeo);

// URL dengan garis miring di akhir (selain "/") dialihkan permanen ke versi tanpa garis miring.
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const original = req.originalUrl || req.url || '';
  const tanya = original.indexOf('?');
  const pathname = tanya === -1 ? original : original.slice(0, tanya);
  if (pathname.length > 1 && pathname.endsWith('/')) {
    const tujuan = `/${pathname.replace(/^\/+/, '').replace(/\/+$/, '')}`;
    return res.redirect(301, tujuan + (tanya === -1 ? '' : original.slice(tanya)));
  }
  return next();
});

// Kompresi gzip/deflate/Brotli untuk respons teks yang cukup besar (HTML, CSS, JS, JSON).
app.use(compression({ threshold: '4kb' }));

// Seluruh aset statis di template memakai ?v=<versi>, sehingga aman di-cache lama.
app.use('/static', express.static(path.join(ROOT, 'public'), { maxAge: '30d', immutable: true }));

// File unggahan (foto pendaftar & logo): mode lokal memakai folder uploads/,
// mode S3-compatible dilayani lewat proxy /uploads/<nama> dari bucket privat.
if (STORAGE_DRIVER === 's3') {
  app.get('/uploads/:nama', async (req, res, next) => {
    try {
      const file = await ambilFile(req.params.nama);
      if (!file) return res.status(404).type('text/plain').send('File tidak ditemukan.');
      res.setHeader('Content-Type', file.contentType);
      if (file.contentLength) res.setHeader('Content-Length', String(file.contentLength));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      file.body.on('error', (err) => {
        if (!res.headersSent) next(err);
        else res.destroy(err);
      });
      file.body.pipe(res);
    } catch (err) {
      const tidakAda = err && (err.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === 404);
      if (tidakAda) return res.status(404).type('text/plain').send('File tidak ditemukan.');
      return next(err);
    }
  });
} else {
  app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1d' }));
}

app.use(cookieSession({
  name: 'ppdb.sess',
  keys: [process.env.SESSION_SECRET || 'ppdb-ganti-session-secret-ini'],
  maxAge: 8 * 60 * 60 * 1000,
  httpOnly: true,
  sameSite: 'lax',
  secure: false,
}));

app.use(express.urlencoded({ extended: false, limit: '1mb' }));

// Token CSRF per sesi
app.use((req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrf;
  res.locals.aset = ASET;
  next();
});

// Flash message (pesan sekali tampil)
app.use((req, res, next) => {
  res.locals.flash = req.session.flash || null;
  if (req.session.flash) delete req.session.flash;
  next();
});

// Data yang dibutuhkan semua tampilan
app.use(async (req, res, next) => {
  try {
    res.locals.pengaturan = res.locals.pengaturan || await ambilPengaturan();
    res.locals.statusPendaftaran = cekStatusPendaftaran(res.locals.pengaturan);
    res.locals.adminUser = req.session.adminUser || null;
    res.locals.currentPath = req.path;
    const zona = res.locals.pengaturan.zona_waktu;
    res.locals.f = {
      formatTanggal,
      formatWaktu: (v) => formatWaktu(v, zona),
      formatWaktuPanjang: (v) => formatWaktuPanjang(v, zona),
      statusInfo,
    };
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/wilayah', wilayahRoutes);
app.use('/', publicRoutes);
// Panel admin tidak boleh di-cache browser/CDN agar sesi & flash selalu segar.
app.use('/admin', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/admin', adminRoutes);

// 404
app.use((req, res) => {
  if (req.path.startsWith('/admin')) {
    return res.status(404).render('public/404', { title: 'Halaman Tidak Ditemukan' });
  }
  return res.status(404).render('public/404', { title: 'Halaman Tidak Ditemukan' });
});

// Penanganan error terpusat
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = Number(err.status) || 500;
  let pesan = err.message || 'Terjadi kesalahan pada server.';

  if (err instanceof multer.MulterError) {
    status = 400;
    pesan = err.code === 'LIMIT_FILE_SIZE'
      ? 'Ukuran foto terlalu besar.'
      : 'Gagal mengunggah foto.';
  }
  if (status >= 500) {
    console.error('[error]', req.method, req.originalUrl, '-', err);
    pesan = 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.';
  }

  const kembali = (req.method === 'POST' && req.headers.referer) ? req.headers.referer : null;
  // Error bisa terjadi sebelum middleware lokal terpasang (mis. body terlalu besar):
  // lengkapi lokal minimum agar template error & metadata SEO tetap dapat dirender.
  if (!res.locals.pengaturan) {
    res.locals.pengaturan = { nama_madrasah: 'PPDB', istilah_ppdb: 'PPDB', tahun_ajaran: '', alamat_madrasah: '-', telepon: '-', email: '-' };
  }
  if (!res.locals.aset) res.locals.aset = ASET;
  if (!res.locals.flash) res.locals.flash = null;
  res.locals.currentPath = res.locals.currentPath || req.path;
  res.status(status).render('public/error', {
    title: `Kesalahan ${status}`,
    status,
    pesan,
    kembali,
    pengaturan: res.locals.pengaturan,
    currentPath: res.locals.currentPath,
  });
});

module.exports = app;
