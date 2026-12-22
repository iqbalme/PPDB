'use strict';

const express = require('express');
const QRCode = require('qrcode');
const { db } = require('../db/knex');
const {
  ambilPengaturan, ambilOpsi, ambilKategoriLengkap, buatReferenceId, ambilIp, statusInfo,
} = require('../lib/helpers');
const { validatePendaftar } = require('../lib/validate');
const { validasiWilayah, opsiWilayahForm } = require('../lib/wilayah');
const { uploadFoto, simpanFoto, hapusFoto, MAX_MB } = require('../lib/upload');

const router = express.Router();

function csrfCheck(req, res, next) {
  if (req.body && req.body._csrf && req.body._csrf === req.session.csrf) return next();
  const err = new Error('Sesi formulir sudah kedaluwarsa. Silakan muat ulang halaman lalu coba lagi.');
  err.status = 403;
  return next(err);
}

/** Data awal formulir: seluruh isian kosong, kecuali yang diberi default. */
function formKosong() {
  return {
    jenis_kelamin: '',
    jumlah_saudara: '',
    anak_ke: '',
    hubungan_dengan_wali: '',
  };
}

/** Render formulir pendaftaran beserta opsi & wilayah yang sesuai dengan pilihan sebelumnya. */
async function renderForm(req, res, { old, errors, status = 200 }) {
  const [kategori, opsi, wilayah] = await Promise.all([
    ambilKategoriLengkap(),
    ambilOpsi(),
    opsiWilayahForm(old || {}),
  ]);
  return res.status(status).render('public/daftar', {
    title: 'Formulir Pendaftaran',
    kategori,
    opsi,
    wilayah,
    old: old || {},
    errors: errors || {},
    csrfToken: res.locals.csrfToken,
    maxMb: MAX_MB,
  });
}

router.get('/', async (req, res, next) => {
  try {
    const pengaturan = res.locals.pengaturan;
    const rows = await db('pendaftar')
      .where({ tahun_ajaran: pengaturan.tahun_ajaran })
      .count({ total: 'id' });
    const total = Number(rows[0]?.total || 0);
    const opsi = await ambilOpsi();
    res.render('public/home', { title: 'Beranda', total, opsi });
  } catch (err) { next(err); }
});

router.get('/daftar', async (req, res, next) => {
  try {
    if (!res.locals.statusPendaftaran.buka) {
      return res.status(200).render('public/tutup', { title: 'Pendaftaran Ditutup' });
    }
    return renderForm(req, res, { old: formKosong(), errors: {} });
  } catch (err) { next(err); }
});

router.post('/daftar', (req, res, next) => {
  uploadFoto.single('foto')(req, res, (uploadErr) => {
    if (uploadErr) {
      let pesan = 'Gagal mengunggah foto.';
      if (uploadErr.code === 'LIMIT_FILE_SIZE') pesan = `Ukuran foto maksimal ${MAX_MB} MB.`;
      else if (uploadErr.code === 'FORMAT_FOTO') pesan = uploadErr.message;
      req.session.flash = { type: 'error', message: pesan };
      return res.redirect('/daftar');
    }
    return csrfCheck(req, res, (csrfErr) => {
      if (csrfErr) return next(csrfErr);
      return prosesPendaftaran(req, res, next);
    });
  });
});

async function prosesPendaftaran(req, res, next) {
  let fotoBaru = '';
  try {
    const pengaturan = res.locals.pengaturan;
    if (!res.locals.statusPendaftaran.buka) {
      req.session.flash = { type: 'error', message: 'Pendaftaran sedang ditutup.' };
      return res.redirect('/');
    }

    const opsiList = await db('opsi').select('kategori_kode', 'nilai');
    const opsiMap = {};
    for (const o of opsiList) {
      if (!opsiMap[o.kategori_kode]) opsiMap[o.kategori_kode] = [];
      opsiMap[o.kategori_kode].push({ nilai: o.nilai });
    }

    const { errors, data } = validatePendaftar(req.body, opsiMap, {
      tahunAjaran: pengaturan.tahun_ajaran,
      tanggalLahirAktif: pengaturan.tanggal_lahir_aktif !== '0',
    });
    await validasiWilayah(req.body, data, errors);
    if (req.body.pernyataan !== '1') {
      errors.pernyataan = 'Anda harus menyetujui pernyataan kebenaran data sebelum mengirim pendaftaran.';
    }

    // Cek keunikan NISN & NIK pada periode (tahun ajaran) yang sama
    if (!errors.nisn) {
      const ada = await db('pendaftar')
        .where({ nisn: data.nisn, tahun_ajaran: data.tahun_ajaran })
        .first('id');
      if (ada) errors.nisn = 'NISN ini sudah terdaftar. Jika ini kesalahan, hubungi panitia.';
    }
    if (!errors.nik) {
      const ada = await db('pendaftar')
        .where({ nik: data.nik, tahun_ajaran: data.tahun_ajaran })
        .first('id');
      if (ada) errors.nik = 'NIK ini sudah terdaftar. Jika ini kesalahan, hubungi panitia.';
    }

    if (Object.keys(errors).length > 0) {
      // Gabungkan isian asli dengan data yang sudah dinormalisasi/diturunkan
      // (mis. tanggal lahir hasil NIK dan data wali yang mengikuti ayah/ibu).
      return renderForm(req, res, { old: { ...(req.body || {}), ...data }, errors, status: 422 });
    }

    if (req.file) {
      try {
        fotoBaru = await simpanFoto(req.file);
      } catch (uploadErr) {
        console.error('[storage] Gagal mengunggah foto pendaftar:', uploadErr);
        errors.foto = 'Gagal mengunggah foto. Silakan coba lagi.';
        return renderForm(req, res, { old: { ...(req.body || {}), ...data }, errors, status: 422 });
      }
    }

    const referenceId = await buatReferenceId(data.tahun_ajaran, pengaturan.istilah_ppdb);
    const ua = String(req.headers['user-agent'] || '').slice(0, 258);
    await db('pendaftar').insert({
      ...data,
      foto: fotoBaru || null,
      status_pendaftar: 0,
      reference_id: referenceId,
      waktu_pendaftaran: new Date(),
      ip_user: ambilIp(req),
      agen_user: ua || null,
    });

    req.session.flash = { type: 'success', message: 'Pendaftaran berhasil dikirim! Simpan nomor pendaftaran Anda.' };
    return res.redirect(`/sukses/${encodeURIComponent(referenceId)}`);
  } catch (err) {
    if (fotoBaru) await hapusFoto(fotoBaru);
    // Tangani balapan unique constraint (dua pendaftar mengirim NISN/NIK sama bersamaan)
    const kode = err.code || err.errno;
    const duplikat = kode === '23505' || kode === 'ER_DUP_ENTRY' || kode === 1062 || /unique/i.test(String(err.message));
    if (duplikat) {
      try {
        const errors = { umum: 'NISN atau NIK yang Anda masukkan sudah terdaftar.' };
        return await renderForm(req, res, { old: req.body || {}, errors, status: 422 });
      } catch (e2) { return next(e2); }
    }
    return next(err);
  }
}

/** URL lengkap halaman cek status untuk seorang pendaftar (dipakai untuk link cepat & barcode). */
function urlCekStatus(req, pendaftar) {
  const qs = `ref=${encodeURIComponent(pendaftar.reference_id)}&nisn=${encodeURIComponent(pendaftar.nisn)}`;
  return `${req.protocol}://${req.get('host')}/status?${qs}`;
}

/** Buat gambar QR code (data URL PNG) dari teks/URL. */
function buatQrDataUrl(teks) {
  return QRCode.toDataURL(teks, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 360,
    color: { dark: '#0a3f2f', light: '#ffffff' },
  });
}

router.get('/sukses/:ref', async (req, res, next) => {
  try {
    const pendaftar = await db('pendaftar').where({ reference_id: req.params.ref }).first();
    if (!pendaftar) {
      return res.status(404).render('public/404', { title: 'Data Tidak Ditemukan' });
    }
    const statusUrl = urlCekStatus(req, pendaftar);
    const qrDataUrl = await buatQrDataUrl(statusUrl);
    return res.render('public/sukses', {
      title: 'Pendaftaran Berhasil',
      pendaftar,
      status: statusInfo(pendaftar.status_pendaftar),
      statusUrl,
      qrDataUrl,
    });
  } catch (err) { return next(err); }
});

router.get('/statistik', async (req, res, next) => {
  try {
    const pengaturan = res.locals.pengaturan;
    const tahunAjaran = pengaturan.tahun_ajaran;

    const [perStatusRows, sekolahRows] = await Promise.all([
      db('pendaftar')
        .where({ tahun_ajaran: tahunAjaran })
        .select('status_pendaftar')
        .count({ jumlah: 'id' })
        .groupBy('status_pendaftar'),
      db('pendaftar')
        .where({ tahun_ajaran: tahunAjaran })
        .select('nama_sekolah')
        .count({ jumlah: 'id' })
        .groupBy('nama_sekolah'),
    ]);

    const perStatus = { 0: 0, 1: 0, 2: 0, 3: 0 };
    let total = 0;
    for (const r of perStatusRows) {
      const jumlah = Number(r.jumlah) || 0;
      const kode = Number(r.status_pendaftar);
      if (kode in perStatus) perStatus[kode] += jumlah;
      else perStatus[0] += jumlah;
      total += jumlah;
    }

    const sekolah = sekolahRows
      .map((r) => ({ nama: String(r.nama_sekolah || '-').trim() || '-', jumlah: Number(r.jumlah) || 0 }))
      .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, 'id'));
    const jumlahSekolah = sekolah.length;
    const maxJumlah = jumlahSekolah ? sekolah[0].jumlah : 0;
    const grafikSekolah = sekolah.map((s) => ({
      ...s,
      persen: total ? Math.round((s.jumlah / total) * 1000) / 10 : 0,
      lebar: maxJumlah ? Math.max(4, Math.round((s.jumlah / maxJumlah) * 100)) : 0,
    }));

    const statusList = Object.entries(perStatus).map(([kode, jumlah]) => ({
      kode: Number(kode),
      ...statusInfo(kode),
      jumlah,
      persen: total ? Math.round((jumlah / total) * 1000) / 10 : 0,
    }));

    return res.render('public/statistik', {
      title: 'Statistik Pendaftar',
      tahunAjaran,
      total,
      perStatus,
      statusList,
      grafikSekolah,
      jumlahSekolah,
    });
  } catch (err) { return next(err); }
});

router.get('/status', async (req, res, next) => {
  try {
    // Saat pendaftaran ditutup, halaman cek status menampilkan pemberitahuan yang sama dengan /daftar.
    if (!res.locals.statusPendaftaran.buka) {
      return res.status(200).render('public/tutup', { title: 'Pendaftaran Ditutup' });
    }
    const ref = String(req.query.ref || '').trim();
    const nisn = String(req.query.nisn || '').trim();
    let pendaftar = null;
    let error = null;
    let dicari = false;

    if (ref || nisn) {
      dicari = true;
      if (!ref || !nisn) {
        error = 'Nomor pendaftaran dan NISN harus diisi keduanya.';
      } else if (!/^\d{10}$/.test(nisn)) {
        error = 'NISN harus 10 digit angka.';
      } else {
        pendaftar = await db('pendaftar').where({ reference_id: ref, nisn }).first();
        if (!pendaftar) error = 'Data tidak ditemukan. Periksa kembali nomor pendaftaran dan NISN Anda.';
      }
    }

    return res.render('public/status', {
      title: 'Cek Status Pendaftaran',
      ref,
      nisn,
      dicari,
      error,
      pendaftar,
      status: pendaftar ? statusInfo(pendaftar.status_pendaftar) : null,
    });
  } catch (err) { return next(err); }
});

module.exports = router;
