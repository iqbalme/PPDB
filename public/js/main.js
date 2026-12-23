'use strict';

(function () {
  // ===== Flash message =====
  function tutupFlash(el) {
    if (!el) return;
    el.classList.add('hide');
    setTimeout(() => el.remove(), 260);
  }
  document.querySelectorAll('[data-flash]').forEach((el) => {
    const btn = el.querySelector('[data-flash-close]');
    if (btn) btn.addEventListener('click', () => tutupFlash(el));
    setTimeout(() => tutupFlash(el), 7000);
  });

  // ===== Navigasi publik (mobile) =====
  const navToggle = document.querySelector('[data-nav-toggle]');
  const siteNav = document.getElementById('siteNav');
  if (navToggle && siteNav) {
    navToggle.addEventListener('click', () => {
      const buka = siteNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', buka ? 'true' : 'false');
    });
    siteNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        siteNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // ===== Tombol salin (nomor pendaftaran) =====
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const teks = btn.getAttribute('data-copy') || '';
      const labelAwal = btn.textContent;
      let berhasil = false;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(teks);
          berhasil = true;
        }
      } catch (e) { berhasil = false; }
      if (!berhasil) {
        const ta = document.createElement('textarea');
        ta.value = teks;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); berhasil = true; } catch (e) { berhasil = false; }
        ta.remove();
      }
      btn.textContent = berhasil ? 'Tersalin ✓' : 'Gagal menyalin';
      setTimeout(() => { btn.textContent = labelAwal; }, 1800);
    });
  });

  // ===== Dialog konfirmasi kustom (pengganti window.confirm) =====
  const formDisetujui = new WeakSet();
  let modalKonfirmasi = null;
  let selesaikanKonfirmasi = null;
  let fokusSebelumnya = null;

  function buatModalKonfirmasi() {
    if (modalKonfirmasi) return modalKonfirmasi;
    const backdrop = document.createElement('div');
    backdrop.className = 'confirm-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML = [
      '<div class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmMessage" tabindex="-1">',
      '  <div class="confirm-icon" aria-hidden="true">',
      '    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
      '  </div>',
      '  <div class="confirm-content">',
      '    <h2 class="confirm-title" id="confirmTitle">Konfirmasi</h2>',
      '    <p class="confirm-message" id="confirmMessage"></p>',
      '  </div>',
      '  <div class="confirm-actions">',
      '    <button type="button" class="btn btn-outline" data-dialog-cancel>Batal</button>',
      '    <button type="button" class="btn btn-danger" data-dialog-ok>Hapus</button>',
      '  </div>',
      '</div>',
    ].join('');
    document.body.appendChild(backdrop);

    const tombolBatal = backdrop.querySelector('[data-dialog-cancel]');
    const tombolOk = backdrop.querySelector('[data-dialog-ok]');
    const kartu = backdrop.querySelector('.confirm-card');

    const selesai = (hasil) => {
      if (backdrop.hidden) return;
      backdrop.hidden = true;
      document.body.classList.remove('confirm-open');
      const cb = selesaikanKonfirmasi;
      selesaikanKonfirmasi = null;
      if (cb) cb(hasil);
      if (!hasil && fokusSebelumnya && typeof fokusSebelumnya.focus === 'function') {
        fokusSebelumnya.focus();
      }
      fokusSebelumnya = null;
    };

    tombolBatal.addEventListener('click', () => selesai(false));
    tombolOk.addEventListener('click', () => selesai(true));
    backdrop.addEventListener('mousedown', (ev) => {
      if (ev.target === backdrop) selesai(false);
    });
    backdrop.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        selesai(false);
        return;
      }
      if (ev.key !== 'Tab') return;
      const fokusable = [tombolBatal, tombolOk];
      const aktif = document.activeElement;
      const indeks = fokusable.indexOf(aktif);
      if (ev.shiftKey && indeks <= 0) {
        ev.preventDefault();
        fokusable[fokusable.length - 1].focus();
      } else if (!ev.shiftKey && indeks === fokusable.length - 1) {
        ev.preventDefault();
        fokusable[0].focus();
      }
    });

    modalKonfirmasi = { backdrop, tombolBatal, tombolOk, kartu };
    return modalKonfirmasi;
  }

  function bukaKonfirmasi({ judul, pesan, labelOk, labelBatal }) {
    return new Promise((resolve) => {
      const modal = buatModalKonfirmasi();
      if (selesaikanKonfirmasi) {
        const cbLama = selesaikanKonfirmasi;
        selesaikanKonfirmasi = null;
        cbLama(false);
      }
      fokusSebelumnya = document.activeElement;
      selesaikanKonfirmasi = resolve;
      modal.kartu.querySelector('.confirm-title').textContent = judul;
      modal.kartu.querySelector('.confirm-message').textContent = pesan;
      modal.tombolBatal.textContent = labelBatal;
      modal.tombolOk.textContent = labelOk;
      modal.backdrop.hidden = false;
      document.body.classList.add('confirm-open');
      // Fokus ke tombol Batal agar aksi berbahaya tidak terpicu tanpa sengaja.
      requestAnimationFrame(() => modal.tombolBatal.focus());
    });
  }

  document.addEventListener('submit', (ev) => {
    const form = ev.target;
    if (!form || !form.matches) return;
    const pemicu = ev.submitter || null;
    const pesan = (pemicu && pemicu.getAttribute('data-confirm')) || form.getAttribute('data-confirm');
    if (!pesan) return;
    if (formDisetujui.has(form)) {
      formDisetujui.delete(form);
      return;
    }
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (selesaikanKonfirmasi) return;

    const ambilAtribut = (nama) => (pemicu && pemicu.getAttribute(nama)) || form.getAttribute(nama) || '';
    const teksPesan = String(pesan).toLowerCase();
    const bahaya = /hapus|delete|reset|nonaktifkan|keluarkan/.test(teksPesan);
    const judul = ambilAtribut('data-confirm-title') || (bahaya ? 'Konfirmasi Hapus' : 'Konfirmasi');
    const labelOk = ambilAtribut('data-confirm-ok') || (bahaya ? 'Ya, Hapus' : 'Ya, Lanjutkan');
    const labelBatal = ambilAtribut('data-confirm-cancel') || 'Batal';

    bukaKonfirmasi({ judul, pesan, labelOk, labelBatal }).then((setuju) => {
      if (!setuju) return;
      formDisetujui.add(form);
      if (typeof form.requestSubmit === 'function') {
        if (pemicu && pemicu.form === form) form.requestSubmit(pemicu);
        else form.requestSubmit();
      } else if (pemicu && typeof pemicu.click === 'function') {
        pemicu.click();
      } else {
        form.submit();
      }
    });
  }, true);
})();
