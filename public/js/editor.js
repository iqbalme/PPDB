(function () {
  'use strict';

  var UKURAN_FONT = { 1: '10px', 2: '13px', 3: '16px', 4: '18px', 5: '24px', 6: '32px', 7: '48px' };
  var SKEMA_AMAN = /^(https?:\/\/|mailto:|tel:|\/|#)/i;

  /** Ubah <font face/size/color> bawaan execCommand menjadi <span style> yang diizinkan server. */
  function normalisasiFont(akar) {
    var daftar = akar.querySelectorAll('font');
    for (var i = 0; i < daftar.length; i++) {
      var font = daftar[i];
      var span = document.createElement('span');
      var face = font.getAttribute('face');
      var color = font.getAttribute('color');
      var size = font.getAttribute('size');
      if (face) span.style.fontFamily = face;
      if (color) span.style.color = color;
      if (size && UKURAN_FONT[size]) span.style.fontSize = UKURAN_FONT[size];
      while (font.firstChild) span.appendChild(font.firstChild);
      font.parentNode.replaceChild(span, font);
    }
    return akar;
  }

  function siapkanEditor(editor) {
    var toolbar = editor.querySelector('.editor-toolbar');
    var input = editor.querySelector('[data-editor-input]');
    var valueInput = editor.querySelector('[data-editor-value]');
    if (!toolbar || !input || !valueInput) return;
    var form = editor.closest('form');
    var simpanSeleksi = null;

    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* abaikan */ }
    try { document.execCommand('styleWithCSS', false, false); } catch (e) { /* abaikan */ }

    function terapkan() {
      if (!document.body.contains(input)) return false;
      input.focus();
      if (simpanSeleksi) {
        var sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(simpanSeleksi);
        }
      }
      return true;
    }

    function catatSeleksi() {
      var sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      var range = sel.getRangeAt(0);
      if (input.contains(range.commonAncestorContainer)) {
        simpanSeleksi = range.cloneRange();
        perbaruiTombol();
      }
    }

    function perbaruiTombol() {
      if (!input.contains(document.activeElement) && !simpanSeleksi) return;
      var tombol = toolbar.querySelectorAll('button[data-command]');
      for (var i = 0; i < tombol.length; i++) {
        var cmd = tombol[i].getAttribute('data-command');
        var status = false;
        try { status = document.queryCommandState(cmd); } catch (e) { status = false; }
        tombol[i].setAttribute('aria-pressed', status ? 'true' : 'false');
        tombol[i].classList.toggle('is-active', !!status);
      }
    }

    function sinkron() {
      normalisasiFont(input);
      valueInput.value = input.innerHTML.trim();
    }

    toolbar.addEventListener('mousedown', function (e) {
      // Pertahankan seleksi teks saat tombol toolbar ditekan.
      if (e.target.closest('button')) e.preventDefault();
    });

    toolbar.addEventListener('click', function (e) {
      var tombol = e.target.closest('button[data-command]');
      if (!tombol) return;
      e.preventDefault();
      var cmd = tombol.getAttribute('data-command');
      if (!terapkan()) return;

      if (cmd === 'createLink') {
        var url = window.prompt('Masukkan alamat tautan (https://, mailto:, tel:, /, atau #):', 'https://');
        if (url === null) return;
        url = url.trim();
        if (!url) return;
        if (!SKEMA_AMAN.test(url)) url = 'https://' + url;
        if (!SKEMA_AMAN.test(url)) return;
        simpanSeleksi = null;
        document.execCommand('createLink', false, url);
      } else {
        document.execCommand(cmd, false, null);
      }
      sinkron();
      catatSeleksi();
    });

    var pilihBlok = toolbar.querySelector('[data-editor-block]');
    if (pilihBlok) {
      pilihBlok.addEventListener('change', function () {
        var tag = pilihBlok.value;
        pilihBlok.value = '';
        if (!tag || !terapkan()) return;
        document.execCommand('formatBlock', false, '<' + tag + '>');
        sinkron();
        catatSeleksi();
      });
    }

    function pilihGaya(select, perintah, sebelum) {
      if (!select) return;
      select.addEventListener('change', function () {
        var nilai = select.value;
        if (select.tagName === 'SELECT') select.value = '';
        if (!nilai || !terapkan()) return;
        if (sebelum) sebelum(nilai);
        document.execCommand(perintah, false, nilai);
        sinkron();
        catatSeleksi();
      });
    }

    pilihGaya(toolbar.querySelector('[data-editor-font]'), 'fontName');
    pilihGaya(toolbar.querySelector('[data-editor-size]'), 'fontSize');
    pilihGaya(toolbar.querySelector('[data-editor-color]'), 'foreColor');

    input.addEventListener('input', sinkron);
    input.addEventListener('blur', sinkron);
    document.addEventListener('selectionchange', function () {
      if (document.activeElement === input) catatSeleksi();
    });

    if (form) {
      form.addEventListener('submit', function () {
        var semua = form.querySelectorAll('[data-editor]');
        for (var i = 0; i < semua.length; i++) {
          var inp = semua[i].querySelector('[data-editor-input]');
          var val = semua[i].querySelector('[data-editor-value]');
          if (inp && val) {
            normalisasiFont(inp);
            val.value = inp.innerHTML.trim();
          }
        }
      });
    }

    sinkron();
  }

  function mulai() {
    var editors = document.querySelectorAll('[data-editor]');
    for (var i = 0; i < editors.length; i++) siapkanEditor(editors[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai);
  else mulai();
})();
