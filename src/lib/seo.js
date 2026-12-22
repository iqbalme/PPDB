'use strict';

const { PENGATURAN_DEFAULTS } = require('./options');

const ROBOTS = {
  INDEX: 'index, follow',
  NOINDEX: 'noindex, nofollow',
  NOINDEX_FOLLOW: 'noindex, follow',
};

const THEME_COLOR = '#0f6b4f';
const LOCALE = 'id_ID';

/** Rapikan teks satu baris (tanpa spasi ganda / baris baru). */
function rapi(nilai) {
  return String(nilai == null ? '' : nilai).replace(/\s+/g, ' ').trim();
}

/** Potong deskripsi di batas kata agar tidak melebihi batas mesin pencari. */
function ringkas(teks, max = 160) {
  const s = rapi(teks);
  if (s.length <= max) return s;
  const potong = s.slice(0, max - 1);
  const spasi = potong.lastIndexOf(' ');
  return `${(spasi > max * 0.6 ? potong.slice(0, spasi) : potong).replace(/[,.;:\s]+$/, '')}…`;
}

function normalisasiUrl(nilai) {
  const teks = rapi(nilai);
  if (!teks) return '';
  const denganProtokol = /^https?:\/\//i.test(teks) ? teks : `https://${teks}`;
  try {
    const url = new URL(denganProtokol);
    return url.origin;
  } catch (e) {
    return '';
  }
}

/** Basis URL publik situs: SITE_URL / APP_URL bila diisi, selain itu dari request. */
function ambilBasisUrl(req) {
  const env = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '';
  const dariEnv = normalisasiUrl(process.env.SITE_URL || process.env.APP_URL || env);
  if (dariEnv) return dariEnv;
  const host = rapi(req.get('host')) || 'localhost';
  const protokol = req.protocol === 'https' ? 'https' : 'http';
  return `${protokol}://${host}`;
}

function absolutkan(basis, path) {
  const s = rapi(path);
  if (!s) return basis;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return `${basis}${s}`;
  return `${basis}/${s}`;
}

function escXml(nilai) {
  return String(nilai == null ? '' : nilai)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function deskripsiBawaan(p) {
  const istilah = rapi(p.istilah_ppdb) || 'PPDB';
  const nama = rapi(p.nama_madrasah) || 'Madrasah';
  const tahun = rapi(p.tahun_ajaran);
  const periode = tahun ? ` tahun ajaran ${tahun}` : '';
  return `Informasi resmi ${istilah} ${nama}${periode}: alur pendaftaran online, syarat, cek status seleksi, dan statistik pendaftar.`;
}

/**
 * Susun seluruh metadata SEO untuk satu halaman.
 * Opsi: title, judul, description, path, canonical, robots, image, imageAlt, type,
 * schemaType, breadcrumb ([{ name, path }]), admin, beranda.
 */
function buatSeo(req, res, opsi = {}) {
  const p = (res.locals && res.locals.pengaturan) || PENGATURAN_DEFAULTS;
  const basis = ambilBasisUrl(req);
  const pathPermintaan = rapi(opsi.path) || ((req.originalUrl || req.url || '/').split('?')[0] || '/');
  const admin = Boolean(opsi.admin) || /^\/admin(?:\/|$)/.test(pathPermintaan);
  const istilah = rapi(p.istilah_ppdb) || 'PPDB';
  const nama = rapi(p.nama_madrasah) || 'Madrasah';
  const tahun = rapi(p.tahun_ajaran);
  const namaSitus = `${istilah} ${nama}`;
  const judulMasukan = rapi(opsi.title);
  const beranda = Boolean(opsi.beranda) || pathPermintaan === '/';
  const judulBeranda = tahun ? `${istilah} ${tahun} – ${nama}` : `${istilah} – ${nama}`;

  let judul;
  if (rapi(opsi.judul)) judul = rapi(opsi.judul);
  else if (beranda) judul = judulBeranda;
  else if (!judulMasukan || judulMasukan === 'Beranda') judul = nama;
  else judul = `${judulMasukan} – ${nama}`;

  const deskripsi = ringkas(opsi.description || deskripsiBawaan(p), 160);

  let robots = opsi.robots || ROBOTS.INDEX;
  if (admin) robots = ROBOTS.NOINDEX;

  let pathCanonical;
  if (Object.prototype.hasOwnProperty.call(opsi, 'canonical')) pathCanonical = opsi.canonical;
  else if (admin) pathCanonical = '';
  else pathCanonical = pathPermintaan;
  const canonical = pathCanonical ? absolutkan(basis, pathCanonical) : '';

  let gambar = '';
  if (opsi.image !== undefined) gambar = opsi.image ? absolutkan(basis, opsi.image) : '';
  else if (p.logo) gambar = absolutkan(basis, `/uploads/${encodeURIComponent(p.logo)}`);
  const gambarAlt = gambar ? (rapi(opsi.imageAlt) || `Logo ${nama}`) : '';

  const tipe = rapi(opsi.type) || 'website';
  const jsonLd = [];

  // Data terstruktur hanya untuk halaman yang boleh diindeks dan punya URL kanonis.
  if (!admin && canonical && robots.startsWith('index')) {
    const idOrganisasi = `${basis}/#organisasi`;
    const idSitus = `${basis}/#website`;
    const idHalaman = `${canonical}#webpage`;

    const organisasi = {
      '@type': 'EducationalOrganization',
      '@id': idOrganisasi,
      name: nama,
      alternateName: namaSitus,
      url: `${basis}/`,
    };
    if (rapi(p.alamat_madrasah)) {
      organisasi.address = {
        '@type': 'PostalAddress',
        streetAddress: rapi(p.alamat_madrasah),
        addressCountry: 'ID',
      };
    }
    if (rapi(p.telepon)) organisasi.telephone = rapi(p.telepon);
    if (rapi(p.email)) organisasi.email = rapi(p.email);
    if (gambar) organisasi.logo = gambar;

    const situs = {
      '@type': 'WebSite',
      '@id': idSitus,
      url: `${basis}/`,
      name: namaSitus,
      inLanguage: 'id-ID',
      publisher: { '@id': idOrganisasi },
    };

    const halaman = {
      '@type': rapi(opsi.schemaType) || 'WebPage',
      '@id': idHalaman,
      url: canonical,
      name: judul,
      description: deskripsi,
      inLanguage: 'id-ID',
      isPartOf: { '@id': idSitus },
      about: { '@id': idOrganisasi },
    };
    if (gambar) halaman.primaryImageOfPage = gambar;

    const remah = Array.isArray(opsi.breadcrumb)
      ? opsi.breadcrumb.filter((r) => r && rapi(r.name) && rapi(r.path))
      : [];
    if (remah.length > 0) {
      const idRemah = `${canonical}#breadcrumb`;
      halaman.breadcrumb = { '@id': idRemah };
      jsonLd.push({
        '@type': 'BreadcrumbList',
        '@id': idRemah,
        itemListElement: remah.map((r, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: rapi(r.name),
          item: absolutkan(basis, rapi(r.path)),
        })),
      });
    }

    jsonLd.unshift(organisasi, situs, halaman);
  }

  const jsonLdTeks = jsonLd.length > 0
    ? JSON.stringify({ '@context': 'https://schema.org', '@graph': jsonLd }).replace(/</g, '\\u003c')
    : '';

  return {
    judul,
    deskripsi,
    canonical,
    robots,
    gambar,
    gambarAlt,
    tipe,
    locale: LOCALE,
    namaSitus,
    themeColor: THEME_COLOR,
    jsonLd,
    jsonLdTeks,
    admin,
  };
}

/** Hitung lalu pasang metadata SEO ke res.locals.seo dan header X-Robots-Tag. */
function terapkanSeo(req, res, opsi = {}) {
  const { _otomatis: otomatis, ...rest } = opsi;
  const seo = buatSeo(req, res, rest);
  res.locals.seo = seo;
  if (!otomatis) res.locals.seoEksplisit = true;
  if (!res.headersSent && typeof res.setHeader === 'function') {
    res.setHeader('X-Robots-Tag', seo.robots);
  }
  return seo;
}

/**
 * Middleware SEO: membungkus res.render agar setiap halaman mendapat metadata
 * otomatis (judul, kanonis, robots) atau memakai metadata eksplisit dari route.
 * Halaman admin, 404, dan error selalu noindex.
 */
function middlewareSeo(req, res, next) {
  const pathAwal = ((req.originalUrl || req.url || '/').split('?')[0] || '/');
  const adalahAdmin = /^\/admin(?:\/|$)/.test(pathAwal);
  const renderAsli = res.render.bind(res);

  res.render = function renderDenganSeo(view, options, callback) {
    let opsi = options;
    let cb = callback;
    if (typeof opsi === 'function') {
      cb = opsi;
      opsi = {};
    }
    opsi = opsi || {};
    const status = Number(res.statusCode) || 200;
    const judul = typeof opsi.title === 'string' ? opsi.title : '';

    if (status >= 400) {
      terapkanSeo(req, res, {
        title: judul,
        robots: ROBOTS.NOINDEX,
        canonical: '',
        image: '',
        admin: adalahAdmin,
        _otomatis: true,
      });
    } else if (!res.locals.seoEksplisit) {
      terapkanSeo(req, res, {
        title: judul,
        beranda: pathAwal === '/',
        admin: adalahAdmin,
        ...(adalahAdmin ? { robots: ROBOTS.NOINDEX, canonical: '', image: '' } : {}),
        _otomatis: true,
      });
    }

    return renderAsli(view, opsi, cb);
  };

  next();
}

function buatRobotsTxt(basis) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /sukses/',
    'Disallow: /status?',
    'Disallow: /uploads/',
    '',
    `Sitemap: ${basis}/sitemap.xml`,
    '',
  ].join('\n');
}

function buatSitemapXml(basis, { buka = false } = {}) {
  const halaman = [
    { loc: `${basis}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${basis}/informasi`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${basis}/statistik`, changefreq: 'daily', priority: '0.7' },
  ];
  if (buka) {
    halaman.push(
      { loc: `${basis}/daftar`, changefreq: 'weekly', priority: '0.9' },
      { loc: `${basis}/status`, changefreq: 'weekly', priority: '0.6' },
    );
  }
  const baris = halaman.map((h) => [
    '  <url>',
    `    <loc>${escXml(h.loc)}</loc>`,
    `    <changefreq>${h.changefreq}</changefreq>`,
    `    <priority>${h.priority}</priority>`,
    '  </url>',
  ].join('\n'));

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...baris,
    '</urlset>',
    '',
  ].join('\n');
}

module.exports = {
  ROBOTS,
  THEME_COLOR,
  ambilBasisUrl,
  absolutkan,
  ringkas,
  buatSeo,
  terapkanSeo,
  middlewareSeo,
  buatRobotsTxt,
  buatSitemapXml,
};
