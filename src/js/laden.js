  /* ═══ Ladekreis: rot ab dem ersten Bild ═══
     Jellyfin lädt laden.css erst nach dem Start; bis dahin wäre der Kreis blau. Darum steht das Nötigste auch hier (Aussehen wie in laden.css). */
  (function () {
    var s = document.createElement('style'); s.id = 'la-frueh';
    s.textContent = '@keyframes la-dreh{to{transform:rotate(360deg)}}.mdl-spinner{box-sizing:border-box;border:3px solid #e50914;border-top-color:transparent;border-radius:50%;pointer-events:none}.mdl-spinner .mdl-spinner__layer{display:none}.mdl-spinner.mdlSpinnerActive{animation:la-dreh .9s linear infinite}' +
      '.docspinner{width:60px;height:60px;margin:-30px 0 0 -30px;border-width:4px}.layout-mobile .docspinner{width:48px;height:48px;margin:-24px 0 0 -24px}.layout-tv .docspinner{width:84px;height:84px;margin:-42px 0 0 -42px;border-width:6px}';
    (document.head || document.documentElement).appendChild(s);
  })();
  /* ═══ Lautstärke im Player: Jellyfins Kasten oben rechts ist weg (laden.css); wer per Taste oder Mausrad ändert, sieht dafür kurz die Leiste mit dem Regler ═══ */
  var laZuletzt = 0;
  function laZeig() {
    if (tv() || H.classList.contains('layout-mobile') || H.classList.contains('bf-gesperrt') || !/^#\/video/.test(location.hash) || document.getElementById('bf-pf') || document.querySelector('.dialogContainer .dialog.opened')) { return; }
    var j = Date.now(); if (j - laZuletzt < 80) { return; } laZuletzt = j;
    window.dispatchEvent(new CustomEvent('command', { detail: { command: 'info' } })); /* Jellyfins eigener Weg, die Leiste einzublenden */
  }
  window.addEventListener('keydown', function (e) { if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && /^(ArrowUp|ArrowDown|Up|Down|m|M)$/.test(e.key)) { setTimeout(laZeig, 0); } }, true);
  window.addEventListener('wheel', function (e) {
    if (!/^#\/video/.test(location.hash)) { return; }
    if (e.target && e.target.closest && e.target.closest('#bf-pf')) { e.stopPropagation(); return; } /* Blättern in Folgen/Audio darf die Lautstärke nicht verstellen */
    if (e.deltaY) { setTimeout(laZeig, 0); }
  }, { capture: true, passive: true });
  /* ═══ Ladekreis beim Puffern ═══
     Jellyfin zeigt seinen Kreis nur beim Starten; bleibt das Bild mitten im Film stehen, kommt nichts. Hier wird derselbe Kreis (.docspinner) mitbenutzt, so gibt es nie zwei. */
  var laWart = 0, laWacht = 0;
  function laFertig(v) { return !document.body.contains(v) || v.readyState >= 3 || !!v.error || v.ended; }
  function laAus() { var r = document.querySelector('body > .docspinner'); clearInterval(laWacht); laWacht = 0; if (r) { r.classList.remove('mdlSpinnerActive'); } }
  function laAn(v) {
    var r = document.querySelector('body > .docspinner'); laWart = 0; if (!r || laWacht || laFertig(v) || (v.paused && !v.seeking)) { return; }
    r.classList.add('mdlSpinnerActive'); laWacht = setInterval(function () { if (laFertig(v)) { laAus(); } }, 250);
  }
  ['waiting', 'seeking', 'playing', 'canplay', 'timeupdate'].forEach(function (n) {
    window.addEventListener(n, function (e) {
      var v = e.target; if (!v || v.tagName !== 'VIDEO' || !v.classList.contains('htmlvideoplayer')) { return; }
      if (n === 'waiting' || n === 'seeking') { if (!laWart && !laWacht) { laWart = setTimeout(function () { laAn(v); }, 350); } return; }
      if (laFertig(v)) { clearTimeout(laWart); laWart = 0; if (laWacht) { laAus(); } }
    }, true);
  });
