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

  // ===== Konfirmasi aksi berbahaya (hapus) =====
  document.addEventListener('submit', (ev) => {
    const form = ev.target;
    if (!form || !form.matches) return;
    const pemicu = ev.submitter || null;
    const pesan = (pemicu && pemicu.getAttribute('data-confirm')) || form.getAttribute('data-confirm');
    if (pesan && !window.confirm(pesan)) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  }, true);
})();
