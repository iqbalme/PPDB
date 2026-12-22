'use strict';

(function () {
  // ===== Pilih banyak pendaftar (hapus massal) =====
  const rowChecks = Array.from(document.querySelectorAll('[data-row-check]'));
  const checkAll = document.querySelector('[data-check-all]');
  const bulkButton = document.querySelector('[data-bulk-delete]');
  const bulkStatusButton = document.querySelector('[data-bulk-status-button]');
  const bulkCount = document.querySelector('[data-bulk-count]');

  function sinkronPilihan() {
    const dipilih = rowChecks.filter((c) => c.checked).length;
    if (bulkCount) bulkCount.textContent = String(dipilih);
    if (bulkButton) bulkButton.disabled = dipilih === 0;
    if (bulkStatusButton) bulkStatusButton.disabled = dipilih === 0;
    if (checkAll) {
      checkAll.checked = rowChecks.length > 0 && dipilih === rowChecks.length;
      checkAll.indeterminate = dipilih > 0 && dipilih < rowChecks.length;
    }
  }

  if (checkAll) {
    checkAll.addEventListener('change', () => {
      rowChecks.forEach((c) => { c.checked = checkAll.checked; });
      sinkronPilihan();
    });
  }
  rowChecks.forEach((c) => c.addEventListener('change', sinkronPilihan));
  if (rowChecks.length) sinkronPilihan();

  // ===== Pengaturan: kotak jadwal mengikuti status & zona waktu =====
  const statusSelect = document.getElementById('status_pendaftaran');
  const scheduleBox = document.querySelector('[data-schedule-box]');
  if (statusSelect && scheduleBox) {
    const syncJadwal = () => scheduleBox.classList.toggle('schedule-inactive', statusSelect.value !== 'terjadwal');
    statusSelect.addEventListener('change', syncJadwal);
    syncJadwal();
  }
  const zonaSelect = document.getElementById('zona_waktu');
  const zonaChip = document.querySelector('[data-schedule-tz]');
  if (zonaSelect && zonaChip) {
    const syncZona = () => {
      const opt = zonaSelect.options[zonaSelect.selectedIndex];
      const label = opt ? opt.textContent.split('—')[0].trim() : '';
      zonaChip.textContent = `Zona waktu: ${zonaSelect.value}${label ? ` (${label})` : ''}`;
    };
    zonaSelect.addEventListener('change', syncZona);
  }

  // ===== Sidebar admin (mobile) =====
  const side = document.getElementById('adminSide');
  const backdrop = document.querySelector('[data-admin-close]');
  const toggle = document.querySelector('[data-admin-toggle]');
  if (!side) return;

  function setBuka(buka) {
    side.classList.toggle('open', buka);
    if (backdrop) backdrop.classList.toggle('show', buka);
  }
  if (toggle) toggle.addEventListener('click', () => setBuka(!side.classList.contains('open')));
  if (backdrop) backdrop.addEventListener('click', () => setBuka(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setBuka(false);
  });
})();
