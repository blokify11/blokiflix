  /* ═══ Mit zwei Fingern aufziehen (Handy, Tablet): Bild füllt den Bildschirm, zusammenziehen = ganzes Bild ═══
     Benutzt Jellyfins Bildformat „cover“ (im Zahnrad „Zuschneiden“), das merkt sich Jellyfin je Gerät. Hochkant bleibt es immer beim ganzen Bild;
     geht sehr viel verloren (4:3-Serien), gilt es nur für den Titel, bei dem man es selbst aufgezogen hat. */
  var az = null, azFuer = '', azUhr = 0;
  function azVideo() {
    if (tv() || document.hidden || !document.querySelector('#videoOsdPage:not(.hide)') || H.classList.contains('bf-gesperrt') || document.querySelector('#bf-vs, #bf-pf, .actionSheet.opened, .dialogContainer .dialog.opened')) { return null; }
    var v = document.querySelector('video.htmlvideoplayer'); return v && v.videoWidth && v.clientHeight ? v : null;
  }
  function azMehr(v) { var a = v.videoWidth / v.videoHeight, b = v.clientWidth / v.clientHeight; return a > b ? a / b : b / a; } /* so viel größer muss das Bild werden, bis nichts frei bleibt */
  function azGeht(v) { var m = azMehr(v); return m > 1.015 && m < 1.85; }
  function azAn() { var m = tlMgr(), p = m && m.getCurrentPlayer(); return !!p && m.getAspectRatio(p) === 'cover'; }
  function azPruef() { /* neuer Titel, gedreht: gemerktes Füllen nur, wo es passt */
    var v = document.querySelector('video.htmlvideoplayer'), m = v && v.videoWidth && v.clientHeight && !tv() ? azMehr(v) : 1;
    H.classList.toggle('bf-aznein', m >= 1.85 || m > 1.5 && azFuer !== osdId);
  }
  function azSag(t, z) {
    var a = document.getElementById('bf-az'); if (a) { a.parentNode.removeChild(a); }
    a = el('<div id="bf-az" role="status">' + icon(z) + '<span>' + t + '</span></div>'); document.body.appendChild(a);
    clearTimeout(azUhr); azUhr = setTimeout(function () { a.classList.add('weg'); setTimeout(function () { if (a.parentNode) { a.parentNode.removeChild(a); } }, 260); }, 1300);
  }
  function azWeit(e) { var a = e.touches[0], b = e.touches[1]; return Math.sqrt(Math.pow(a.clientX - b.clientX, 2) + Math.pow(a.clientY - b.clientY, 2)); }
  function azHalt(e) { if (e.cancelable) { e.preventDefault(); } e.stopImmediatePropagation(); }
  window.addEventListener('touchstart', function (e) {
    if (e.touches.length < 2) { return; } var v = az ? null : azVideo(), t = e.target;
    if (az) { azHalt(e); return; } if (!v || t.closest && t.closest('.li, input, #bf-g, #bf-ge')) { return; }
    azHalt(e); var an = azAn() && !H.classList.contains('bf-aznein');
    az = { v: v, d: azWeit(e) || 1, an: an, geht: azGeht(v), mehr: azMehr(v), s: an ? 1 : 0, bewegt: false };
  }, { capture: true, passive: false });
  window.addEventListener('touchmove', function (e) {
    if (!az) { return; } azHalt(e); if (e.touches.length < 2 || !az.geht) { return; }
    var q = azWeit(e) / az.d, voll = az.mehr, g = (az.an ? voll : 1) * q;
    if (Math.abs(q - 1) > 0.04) { az.bewegt = true; } if (!az.bewegt) { return; }
    g = Math.max(1, Math.min(voll, g)); az.s = (g - 1) / (voll - 1);
    az.v.style.transition = 'none'; az.v.style.transform = 'scale(' + (az.an ? g / voll : g) + ')';
  }, { capture: true, passive: false });
  function azLeisteWeg() { /* der erste Finger hat Jellyfins Leiste umgeschaltet (pointerdown), bevor der zweite da war: nach dem Aufziehen soll sie weg sein */
    var p = document.querySelector('#videoOsdPage:not(.hide)'), b = p && p.querySelector('.videoOsdBottom');
    if (b && !H.classList.contains('bf-tl') && !b.classList.contains('videoOsdBottom-hidden') && window.PointerEvent) { p.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })); }
  }
  function azEnde(e) {
    var x = az, an, m; if (!x) { return; } azHalt(e); if (e.touches.length) { return; } az = null; /* erst wenn beide Finger weg sind, sonst zählt der zweite als Tippen */
    if (!x.bewegt) { return; } setTimeout(azLeisteWeg, 330); an = x.an ? x.s > 0.75 : x.s > 0.25; /* schon ein Stück in die andere Richtung reicht */
    x.v.style.transition = 'transform .18s ease-out'; x.v.style.transform = 'scale(' + (x.an ? (an ? 1 : 1 / x.mehr) : (an ? x.mehr : 1)) + ')';
    setTimeout(function () {
      x.v.style.transition = ''; x.v.style.transform = ''; if (an === x.an) { return; }
      m = tlMgr(); if (!m) { return; } azFuer = an ? osdId : ''; H.classList.remove('bf-aznein'); m.setAspectRatio(an ? 'cover' : 'auto');
      azSag(an ? 'Bild füllt den Bildschirm' : 'Ganzes Bild', an ? 'zoom_out_map' : 'aspect_ratio');
    }, 190);
  }
  window.addEventListener('touchend', azEnde, { capture: true, passive: false });
  window.addEventListener('touchcancel', azEnde, { capture: true, passive: false });
  /* iPhone und iPad vergrößern sonst die ganze Seite */
  ['gesturestart', 'gesturechange'].forEach(function (n) { window.addEventListener(n, function (e) { if (az || azVideo()) { e.preventDefault(); } }, { capture: true, passive: false }); });
  document.addEventListener('loadedmetadata', function (e) { if (e.target.classList && e.target.classList.contains('htmlvideoplayer')) { azPruef(); setTimeout(azPruef, 2500); } }, true); /* osdId kommt etwas später */
  window.addEventListener('resize', function () { setTimeout(azPruef, 80); });
