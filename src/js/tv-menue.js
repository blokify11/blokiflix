  /* ── Fernseher: Menue oben (nur layout-tv): Profil links, in der Mitte Suche, Woerter und Symbole, rechts Glocke und Logo.
     tvMenue() = Takt, tvAuf() = Auswahl geht in die Leiste (Taste „hoch“ am oberen Rand der Seite), tvMenueZu(ohneFokus) = zurueck in die Seite, tvLage() = Leiste faehrt weg, wenn man weiter unten ist ── */
  var tm = null, tmUid = '', tmAuf = false, tmVor = null, tmNr = 0, tmHash = '', tmStand = 0, tmSperre = 0, tmTakt = 0, tmViews = {};
  function tvZeigbar() {
    return !!api() && !/^#?\/?(login|selectserver|addserver|forgotpassword|forgotpasswordpin|quickconnect|wizard|video|dashboard|configurationpage|configuration)\b/i.test(location.hash.replace(/^#\//, '')) &&
      !H.classList.contains('transparentDocument') && !H.classList.contains('bf-osd');
  }
  function tvGesehen(jetzt) {
    var k = 'bf-tv-gesehen-' + tmUid, v = 0;
    try { if (jetzt) { localStorage.setItem(k, String(Date.now())); } v = parseInt(localStorage.getItem(k), 10); } catch (e) {}
    return v || Date.now() - 7 * 864e5;
  }
  function tvZahl() {
    if (!tm) { return; } tmStand = Date.now(); var m = tm, seitWann = tvGesehen();
    hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 50 }).then(function (l) {
      if (m !== tm) { return; } m.bfTitel = l.filter(function (i) { return i.DateCreated && new Date(i.DateCreated).getTime() > seitWann; }).length; tvZahlZeigen();
    }, function () {});
  }
  function tvZahlZeigen() { /* ungelesene Nachrichten gehen vor, sonst die Zahl neuer Titel */
    if (!tm) { return; } var n = tm.bfTitel || 0, z = tm.querySelector('.tm-zahl');
    z.textContent = n >= 50 ? '50+' : n || ''; z.style.display = n ? '' : 'none';
  }
  function tvAktiv() {
    var h = location.hash, q = (/[?&]bf=(\w+)/.exec(h) || [])[1], par = (/[?&](?:topParentId|parentId)=([0-9a-f]{32})/.exec(h) || [])[1];
    if (/^#\/search/.test(h)) { return q === 'verlauf' ? 'profil' : !q || q === 'suche' ? 'suche' : q === 'neu' && /[?&]l=neu\b/.test(h) ? 'glocke' : q; }
    if (/^#\/(movies|tv|tvshows)\b/.test(h) && par) { return par === tmViews.movies ? 'filme' : par === tmViews.tvshows ? 'serien' : ''; }
    if (/^#\/livetv/.test(h)) { return 'livetv'; }
    if (/^#\/(mypreferences|userprofile)/.test(h)) { return 'profil'; }
    return /^#?(\/(home(\.html)?)?)?(\?tab=0)?$/.test(h) ? 'start' : '';
  }
  function tvZeichnen() {
    if (!tm) { return; } var an = tvAktiv();
    Array.prototype.forEach.call(tm.querySelectorAll('.tm-p'), function (p, n) {
      var a = p.getAttribute('data-p') === an, f = tmAuf && n === tmNr;
      if (p.classList.contains('an') !== a) { p.classList.toggle('an', a); }
      if (p.classList.contains('f') !== f) { p.classList.toggle('f', f); }
    });
  }
  function tvBauen(A) {
    tmUid = A.getCurrentUserId(); if (tm && tm.parentNode) { tm.parentNode.removeChild(tm); } tmAuf = false; H.classList.remove('bf-tvm-auf');
    var P = function (id, ic, t, z, art) { return '<div class="tm-p' + (art ? ' ' + art : '') + '" tabindex="-1" role="menuitem" aria-label="' + t + '" data-p="' + id + '"' + (z ? ' data-z="' + esc(z) + '"' : '') + '>' + (ic ? '<span class="tm-i">' + icon(ic) + (id === 'glocke' ? '<b class="tm-zahl" style="display:none"></b>' : '') + '</span>' : '') + '<span class="tm-t">' + t + '</span></div>'; };
    var m = tm = el('<div id="bf-tvm" data-scroll-mode-x="custom" data-scroll-mode-y="custom" role="menu" aria-label="Menü"><div class="tm-dunkel"></div><div class="tm-l">' +
      '<div class="tm-p tm-ich" tabindex="-1" role="menuitem" aria-label="Profil" data-p="profil"><span class="tm-bild"></span>' + icon('arrow_drop_down') + '</div>' +
      '<div class="tm-m">' + P('suche', 'search', 'Suche', '#/search', 'sym') + P('start', '', 'Startseite', '#/home') + P('serien', '', 'Serien') + P('filme', '', 'Filme') + P('livetv', '', 'Live TV', '#/livetv') + P('liste', '', 'Meine Liste', '#/search?bf=liste') +
      P('neu', 'trending_up', 'Neu und beliebt', '#/search?bf=neu', 'sym') + P('kategorien', 'category', 'Kategorien', '#/search?bf=kategorien', 'sym') + P('zufall', 'shuffle', 'Überrasch mich', '', 'sym') + '</div>' +
      '<div class="tm-r">' + P('glocke', 'notifications', 'Benachrichtigungen', '#/search?bf=neu&l=neu', 'sym') + '<span class="tm-logo"></span></div>' +
      '<div class="tm-sub"><div class="tm-wer"></div>' + P('s-wechsel', 'switch_account', 'Profil wechseln') + P('s-verlauf', 'history', 'Mein Verlauf', '#/search?bf=verlauf') + P('s-einst', 'settings', 'Einstellungen', '#/mypreferencesmenu') + (tvBeenden() ? P('s-ende', 'power_settings_new', 'Blokiflix beenden') : '') + '</div></div></div>');
    /* erst zeigen, wenn klar ist, welche Bibliotheken der Benutzer hat */
    var da = function (id, z) { var p = m.querySelector('[data-p="' + id + '"]'); if (z) { p.setAttribute('data-z', z); p.style.display = ''; } else if (p) { p.style.display = 'none'; } };
    ['serien', 'filme', 'livetv'].forEach(function (x) { da(x); });
    A.getUserViews({}, tmUid).then(function (r) {
      if (m !== tm) { return; } tmViews = {};
      (r.Items || []).forEach(function (v) { if (v.CollectionType && !tmViews[v.CollectionType]) { tmViews[v.CollectionType] = v.Id; } });
      if (tmViews.movies) { da('filme', '#/movies?topParentId=' + tmViews.movies + '&collectionType=movies'); }
      if (tmViews.tvshows) { da('serien', '#/tv?topParentId=' + tmViews.tvshows + '&collectionType=tvshows'); }
      if (tmViews.livetv) { da('livetv', '#/livetv?collectionType=livetv'); }
      tvZeichnen();
    }, function () {});
    A.getCurrentUser().then(function (u) {
      if (m !== tm) { return; } var b = m.querySelector('.tm-bild'); m.querySelector('.tm-wer').textContent = u.Name || '';
      b.textContent = (u.Name || '?').charAt(0).toUpperCase();
      if (u.PrimaryImageTag && A.getUserImageUrl) { var g = new Image(); g.onload = function () { b.textContent = ''; b.style.backgroundImage = 'url("' + g.src + '")'; }; g.src = A.getUserImageUrl(u.Id, { type: 'Primary', tag: u.PrimaryImageTag, width: 160 }); }
    }, function () {});
    var wo = function (e) { var p = e.target.closest ? e.target.closest('.tm-p') : null; return p ? tvPunkte().indexOf(p) : -1; };
    /* Magic Remote / Maus: nur echte Bewegung zaehlt, nicht ein Zeiger, der zufaellig dort liegt */
    m.querySelector('.tm-l').addEventListener('mousemove', function (e) {
      if (!e.movementX && !e.movementY) { return; } if (!tmAuf) { tvAuf(true); }
      var n = wo(e); if (n >= 0) { var x = Array.prototype.indexOf.call(m.querySelectorAll('.tm-p'), tvPunkte()[n]); if (x !== tmNr) { tmNr = x; tvZeichnen(); } }
    });
    m.querySelector('.tm-l').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var n = wo(e); if (n < 0) { if (m.classList.contains('sub')) { tvSub(false); } return; } if (!tmAuf) { tvAuf(true); } tvGehe(tvPunkte()[n]); });
    m.querySelector('.tm-dunkel').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); tvMenueZu(); });
    m.querySelector('.tm-dunkel').addEventListener('mousemove', function (e) { if (tmAuf && m.bfMaus && (e.movementX || e.movementY) && e.clientY > window.innerHeight * .16 && !m.classList.contains('sub')) { tvMenueZu(); } });
    document.body.appendChild(m); tvZahl(); tvZahlZeigen();
  }
  function tvPunkte() {
    var sub = tm && tm.classList.contains('sub');
    return tm ? Array.prototype.filter.call(tm.querySelectorAll('.tm-p'), function (p) { return p.style.display !== 'none' && /^s-/.test(p.getAttribute('data-p')) === sub; }) : [];
  }
  function tvHuelle() { try { return window.parent !== window && /tizen/i.test(navigator.userAgent); } catch (e) { return false; } } /* eigene Samsung-App: Seite steckt in ihrem Rahmen */
  function tvBeenden() { var n = window.NativeShell && window.NativeShell.AppHost; return tvHuelle() ? function () { window.parent.postMessage('blokiflix:beenden', '*'); } : n && n.exit ? function () { n.exit(); } : null; }
  function tvSub(an) { /* Liste unter dem Profilbild */
    tm.classList.toggle('sub', an); var p = an ? tvPunkte()[0] : tm.querySelector('.tm-ich');
    tmNr = Array.prototype.indexOf.call(tm.querySelectorAll('.tm-p'), p); tvZeichnen(); try { p.focus({ preventScroll: true }); } catch (e) {}
  }
  function tvAuf(maus) {
    if (tmAuf || !tm || !H.classList.contains('bf-leiste') || H.classList.contains('bf-ttv')) { return false; } /* Titelseite: ganzer Bildschirm ohne Menue, */
    var a = document.activeElement; tmVor = a && a !== document.body && !tm.contains(a) ? a : null;
    tmAuf = true; tm.bfMaus = maus === true; tm.classList.toggle('tief', H.classList.contains('bf-tvm-weg')); H.classList.add('bf-tvm-auf'); H.classList.remove('bf-tvm-weg');
    var alle = Array.prototype.slice.call(tm.querySelectorAll('.tm-p')), an = tvAktiv(), p = tvPunkte().filter(function (x) { return x.getAttribute('data-p') === an; })[0] || tm.querySelector('[data-p="start"]');
    tmNr = alle.indexOf(p); tvZeichnen(); try { p.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function tvMenueZu(ohneFokus) {
    if (!tmAuf) { return; } tmAuf = false; H.classList.remove('bf-tvm-auf'); tm.classList.remove('sub'); tvZeichnen(); setTimeout(tvLage, 0); var v = tmVor; tmVor = null;
    if (ohneFokus) { if (document.activeElement && tm.contains(document.activeElement)) { document.activeElement.blur(); } return; }
    if (ttS && ttS.w.parentNode) { ttFokus(v && ttS.w.contains(v) ? v : ttS.fokus); return; }
    if (tsS && tsS.w.parentNode) { tsFokus(v && tsS.w.contains(v) ? v : tsS.fokus); return; }
    if (!v || !v.isConnected || !v.getClientRects().length) { v = Array.prototype.filter.call(document.querySelectorAll('.page:not(.hide) .card, .page:not(.hide) button, .page:not(.hide) a'), function (x) { return x.offsetParent; })[0]; }
    if (v) { try { v.focus({ preventScroll: true }); } catch (e) {} } else if (document.activeElement) { document.activeElement.blur(); }
  }
  function tvGehe(p) {
    var id = p.getAttribute('data-p'), z = p.getAttribute('data-z'); tmSperre = Date.now() + 900;
    if (id === 'profil') { tvSub(!tm.classList.contains('sub')); return; } if (id === 's-ende') { tvBeenden()(); return; }
    if (id === 's-wechsel') { tvMenueZu(true); if (window.Dashboard && window.Dashboard.logout) { window.Dashboard.logout(); } return; }
    if (id === 'zufall') {
      tvMenueZu(); hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Filters: 'IsUnplayed', Limit: 1, Fields: FELDER + ',Overview' }).then(function (l) { if (l[0]) { ttStub[l[0].Id] = l[0]; location.hash = link(l[0]); } else { hinweis('Du hast schon alles gesehen'); } }, function () { hinweis('Gerade nicht möglich'); });
      return;
    }
    if (id === 'glocke') { tvGesehen(true); tvZahl(); }
    if (!z || id === tvAktiv() || z === location.hash) { tvMenueZu(); if (ttS && ttS.oben) { ttS.oben(); } return; }
    tvMenueZu(true); location.hash = z;
  }
  function tvLage() { /* weiter unten auf der Seite faehrt die Leiste weg, ganz oben kommt sie wieder */
    var w = false, s, n = 0;
    if (!tmAuf && H.classList.contains('bf-leiste')) {
      if (H.classList.contains('bf-ve')) { s = document.getElementById('bf-ve'); w = !!s && s.scrollTop > 20; }
      else if (H.classList.contains('bf-tvs')) { w = !!tsS && tsS.re.scrollTop > 20; }
      else if (H.classList.contains('bf-tvo')) { /* unter einer Titelseite zaehlt schon die Seite, die danach wieder da ist */
        for (s = ttS; s && s.art === 'titel' && !s.nurSub && n < 9; n++) { s = s.unter; }
        if (s && s.nurSub) { w = !!s.rz && s.rz.scrollTop > 20; } else if (s && s.reihen) { for (n = 0; n < s.reihen.length && s.reihen[n].weg; n++) { /* leere Reihen zaehlen nicht */ } w = s.zeile > n; }
      } else { w = (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) > 40; }
    }
    if (H.classList.contains('bf-tvm-weg') !== w) { H.classList.toggle('bf-tvm-weg', w); }
  }
  function tvTaste(e) {
    if (!H.classList.contains('bf-tv') || !tm) { return; }
    var k = e.keyCode || e.which, n = e.key, ho = k === 38 || n === 'ArrowUp', weg = function () { e.preventDefault(); e.stopImmediatePropagation(); };
    if (tmAuf) {
      if (e.ctrlKey || e.metaKey || e.altKey) { return; }
      var pu = tvPunkte(), alle = Array.prototype.slice.call(tm.querySelectorAll('.tm-p')), i = pu.indexOf(alle[tmNr]), neuNr = -1, sub = tm.classList.contains('sub');
      var li = k === 37 || n === 'ArrowLeft', re = k === 39 || n === 'ArrowRight', ru = k === 40 || n === 'ArrowDown';
      if (li || re || ho || ru || k === 9) {
        weg(); if (k === 9 || (e.repeat && Date.now() - tmTakt < 95)) { return; } tmTakt = Date.now();
        if (sub) { if (ru) { neuNr = Math.min(pu.length - 1, i + 1); } else if (ho && i > 0) { neuNr = i - 1; } else if (!e.repeat) { tvSub(false); } }
        else if (li) { neuNr = Math.max(0, i - 1); } else if (re) { neuNr = Math.min(pu.length - 1, i + 1); } else if (ru && !e.repeat) { tvMenueZu(); }
      }
      else if (k === 13 || n === 'Enter' || k === 32) { weg(); if (!e.repeat && pu[i]) { tvGehe(pu[i]); } }
      else if (k === 461 || k === 10009 || k === 27 || k === 8 || n === 'GoBack' || n === 'BrowserBack' || n === 'Escape') { weg(); if (sub) { tvSub(false); } else { tvMenueZu(); } }
      if (neuNr >= 0 && pu[neuNr]) { tm.bfMaus = false; tmNr = alle.indexOf(pu[neuNr]); tvZeichnen(); try { pu[neuNr].focus({ preventScroll: true }); } catch (x) {} }
      return;
    }
    /* Enter gedrueckt gehalten: nicht gleich das erste Element der neuen Seite ausloesen */
    if ((k === 13 || n === 'Enter') && e.repeat && Date.now() < tmSperre) { weg(); return; }
    /* unsere eigenen Seiten rufen tvAuf() selbst, wenn oben Schluss ist */
    if (!ho || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !H.classList.contains('bf-leiste') || H.classList.contains('bf-tvo') || H.classList.contains('bf-tvs') || H.classList.contains('bf-mf-offen') || tsOffen()) { return; }
    var a = document.activeElement, h = location.hash, y = window.pageYOffset;
    if (a && (a.tagName === 'TEXTAREA' || a.type === 'range' || a.isContentEditable || a.getAttribute('role') === 'slider')) { return; }
    /* erst Jellyfin selbst nach oben gehen lassen; nur wenn sich nichts bewegt, in die Leiste */
    setTimeout(function () { if (!tmAuf && document.activeElement === a && location.hash === h && window.pageYOffset === y && !tsOffen()) { tvAuf(); } }, 70);
  }
  window.addEventListener('keydown', tvTaste, true);
  document.addEventListener('focus', function () { if (tm) { setTimeout(tvLage, 0); } }, true);
  document.addEventListener('scroll', function () { if (tm) { tvLage(); } }, true);
  /* Zeiger der Magic Remote ganz oben am Rand holt die weggefahrene Leiste zurueck */
  document.addEventListener('mousemove', function (e) { if (tm && !tmAuf && e.clientY < window.innerHeight * .05 && (e.movementX || e.movementY) && H.classList.contains('bf-tvm-weg') && !tsOffen()) { tvAuf(true); } }, true);
  function tvMenue() {
    var A = api(), z = tvZeigbar(), h = location.hash;
    if (h !== tmHash) { tmHash = h; if (tmAuf) { tvMenueZu(true); } }
    if (H.classList.contains('bf-leiste') !== z) { H.classList.toggle('bf-leiste', z); if (!z) { tvMenueZu(true); } }
    H.classList.toggle('bf-reiter', /^#\/(livetv|music|homevideos)\b/.test(h) || /^#\/(movies|tv|tvshows)\?.*tab=[1-9]/.test(h));
    if (!A || !z) { return; }
    if (!tm || !tm.isConnected || tmUid !== A.getCurrentUserId()) { tvBauen(A); }
    if (/^#\/search\?.*\bl=neu\b/.test(h) && tm.bfNeu !== h) { tm.bfNeu = h; tvGesehen(true); tvZahl(); } else if (!/\bl=neu\b/.test(h)) { tm.bfNeu = ''; }
    if (Date.now() - tmStand > 6e5) { tvZahl(); }
    tvZeichnen(); tvLage();
  }
