'use strict';

const { db } = require('../db/knex');
const { ambilIp } = require('./helpers');

const ROLE_LABEL = { admin: 'Admin', operator: 'Operator' };

function roleValid(role) {
  return role === 'admin' || role === 'operator';
}

function roleLabel(role) {
  return ROLE_LABEL[role] || ROLE_LABEL.operator;
}

/**
 * Catat aksi admin/operator ke tabel audit_log.
 * Best-effort: kegagalan menulis log tidak boleh menggagalkan aksi utama.
 * Jangan pernah mengirim password atau data sensitif ke sini.
 *
 * @param {import('express').Request} req
 * @param {string} aksi  ringkasan singkat, mis. "Ubah status pendaftar"
 * @param {string|object} [detail] keterangan tambahan
 * @param {{user?: {id?:number, username?:string, role?:string}}} [opsi]
 */
async function catatAudit(req, aksi, detail = '', opsi = {}) {
  try {
    const user = opsi.user || (req && req.session && req.session.adminUser) || null;
    let isi = detail;
    if (detail && typeof detail === 'object') {
      try { isi = JSON.stringify(detail); } catch (e) { isi = String(detail); }
    }
    await db('audit_log').insert({
      user_id: user && Number(user.id) ? Number(user.id) : null,
      username: user && user.username ? String(user.username).slice(0, 64) : null,
      role: user && roleValid(user.role) ? user.role : null,
      aksi: String(aksi || 'Aksi').slice(0, 100),
      detail: isi ? String(isi).slice(0, 4000) : null,
      ip: req ? ambilIp(req) : null,
      user_agent: req && req.headers && req.headers['user-agent']
        ? String(req.headers['user-agent']).slice(0, 500)
        : null,
    });
  } catch (err) {
    console.error('[audit] Gagal mencatat log:', err.message);
  }
}

module.exports = { catatAudit, roleValid, roleLabel, ROLE_LABEL };
