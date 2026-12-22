'use strict';

(function () {
  const form = document.getElementById('formPendaftaran');
  if (!form) return;

  const MAPEL = ['bhs_indo', 'ipa', 'ips', 'matematika'];
  const SEMESTER = [1, 2, 3, 4, 5];

  // ===== Hitung rata-rata nilai otomatis =====
  function hitungRata(mapel) {
    let jumlah = 0;
    let lengkap = true;
    SEMESTER.forEach((s) => {
      const input = form.querySelector(`input[name="nilai_smst${s}_${mapel}"]`);
      if (!input) { lengkap = false; return; }
      const v = input.value.trim();
      if (v === '' || Number.isNaN(Number(v))) { lengkap = false; return; }
      jumlah += Number(v);
    });
    const out = form.querySelector(`[data-rata="${mapel}"]`);
    if (out) out.textContent = lengkap ? (jumlah / SEMESTER.length).toFixed(2).replace('.', ',') : '—';
  }
  MAPEL.forEach(hitungRata);
  form.querySelectorAll('.nilai-input').forEach((input) => {
    input.addEventListener('input', () => hitungRata(input.getAttribute('data-mapel')));
  });

  // ===== Tanggal lahir otomatis dari NIK, validasi NIK, & sinkronisasi data wali =====
  const tanggalLahirAktif = form.getAttribute('data-tanggal-lahir-aktif') !== '0';

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function hariIniYmd() {
    const d = new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function formatTanggalIndo(ymd) {
    const [y, m, d] = ymd.split('-').map(Number);
    try {
      return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return ymd;
    }
  }

  // Sama dengan src/lib/nik.js: digit 7-12 NIK adalah DDMMYY (tanggal + 40 = perempuan).
  function parseNik(nilai) {
    const s = String(nilai || '').trim();
    if (!/^\d{16}$/.test(s)) return { valid: false, alasan: 'NIK harus 16 digit angka.' };
    const dd = Number(s.slice(6, 8));
    const mm = Number(s.slice(8, 10));
    const yy = Number(s.slice(10, 12));
    let hari = dd;
    let jenisKelamin = 'L';
    if (dd >= 41 && dd <= 71) { hari = dd - 40; jenisKelamin = 'P'; }
    const tahunIni = new Date().getFullYear();
    const tahun = yy <= tahunIni % 100 ? 2000 + yy : 1900 + yy;
    const tgl = `${tahun}-${pad2(mm)}-${pad2(hari)}`;
    const cek = new Date(tahun, mm - 1, hari);
    const validKalender = mm >= 1 && mm <= 12 && hari >= 1 && hari <= 31
      && cek.getFullYear() === tahun && cek.getMonth() === mm - 1 && cek.getDate() === hari;
    if (!validKalender) return { valid: false, alasan: 'tanggal lahir yang dikodekan dalam NIK tidak valid.' };
    if (tgl > hariIniYmd()) return { valid: false, alasan: 'tanggal lahir yang dikodekan dalam NIK berada di masa depan.' };
    return { valid: true, tanggal: tgl, jenisKelamin };
  }

  const STATUS_NIK = {};

  function pasangNik(namaNik, namaTanggal, onBerubah) {
    const inputNik = form.querySelector(`input[name="${namaNik}"]`);
    const inputTanggal = form.querySelector(`input[name="${namaTanggal}"]`);
    if (!inputNik || !inputTanggal) return;

    const status = document.createElement('p');
    status.className = 'nik-status';
    status.setAttribute('data-nik-status', namaNik);
    status.hidden = true;
    inputNik.insertAdjacentElement('afterend', status);

    function tampilStatus(teks, jenis) {
      status.textContent = teks;
      status.hidden = false;
      status.classList.toggle('ok', jenis === 'ok');
      status.classList.toggle('error', jenis === 'error');
    }

    function berubah(valid, hasil, dariAwal) {
      STATUS_NIK[namaNik] = valid;
      if (typeof onBerubah === 'function') onBerubah(valid, hasil || null, !!dariAwal);
    }

    function periksa() {
      const mentah = inputNik.value.trim();
      if (mentah === '') {
        status.hidden = true;
        status.classList.remove('ok', 'error');
        if (inputTanggal.disabled) inputTanggal.value = '';
        berubah(false, null, false);
        return false;
      }
      const hasil = parseNik(mentah);
      if (!hasil.valid) {
        tampilStatus(`NIK belum valid: ${hasil.alasan}`, 'error');
        if (inputTanggal.disabled) inputTanggal.value = '';
        berubah(false, null, false);
        return false;
      }
      inputTanggal.value = hasil.tanggal;
      tampilStatus(`NIK valid. Tanggal lahir terisi otomatis: ${formatTanggalIndo(hasil.tanggal)}.`, 'ok');
      berubah(true, hasil, false);
      return true;
    }

    inputNik.addEventListener('input', periksa);
    inputNik.addEventListener('blur', periksa);
    inputNik.addEventListener('change', periksa);

    // Nilai lama (mis. setelah validasi server gagal): validasi tanpa menimpa tanggal manual yang sudah ada.
    const awal = inputNik.value.trim();
    if (awal !== '') {
      const hasilAwal = parseNik(awal);
      if (hasilAwal.valid) {
        if (!inputTanggal.value) inputTanggal.value = hasilAwal.tanggal;
        tampilStatus(`NIK valid. Tanggal lahir terisi otomatis: ${formatTanggalIndo(hasilAwal.tanggal)}.`, 'ok');
        berubah(true, hasilAwal, true);
      } else {
        periksa();
      }
    }
  }

  // --- Data wali: bila hubungan Ayah/Ibu, salin otomatis dari data ayah/ibu dan kunci ---
  const hubungan = form.querySelector('select[name="hubungan_dengan_wali"]');
  const FIELD_WALI = ['nama', 'nik', 'tgl_lahir', 'agama', 'pekerjaan', 'pendidikan', 'no_hp'];
  const waliFields = FIELD_WALI
    .map((f) => form.querySelector(`[name="${f}_wali"]`))
    .filter(Boolean);
  let waliIkut = null; // 'ayah' | 'ibu' | null

  function syncWali() {
    const nilai = hubungan ? hubungan.value : '';
    const sumber = nilai === 'Ayah' ? 'ayah' : (nilai === 'Ibu' ? 'ibu' : null);

    if (sumber) {
      FIELD_WALI.forEach((f) => {
        const asal = form.querySelector(`[name="${f}_${sumber}"]`);
        const tujuan = form.querySelector(`[name="${f}_wali"]`);
        if (asal && tujuan) tujuan.value = asal.value;
      });
      waliFields.forEach((el) => { el.disabled = true; });
      waliIkut = sumber;
    } else {
      if (waliIkut) {
        // Beralih dari Ayah/Ibu ke hubungan lain: kosongkan data wali agar bebas diisi ulang.
        FIELD_WALI.forEach((f) => {
          const tujuan = form.querySelector(`[name="${f}_wali"]`);
          if (tujuan) tujuan.value = '';
        });
        const statusWali = form.querySelector('[data-nik-status="nik_wali"]');
        if (statusWali) { statusWali.hidden = true; statusWali.classList.remove('ok', 'error'); }
        STATUS_NIK.nik_wali = false;
      }
      waliFields.forEach((el) => {
        el.disabled = el.name === 'tgl_lahir_wali' && !tanggalLahirAktif;
      });
      waliIkut = null;
    }

    const namaWali = form.querySelector('input[name="nama_wali"]');
    if (namaWali) {
      const perlu = nilai !== '' && nilai !== 'Ayah' && nilai !== 'Ibu';
      namaWali.required = perlu;
      namaWali.placeholder = perlu
        ? 'Wajib diisi karena hubungan bukan Ayah/Ibu'
        : (sumber ? 'Terisi otomatis dari data Ayah/Ibu' : 'Opsional untuk Ayah/Ibu');
    }
  }

  // --- Nonaktif: isian Data Diri selain NIK terkunci sampai NIK siswa valid ---
  const gateNote = form.querySelector('[data-nik-gate-note]');
  const nikSiswaInput = form.querySelector('input[name="nik"]');
  let gateElements = null;

  function aturGateSiswa(valid) {
    if (tanggalLahirAktif) return;
    const section = document.getElementById('diri');
    if (!section || !nikSiswaInput) return;
    if (!gateElements) {
      gateElements = Array.from(section.querySelectorAll('input, select, textarea')).filter((el) => {
        if (el === nikSiswaInput) return false;
        if (el.name === 'tanggal_lahir') return false; // tetap nonaktif karena pengaturan
        if (el.name === 'jenis_kelamin') return false; // selalu terkunci saat tanggal lahir nonaktif
        if (el.type === 'hidden') return false;
        return true;
      });
    }
    gateElements.forEach((el) => { el.disabled = !valid; });
    nikSiswaInput.disabled = false;
    if (gateNote) gateNote.hidden = !!valid;
    section.classList.toggle('nik-locked', !valid);
  }

  // Jenis kelamin ditentukan dari NIK (tanggal + 40 = perempuan), tetap bisa diedit saat tanggal lahir aktif.
  function pilihJenisKelamin(jk) {
    const radio = form.querySelector(`input[name="jenis_kelamin"][value="${jk}"]`);
    if (radio) radio.checked = true;
  }

  function onNikSiswa(valid, hasil, dariAwal) {
    if (valid && hasil) {
      const sudahDipilih = form.querySelector('input[name="jenis_kelamin"]:checked');
      // Saat halaman dimuat ulang, jangan timpa pilihan manual yang sudah tersimpan.
      if (!dariAwal || !sudahDipilih) pilihJenisKelamin(hasil.jenisKelamin);
    }
    aturGateSiswa(valid);
  }

  // Pasang validasi NIK + autofill tanggal lahir (dan jenis kelamin siswa) untuk siswa, ayah, ibu, dan wali.
  pasangNik('nik', 'tanggal_lahir', onNikSiswa);
  pasangNik('nik_ayah', 'tgl_lahir_ayah', () => { if (waliIkut === 'ayah') syncWali(); });
  pasangNik('nik_ibu', 'tgl_lahir_ibu', () => { if (waliIkut === 'ibu') syncWali(); });
  pasangNik('nik_wali', 'tgl_lahir_wali');

  // Perubahan pada data ayah/ibu langsung disalin ke wali bila hubungan wali = Ayah/Ibu.
  FIELD_WALI.forEach((f) => {
    ['ayah', 'ibu'].forEach((sumber) => {
      const el = form.querySelector(`[name="${f}_${sumber}"]`);
      if (!el) return;
      const salin = () => { if (waliIkut === sumber) syncWali(); };
      el.addEventListener('input', salin);
      el.addEventListener('change', salin);
    });
  });

  if (hubungan) hubungan.addEventListener('change', syncWali);
  syncWali();
  aturGateSiswa(Boolean(STATUS_NIK.nik));

  // ===== Pilihan wilayah bertingkat: provinsi -> kabupaten -> kecamatan -> kelurahan =====
  const wilayahSelects = Array.from(form.querySelectorAll('select[data-wilayah]'));
  if (wilayahSelects.length) {
    const teksAwal = new Map();
    wilayahSelects.forEach((sel) => {
      // Teks placeholder asli (bukan petunjuk "pilih induk dulu" dari render server saat nonaktif).
      teksAwal.set(sel, `Pilih ${(sel.dataset.label || 'pilihan').toLowerCase()}`);
    });

    function resetSelect(sel, teks) {
      sel.innerHTML = '';
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = teks;
      sel.appendChild(opt);
      sel.value = '';
      sel.disabled = true;
    }

    function isiSelect(sel, daftar) {
      sel.innerHTML = '';
      const kosong = document.createElement('option');
      kosong.value = '';
      kosong.textContent = daftar.length ? teksAwal.get(sel) : 'Tidak ada pilihan';
      sel.appendChild(kosong);
      daftar.forEach((w) => {
        const opt = document.createElement('option');
        opt.value = w.kode;
        opt.textContent = w.nama;
        sel.appendChild(opt);
      });
      sel.disabled = false;
    }

    wilayahSelects.forEach((sel, idx) => {
      sel.addEventListener('change', async () => {
        const anak = wilayahSelects[idx + 1];
        for (let i = idx + 1; i < wilayahSelects.length; i++) {
          wilayahSelects[i].dataset.req = '';
          resetSelect(wilayahSelects[i], teksAwal.get(wilayahSelects[i]));
        }
        if (!anak || !sel.value) return;

        const token = `${Date.now()}-${Math.random()}`;
        anak.dataset.req = token;
        anak.innerHTML = '<option value="">Memuat pilihan...</option>';
        try {
          const res = await fetch(`/api/wilayah/${encodeURIComponent(sel.value)}/anak`, { headers: { Accept: 'application/json' } });
          if (!res.ok) throw new Error('Gagal memuat wilayah');
          const json = await res.json();
          if (anak.dataset.req !== token) return;
          isiSelect(anak, Array.isArray(json.data) ? json.data : []);
        } catch (e) {
          if (anak.dataset.req !== token) return;
          resetSelect(anak, `Gagal memuat ${(anak.dataset.label || 'pilihan').toLowerCase()}. Pilih ulang induknya.`);
        }
      });
    });

    // Samakan status aktif/nonaktif saat halaman dimuat (termasuk saat form dikembalikan dengan error)
    wilayahSelects.forEach((sel, idx) => {
      if (idx > 0) sel.disabled = !wilayahSelects[idx - 1].value;
    });
  }

  // ===== Pratinjau foto & cek ukuran =====
  const fotoInput = form.querySelector('[data-foto-input]');
  const fotoPreview = form.querySelector('[data-foto-preview]');
  if (fotoInput) {
    const maxMb = Number(fotoInput.getAttribute('data-max-mb')) || 2;
    const fotoContoh = (fotoPreview && fotoPreview.getAttribute('data-placeholder')) || '';
    const fotoCaption = form.querySelector('[data-foto-caption]');
    const teksCaptionAwal = fotoCaption ? fotoCaption.textContent : '';
    let urlFoto = null;

    function tampilkanFotoContoh() {
      if (urlFoto) { URL.revokeObjectURL(urlFoto); urlFoto = null; }
      if (fotoPreview) fotoPreview.src = fotoContoh;
      if (fotoCaption) fotoCaption.textContent = teksCaptionAwal;
    }

    fotoInput.addEventListener('change', () => {
      const file = fotoInput.files && fotoInput.files[0];
      if (!file) {
        tampilkanFotoContoh();
        return;
      }
      if (file.size > maxMb * 1024 * 1024) {
        alert(`Ukuran foto terlalu besar. Maksimal ${maxMb} MB.`);
        fotoInput.value = '';
        tampilkanFotoContoh();
        return;
      }
      if (fotoPreview) {
        if (urlFoto) URL.revokeObjectURL(urlFoto);
        urlFoto = URL.createObjectURL(file);
        fotoPreview.src = urlFoto;
      }
      if (fotoCaption) fotoCaption.textContent = 'Pratinjau foto yang akan diunggah.';
    });
  }

  // ===== Navigasi bagian formulir (step nav) =====
  const navLinks = Array.from(document.querySelectorAll('[data-step-nav] a'));
  const sections = Array.from(document.querySelectorAll('[data-section]'));
  function aktifkan(id) {
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
  }
  if ('IntersectionObserver' in window && sections.length) {
    const observer = new IntersectionObserver((entries) => {
      const terlihat = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (terlihat.length) aktifkan(terlihat[0].target.id);
    }, { rootMargin: '-90px 0px -60% 0px', threshold: 0 });
    sections.forEach((s) => observer.observe(s));
  }
  navLinks.forEach((a) => {
    a.addEventListener('click', () => {
      const id = (a.getAttribute('href') || '').replace('#', '');
      if (id) aktifkan(id);
    });
  });

  // ===== Cegah klik ganda saat mengirim =====
  form.addEventListener('submit', (ev) => {
    if (form.dataset.terkirim === '1') {
      ev.preventDefault();
      return;
    }
    // Biarkan validasi bawaan browser bekerja; tandai terkirim hanya jika valid
    if (typeof form.checkValidity === 'function' && !form.checkValidity()) return;
    form.dataset.terkirim = '1';
    const btn = form.querySelector('[data-submit-btn]');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Mengirim data...';
    }
  });

  // Buka kembali tombol bila halaman dipulihkan dari cache (tombol back)
  window.addEventListener('pageshow', () => {
    form.dataset.terkirim = '';
    const btn = form.querySelector('[data-submit-btn]');
    if (btn) { btn.disabled = false; btn.textContent = 'Kirim Pendaftaran'; }
  });

  // ===== Arahkan perhatian ke isian yang salah =====
  const pertamaSalah = form.querySelector('.has-error, .input-error');
  if (pertamaSalah) {
    setTimeout(() => {
      pertamaSalah.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
  }
})();
