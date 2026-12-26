  /* ═══ PC-Kopfzeile: nur das B als Logo, Übertragen + Gruppe im Profilmenü ═══ */
  function kopf() {
    var b = document.querySelector('.MuiAppBar-root .MuiToolbar-root > .MuiStack-root > a[href="#/"] img'), z = bZeichen();
    if (b && b.getAttribute('src') !== z) { b.src = z; b.removeAttribute('srcset'); b.alt = 'Blokiflix'; }
    H.classList.toggle('bf-verwaltung', /^#\/(dashboard|metadata|configurationpage|wizard)/.test(location.hash)); extrasLaden(); profilMenue();
  }
  /* Profilmenü: oben Bild + Name, dann die Punkte, unten mittig Abmelden */
  var PM_NAMEN = [[/^Zwei-Faktor/, 'Zwei-Faktor-Anmeldung', 40], [/^(Quick Connect|Connessione Rapida)$/, 'Gerät mit Code anmelden', 39], [/^(Übersicht|Dashboard|Pannello di controllo)$/, 'Verwaltung', 60], [/^(Metadaten|Gestore metadati)/, 'Metadaten-Manager', 61], [/^(Einstellungen|Impostazioni)$/, 'Einstellungen', 37], [/^(Abmelden|Sign out|Esci)$/i, 'Von Blokiflix abmelden', 90]];
  function pmOrdnen(m) {
    [].forEach.call(m.children, function (x) {
      if (x.classList.contains('bf-pm') || x.bfOrd) { return; } var t = x.querySelector('.MuiListItemText-root span'); if (!t) { return; }
      if (/#\/userprofile/.test(x.getAttribute('href') || '') || /^Modular Home$/.test(t.textContent.trim())) { /* „Modular Home“: englische Plugin-Seite, wer dort abhakt, verstellt seine Startseite */ x.classList.add('bf-pweg'); x.bfOrd = 1; return; }
      PM_NAMEN.forEach(function (n) { if (!x.bfOrd && n[0].test(t.textContent.trim())) { x.bfOrd = 1; t.textContent = n[1]; x.style.order = n[2]; if (n[2] === 60 || n[2] === 90) { x.classList.add('bf-pstrich'); } if (n[2] === 90) { x.classList.add('bf-pab'); } } });
      if (!x.bfOrd) { x.bfOrd = 1; x.style.order = 50; }
    });
  }
  function profilMenue() {
    var m = document.querySelector('#app-user-menu [role="menu"]'), vor; if (!m) { return; }
    if (!m.bfWache && window.MutationObserver) { m.bfWache = new MutationObserver(function () { pmOrdnen(m); }); m.bfWache.observe(m, { childList: true }); } pmOrdnen(m);
    if (!exNutzer || m.bfFuer === exId && m.querySelector('.bf-pm')) { return; }
    [].forEach.call(m.querySelectorAll('.bf-pm'), function (x) { m.removeChild(x); }); m.bfFuer = exId;
    vor = m.querySelector('a[href^="#/mypreferencesmenu"], [href*="mypreferencesmenu"]') || m.lastElementChild; if (!vor) { return; }
    function zumachen() { var g = document.querySelector('#app-user-menu .MuiBackdrop-root'); if (g) { g.click(); } }
    function punkt(inhalt, klasse, ord, tun) {
      var li = document.createElement('li'); li.className = 'bf-pm ' + klasse + ' ' + String(vor.className || '').replace(/bf-\S+/g, ''); li.setAttribute('role', 'menuitem'); li.tabIndex = -1; li.style.order = ord; li.innerHTML = inhalt;
      function los(e) { e.preventDefault(); e.stopPropagation(); zumachen(); tun(); }
      li.addEventListener('click', los); li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { los(e); } }); m.insertBefore(li, vor);
    }
    var ic = vor.querySelector('.MuiListItemIcon-root'), tx = vor.querySelector('.MuiListItemText-root'), sp = tx && tx.firstElementChild, u = exNutzer;
    punkt('<span class="bf-pbild">' + mBild(u, 96) + '</span><b>' + esc(u.Name) + '</b>', 'bf-pkopf', 1, function () { location.hash = '#/userprofile?userId=' + u.Id; });
    punkt('<span>Blokiflix ' + spW('von', 'di', 'by') + ' <b>blokify11</b></span>', 'bf-pvon', 99, function () { window.open(BF_REPO, '_blank', 'noopener'); });
    extras().concat([['GroupsIcon', 'Zusammen schauen', 'groups'], ['CastIcon', 'Auf Gerät übertragen', 'cast']]).forEach(function (x, n) {
      if (x[2] === 'groups' ? !gpDarf() : !x[3] && x[2] !== 'cast' && !urBar(x[0])) { return; }
      punkt('<div class="' + (ic ? ic.className : '') + '">' + icon(x[2]) + '</div><div class="' + (tx ? tx.className : '') + '"><span class="' + (sp ? sp.className : '') + '">' + x[1] + '</span></div>', '', 10 + n, function () {
        if (x[2] === 'cast') { setTimeout(function () { geOeffne(null); }, 120); return; }
        if (x[2] === 'groups') { setTimeout(function () { gpOeffne(null); }, 120); return; }
        if (x[3] && x[3].charAt(0) !== '#') { window.open(x[3], '_blank', 'noopener'); return; } if (x[3]) { setTimeout(function () { location.hash = x[3]; }, 260); return; } setTimeout(function () { var b = urBar(x[0]); if (b) { b.click(); } }, 260);
      });
    });
    m.classList.add('bf-fertig');
  }
  /* sofort beim Öffnen umbauen, nicht erst beim nächsten Takt */
  document.addEventListener('click', function (e) {
    if (tv() || !e.target.closest || !e.target.closest('button[aria-controls="app-user-menu"]')) { return; } var n = 0;
    (function warte() { var m = document.querySelector('#app-user-menu [role="menu"]'); try { profilMenue(); } catch (x) {} if (m && (m.classList.contains('bf-fertig') || n > 30)) { m.classList.add('bf-fertig'); return; } if (n++ < 60) { window.requestAnimationFrame(warte); } })();
  }, true);

  /* eigene Punkte: [Jellyfin-Symbol, Text, Symbol, Ziel] */
  var exNutzer = null, exId = '';
  function extras() {
    var A = api(), l = [['', 'Mein Verlauf', 'history', '#/search?bf=verlauf']]; if (!A) { return []; }
    return l;
  }
  function extrasLaden() {
    var A = api(), id = A && A.getCurrentUserId(); if (!id || exId === id) { return; } exId = id; exNutzer = null;
    A.getCurrentUser().then(function (u) { if (exId === id) { exNutzer = u; } }, function () { exId = ''; });
  }
