  /* ═══ Vorschaubilder beim Spulen ═══
     Jellyfin zeigt die Trickplay-Kachel selbst schon in der Blase über der Zeitleiste (Maus, Ziehen, Pfeiltasten). Hier nur: Größe je Gerät, Aussehen,
     Lage (PC/TV über der Stelle, Handy mittig), Nachbarblätter vorladen, bei fehlendem Bild nur die Zeit. Ohne Trickplay-Daten bleibt alles wie bisher. */
  var svDa = {}, svFehlt = {}, svAlt = /Tizen 2\./.test(navigator.userAgent);
  function svHandy() { return H.classList.contains('layout-mobile'); }
  function svHaken(s) {
    if (!s || !s.classList || !s.classList.contains('osdPositionSlider') || s.svAn || typeof s.updateBubbleHtml !== 'function') { return; }
    var alt = s.updateBubbleHtml; s.svAn = true;
    s.updateBubbleHtml = function (n, wert) {
      var k = n.querySelector('.chapterThumbContainer'), ok;
      if (H.classList.contains('bf-vorspann')) { n.innerHTML = ''; n.classList.remove('sv-bild'); n.classList.remove('sv-ohne'); H.classList.remove('sv-zieht'); return true; } /* Vorspann: kein Bild, keine Blase */
      /* Jellyfin verwendet den alten Kasten weiter (falsche Maße beim nächsten Titel, Fehler nach einem Kapitelbild) */
      if (k && (n.svId !== osdId || !k.querySelector('.chapterThumbWrapper'))) { n.innerHTML = ''; }
      n.svId = osdId; ok = alt.call(this, n, wert);
      try { if (ok) { svBild(this, n, wert); } else { n.classList.remove('sv-bild'); n.classList.remove('sv-ohne'); H.classList.remove('sv-zieht'); } } catch (e) {}
      return ok;
    };
  }
  /* so breit soll das Bild sein; nie höher als 42 % des Bildschirms */
  function svMass(b, h) {
    var w = window.innerWidth, ho = window.innerHeight, z;
    if (tv()) { z = w * .22; } else if (svHandy()) { z = Math.min(320, w * (w < ho ? .72 : .38)); } else { z = Math.min(384, Math.max(224, w * .17)); }
    return Math.min(z / b, ho * .42 / h);
  }
  function svBild(s, n, wert) {
    var w = n.querySelector('.chapterThumbWrapper'); if (!w) { return; }
    /* Fernseher von 2016: Stile aus dem HTML greifen erst nachträglich (stilZu) – vorher selbst setzen, sonst ginge das Bild verloren */
    if (!w.style.length && w.getAttribute('style')) { w.style.cssText = w.getAttribute('style'); }
    var b = parseFloat(w.style.width), h = parseFloat(w.style.height), m = /url\(["']?([^"')]+)/.exec(w.style.backgroundImage || ''), u = m && m[1];
    if (!b || !h) { return; }
    w.style.zoom = svMass(b, h); n.classList.add('sv-bild'); n.classList.toggle('sv-ohne', !!(u && svFehlt[u]));
    if (u) { svHole(u, n); svNachbarn(u); }
    svLage(s, n, wert);
  }
  function svLage(s, n, wert) {
    var sp = n.parentNode, r = sp.getBoundingClientRect(), halb = n.offsetWidth / 2, x;
    if (!r.width) { return; }
    if (svHandy() && !tv()) { x = window.innerWidth / 2 - r.left; } else {
      x = r.width * (wert - (parseFloat(s.min) || 0)) / ((parseFloat(s.max) || 100) - (parseFloat(s.min) || 0));
      x = Math.min(Math.max(x, halb), r.width - halb);
    }
    n.style.left = x + 'px';
  }
  function svHole(u, n) {
    if (svDa[u] || svFehlt[u]) { return; } var i = svDa[u] = new Image();
    i.onerror = function () {
      svFehlt[u] = 1; delete svDa[u]; var w = n && n.querySelector('.chapterThumbWrapper');
      if (w && w.style.backgroundImage.indexOf(u) >= 0) { n.classList.add('sv-ohne'); }
    };
    i.src = u;
  }
  /* nächstes und voriges Blatt (je 100 Bilder) schon holen, damit beim Weiterziehen nichts schwarz bleibt; nicht auf dem alten Fernseher (Speicher) */
  function svNachbarn(u) {
    var m = /\/Trickplay\/(\d+)\/(\d+)\.jpg/.exec(u), q = /MediaSourceId=([^&]+)/i.exec(u), t = osdItem && osdItem.Trickplay;
    if (svAlt || !m || !q || !t || !t[q[1]] || !t[q[1]][m[1]]) { return; }
    var i = t[q[1]][m[1]], zahl = Math.ceil(i.ThumbnailCount / (i.TileWidth * i.TileHeight)), nr = +m[2];
    [nr + 1, nr - 1].forEach(function (x) { if (x >= 0 && x < zahl) { svHole(u.replace('/' + nr + '.jpg', '/' + x + '.jpg'), null); } });
  }
  /* Haken erst beim ersten Zeigen/Ziehen/Drücken setzen (vor Jellyfins eigenem Lauschen) – braucht nichts im Takt */
  ['pointermove', 'mousemove', 'touchstart', 'input', 'keydown'].forEach(function (name) {
    document.addEventListener(name, function (e) {
      var s = e.target; if (!s || !s.classList || !s.classList.contains('osdPositionSlider')) { return; }
      svHaken(s);
      /* Handy: beim Ziehen die Knöpfe in der Mitte ausblenden, dort liegt das Bild */
      if (name === 'input' && svHandy() && s.svAn && osdItem && osdItem.Trickplay && !H.classList.contains('bf-vorspann')) { H.classList.add('sv-zieht'); }
    }, true);
  });
  ['change', 'pointerup', 'pointercancel', 'touchend', 'touchcancel', 'popstate'].forEach(function (name) {
    window.addEventListener(name, function () { H.classList.remove('sv-zieht'); }, true);
  });
