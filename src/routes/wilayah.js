'use strict';

const express = require('express');
const { daftarProvinsi, anakWilayah } = require('../lib/wilayah');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const data = await daftarProvinsi();
    res.set('Cache-Control', 'public, max-age=86400');
    res.json({ data });
  } catch (err) { next(err); }
});

router.get('/:kode/anak', async (req, res, next) => {
  try {
    const kode = String(req.params.kode || '');
    if (!/^\d{2,10}$/.test(kode)) {
      return res.status(400).json({ error: 'Kode wilayah tidak valid.' });
    }
    const data = await anakWilayah(kode);
    res.set('Cache-Control', 'public, max-age=86400');
    return res.json({ data });
  } catch (err) { return next(err); }
});

module.exports = router;
