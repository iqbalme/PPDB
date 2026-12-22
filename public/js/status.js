'use strict';

(function () {
  const form = document.querySelector('[data-status-form]');
  const root = document.querySelector('[data-scan-root]');
  if (!form || !root) return;

  const refInput = form.querySelector('input[name="ref"]');
  const nisnInput = form.querySelector('input[name="nisn"]');
  const btnOpen = root.querySelector('[data-scan-open]');
  const fileInput = root.querySelector('[data-scan-file]');
  const stage = root.querySelector('[data-scan-stage]');
  const video = root.querySelector('[data-scan-video]');
  const btnStop = root.querySelector('[data-scan-stop]');
  const statusEl = root.querySelector('[data-scan-status]');

  let stream = null;
  let rafId = null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  function tampilStatus(pesan, jenis) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.textContent = pesan;
    statusEl.classList.toggle('error', jenis === 'error');
    statusEl.classList.toggle('ok', jenis === 'ok');
  }

  /** Ambil ref & NISN dari isi barcode (URL /status?ref=...&nisn=... atau teks PPDB-...|NISN). */
  function parseHasilScan(teks) {
    const s = String(teks || '').trim();
    if (!s) return null;

    // Barcode berisi URL lengkap halaman cek status (bisa juga dibuka langsung oleh kamera ponsel).
    try {
      const url = new URL(s);
      if (/^https?:$/.test(url.protocol) && /\/status\/?$/.test(url.pathname)) {
        const ref = (url.searchParams.get('ref') || '').trim();
        const nisn = (url.searchParams.get('nisn') || '').trim();
        if (ref && /^\d{10}$/.test(nisn)) return { ref, nisn };
      }
    } catch (e) { /* bukan URL, coba format teks */ }

    const m = /^([A-Za-z0-9]{2,16}-[A-Za-z0-9-]+)[|;\s]+(\d{10})$/.exec(s);
    if (m) return { ref: m[1], nisn: m[2] };
    return null;
  }

  function hentikanKamera() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (video) {
      try { video.pause(); } catch (e) { /* abaikan */ }
      video.srcObject = null;
    }
    if (stage) stage.hidden = true;
  }

  function prosesHasil(teks) {
    const hasil = parseHasilScan(teks);
    if (!hasil) {
      tampilStatus('Barcode tidak dikenali. Pastikan barcode berasal dari halaman pendaftaran berhasil situs ini.', 'error');
      return false;
    }
    hentikanKamera();
    refInput.value = hasil.ref;
    nisnInput.value = hasil.nisn;
    tampilStatus(`Barcode terbaca: ${hasil.ref}. Membuka status...`, 'ok');
    setTimeout(() => form.submit(), 250);
    return true;
  }

  async function dekodeGambar(file) {
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      tampilStatus('File yang dipilih bukan gambar. Pilih file PNG/JPG barcode.', 'error');
      return;
    }
    if (typeof window.jsQR !== 'function') {
      tampilStatus('Pustaka pemindai barcode belum termuat. Muat ulang halaman lalu coba lagi.', 'error');
      return;
    }
    tampilStatus('Membaca barcode dari gambar...', '');
    const urlGambar = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Gambar tidak dapat dibaca.'));
        img.src = urlGambar;
      });
      const maxSisi = 1600;
      const skala = Math.min(1, maxSisi / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * skala));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * skala));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = window.jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
      if (!code || !code.data) {
        tampilStatus('Barcode tidak ditemukan pada gambar. Coba gambar yang lebih jelas atau lebih besar.', 'error');
        return;
      }
      prosesHasil(code.data);
    } catch (e) {
      tampilStatus(e && e.message ? e.message : 'Gagal membaca gambar barcode.', 'error');
    } finally {
      URL.revokeObjectURL(urlGambar);
    }
  }

  function pindaiFrame() {
    if (!stream || !video) return;
    if (video.readyState >= video.HAVE_ENOUGH_DATA && video.videoWidth) {
      const maxSisi = 720;
      const skala = Math.min(1, maxSisi / Math.max(video.videoWidth, video.videoHeight));
      const w = Math.max(1, Math.round(video.videoWidth * skala));
      const h = Math.max(1, Math.round(video.videoHeight * skala));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.drawImage(video, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h);
      const code = window.jsQR(data.data, w, h, { inversionAttempts: 'dontInvert' });
      if (code && code.data && parseHasilScan(code.data)) {
        if (prosesHasil(code.data)) return;
      }
    }
    rafId = requestAnimationFrame(pindaiFrame);
  }

  async function bukaKamera() {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      tampilStatus('Kamera tidak tersedia di browser ini. Gunakan unggah gambar barcode atau isi formulir manual.', 'error');
      return;
    }
    if (typeof window.jsQR !== 'function') {
      tampilStatus('Pustaka pemindai barcode belum termuat. Muat ulang halaman lalu coba lagi.', 'error');
      return;
    }
    hentikanKamera();
    tampilStatus('Meminta izin kamera...', '');
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream;
      await video.play();
      stage.hidden = false;
      tampilStatus('Arahkan kamera ke barcode dan posisikan di dalam kotak.', '');
      rafId = requestAnimationFrame(pindaiFrame);
    } catch (e) {
      hentikanKamera();
      let pesan = 'Tidak dapat mengakses kamera.';
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
        pesan = 'Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau gunakan unggah gambar barcode.';
      } else if (e && e.name === 'NotFoundError') {
        pesan = 'Kamera tidak ditemukan. Gunakan unggah gambar barcode atau isi formulir manual.';
      }
      tampilStatus(pesan, 'error');
    }
  }

  if (btnOpen) btnOpen.addEventListener('click', bukaKamera);
  if (btnStop) btnStop.addEventListener('click', () => {
    hentikanKamera();
    tampilStatus('Kamera ditutup.', '');
  });
  if (fileInput) fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    await dekodeGambar(file);
    fileInput.value = '';
  });
  window.addEventListener('pagehide', hentikanKamera);
})();
