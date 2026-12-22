'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const {
  S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand,
} = require('@aws-sdk/client-s3');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
const DI_VERCEL = Boolean(process.env.VERCEL);

const MAX_MB = Math.max(1, Number(process.env.UPLOAD_MAX_MB) || 2);

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

// ===== Konfigurasi penyimpanan: lokal (uploads/) atau S3-compatible =====
// Mendukung AWS S3, Neon Object Storage, Supabase Storage (S3), Cloudflare R2, MinIO, dll.
const S3_ENDPOINT = String(process.env.AWS_ENDPOINT_URL_S3 || process.env.S3_ENDPOINT || '').trim();
const S3_BUCKET = String(process.env.STORAGE_BUCKET || process.env.S3_BUCKET || '').trim();
const S3_REGION = String(process.env.AWS_REGION || process.env.S3_REGION || 'us-east-1').trim();
const S3_ACCESS_KEY = String(process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || '').trim();
const S3_SECRET_KEY = String(process.env.AWS_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY || '').trim();
const S3_READY = Boolean(S3_ENDPOINT && S3_BUCKET && S3_ACCESS_KEY && S3_SECRET_KEY);
// Neon Object Storage (dan sebagian layanan S3-compatible) mewajibkan path-style URL.
const S3_FORCE_PATH_STYLE = String(process.env.S3_FORCE_PATH_STYLE || 'true').toLowerCase() !== 'false';
const DRIVER_ENV = String(process.env.STORAGE_DRIVER || '').trim().toLowerCase();
const STORAGE_DRIVER = DRIVER_ENV === 's3' || DRIVER_ENV === 'local'
  ? DRIVER_ENV
  : (S3_READY ? 's3' : 'local');

let s3 = null;
if (STORAGE_DRIVER === 's3') {
  if (!S3_READY) {
    throw new Error('STORAGE_DRIVER=s3 tetapi konfigurasi S3 belum lengkap (AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, STORAGE_BUCKET).');
  }
  s3 = new S3Client({
    endpoint: S3_ENDPOINT,
    region: S3_REGION,
    forcePathStyle: S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY },
  });
} else {
  if (DI_VERCEL) {
    throw new Error('Di Vercel penyimpanan lokal tidak dapat dipakai (filesystem read-only). Atur STORAGE_DRIVER=s3 beserta AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, dan STORAGE_BUCKET.');
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function storageInfo() {
  if (STORAGE_DRIVER === 's3') return `S3 (${S3_BUCKET} @ ${S3_ENDPOINT})`;
  return `lokal (${UPLOAD_DIR})`;
}

/** Nama file/objek yang aman: hanya nama dasar tanpa folder atau path traversal. */
function kunciAman(namaFile) {
  if (!namaFile) return '';
  const bersih = path.posix.basename(String(namaFile).replace(/\\/g, '/'));
  if (!bersih || bersih === '.' || bersih === '..') return '';
  return bersih;
}

function buatNamaFile(prefix, mimetype) {
  const ext = EXT_BY_MIME[mimetype] || '.jpg';
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
}

/** Simpan file buffer (dari multer memoryStorage) ke penyimpanan aktif. Mengembalikan nama file/objek. */
async function simpanFile(file, prefix) {
  if (!file || !file.buffer) throw new Error('File tidak ditemukan.');
  const ext = EXT_BY_MIME[file.mimetype];
  if (!ext) throw new Error('Format file tidak didukung.');
  const nama = buatNamaFile(prefix, file.mimetype);
  if (STORAGE_DRIVER === 's3') {
    await s3.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: nama,
      Body: file.buffer,
      ContentType: file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype,
      CacheControl: 'public, max-age=86400',
    }));
  } else {
    await fs.promises.writeFile(path.join(UPLOAD_DIR, nama), file.buffer);
  }
  return nama;
}

function simpanFoto(file) {
  return simpanFile(file, 'foto');
}

function simpanLogo(file) {
  return simpanFile(file, 'logo');
}

/** Ambil file dari penyimpanan (dipakai proxy /uploads saat mode S3). */
async function ambilFile(namaFile) {
  const kunci = kunciAman(namaFile);
  if (!kunci) return null;
  if (STORAGE_DRIVER === 's3') {
    const hasil = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: kunci }));
    return {
      body: hasil.Body,
      contentType: hasil.ContentType || 'application/octet-stream',
      contentLength: hasil.ContentLength,
    };
  }
  const target = path.join(UPLOAD_DIR, kunci);
  if (!fs.existsSync(target)) return null;
  return {
    body: fs.createReadStream(target),
    contentType: null,
    contentLength: fs.statSync(target).size,
  };
}

/** Hapus file dari penyimpanan aktif (abaikan jika tidak ada; error hanya dicatat). */
async function hapusFoto(namaFile) {
  const kunci = kunciAman(namaFile);
  if (!kunci) return;
  try {
    if (STORAGE_DRIVER === 's3') {
      await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: kunci }));
    } else {
      await fs.promises.unlink(path.join(UPLOAD_DIR, kunci)).catch(() => {});
    }
  } catch (err) {
    console.error('[storage] Gagal menghapus file', kunci, '-', err.message);
  }
}

// File ditampung sementara di memori; baru ditulis/diunggah setelah validasi lolos.
const memoryStorage = multer.memoryStorage();

function filterGambar(pesan) {
  return (req, file, cb) => {
    if (EXT_BY_MIME[file.mimetype]) return cb(null, true);
    const err = new Error(pesan);
    err.code = 'FORMAT_FOTO';
    return cb(err);
  };
}

const uploadFoto = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: filterGambar('Format foto harus JPG, PNG, atau WEBP.'),
});

/** Upload logo sekolah di Pengaturan (JPG/PNG/WEBP, maksimal MAX_MB). */
const uploadLogo = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) {
    if (EXT_BY_MIME[file.mimetype]) return cb(null, true);
    const err = new Error('Format logo harus JPG, PNG, atau WEBP.');
    err.code = 'FORMAT_LOGO';
    return cb(err);
  },
});

module.exports = {
  uploadFoto,
  uploadLogo,
  simpanFoto,
  simpanLogo,
  ambilFile,
  hapusFoto,
  storageInfo,
  UPLOAD_DIR,
  MAX_MB,
  STORAGE_DRIVER,
};
