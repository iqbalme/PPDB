'use strict';

const { db } = require('../db/knex');

// Urutan bertingkat: provinsi -> kabupaten/kota -> kecamatan -> kelurahan/desa.
const FIELD_WILAYAH = [
  { kodeKey: 'provinsi_kode', namaKey: 'provinsi', label: 'Provinsi', tingkat: 1, indukKey: null },
  { kodeKey: 'kabupaten_kode', namaKey: 'kabupaten', label: 'Kabupaten/Kota', tingkat: 2, indukKey: 'provinsi_kode' },
  { kodeKey: 'kecamatan_kode', namaKey: 'kecamatan', label: 'Kecamatan', tingkat: 3, indukKey: 'kabupaten_kode' },
  { kodeKey: 'kelurahan_kode', namaKey: 'kelurahan', label: 'Kelurahan/Desa', tingkat: 4, indukKey: 'kecamatan_kode' },
];

/** Daftar provinsi untuk pilihan pertama. */
async function daftarProvinsi() {
  return db('wilayah').select('kode', 'nama').where({ tingkat: 1 }).orderBy('nama', 'asc').orderBy('kode', 'asc');
}

/** Daftar wilayah turunan langsung dari sebuah kode wilayah. */
async function anakWilayah(kodeInduk) {
  return db('wilayah').select('kode', 'nama')
    .where({ kode_induk: String(kodeInduk) })
    .orderBy('nama', 'asc').orderBy('kode', 'asc');
}

/**
 * Opsi awal untuk keempat dropdown wilayah pada formulir.
 * Pilihan anak hanya dimuat bila induknya sudah terpilih (mis. saat form dikembalikan dengan error).
 */
async function opsiWilayahForm(old = {}) {
  const teks = (v) => (typeof v === 'string' ? v.trim() : '');
  const provinsiKode = teks(old.provinsi_kode);
  const kabupatenKode = teks(old.kabupaten_kode);
  const kecamatanKode = teks(old.kecamatan_kode);
  const [provinsi, kabupaten, kecamatan, kelurahan] = await Promise.all([
    daftarProvinsi(),
    provinsiKode ? anakWilayah(provinsiKode) : [],
    kabupatenKode ? anakWilayah(kabupatenKode) : [],
    kecamatanKode ? anakWilayah(kecamatanKode) : [],
  ]);
  return { provinsi, kabupaten, kecamatan, kelurahan };
}

/**
 * Validasi kode wilayah dari formulir terhadap master data di database.
 * Mengisi data.*_kode dan data.nama wilayah (snapshot) bila valid, atau menambah errors.
 */
async function validasiWilayah(raw, data, errors) {
  const body = raw || {};
  for (const f of FIELD_WILAYAH) {
    const kode = typeof body[f.kodeKey] === 'string' ? body[f.kodeKey].trim() : '';
    data[f.kodeKey] = kode;
    data[f.namaKey] = null;

    if (!kode) {
      errors[f.kodeKey] = `${f.label} wajib dipilih.`;
      continue;
    }
    if (!/^\d{2,10}$/.test(kode)) {
      errors[f.kodeKey] = `Pilihan ${f.label} tidak valid. Silakan pilih dari daftar.`;
      continue;
    }
    if (f.indukKey && errors[f.indukKey]) {
      errors[f.kodeKey] = `${f.label} tidak sesuai karena ${FIELD_WILAYAH.find((x) => x.kodeKey === f.indukKey).label} belum valid.`;
      continue;
    }
    const row = await db('wilayah').where({ kode, tingkat: f.tingkat }).first('kode', 'nama', 'kode_induk');
    if (!row) {
      errors[f.kodeKey] = `Pilihan ${f.label} tidak valid. Silakan pilih dari daftar.`;
      continue;
    }
    if (f.indukKey && row.kode_induk !== data[f.indukKey]) {
      const indukLabel = FIELD_WILAYAH.find((x) => x.kodeKey === f.indukKey).label;
      errors[f.kodeKey] = `${f.label} tidak sesuai dengan ${indukLabel} yang dipilih.`;
      continue;
    }
    data[f.namaKey] = row.nama;
  }
}

module.exports = {
  FIELD_WILAYAH,
  daftarProvinsi,
  anakWilayah,
  opsiWilayahForm,
  validasiWilayah,
};
