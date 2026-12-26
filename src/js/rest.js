  /* ═══ Reste (Vorsilbe rs): Listenseiten #/list, „Alle von A bis Z“, Rechtsklick/langes Druecken auf Kacheln,
     Fehlerseiten, Serverauswahl, Jellyfins Hinweis-Fenster. Nicht im TV-Layout. ═══ */
  var rsL = null, rsLAdr = '', rsM = null, rsZeit = 0, rsSort = 'az', rsFalschId = '', rsFalschDa = false;
  var RS_KACHEL = '.card[data-id], .listItem[data-id], .bf-k[data-id], .bf-held[data-id], .rs-f[data-id]';
  var RS_ARTEN = { Movie: 1, Series: 1, Season: 1, Episode: 1, Video: 1, BoxSet: 1, MusicVideo: 1 };
  var RS_NAMEN = { Movie: 'Filme', Series: 'Serien', Season: 'Staffeln', Episode: 'Folgen', Video: 'Videos', BoxSet: 'Sammlungen', Playlist: 'Playlists', favoritemovies: 'Filme' };
  function rsDaten(i) {
    var u = i.UserData || {};
    return 'data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '');
  }
  /* Jellyfins eigene Aktion (abspielen bzw. altes Menue) ueber ein unsichtbares Hilfselement ausloesen */
  function rsAktion(i, art, x, y) {
    var h = el('<div is="emby-itemscontainer" class="itemsContainer rs-hilf"><div ' + rsDaten(i) + '><button type="button" class="itemAction" data-action="' + art + '"></button></div></div>');
    h.style.left = (x || 0) + 'px'; h.style.top = (y || 0) + 'px'; document.body.appendChild(h); setTimeout(function () { h.querySelector('button').click(); }, 30); setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
  }
  function rsSpielArt(i) { return (i.UserData || {}).PlaybackPositionTicks ? 'resume' : 'play'; }

  /* ── Listenseiten ── */
  function rsWerte(h) {
    var o = {}, q = h.indexOf('?'); if (q < 0) { return o; }
    h.slice(q + 1).split('&').forEach(function (p) { var k = p.split('='); try { o[k[0]] = decodeURIComponent(k[1] || ''); } catch (e) {} });
    return o;
  }
  function rsListenArt(h) { /* null = Seite bleibt, wie sie ist (Live TV, Musik) */
    var w; if (!/^#\/list\?/.test(h)) { return null; } w = rsWerte(h);
    if (w.type && w.type !== 'nextup' && !RS_NAMEN[w.type]) { return null; }
    if (w.musicGenreId || w.artistId || w.IsAiring || w.IsMovie || w.IsSeries) { return null; }
    return w;
  }
  function rsFolge(i) {
    var u = i.UserData || {}, p = u.PlayedPercentage, b = quer(i, 480), nr = i.Type === 'Episode' && i.IndexNumber != null ? 'S' + i.ParentIndexNumber + ':F' + i.IndexNumber + (i.IndexNumberEnd ? '-' + i.IndexNumberEnd : '') + ' ' : '';
    var k = el('<div class="rs-f" ' + rsDaten(i) + '><div class="b"><a href="' + esc(link(i)) + '" aria-label="' + esc((i.SeriesName ? i.SeriesName + ': ' : '') + i.Name) + '">' + (b ? '<img loading="lazy" alt="" src="' + esc(b) + '">' : '') + '</a>' +
      '<button type="button" class="itemAction pl" data-action="' + rsSpielArt(i) + '" title="Abspielen" aria-label="Abspielen">' + icon('play_arrow') + '</button>' + (p ? '<span class="fort"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</div>' +
      '<a class="t" href="' + esc(link(i)) + '"><b>' + esc(i.SeriesName || i.Name) + '</b><span>' + esc(i.SeriesName ? nr + i.Name : '') + '</span></a></div>');
    k.bfItem = i; return k;
  }
  /* Nachladen beim Scrollen; hol(ab) liefert die naechsten 60 */
  function rsNach(z, lauf2, hol, bau, leer, einmal) {
    var ab = 0, fertig = false, laedt = false, e = el('<div class="rs-ende"></div>'), o = null; z.appendChild(e);
    function mehr() {
      if (fertig || laedt || z.rsLauf !== lauf2) { if (o && z.rsLauf !== lauf2) { o.disconnect(); } return; } laedt = true;
      hol(ab).then(function (l) {
        if (z.rsLauf !== lauf2) { return; } bau(l); fertig = einmal || l.length < 60; ab += 60; laedt = false;
        if (!l.length && ab === 60) { z.insertBefore(el('<div class="rs-nix"><p>' + leer + '</p></div>'), e); }
        if (!fertig && e.getBoundingClientRect().top < window.innerHeight + 900) { mehr(); }
      }, function () { if (z.rsLauf !== lauf2) { return; } laedt = false; fertig = true; z.insertBefore(el('<div class="rs-nix"><p>Das konnte nicht geladen werden.</p></div>'), e); });
    }
    if (window.IntersectionObserver) { o = new IntersectionObserver(function (x) { if (x[0].isIntersecting) { mehr(); } }, { rootMargin: '900px' }); o.observe(e); }
    mehr();
  }
  function rsListeBau(w) {
    var A = api(), uid = A.getCurrentUserId(), wurzel = el('<div id="bf-rsl"><div class="rs-kopf"><h1></h1></div><div class="rs-inhalt"></div></div>'), z = wurzel.querySelector('.rs-inhalt'), h1 = wurzel.querySelector('h1');
    var nextup = w.type === 'nextup', fav = w.IsFavorite === 'true' || w.type === 'favoritemovies', typ = w.type === 'favoritemovies' ? 'Movie' : nextup ? '' : w.type || '';
    var gid = w.genreId || w.studioId || w.personId || w.parentId || '', breit = null, poster = null, lauf2 = z.rsLauf = 1;
    var titel = nextup ? 'Als Nächstes' : fav ? (RS_NAMEN[typ] || 'Titel') + ' in meiner Liste' : RS_NAMEN[typ] || 'Titel';
    h1.textContent = gid ? '' : titel; wurzel.bfTitel = h1.textContent;
    if (gid && !nextup) { A.getItem(uid, gid).then(function (i) { h1.textContent = i.Name + (typ && RS_NAMEN[typ] && !/CollectionFolder|UserView|Folder/.test(i.Type) ? ' · ' + RS_NAMEN[typ] : ''); wurzel.bfTitel = h1.textContent; }, function () { h1.textContent = titel; wurzel.bfTitel = titel; }); }
    function hol(ab) {
      var q;
      if (nextup) { return A.getNextUpEpisodes({ UserId: uid, Limit: 100, Fields: 'DateCreated', ImageTypeLimit: 1, EnableTotalRecordCount: false }).then(function (r) { return r.Items || []; }); }
      q = { StartIndex: ab, Limit: 60, SortBy: w.SortBy || 'SortName', SortOrder: w.SortOrder || 'Ascending' };
      if (typ) { q.IncludeItemTypes = typ; } else if (w.genreId || w.studioId || w.personId || w.tag) { q.IncludeItemTypes = 'Movie,Series'; }
      if (w.genreId) { q.GenreIds = w.genreId; } if (w.studioId) { q.StudioIds = w.studioId; } if (w.personId) { q.PersonIds = w.personId; } if (w.tag) { q.Tags = w.tag; }
      if (w.parentId) { q.ParentId = w.parentId; if (!typ && !w.genreId && !w.studioId) { q.Recursive = false; } }
      if (fav) { q.Filters = 'IsFavorite'; }
      return hole(q);
    }
    function bau(l) {
      l.forEach(function (i) {
        var quadrat = i.Type === 'Episode' || i.Type === 'Video';
        if (quadrat) { if (!breit) { breit = el('<div is="emby-itemscontainer" class="rs-raster itemsContainer"></div>'); z.insertBefore(breit, z.querySelector('.rs-ende')); } breit.appendChild(rsFolge(i)); }
        else { if (!poster) { poster = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); z.insertBefore(poster, z.querySelector('.rs-ende')); } poster.appendChild(kachel(i)); }
      });
    }
    rsNach(z, lauf2, hol, bau, nextup ? 'Gerade wartet keine neue Folge auf dich.' : fav ? 'Deine Liste ist noch leer.' : 'Hier gibt es noch nichts.', nextup);
    return wurzel;
  }
  function rsListe() {
    var h = adr(), w = api() ? rsListenArt(h) : null, s = null;
    H.classList.toggle('rs-liste', !!w);
    if (!w) { /* die Seite behaelt rs-seite (stoebern() darf sie waehrend des Wechsels nicht nehmen), ausser sie zeigt jetzt eine andere Liste */
      rsLAdr = ''; if (/^#\/list/.test(h)) { Array.prototype.forEach.call(document.querySelectorAll('.rs-seite'), function (x) { x.classList.remove('rs-seite'); }); Array.prototype.forEach.call(document.querySelectorAll('#bf-rsl'), function (x) { x.parentNode.removeChild(x); }); rsL = null; } return; }
    Array.prototype.forEach.call(document.querySelectorAll('.page.libraryPage'), function (x) { if (!x.classList.contains('hide') && x.querySelector('.itemsViewSettingsContainer')) { s = x; } });
    if (!s) { return; }
    if (!rsL || rsLAdr !== h) { if (rsL && rsL.parentNode) { rsL.parentNode.classList.remove('rs-seite'); rsL.parentNode.removeChild(rsL); } rsL = rsListeBau(w); rsLAdr = h; window.scrollTo(0, 0); }
    if (rsL.parentNode !== s) { s.appendChild(rsL); }
    s.classList.add('rs-seite');
    if (H.classList.contains('bf-m') && mKopf) { var t = mKopf.querySelector('h1'); H.classList.add('bf-mkopf'); if (t.textContent !== rsL.bfTitel && rsL.bfTitel) { t.textContent = rsL.bfTitel; } }
  }

  /* ── „Alle von A bis Z“ (Filme und Serien) ── */
  function rsAlle(z, pid, typ) {
    var buchstabe = '', film = typ === 'Movie', ARTEN = { az: ['SortName', 'Ascending'], neu: [film ? 'DateCreated' : 'DateLastContentAdded', 'Descending'], jahr: ['PremiereDate,SortName', 'Descending'], wert: ['CommunityRating,SortName', 'Descending'] };
    z.bfLauf = (z.bfLauf || 0) + 1; z.innerHTML = '';
    var w = el('<div class="rs-alle"><div class="rs-sort"><select aria-label="Sortieren"><option value="az">A–Z</option><option value="neu">Neu auf Blokiflix</option><option value="jahr">Erscheinungsjahr</option><option value="wert">Bewertung</option></select></div><nav class="rs-abc" aria-label="Buchstaben"></nav><div class="rs-inhalt"></div></div>'), s = w.querySelector('select'), abc = w.querySelector('.rs-abc'), inh = w.querySelector('.rs-inhalt'), lauf2 = 0;
    '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (c) { abc.appendChild(el('<button type="button" data-b="' + c + '" aria-pressed="false">' + c + '</button>')); });
    z.appendChild(w);
    function lade() {
      var a = ARTEN[rsSort] || ARTEN.az, g = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); inh.rsLauf = ++lauf2; inh.innerHTML = ''; inh.appendChild(g);
      abc.style.display = rsSort === 'az' ? '' : 'none'; w.classList.toggle('mit-abc', rsSort === 'az');
      Array.prototype.forEach.call(abc.children, function (b) { var an = b.getAttribute('data-b') === buchstabe; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); });
      rsNach(inh, lauf2, function (ab) {
        var q = { ParentId: pid, IncludeItemTypes: typ, SortBy: a[0], SortOrder: a[1], StartIndex: ab, Limit: 60 };
        if (rsSort === 'az' && buchstabe) { if (buchstabe === '#') { q.NameLessThan = 'A'; } else { q.NameStartsWith = buchstabe; } }
        return hole(q);
      }, function (l) { l.forEach(function (i) { g.appendChild(kachel(i)); }); }, 'Kein Titel mit diesem Buchstaben.');
    }
    s.value = rsSort; s.onchange = function () { rsSort = s.value; buchstabe = ''; lade(); };
    abc.onclick = function (e) { var b = e.target.closest('button'); if (!b) { return; } buchstabe = buchstabe === b.getAttribute('data-b') ? '' : b.getAttribute('data-b'); window.scrollTo(0, 0); lade(); };
    lade();
  }

  /* ── Menue bei Rechtsklick (PC) bzw. langem Druecken ── */
  function rsZu() { var m = rsM; if (!m) { return; } rsM = null; if (m.e.parentNode) { m.e.parentNode.removeChild(m.e); } }
  function rsVerwaltung() { return /^#\/(dashboard|configurationpage|metadata|wizard)/.test(location.hash); }
  function rsZiel(t) { /* Kachel, fuer die unser Menue zustaendig ist */
    var k, typ; if (tv() || !t || !t.closest || rsVerwaltung() || t.closest('.rs-hilf, .bf-hilf, .dialogContainer, input, textarea')) { return null; }
    k = t.closest(RS_KACHEL); if (!k || !api()) { return null; }
    typ = k.getAttribute('data-type') || (k.bfItem && k.bfItem.Type) || '';
    if (/^(Program|TvChannel|LiveTvChannel|LiveTvProgram|Timer|SeriesTimer|Recording|Audio|MusicAlbum|MusicArtist|Photo|PhotoAlbum|Book)$/.test(typ) || k.getAttribute('data-timerid') || k.getAttribute('data-seriestimerid')) { return null; }
    return { k: k, id: k.getAttribute('data-id'), typ: typ };
  }
  function rsZeile(sym, text, fn) {
    var b = el('<button type="button" role="menuitem">' + icon(sym) + '<span>' + esc(text) + '</span></button>');
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); rsZu(); fn(); }; return b;
  }
  function rsNeuLaden() { if (rsL) { rsLAdr = ''; } if (typeof mlNeu !== 'undefined') { mlNeu = Date.now(); } }
  function rsFuellen(m, i, u, weiter) {
    var A = api(), uid = A.getCurrentUserId(), li = m.e.querySelector('.li'), d = i.UserData || {}, p = (u && u.Policy) || {}, serie = i.Type === 'Series' || i.Type === 'Season';
    m.e.querySelector('.kopf').textContent = i.SeriesName ? i.SeriesName + (i.Type === 'Episode' && i.IndexNumber != null ? ' · S' + i.ParentIndexNumber + ':F' + i.IndexNumber : ' · ' + i.Name) : i.Name;
    li.innerHTML = '';
    if (i.LocationType !== 'Virtual' && i.Type !== 'BoxSet') { li.appendChild(rsZeile('play_arrow', 'Abspielen', function () { rsAktion(i, rsSpielArt(i)); })); }
    li.appendChild(rsZeile('info_outline', 'Weitere Infos', function () { feGeh(link(i)); }));
    li.appendChild(rsZeile(d.IsFavorite ? 'check' : 'add', d.IsFavorite ? 'Aus „Meine Liste“ entfernen' : 'Meine Liste', function () {
      var f = !d.IsFavorite;
      A.updateFavoriteStatus(uid, i.Id, f).then(function () {
        d.IsFavorite = f; rsNeuLaden();
        Array.prototype.forEach.call(document.querySelectorAll('.bf-k[data-id="' + i.Id + '"], .bf-held[data-id="' + i.Id + '"]'), function (k) { var x = k.querySelector('.liste .material-icons'); if (k.bfItem) { (k.bfItem.UserData = k.bfItem.UserData || {}).IsFavorite = f; } if (x) { x.className = 'material-icons ' + (f ? 'check' : 'add'); } });
        hinweis(f ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt');
      }, function () { hinweis('Das hat nicht geklappt'); });
    }));
    if (i.Type !== 'BoxSet') {
      li.appendChild(rsZeile(d.Played ? 'visibility_off' : 'visibility', d.Played ? 'Nicht gesehen' : 'Gesehen', function () {
        var g = !d.Played;
        (g ? A.markPlayed(uid, i.Id, new Date()) : A.markUnplayed(uid, i.Id)).then(function () {
          d.Played = g; rsNeuLaden();
          Array.prototype.forEach.call(document.querySelectorAll('.bf-k[data-id="' + i.Id + '"] .fort, .rs-f[data-id="' + i.Id + '"] .fort'), function (x) { x.style.display = 'none'; });
          hinweis(g ? 'Als gesehen markiert' : 'Als nicht gesehen markiert');
        }, function () { hinweis('Das hat nicht geklappt'); });
      }));
    }
    if (p.EnableContentDownloading && i.CanDownload && !serie && i.Type !== 'BoxSet') {
      li.appendChild(rsZeile('file_download', 'Herunterladen', function () {
        var a = el('<a class="rs-laden" ' + ladeAttr(i.Id) + '></a>'); document.body.appendChild(a); a.click(); hinweis('Download gestartet'); setTimeout(function () { if (a.parentNode) { a.parentNode.removeChild(a); } }, 2000);
      }));
    }
    if (weiter && d.PlaybackPositionTicks) {
      li.appendChild(rsZeile('close', 'Aus „Weiterschauen“ entfernen', function () {
        var k = m.ziel; fortWeg(i).then(function (ok) { if (ok && k.classList.contains('card')) { k.style.display = 'none'; } });
      }));
    }
    if (p.IsAdministrator) { li.appendChild(rsZeile('more_horiz', 'Mehr (Verwaltung)', function () { rsAktion(i, 'menu', m.x, m.y); })); }
  }
  function rsAuf(z, x, y) {
    var A = api(), sheet = window.innerWidth < 700 || H.classList.contains('layout-mobile'), sec = z.k.closest('.verticalSection, section'), h2 = sec && sec.querySelector('h2, h3'), m;
    var weiter = !!(sec && (sec.classList.contains('ContinueWatching') || (h2 && /Weiterschauen|Continua|Continue/.test(h2.textContent))));
    if (rsM && rsM.ziel === z.k && Date.now() - rsM.zeit < 900) { return; }
    rsZu(); if (typeof zu === 'function') { zu(); }
    m = rsM = { ziel: z.k, x: x, y: y, zeit: Date.now(), e: el('<div id="bf-rsm"' + (sheet ? ' class="unten"' : '') + '><div class="feld" role="menu"><div class="kopf"></div><div class="li"><p>Lädt …</p></div></div></div>') };
    document.body.appendChild(m.e);
    function ort() { var f = m.e.firstChild; if (sheet) { return; } f.style.left = Math.max(8, Math.min(x, window.innerWidth - f.offsetWidth - 8)) + 'px'; f.style.top = Math.max(8, Math.min(y, window.innerHeight - f.offsetHeight - 8)) + 'px'; }
    ort();
    m.e.addEventListener('click', function (e) { if (e.target === m.e && Date.now() - m.zeit > 500) { e.preventDefault(); e.stopPropagation(); rsZu(); } });
    m.e.addEventListener('contextmenu', function (e) { e.preventDefault(); if (e.target === m.e && Date.now() - m.zeit > 900) { rsZu(); } });
    Promise.all([A.getItem(A.getCurrentUserId(), z.id), A.getCurrentUser()]).then(function (r) {
      if (rsM !== m) { return; } if (!RS_ARTEN[r[0].Type]) { rsZu(); return; }
      rsFuellen(m, r[0], r[1], weiter); ort();
    }, function () { if (rsM === m) { rsZu(); hinweis('Das hat nicht geklappt'); } });
  }
  window.addEventListener('contextmenu', function (e) {
    var z; if (rsM && rsM.e.contains(e.target)) { return; }
    z = rsZiel(e.target); if (!z) { return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (z.typ && !RS_ARTEN[z.typ]) { return; } /* Bibliotheks-Kacheln u. ae.: gar kein Menue */
    rsZeit = Date.now(); rsAuf(z, e.clientX, e.clientY);
  }, true);
  /* iPhone kennt kein contextmenu beim langen Druecken -> selbst messen */
  (function () {
    var t = 0, x = 0, y = 0;
    function ab() { clearTimeout(t); t = 0; }
    window.addEventListener('touchstart', function (e) {
      var z, p; ab(); if (e.touches.length !== 1 || (rsM && rsM.e.contains(e.target))) { return; }
      z = rsZiel(e.target); if (!z || (z.typ && !RS_ARTEN[z.typ])) { return; }
      p = e.touches[0]; x = p.clientX; y = p.clientY;
      t = setTimeout(function () { t = 0; if (z.k.isConnected) { rsZeit = Date.now(); rsAuf(z, x, y); } }, 600);
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', function (e) { var p = e.touches[0]; if (t && p && (Math.abs(p.clientX - x) > 10 || Math.abs(p.clientY - y) > 10)) { ab(); } }, { capture: true, passive: true });
    window.addEventListener('touchend', function (e) { ab(); if (rsM && Date.now() - rsZeit < 1500 && rsM.ziel.contains(e.target) && e.cancelable) { e.preventDefault(); } }, true);
    window.addEventListener('touchcancel', ab, true);
    window.addEventListener('scroll', ab, true);
  })();
  window.addEventListener('click', function (e) {
    var t = e.target, z, b;
    if (!t || !t.closest) { return; }
    if (rsM && !rsM.e.contains(t) && Date.now() - rsZeit < 900) { e.preventDefault(); e.stopImmediatePropagation(); return; } /* der Klick nach dem langen Druecken */
    b = t.closest('[data-action="menu"]'); if (!b) { return; } /* Jellyfins „⋮“ auf den Kacheln */
    z = rsZiel(b); if (!z || !RS_ARTEN[z.typ]) { return; }
    e.preventDefault(); e.stopImmediatePropagation(); rsZeit = 0; rsAuf(z, e.clientX, e.clientY);
  }, true);
  window.addEventListener('keydown', function (e) { if (rsM && (e.key === 'Escape' || e.key === 'Esc')) { e.preventDefault(); e.stopImmediatePropagation(); rsZu(); } }, true);
  window.addEventListener('popstate', rsZu);
  window.addEventListener('hashchange', rsZu);
  window.addEventListener('wheel', function (e) { if (rsM && !rsM.e.contains(e.target)) { rsZu(); } }, { passive: true });

  /* ── Fehlerseiten ── */
  function rsVerlaufen() {
    var w = el('<div class="rs-404"><div class="in"><h1>Hast du dich verlaufen?</h1><p>Diese Seite gibt es nicht oder der Titel ist nicht mehr da. Auf der Startseite gibt es jede Menge zu entdecken.</p><a href="#/home">Zur Startseite</a></div></div>');
    if (api()) { hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Limit: 1, ImageTypes: 'Backdrop' }).then(function (l) { if (l[0]) { var i = l[0]; w.setAttribute('style', css(bfUrl(i.Id, 'Backdrop', (i.BackdropImageTags || [])[0], 1280))); } }, function () {}); }
    return w;
  }
  function rsFehler() {
    var s = document.getElementById('fallbackPage'), A = api(), h = adr(), id, w;
    if (s && !s.querySelector('.rs-404')) { s.appendChild(rsVerlaufen()); }
    H.classList.toggle('rs-verlaufen', !!s && !s.classList.contains('hide'));
    id = (/^#\/details\?(?:.*&)?id=([^&]*)/.exec(h) || [])[1] || (history.state && history.state.bfI) || '';
    if (id !== rsFalschId) {
      rsFalschId = id; rsFalschDa = false;
      if (id && A) {
        var weg = function () { if (rsFalschId === id) { rsFalschDa = true; rsFehler(); } };
        A.getItem(A.getCurrentUserId(), id).then(function (i) { if (!i || /^(UserRootFolder|AggregateFolder)$/.test(i.Type)) { weg(); } }, function (r) { if (r && (r.status === 404 || r.status === 400)) { weg(); } });
      }
    }
    w = document.getElementById('bf-rsw');
    if (rsFalschDa && !w) { w = rsVerlaufen(); w.id = 'bf-rsw'; w.addEventListener('click', function (e) { if (e.target.closest('a')) { e.preventDefault(); location.hash = '#/home'; } }); document.body.appendChild(w); }
    else if (!rsFalschDa && w) { w.parentNode.removeChild(w); }
  }

  /* ── Serverauswahl und Hinweis-Fenster ── */
  function rsKleinkram() {
    Array.prototype.forEach.call(document.querySelectorAll('#selectServerPage .loginSquareCard .cardImageContainer'), function (c) {
      if (!c.querySelector('.cardImageIcon.storage') || c.querySelector('img.rs-logo')) { return; }
      c.appendChild(el('<img class="rs-logo" alt="" src="' + esc(wortmarke()) + '">'));
    });
    if (rsVerwaltung()) { return; }
    Array.prototype.forEach.call(document.querySelectorAll('.dialogContainer .dialog .btnOption'), function (b) {
      var d = b.closest('.dialog'); if (d && !d.classList.contains('rs-dlg') && !d.classList.contains('actionSheet') && !d.classList.contains('bf-amd')) { d.classList.add('rs-dlg'); }
    });
  }
  function rsTakt() {
    /* Jellyfins Mehrfachauswahl (Kaestchen beim langen Druecken) abschalten */
    if (!rsVerwaltung()) { Array.prototype.forEach.call(document.querySelectorAll('.itemsContainer'), function (c) { if (c.multiSelect && c.enableMultiSelect) { c.enableMultiSelect(false); } }); }
    rsListe(); rsFehler(); rsKleinkram();
  }
