'use strict';

const sanitizeHtml = require('sanitize-html');

/** Konten bawaan halaman /informasi sebelum diubah admin/operator. */
const INFORMASI_BAWAAN = [
  '<h2>Pendaftaran Peserta Didik Baru</h2>',
  '<p>Pendaftaran dilakukan secara daring melalui formulir di situs ini. Calon peserta didik cukup mengisi data diri, data orang tua/wali, nilai rapor, dan sekolah asal, lalu mengirim formulir untuk mendapatkan nomor pendaftaran.</p>',
  '<h2>Jadwal Pendaftaran</h2>',
  '<p>Pendaftaran mengikuti status dan jadwal yang diumumkan panitia. Saat pendaftaran dibuka, tombol <strong>Isi Formulir</strong> dapat digunakan. Saat pendaftaran ditutup, halaman formulir dan cek status akan menampilkan pemberitahuan.</p>',
  '<h2>Dokumen &amp; Data yang Disiapkan</h2>',
  '<ul>',
  '<li>NISN (10 digit) dan NIK calon peserta didik (16 digit)</li>',
  '<li>Nomor KK (16 digit) dan No. KIP bila memiliki</li>',
  '<li>NIK, tanggal lahir, agama, pekerjaan, dan pendidikan orang tua</li>',
  '<li>Nilai rapor Bahasa Indonesia, IPA, IPS, dan Matematika semester 1–5</li>',
  '<li>NPSN, nama, status, dan alamat sekolah asal</li>',
  '</ul>',
  '<h2>Alur Pendaftaran</h2>',
  '<ol>',
  '<li>Isi formulir pendaftaran secara lengkap dan benar.</li>',
  '<li>Simpan nomor pendaftaran dan barcode yang muncul setelah formulir terkirim.</li>',
  '<li>Pantau status seleksi melalui menu <strong>Cek Status</strong> menggunakan nomor pendaftaran dan NISN.</li>',
  '</ol>',
  '<h2>Bantuan Panitia</h2>',
  '<p>Jika mengalami kendala saat mendaftar, hubungi panitia melalui kontak yang tercantum di bagian bawah halaman.</p>',
].join('\n');

/** Konten bawaan section "Dokumen & data" di beranda. */
const DOKUMEN_DATA_BAWAAN = [
  '<ul>',
  '<li>NISN (10 digit) dan NIK calon peserta didik (16 digit)</li>',
  '<li>Nomor KK (16 digit) dan No. KIP bila memiliki</li>',
  '<li>NIK, tanggal lahir, agama, pekerjaan, dan pendidikan orang tua</li>',
  '<li>Nilai rapor Bahasa Indonesia, IPA, IPS, dan Matematika semester 1–5</li>',
  '<li>NPSN, nama, status, dan alamat sekolah asal</li>',
  '</ul>',
].join('\n');

/**
 * Whitelist gaya inline. Hanya properti yang dihasilkan toolbar editor yang
 * diizinkan, sehingga HTML dari admin/operator tetap aman ditampilkan.
 */
const GAYA_DIIZINKAN = {
  '*': {
    'font-family': [/^[a-z0-9\s,'"-]+$/i],
    'font-size': [/^\d+(\.\d+)?(px|pt|em|rem|%)$/i],
    color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i, /^[a-z]{3,20}$/i],
    'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i, /^[a-z]{3,20}$/i],
    'text-align': [/^(left|right|center|justify)$/i],
    'font-weight': [/^(normal|bold|[1-9]00)$/i],
    'font-style': [/^(normal|italic)$/i],
    'text-decoration': [/^(none|underline|line-through)$/i],
  },
};

const OPSI_SANITASI = {
  allowedTags: [
    'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
    'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'span', 'div',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    span: ['style'],
    p: ['style'],
    div: ['style'],
    h2: ['style'],
    h3: ['style'],
    h4: ['style'],
    li: ['style'],
    ul: ['style'],
    ol: ['style'],
    blockquote: ['style'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowProtocolRelative: false,
  allowedStyles: GAYA_DIIZINKAN,
  transformTags: {
    a: (tagName, attribs) => {
      const href = String(attribs.href || '').trim();
      // Tolak skema berbahaya (javascript:, data:, dsb.) dan tautan kosong.
      if (!/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href)) {
        return { tagName: 'span', attribs: {} };
      }
      const out = { ...attribs, href, rel: 'noopener noreferrer' };
      if (/^https?:\/\//i.test(href) && !/^https?:\/\/(localhost|127\.0\.0\.1)([:/]|$)/i.test(href)) {
        out.target = '_blank';
      } else {
        delete out.target;
      }
      return { tagName: 'a', attribs: out };
    },
  },
};

/** Bersihkan HTML rich text menjadi subset tag/gaya yang aman. */
function bersihkanHtml(nilai) {
  return sanitizeHtml(String(nilai == null ? '' : nilai), OPSI_SANITASI).trim();
}

/** Ambil teks polos dari HTML (untuk validasi/SEO). */
function teksDariHtml(nilai) {
  return sanitizeHtml(String(nilai == null ? '' : nilai), {
    allowedTags: [],
    allowedAttributes: {},
  }).replace(/\s+/g, ' ').trim();
}

module.exports = {
  INFORMASI_BAWAAN,
  DOKUMEN_DATA_BAWAAN,
  bersihkanHtml,
  teksDariHtml,
};
