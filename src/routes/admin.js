'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db/knex');
const {
  ambilKategoriLengkap, statusList, statusInfo, formatWaktu, cekStatusPendaftaran,
} = require('../lib/helpers');
const { PENGATURAN_DEFAULTS } = require('../lib/options');
const { hapusFoto, uploadLogo, simpanLogo } = require('../lib/upload');
const { MAPEL, SEMESTER, MAPEL_LABEL } = require('../lib/validate');
const { zonaValid, localValid, localKeUtc, DAFTAR_ZONA, DEFAULT_ZONA } = require('../lib/waktu');
const { catatAudit, roleValid, roleLabel } = require('../lib/audit');
const {
  INFORMASI_BAWAAN, DOKUMEN_DATA_BAWAAN, bersihkanHtml, teksDariHtml,
} = require('../lib/informasi');

const router = express.Router();
const PAGE_SIZE = 10;
const LOG_PAGE_SIZE = 25;
const ADMIN_ENV_USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim();

function csrfCheck(req, res, next) {
  if (req.body && req.body._csrf && req.body._csrf === req.session.csrf) return next();
  const err = new Error('Sesi formulir sudah kedaluwarsa. Silakan muat ulang halaman lalu coba lagi.');
  err.status = 403;
  return next(err);
}

function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

function wajibLogin(req, res, next) {
  const sesi = req.session.adminUser;
  if (!sesi) {
    setFlash(req, 'error', 'Silakan masuk terlebih dahulu untuk mengakses panel admin.');
    return res.redirect(303, '/admin/login');
  }
  // Segarkan data sesi dari database agar perubahan role/penghapusan akun langsung berlaku.
  db('users').where({ id: sesi.id }).first('id', 'username', 'nama', 'role')
    .then((user) => {
      if (!user) {
        req.session.adminUser = null;
        setFlash(req, 'error', 'Akun Anda sudah tidak tersedia. Silakan masuk kembali.');
        return res.redirect(303, '/admin/login');
      }
      const role = roleValid(user.role) ? user.role : 'admin';
      req.session.adminUser = { id: user.id, username: user.username, nama: user.nama, role };
      res.locals.adminUser = req.session.adminUser;
      return next();
    })
    .catch(next);
}

/** Hanya admin yang boleh mengelola pilihan, pengaturan, periode, pengguna, dan log. */
function wajibAdmin(req, res, next) {
  wajibLogin(req, res, (err) => {
    if (err) return next(err);
    if ((req.session.adminUser.role || 'admin') !== 'admin') {
      catatAudit(req, 'Akses ditolak', `Mencoba membuka ${req.originalUrl} tanpa hak admin.`);
      setFlash(req, 'error', 'Halaman ini hanya dapat diakses oleh admin.');
      return res.redirect(303, '/admin/pendaftar');
    }
    return next();
  });
}

/* ============================ AUTENTIKASI ============================ */

router.get('/login', (req, res) => {
  if (req.session.adminUser) return res.redirect(303, '/admin');
  return res.render('admin/login', { title: 'Masuk Admin', old: {}, error: null });
});

router.post('/login', (req, res, next) => {
  csrfCheck(req, res, async (err) => {
    if (err) return next(err);
    try {
      const username = String(req.body.username || '').trim();
      const password = String(req.body.password || '');
      const user = username ? await db('users').where({ username }).first() : null;
      const cocok = user ? await bcrypt.compare(password, user.password_hash) : false;
      if (!cocok) {
        await catatAudit(req, 'Login gagal', `Percobaan masuk dengan username "${username || '-'}".`, {
          user: { username: username || null, role: null },
        });
        return res.status(401).render('admin/login', {
          title: 'Masuk Admin',
          old: { username },
          error: 'Username atau password salah.',
        });
      }
      const role = roleValid(user.role) ? user.role : 'admin';
      req.session.adminUser = { id: user.id, username: user.username, nama: user.nama, role };
      await catatAudit(req, 'Login', `Masuk sebagai ${roleLabel(role)}.`);
      setFlash(req, 'success', `Selamat datang, ${user.nama}.`);
      // 303 See Other memastikan browser selalu melanjutkan dengan GET ke /admin,
      // termasuk di belakang proxy/CDN yang memperlakukan 302 secara berbeda.
      return res.redirect(303, '/admin');
    } catch (e) { return next(e); }
  });
});

router.post('/logout', csrfCheck, async (req, res) => {
  await catatAudit(req, 'Logout', 'Keluar dari panel admin.');
  req.session.adminUser = null;
  setFlash(req, 'success', 'Anda sudah keluar dari panel admin.');
  res.redirect(303, '/admin/login');
});

/* ============================ DASHBOARD ============================ */

router.get('/', wajibLogin, async (req, res, next) => {
  try {
    const tahunAjaran = res.locals.pengaturan.tahun_ajaran;
    const [group, terbaru, jumlahOpsi] = await Promise.all([
      db('pendaftar').where({ tahun_ajaran: tahunAjaran })
        .select('status_pendaftar').count({ total: 'id' }).groupBy('status_pendaftar'),
      db('pendaftar').where({ tahun_ajaran: tahunAjaran })
        .select('id', 'reference_id', 'nama_lengkap', 'nisn', 'nama_sekolah', 'status_pendaftar', 'waktu_pendaftaran')
        .orderBy('waktu_pendaftaran', 'desc').orderBy('id', 'desc').limit(6),
      db('opsi').count({ total: 'id' }),
    ]);
    const hitung = { 0: 0, 1: 0, 2: 0, 3: 0 };
    let total = 0;
    for (const g of group) {
      const n = Number(g.total) || 0;
      hitung[Number(g.status_pendaftar)] = n;
      total += n;
    }
    res.render('admin/dashboard', {
      title: 'Dashboard',
      active: 'dashboard',
      hitung,
      total,
      terbaru,
      jumlahOpsi: Number(jumlahOpsi[0]?.total || 0),
      statusList: statusList(),
    });
  } catch (err) { next(err); }
});

// Bila ada klien/proxy yang meneruskan POST ke /admin (bukan GET hasil redirect),
// arahkan ke halaman yang benar agar tidak berakhir di halaman 404.
router.all('/', (req, res) => {
  return res.redirect(303, req.session.adminUser ? '/admin' : '/admin/login');
});

/* ============================ PENDAFTAR ============================ */

function escapeLike(s) {
  return String(s).replace(/[\\%_]/g, '\\$&');
}

function filterQuery(q, status, tahunAjaran) {
  const query = db('pendaftar');
  if (tahunAjaran) query.where('tahun_ajaran', tahunAjaran);
  if (status !== '' && ['0', '1', '2', '3'].includes(status)) {
    query.where('status_pendaftar', Number(status));
  }
  if (q) {
    const pola = `%${escapeLike(q.toLowerCase())}%`;
    query.where((w) => {
      for (const kolom of ['nama_lengkap', 'nisn', 'nik', 'reference_id', 'nama_sekolah', 'nama_ayah', 'nama_ibu']) {
        w.orWhereRaw(`LOWER(${kolom}) LIKE ?`, [pola]);
      }
    });
  }
  return query;
}

router.get('/pendaftar', wajibLogin, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const status = String(req.query.status ?? '').trim();
    const filterAktif = status !== '' && ['0', '1', '2', '3'].includes(status);
    const tahunAjaran = res.locals.pengaturan.tahun_ajaran;

    const countRows = await filterQuery(q, status, tahunAjaran).count({ total: 'id' });
    const total = Number(countRows[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(totalPages, Math.max(1, parseInt(req.query.page, 10) || 1));

    const rows = await filterQuery(q, status, tahunAjaran)
      .select('id', 'reference_id', 'nama_lengkap', 'nisn', 'nama_sekolah', 'status_sekolah', 'status_pendaftar', 'waktu_pendaftaran')
      .orderBy('waktu_pendaftaran', 'desc').orderBy('id', 'desc')
      .limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);

    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (filterAktif) params.set('status', status);
    const baseQuery = params.toString();

    res.render('admin/pendaftar', {
      title: 'Data Pendaftar',
      active: 'pendaftar',
      rows,
      q,
      status: filterAktif ? status : '',
      total,
      page,
      totalPages,
      baseQuery,
      tahunAjaran,
      statusList: statusList(),
    });
  } catch (err) { next(err); }
});

// Export CSV harus didefinisikan sebelum /pendaftar/:id
router.get('/pendaftar.csv', wajibLogin, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const status = String(req.query.status ?? '').trim();
    const tahunAjaran = res.locals.pengaturan.tahun_ajaran;
    const zona = res.locals.pengaturan.zona_waktu;
    const rows = await filterQuery(q, status, tahunAjaran)
      .select('*')
      .orderBy('waktu_pendaftaran', 'desc').orderBy('id', 'desc');

    const kolom = [
      ['id', 'ID'], ['reference_id', 'No. Pendaftaran'], ['status_pendaftar', 'Status'],
      ['nama_lengkap', 'Nama Lengkap'], ['email', 'Email'], ['nisn', 'NISN'], ['nik', 'NIK'],
      ['tempat_lahir', 'Tempat Lahir'], ['tanggal_lahir', 'Tanggal Lahir'], ['agama', 'Agama'],
      ['jenis_kelamin', 'Jenis Kelamin'], ['hobi', 'Hobi'], ['cita_cita', 'Cita-cita'],
      ['jumlah_saudara', 'Jumlah Saudara'], ['anak_ke', 'Anak Ke'],
      ['provinsi', 'Provinsi'], ['kabupaten', 'Kabupaten/Kota'], ['kecamatan', 'Kecamatan'], ['kelurahan', 'Kelurahan/Desa'],
      ['jenis_tempat_tinggal', 'Jenis Tempat Tinggal'],
      ['alamat_tinggal', 'Alamat Tinggal'], ['kode_pos', 'Kode Pos'], ['transportasi', 'Transportasi'],
      ['jarak_rumah_madrasah', 'Jarak Rumah ke Madrasah'], ['no_kip', 'No. KIP'], ['no_kk', 'No. KK'],
      ['penghasilan_perbulan', 'Penghasilan per Bulan'],
      ['nama_ayah', 'Nama Ayah'], ['nik_ayah', 'NIK Ayah'], ['tgl_lahir_ayah', 'Tgl Lahir Ayah'],
      ['agama_ayah', 'Agama Ayah'], ['pekerjaan_ayah', 'Pekerjaan Ayah'], ['pendidikan_ayah', 'Pendidikan Ayah'], ['no_hp_ayah', 'No. HP Ayah'],
      ['nama_ibu', 'Nama Ibu'], ['nik_ibu', 'NIK Ibu'], ['tgl_lahir_ibu', 'Tgl Lahir Ibu'],
      ['agama_ibu', 'Agama Ibu'], ['pekerjaan_ibu', 'Pekerjaan Ibu'], ['pendidikan_ibu', 'Pendidikan Ibu'], ['no_hp_ibu', 'No. HP Ibu'],
      ['hubungan_dengan_wali', 'Hubungan dengan Wali'], ['nama_wali', 'Nama Wali'], ['nik_wali', 'NIK Wali'],
      ['tgl_lahir_wali', 'Tgl Lahir Wali'], ['agama_wali', 'Agama Wali'], ['pekerjaan_wali', 'Pekerjaan Wali'],
      ['pendidikan_wali', 'Pendidikan Wali'], ['no_hp_wali', 'No. HP Wali'],
    ];
    for (const mapel of MAPEL) {
      for (const smt of SEMESTER) kolom.push([`nilai_smst${smt}_${mapel}`, `Nilai ${MAPEL_LABEL[mapel]} Smt ${smt}`]);
      kolom.push([`rata2_${mapel}`, `Rata-rata ${MAPEL_LABEL[mapel]}`]);
    }
    kolom.push(
      ['pilihan_peminatan', 'Pilihan Peminatan'], ['npsn_sekolah', 'NPSN Sekolah'], ['nama_sekolah', 'Nama Sekolah Asal'],
      ['status_sekolah', 'Status Sekolah'], ['alamat_sekolah', 'Alamat Sekolah Asal'], ['tahun_ajaran', 'Tahun Ajaran'],
      ['waktu_pendaftaran', 'Waktu Pendaftaran'], ['ip_user', 'IP'],
    );
    const esc = (v) => {
      if (v === null || v === undefined) return '';
      let s = v instanceof Date ? formatWaktu(v, zona) : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`; // cegah CSV formula injection
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [kolom.map(([, label]) => esc(label)).join(',')];
    for (const r of rows) {
      const nilai = { ...r, status_pendaftar: statusInfo(r.status_pendaftar).label };
      lines.push(kolom.map(([key]) => esc(nilai[key])).join(','));
    }
    const namaFile = `pendaftar-${new Date().toISOString().slice(0, 10)}.csv`;
    await catatAudit(req, 'Export CSV pendaftar', { periode: tahunAjaran, jumlah: rows.length, q: q || null, status: status || null });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${namaFile}"`);
    res.send(`\uFEFF${lines.join('\r\n')}\r\n`);
  } catch (err) { next(err); }
});

// Hapus banyak pendaftar sekaligus (dipanggil dari checkbox di daftar pendaftar)
router.post('/pendaftar/hapus-bulk', wajibLogin, csrfCheck, async (req, res, next) => {
  try {
    const mentah = req.body.ids;
    const daftar = (Array.isArray(mentah) ? mentah : (mentah ? [mentah] : []))
      .map((x) => parseInt(x, 10))
      .filter((n) => Number.isInteger(n) && n > 0);
    const ids = [...new Set(daftar)].slice(0, 5000);

    const params = new URLSearchParams();
    const q = String(req.body.q || '').trim().slice(0, 100);
    const status = String(req.body.status || '').trim();
    const page = parseInt(req.body.page, 10) || 1;
    if (q) params.set('q', q);
    if (['0', '1', '2', '3'].includes(status)) params.set('status', status);
    if (page > 1) params.set('page', String(page));
    const tujuan = `/admin/pendaftar${params.toString() ? `?${params.toString()}` : ''}`;

    if (ids.length === 0) {
      setFlash(req, 'error', 'Pilih minimal satu data pendaftar yang ingin dihapus.');
      return res.redirect(303, tujuan);
    }

    const tahunAjaran = res.locals.pengaturan.tahun_ajaran;
    const target = await db('pendaftar')
      .whereIn('id', ids)
      .andWhere({ tahun_ajaran: tahunAjaran })
      .select('id', 'nama_lengkap', 'nisn', 'foto');
    if (target.length === 0) {
      setFlash(req, 'error', 'Data pendaftar yang dipilih tidak ditemukan pada periode aktif.');
      return res.redirect(303, tujuan);
    }

    const idTerhapus = target.map((r) => r.id);
    await db('pendaftar').whereIn('id', idTerhapus).delete();
    await Promise.all(target.map((r) => hapusFoto(r.foto)));
    await catatAudit(req, 'Hapus pendaftar massal', {
      periode: tahunAjaran,
      jumlah: idTerhapus.length,
      pendaftar: target.map((r) => ({ id: r.id, nama: r.nama_lengkap, nisn: r.nisn })),
    });
    setFlash(req, 'success', `${idTerhapus.length} data pendaftar berhasil dihapus.`);
    return res.redirect(303, tujuan);
  } catch (err) { return next(err); }
});

// Ubah status banyak pendaftar sekaligus (dipanggil dari checkbox di daftar pendaftar)
router.post('/pendaftar/status-bulk', wajibLogin, csrfCheck, async (req, res, next) => {
  try {
    const mentah = req.body.ids;
    const daftar = (Array.isArray(mentah) ? mentah : (mentah ? [mentah] : []))
      .map((x) => parseInt(x, 10))
      .filter((n) => Number.isInteger(n) && n > 0);
    const ids = [...new Set(daftar)].slice(0, 5000);

    const params = new URLSearchParams();
    const q = String(req.body.q || '').trim().slice(0, 100);
    const statusFilter = String(req.body.status || '').trim();
    const page = parseInt(req.body.page, 10) || 1;
    if (q) params.set('q', q);
    if (['0', '1', '2', '3'].includes(statusFilter)) params.set('status', statusFilter);
    if (page > 1) params.set('page', String(page));
    const tujuan = `/admin/pendaftar${params.toString() ? `?${params.toString()}` : ''}`;

    if (ids.length === 0) {
      setFlash(req, 'error', 'Pilih minimal satu data pendaftar yang ingin diubah statusnya.');
      return res.redirect(303, tujuan);
    }
    const kode = String(req.body.status_baru ?? '');
    if (!['0', '1', '2', '3'].includes(kode)) {
      setFlash(req, 'error', 'Status yang dipilih tidak valid.');
      return res.redirect(303, tujuan);
    }

    const tahunAjaran = res.locals.pengaturan.tahun_ajaran;
    const target = await db('pendaftar')
      .whereIn('id', ids)
      .andWhere({ tahun_ajaran: tahunAjaran })
      .select('id');
    if (target.length === 0) {
      setFlash(req, 'error', 'Data pendaftar yang dipilih tidak ditemukan pada periode aktif.');
      return res.redirect(303, tujuan);
    }

    const idDiubah = target.map((r) => r.id);
    await db('pendaftar').whereIn('id', idDiubah).update({ status_pendaftar: Number(kode) });
    await catatAudit(req, 'Ubah status pendaftar massal', {
      periode: tahunAjaran,
      jumlah: idDiubah.length,
      status_baru: statusInfo(kode).label,
      ids: idDiubah,
    });
    setFlash(req, 'success', `${idDiubah.length} data pendaftar berhasil diubah statusnya menjadi "${statusInfo(kode).label}".`);
    return res.redirect(303, tujuan);
  } catch (err) { return next(err); }
});

router.get('/pendaftar/:id', wajibLogin, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return next();
    const pendaftar = await db('pendaftar').where({ id }).first();
    if (!pendaftar) return res.status(404).render('public/404', { title: 'Pendaftar Tidak Ditemukan' });
    return res.render('admin/detail', {
      title: `Detail Pendaftar — ${pendaftar.nama_lengkap}`,
      active: 'pendaftar',
      p: pendaftar,
      status: statusInfo(pendaftar.status_pendaftar),
      statusList: statusList(),
      mapelList: MAPEL,
      semesterList: SEMESTER,
      mapelLabel: MAPEL_LABEL,
    });
  } catch (err) { return next(err); }
});

router.post('/pendaftar/:id/status', wajibLogin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const kode = String(req.body.status ?? '');
    if (!id) return next();
    if (!['0', '1', '2', '3'].includes(kode)) {
      setFlash(req, 'error', 'Status yang dipilih tidak valid.');
      return res.redirect(303, `/admin/pendaftar/${id}`);
    }
    const ada = await db('pendaftar').where({ id }).first('id', 'nama_lengkap');
    if (!ada) {
      setFlash(req, 'error', 'Data pendaftar tidak ditemukan.');
      return res.redirect(303, '/admin/pendaftar');
    }
    await db('pendaftar').where({ id }).update({ status_pendaftar: Number(kode) });
    await catatAudit(req, 'Ubah status pendaftar', {
      id, nama: ada.nama_lengkap, status_baru: statusInfo(kode).label,
    });
    setFlash(req, 'success', `Status ${ada.nama_lengkap} berhasil diubah menjadi "${statusInfo(kode).label}".`);
    return res.redirect(303, `/admin/pendaftar/${id}`);
  } catch (err) { return next(err); }
});

router.post('/pendaftar/:id/hapus', wajibLogin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return next();
    const ada = await db('pendaftar').where({ id }).first('id', 'nama_lengkap', 'foto');
    if (!ada) {
      setFlash(req, 'error', 'Data pendaftar tidak ditemukan.');
      return res.redirect(303, '/admin/pendaftar');
    }
    await db('pendaftar').where({ id }).delete();
    await hapusFoto(ada.foto);
    await catatAudit(req, 'Hapus pendaftar', { id, nama: ada.nama_lengkap });
    setFlash(req, 'success', `Data pendaftar ${ada.nama_lengkap} berhasil dihapus.`);
    return res.redirect(303, '/admin/pendaftar');
  } catch (err) { return next(err); }
});

/* ============================ PILIHAN / OPSI ============================ */

router.get('/pilihan', wajibAdmin, async (req, res, next) => {
  try {
    const kategori = await ambilKategoriLengkap();
    res.render('admin/pilihan', {
      title: 'Kelola Pilihan',
      active: 'pilihan',
      kategori,
    });
  } catch (err) { next(err); }
});

router.post('/pilihan/:kode/tambah', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const kode = req.params.kode;
    const nilai = String(req.body.nilai || '').trim();
    const kategori = await db('opsi_kategori').where({ kode }).first();
    if (!kategori) {
      setFlash(req, 'error', 'Kategori pilihan tidak ditemukan.');
      return res.redirect(303, '/admin/pilihan');
    }
    if (kategori.terkunci) {
      setFlash(req, 'error', `"${kategori.label}" bersifat tetap dan tidak dapat ditambah.`);
      return res.redirect(303, '/admin/pilihan');
    }
    if (!nilai) {
      setFlash(req, 'error', 'Nama pilihan tidak boleh kosong.');
      return res.redirect(303, `/admin/pilihan#${kode}`);
    }
    if (nilai.length > 255) {
      setFlash(req, 'error', 'Nama pilihan maksimal 255 karakter.');
      return res.redirect(303, `/admin/pilihan#${kode}`);
    }
    const duplikat = await db('opsi').where({ kategori_kode: kode, nilai }).first('id');
    if (duplikat) {
      setFlash(req, 'error', `Pilihan "${nilai}" sudah ada di ${kategori.label}.`);
      return res.redirect(303, `/admin/pilihan#${kode}`);
    }
    const maxRow = await db('opsi').where({ kategori_kode: kode }).max({ maks: 'urutan' }).first();
    const urutan = (Number(maxRow?.maks) || 0) + 10;
    await db('opsi').insert({ kategori_kode: kode, nilai, urutan });
    await catatAudit(req, 'Tambah pilihan', { kategori: kategori.label, nilai });
    setFlash(req, 'success', `Pilihan "${nilai}" berhasil ditambahkan ke ${kategori.label}.`);
    return res.redirect(303, `/admin/pilihan#${kode}`);
  } catch (err) { return next(err); }
});

async function ambilOpsiDanKategori(id) {
  if (!id) return { opsi: null, kategori: null };
  const opsi = await db('opsi').where({ id }).first();
  if (!opsi) return { opsi: null, kategori: null };
  const kategori = await db('opsi_kategori').where({ kode: opsi.kategori_kode }).first();
  return { opsi, kategori };
}

router.post('/pilihan/opsi/:id/ubah', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const nilai = String(req.body.nilai || '').trim();
    const { opsi, kategori } = await ambilOpsiDanKategori(id);
    if (!opsi || !kategori) {
      setFlash(req, 'error', 'Pilihan tidak ditemukan.');
      return res.redirect(303, '/admin/pilihan');
    }
    if (kategori.terkunci) {
      setFlash(req, 'error', `"${kategori.label}" bersifat tetap dan tidak dapat diubah.`);
      return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
    }
    if (!nilai || nilai.length > 255) {
      setFlash(req, 'error', 'Nama pilihan wajib diisi dan maksimal 255 karakter.');
      return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
    }
    const duplikat = await db('opsi').where({ kategori_kode: kategori.kode, nilai }).whereNot({ id }).first('id');
    if (duplikat) {
      setFlash(req, 'error', `Pilihan "${nilai}" sudah ada di ${kategori.label}.`);
      return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
    }
    await db('opsi').where({ id }).update({ nilai });
    await catatAudit(req, 'Ubah pilihan', { kategori: kategori.label, dari: opsi.nilai, menjadi: nilai });
    setFlash(req, 'success', `Pilihan "${opsi.nilai}" berhasil diubah menjadi "${nilai}".`);
    return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
  } catch (err) { return next(err); }
});

router.post('/pilihan/opsi/:id/hapus', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { opsi, kategori } = await ambilOpsiDanKategori(id);
    if (!opsi || !kategori) {
      setFlash(req, 'error', 'Pilihan tidak ditemukan.');
      return res.redirect(303, '/admin/pilihan');
    }
    if (kategori.terkunci) {
      setFlash(req, 'error', `"${kategori.label}" bersifat tetap dan tidak dapat dihapus.`);
      return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
    }
    await db('opsi').where({ id }).delete();
    await catatAudit(req, 'Hapus pilihan', { kategori: kategori.label, nilai: opsi.nilai });
    setFlash(req, 'success', `Pilihan "${opsi.nilai}" berhasil dihapus dari ${kategori.label}.`);
    return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
  } catch (err) { return next(err); }
});

router.post('/pilihan/opsi/:id/urutan', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const arah = req.body.arah === 'naik' ? -1 : 1;
    const { opsi, kategori } = await ambilOpsiDanKategori(id);
    if (!opsi || !kategori) {
      setFlash(req, 'error', 'Pilihan tidak ditemukan.');
      return res.redirect(303, '/admin/pilihan');
    }
    if (kategori.terkunci) {
      setFlash(req, 'error', `"${kategori.label}" bersifat tetap dan tidak dapat diurutkan.`);
      return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
    }
    const semua = await db('opsi').where({ kategori_kode: kategori.kode }).orderBy('urutan', 'asc').orderBy('id', 'asc');
    const idx = semua.findIndex((o) => o.id === id);
    const target = idx + arah;
    if (idx < 0 || target < 0 || target >= semua.length) {
      return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
    }
    const susunan = semua.slice();
    [susunan[idx], susunan[target]] = [susunan[target], susunan[idx]];
    for (let i = 0; i < susunan.length; i++) {
      await db('opsi').where({ id: susunan[i].id }).update({ urutan: (i + 1) * 10 });
    }
    setFlash(req, 'success', `Urutan pilihan "${opsi.nilai}" berhasil diperbarui.`);
    await catatAudit(req, 'Ubah urutan pilihan', { kategori: kategori.label, nilai: opsi.nilai, arah: arah < 0 ? 'naik' : 'turun' });
    return res.redirect(303, `/admin/pilihan#${kategori.kode}`);
  } catch (err) { return next(err); }
});

/* ============================ PENGATURAN ============================ */

async function simpanPengaturan(nilai) {
  const ada = new Set((await db('pengaturan').select('kunci')).map((r) => r.kunci));
  for (const [kunci, isi] of Object.entries(nilai)) {
    if (ada.has(kunci)) await db('pengaturan').where({ kunci }).update({ nilai: String(isi) });
    else { await db('pengaturan').insert({ kunci, nilai: String(isi) }); ada.add(kunci); }
  }
}

async function renderPengaturan(req, res, { status = 200, error = null, nilai = null } = {}) {
  const [periode, hitungRows] = await Promise.all([
    db('periode').select('id', 'tahun_ajaran').orderBy('tahun_ajaran', 'asc'),
    db('pendaftar').select('tahun_ajaran').count({ total: 'id' }).groupBy('tahun_ajaran'),
  ]);
  const jumlahPeriode = {};
  for (const r of hitungRows) jumlahPeriode[r.tahun_ajaran] = Number(r.total) || 0;
  return res.status(status).render('admin/pengaturan', {
    title: 'Pengaturan Situs',
    active: 'pengaturan',
    nilai: nilai || res.locals.pengaturan,
    periode,
    jumlahPeriode,
    daftarZona: DAFTAR_ZONA,
    error,
  });
}

router.get('/pengaturan', wajibAdmin, async (req, res, next) => {
  try {
    return await renderPengaturan(req, res);
  } catch (err) { return next(err); }
});

router.post('/pengaturan', wajibAdmin, (req, res, next) => {
  uploadLogo.single('logo')(req, res, (uploadErr) => {
    if (uploadErr) {
      let pesan = 'Gagal mengunggah logo sekolah.';
      if (uploadErr.code === 'LIMIT_FILE_SIZE') pesan = 'Ukuran logo terlalu besar.';
      else if (uploadErr.code === 'FORMAT_LOGO') pesan = uploadErr.message;
      setFlash(req, 'error', pesan);
      return res.redirect(303, '/admin/pengaturan');
    }
    return csrfCheck(req, res, (csrfErr) => {
      if (csrfErr) return next(csrfErr);
      return simpanPengaturanHandler(req, res, next);
    });
  });
});

async function simpanPengaturanHandler(req, res, next) {
  const fileLogo = req.file || null;
  let logoBaru = '';
  try {
    const lama = res.locals.pengaturan;
    const body = req.body || {};
    const khusus = [
      'tahun_ajaran', 'pendaftaran_dibuka', 'status_pendaftaran', 'jadwal_buka', 'jadwal_tutup',
      'zona_waktu', 'logo', 'tanggal_lahir_aktif', 'istilah_ppdb',
      // Dikelola lewat menu Informasi (rich text), bukan form Pengaturan.
      'informasi_html', 'dokumen_data_html',
    ];
    const baru = {};
    for (const f of Object.keys(PENGATURAN_DEFAULTS)) {
      if (khusus.includes(f)) continue;
      baru[f] = String(body[f] ?? lama[f] ?? '').trim();
    }
    baru.istilah_ppdb = String(body.istilah_ppdb ?? lama.istilah_ppdb ?? 'PPDB').trim().toUpperCase();
    baru.tahun_ajaran = body.tahun_ajaran !== undefined
      ? String(body.tahun_ajaran).trim()
      : String(lama.tahun_ajaran || '');
    baru.tanggal_lahir_aktif = (body.tanggal_lahir_aktif === '1' || body.tanggal_lahir_aktif === '0')
      ? body.tanggal_lahir_aktif
      : (lama.tanggal_lahir_aktif === '0' ? '0' : '1');

    let statusBaru;
    if (body.status_pendaftaran !== undefined) statusBaru = String(body.status_pendaftaran).trim();
    else if (body.pendaftaran_dibuka !== undefined) statusBaru = body.pendaftaran_dibuka === '1' ? 'dibuka' : 'ditutup';
    else statusBaru = ['dibuka', 'ditutup', 'terjadwal'].includes(lama.status_pendaftaran) ? lama.status_pendaftaran : 'dibuka';
    baru.status_pendaftaran = statusBaru;

    const normalJadwal = (v) => String(v ?? '').trim().replace(' ', 'T').slice(0, 16);
    baru.jadwal_buka = body.jadwal_buka !== undefined ? normalJadwal(body.jadwal_buka) : String(lama.jadwal_buka || '');
    baru.jadwal_tutup = body.jadwal_tutup !== undefined ? normalJadwal(body.jadwal_tutup) : String(lama.jadwal_tutup || '');

    const zInput = body.zona_waktu !== undefined ? String(body.zona_waktu).trim() : String(lama.zona_waktu || DEFAULT_ZONA);
    baru.zona_waktu = zInput || DEFAULT_ZONA;

    const logoLama = String(lama.logo || '');
    if (fileLogo) baru.logo = logoLama; // nama file baru diisi setelah validasi lolos & upload berhasil
    else if (body.hapus_logo === '1') baru.logo = '';
    else baru.logo = logoLama;

    const error = (() => {
      if (!['dibuka', 'ditutup', 'terjadwal'].includes(statusBaru)) return 'Status pendaftaran tidak valid.';
      if (baru.nama_madrasah.length < 3 || baru.nama_madrasah.length > 120) return 'Nama madrasah harus 3-120 karakter.';
      if (!/^[A-Z0-9]{2,16}$/.test(baru.istilah_ppdb)) return 'Istilah program harus 2-16 karakter huruf/angka, contoh PPDB, PMB, atau SPMB.';
      if (!/^\d{4}\/\d{4}$/.test(baru.tahun_ajaran)) return 'Format tahun ajaran harus YYYY/YYYY, contoh 2026/2027.';
      if (baru.alamat_madrasah.length < 5) return 'Alamat madrasah minimal 5 karakter.';
      if (baru.catatan_pengumuman.length > 1000) return 'Catatan pengumuman maksimal 1000 karakter.';
      if (baru.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(baru.email)) return 'Format email tidak valid.';
      if (!zonaValid(baru.zona_waktu)) return 'Zona waktu tidak dikenali. Pilih salah satu zona waktu yang tersedia.';
      if (baru.jadwal_buka && !localValid(baru.jadwal_buka)) return 'Format jadwal buka tidak valid.';
      if (baru.jadwal_tutup && !localValid(baru.jadwal_tutup)) return 'Format jadwal tutup tidak valid.';
      if (statusBaru === 'terjadwal' && !baru.jadwal_buka && !baru.jadwal_tutup) {
        return 'Untuk status Terjadwal, isi minimal salah satu: jadwal buka atau jadwal tutup.';
      }
      if (statusBaru === 'terjadwal' && baru.jadwal_buka && baru.jadwal_tutup) {
        const bukaAt = localKeUtc(baru.jadwal_buka, baru.zona_waktu);
        const tutupAt = localKeUtc(baru.jadwal_tutup, baru.zona_waktu);
        if (bukaAt && tutupAt && tutupAt.getTime() <= bukaAt.getTime()) {
          return 'Jadwal tutup harus setelah jadwal buka.';
        }
      }
      for (const f of Object.keys(PENGATURAN_DEFAULTS)) {
        if (typeof baru[f] === 'string' && baru[f].length > 500 && f !== 'catatan_pengumuman') return `Isian ${f} terlalu panjang.`;
      }
      return null;
    })();

    if (error) {
      return await renderPengaturan(req, res, {
        status: 422,
        error,
        nilai: { ...lama, ...baru, logo: lama.logo },
      });
    }

    if (fileLogo) {
      try {
        logoBaru = await simpanLogo(fileLogo);
      } catch (uploadErr) {
        console.error('[storage] Gagal mengunggah logo sekolah:', uploadErr);
        return await renderPengaturan(req, res, {
          status: 422,
          error: 'Gagal mengunggah logo sekolah. Silakan coba lagi.',
          nilai: { ...lama, ...baru, logo: lama.logo },
        });
      }
      baru.logo = logoBaru;
    }

    // Kolom lama dipertahankan agar kompatibel; nilainya mengikuti status saat ini.
    baru.pendaftaran_dibuka = cekStatusPendaftaran(baru).buka ? '1' : '0';

    await simpanPengaturan(baru);
    const adaPeriode = await db('periode').where({ tahun_ajaran: baru.tahun_ajaran }).first('id');
    if (!adaPeriode) await db('periode').insert({ tahun_ajaran: baru.tahun_ajaran });
    if (logoLama && logoLama !== baru.logo) await hapusFoto(logoLama);

    await catatAudit(req, 'Simpan pengaturan', {
      tahun_ajaran: baru.tahun_ajaran,
      status_pendaftaran: baru.status_pendaftaran,
      istilah_ppdb: baru.istilah_ppdb,
      zona_waktu: baru.zona_waktu,
      logo_diubah: Boolean(logoBaru) || (Boolean(logoLama) && !baru.logo),
    });
    setFlash(req, 'success', 'Pengaturan situs berhasil disimpan.');
    return res.redirect(303, '/admin/pengaturan');
  } catch (err) {
    if (logoBaru) await hapusFoto(logoBaru);
    return next(err);
  }
}

/* ============================ INFORMASI PUBLIK ============================ */

function renderInformasi(req, res, { status = 200, error = null, nilai = null } = {}) {
  const p = res.locals.pengaturan || {};
  const sumber = nilai || {};
  const isiInformasi = sumber.informasi_html !== undefined ? sumber.informasi_html : (p.informasi_html || INFORMASI_BAWAAN);
  const isiDokumen = sumber.dokumen_data_html !== undefined ? sumber.dokumen_data_html : (p.dokumen_data_html || DOKUMEN_DATA_BAWAAN);
  return res.status(status).render('admin/informasi', {
    title: 'Informasi Pendaftaran',
    active: 'informasi',
    nilai: {
      informasi_html: bersihkanHtml(isiInformasi),
      dokumen_data_html: bersihkanHtml(isiDokumen),
    },
    error,
  });
}

router.get('/informasi', wajibLogin, async (req, res, next) => {
  try {
    return await renderInformasi(req, res);
  } catch (err) { return next(err); }
});

router.post('/informasi', wajibLogin, csrfCheck, async (req, res, next) => {
  try {
    const infoMentah = String(req.body.informasi_html ?? '');
    const dokMentah = String(req.body.dokumen_data_html ?? '');
    const isiInformasi = bersihkanHtml(infoMentah);
    const isiDokumen = bersihkanHtml(dokMentah);

    let error = null;
    if (infoMentah.length > 150000) error = 'Isi halaman informasi terlalu panjang (maksimal 150.000 karakter).';
    else if (!teksDariHtml(isiInformasi)) error = 'Isi halaman informasi wajib diisi.';
    else if (dokMentah.length > 50000) error = 'Section Dokumen & data terlalu panjang (maksimal 50.000 karakter).';
    else if (!teksDariHtml(isiDokumen)) error = 'Section Dokumen & data wajib diisi.';

    if (error) {
      return await renderInformasi(req, res, {
        status: 422,
        error,
        nilai: { informasi_html: isiInformasi, dokumen_data_html: isiDokumen },
      });
    }

    await simpanPengaturan({ informasi_html: isiInformasi, dokumen_data_html: isiDokumen });
    await catatAudit(req, 'Simpan informasi', {
      panjang_informasi: isiInformasi.length,
      panjang_dokumen: isiDokumen.length,
    });
    setFlash(req, 'success', 'Informasi pendaftaran berhasil disimpan.');
    return res.redirect(303, '/admin/informasi');
  } catch (err) { return next(err); }
});

/* ============================ PERIODE / TAHUN AJARAN ============================ */

router.post('/periode/tambah', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const ta = String(req.body.tahun_ajaran || '').trim();
    const m = /^(\d{4})\/(\d{4})$/.exec(ta);
    if (!m) {
      setFlash(req, 'error', 'Format tahun ajaran harus YYYY/YYYY, contoh 2027/2028.');
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    if (Number(m[2]) !== Number(m[1]) + 1) {
      setFlash(req, 'error', 'Tahun ajaran harus berurutan, contoh 2027/2028.');
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    const sudah = await db('periode').where({ tahun_ajaran: ta }).first('id');
    if (sudah) {
      setFlash(req, 'error', `Periode ${res.locals.pengaturan.istilah_ppdb} ${ta} sudah ada.`);
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    await db('periode').insert({ tahun_ajaran: ta });
    await simpanPengaturan({ tahun_ajaran: ta });
    await catatAudit(req, 'Tambah periode', { tahun_ajaran: ta, diaktifkan: true });
    setFlash(req, 'success', `Periode ${res.locals.pengaturan.istilah_ppdb} ${ta} ditambahkan dan dijadikan periode aktif. Data pendaftar periode baru masih kosong; pilihan formulir tetap sama.`);
    return res.redirect(303, '/admin/pengaturan#periode');
  } catch (err) { return next(err); }
});

router.post('/periode/:id/aktifkan', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const p = id ? await db('periode').where({ id }).first() : null;
    if (!p) {
      setFlash(req, 'error', 'Periode tidak ditemukan.');
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    await simpanPengaturan({ tahun_ajaran: p.tahun_ajaran });
    await catatAudit(req, 'Aktifkan periode', { tahun_ajaran: p.tahun_ajaran });
    setFlash(req, 'success', `Periode aktif sekarang adalah ${p.tahun_ajaran}.`);
    return res.redirect(303, '/admin/pengaturan#periode');
  } catch (err) { return next(err); }
});

router.post('/periode/:id/hapus', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const p = id ? await db('periode').where({ id }).first() : null;
    if (!p) {
      setFlash(req, 'error', 'Periode tidak ditemukan.');
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    const semua = await db('periode').select('id', 'tahun_ajaran').orderBy('tahun_ajaran', 'asc');
    if (semua.length <= 1) {
      setFlash(req, 'error', `Minimal harus ada satu periode ${res.locals.pengaturan.istilah_ppdb}. Tambahkan periode lain sebelum menghapus periode ini.`);
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    const jumlah = await db('pendaftar').where({ tahun_ajaran: p.tahun_ajaran }).count({ total: 'id' }).first();
    const n = Number(jumlah?.total || 0);
    if (n > 0) {
      setFlash(req, 'error', `Periode ${p.tahun_ajaran} masih memiliki ${n} data pendaftar. Hapus data pendaftar periode tersebut terlebih dahulu (bisa lewat hapus massal di Data Pendaftar setelah periode itu diaktifkan).`);
      return res.redirect(303, '/admin/pengaturan#periode');
    }
    const aktif = res.locals.pengaturan.tahun_ajaran === p.tahun_ajaran;
    await db('periode').where({ id: p.id }).delete();
    await catatAudit(req, 'Hapus periode', { tahun_ajaran: p.tahun_ajaran });
    if (aktif) {
      const sisa = semua.filter((x) => x.id !== p.id).sort((a, b) => b.tahun_ajaran.localeCompare(a.tahun_ajaran));
      await simpanPengaturan({ tahun_ajaran: sisa[0].tahun_ajaran });
      setFlash(req, 'success', `Periode ${p.tahun_ajaran} dihapus. Periode aktif sekarang ${sisa[0].tahun_ajaran}.`);
    } else {
      setFlash(req, 'success', `Periode ${p.tahun_ajaran} dihapus.`);
    }
    return res.redirect(303, '/admin/pengaturan#periode');
  } catch (err) { return next(err); }
});

/* ============================ PENGGUNA (ADMIN / OPERATOR) ============================ */

function normalisasiUsername(v) {
  return String(v || '').trim().toLowerCase();
}

function usernameValid(username) {
  return /^[a-z0-9._-]{3,32}$/.test(username);
}

function samaAdminEnv(username) {
  return String(username || '').toLowerCase() === ADMIN_ENV_USERNAME.toLowerCase();
}

async function jumlahAdmin() {
  const row = await db('users').where({ role: 'admin' }).count({ total: 'id' }).first();
  return Number(row?.total || 0);
}

router.get('/pengguna', wajibAdmin, async (req, res, next) => {
  try {
    const users = await db('users')
      .select('id', 'username', 'nama', 'role', 'created_at')
      .orderBy('role', 'asc').orderBy('id', 'asc');
    const formPengguna = req.session.formPengguna || null;
    delete req.session.formPengguna;
    res.render('admin/pengguna', {
      title: 'Kelola Pengguna',
      active: 'pengguna',
      users,
      formPengguna,
      adminEnv: ADMIN_ENV_USERNAME,
      roleLabel,
      sesiId: req.session.adminUser.id,
    });
  } catch (err) { next(err); }
});

router.post('/pengguna/tambah', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const username = normalisasiUsername(req.body.username);
    const nama = String(req.body.nama || '').trim();
    const password = String(req.body.password || '');
    const role = String(req.body.role || 'operator').trim();

    const gagal = (pesan) => {
      setFlash(req, 'error', pesan);
      req.session.formPengguna = { username, nama, role };
      return res.redirect(303, '/admin/pengguna#tambah');
    };

    if (!usernameValid(username)) return gagal('Username harus 3-32 karakter, hanya huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
    if (nama.length < 2 || nama.length > 128) return gagal('Nama lengkap harus 2-128 karakter.');
    if (password.length < 6) return gagal('Password minimal 6 karakter.');
    if (Buffer.byteLength(password, 'utf8') > 72) return gagal('Password maksimal 72 byte.');
    if (!roleValid(role)) return gagal('Role yang dipilih tidak valid.');

    const sudah = await db('users').where({ username }).first('id');
    if (sudah) return gagal(`Username "${username}" sudah dipakai.`);

    const hash = await bcrypt.hash(password, 10);
    await db('users').insert({ username, password_hash: hash, nama, role });
    await catatAudit(req, 'Tambah pengguna', { username, nama, role });
    setFlash(req, 'success', `Pengguna "${nama}" (@${username}) berhasil ditambahkan sebagai ${roleLabel(role)}.`);
    return res.redirect(303, '/admin/pengguna');
  } catch (err) { return next(err); }
});

router.get('/pengguna/:id', wajibAdmin, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return next();
    const user = await db('users').select('id', 'username', 'nama', 'role', 'created_at').where({ id }).first();
    if (!user) {
      setFlash(req, 'error', 'Pengguna tidak ditemukan.');
      return res.redirect(303, '/admin/pengguna');
    }
    res.render('admin/pengguna-edit', {
      title: `Ubah Pengguna — ${user.nama}`,
      active: 'pengguna',
      user,
      adminEnv: ADMIN_ENV_USERNAME,
      roleLabel,
      sesiId: req.session.adminUser.id,
      jumlahAdmin: await jumlahAdmin(),
    });
  } catch (err) { next(err); }
});

router.post('/pengguna/:id/ubah', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return next();
    const user = await db('users').where({ id }).first();
    if (!user) {
      setFlash(req, 'error', 'Pengguna tidak ditemukan.');
      return res.redirect(303, '/admin/pengguna');
    }
    const nama = String(req.body.nama || '').trim();
    const role = String(req.body.role || user.role).trim();
    const password = String(req.body.password || '');

    const gagal = (pesan) => {
      setFlash(req, 'error', pesan);
      return res.redirect(303, `/admin/pengguna/${id}`);
    };

    if (nama.length < 2 || nama.length > 128) return gagal('Nama lengkap harus 2-128 karakter.');
    if (!roleValid(role)) return gagal('Role yang dipilih tidak valid.');
    if (password && password.length < 6) return gagal('Password baru minimal 6 karakter.');
    if (password && Buffer.byteLength(password, 'utf8') > 72) return gagal('Password baru maksimal 72 byte.');

    if (samaAdminEnv(user.username) && role !== 'admin') {
      return gagal('Akun admin dari konfigurasi (.env) harus tetap ber-role admin.');
    }
    if (id === req.session.adminUser.id && role !== 'admin') {
      return gagal('Anda tidak dapat mengubah role akun sendiri menjadi operator.');
    }
    if (user.role === 'admin' && role !== 'admin' && (await jumlahAdmin()) <= 1) {
      return gagal('Minimal harus ada satu admin. Tambahkan admin lain sebelum mengubah role akun ini.');
    }

    const perubahan = { nama, role };
    if (password) perubahan.password_hash = await bcrypt.hash(password, 10);
    await db('users').where({ id }).update(perubahan);

    if (id === req.session.adminUser.id) {
      req.session.adminUser.nama = nama;
      req.session.adminUser.role = role;
    }
    await catatAudit(req, 'Ubah pengguna', {
      id, username: user.username, nama, role_lama: user.role, role_baru: role,
      password_diubah: Boolean(password),
    });
    setFlash(req, 'success', `Pengguna "${nama}" berhasil diperbarui${password ? ' beserta password barunya' : ''}.`);
    return res.redirect(303, '/admin/pengguna');
  } catch (err) { return next(err); }
});

router.post('/pengguna/:id/hapus', wajibAdmin, csrfCheck, async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return next();
    const user = await db('users').where({ id }).first();
    if (!user) {
      setFlash(req, 'error', 'Pengguna tidak ditemukan.');
      return res.redirect(303, '/admin/pengguna');
    }
    if (id === req.session.adminUser.id) {
      setFlash(req, 'error', 'Anda tidak dapat menghapus akun sendiri.');
      return res.redirect(303, '/admin/pengguna');
    }
    if (samaAdminEnv(user.username)) {
      setFlash(req, 'error', 'Akun admin dari konfigurasi (.env) tidak dapat dihapus.');
      return res.redirect(303, '/admin/pengguna');
    }
    if (user.role === 'admin' && (await jumlahAdmin()) <= 1) {
      setFlash(req, 'error', 'Minimal harus ada satu admin. Akun admin terakhir tidak dapat dihapus.');
      return res.redirect(303, '/admin/pengguna');
    }
    await db('users').where({ id }).delete();
    await catatAudit(req, 'Hapus pengguna', { id, username: user.username, nama: user.nama, role: user.role });
    setFlash(req, 'success', `Pengguna "${user.nama}" (@${user.username}) berhasil dihapus.`);
    return res.redirect(303, '/admin/pengguna');
  } catch (err) { return next(err); }
});

/* ============================ LOG AUDIT ============================ */

router.get('/log', wajibAdmin, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const role = String(req.query.role || '').trim();
    const filterRole = roleValid(role) ? role : '';

    const filterQuery = () => {
      const query = db('audit_log');
      if (filterRole) query.where({ role: filterRole });
      if (q) {
        const pola = `%${escapeLike(q.toLowerCase())}%`;
        query.where((w) => {
          w.whereRaw('LOWER(username) LIKE ?', [pola])
            .orWhereRaw('LOWER(aksi) LIKE ?', [pola])
            .orWhereRaw('LOWER(detail) LIKE ?', [pola]);
        });
      }
      return query;
    };

    const countRows = await filterQuery().count({ total: 'id' });
    const total = Number(countRows[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / LOG_PAGE_SIZE));
    const page = Math.min(totalPages, Math.max(1, parseInt(req.query.page, 10) || 1));
    const rows = await filterQuery()
      .select('id', 'user_id', 'username', 'role', 'aksi', 'detail', 'ip', 'user_agent', 'created_at')
      .orderBy('created_at', 'desc').orderBy('id', 'desc')
      .limit(LOG_PAGE_SIZE).offset((page - 1) * LOG_PAGE_SIZE);

    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (filterRole) params.set('role', filterRole);
    const baseQuery = params.toString();

    res.render('admin/log', {
      title: 'Log Audit',
      active: 'log',
      rows,
      q,
      role: filterRole,
      total,
      page,
      totalPages,
      baseQuery,
      roleLabel,
    });
  } catch (err) { next(err); }
});

// Fallback untuk metode non-GET yang tidak punya handler POST (misalnya klien/proxy
// meneruskan POST ke URL tujuan redirect): arahkan ke GET URL yang sama, bukan 404.
router.use((req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  return res.redirect(303, req.originalUrl);
});

module.exports = router;
