  /* ═══ Titelkarte als Fenster ÜBER der aktuellen Seite (Startseite bleibt stehen, Position bleibt erhalten) ═══
     Der offene Titel steht nur im Verlaufseintrag (history.state.bfI), die Adresse bleibt die der Seite darunter.
     So merkt Jellyfins Navigation nichts davon; Zurück, Menüs, Player und Neuladen (F5) funktionieren trotzdem. */
  var fe = null, feAdr0 = history.pushState, feErsatz = history.replaceState, feEigen = false, feNach = null, feShow0 = null, feLetzt = location.hash, FE_ARTEN = ['Movie', 'Series', 'Season', 'Episode', 'BoxSet'], fePos = null;
  function adr() { return location.hash; }
  function feId(h) { return (/^#\/details\?(?:.*&)?id=([0-9a-f]{32})/.exec(h || '') || [])[1] || ''; }
  function feIstDlg() { var u = (history.state || {}).usr; return !!(u && u.dialogs && u.dialogs.length); }
  function feErlaubt() { return !tv() && !!api() && !/^#\/(details|video|login|selectserver|dashboard|queue|mypreferences|metadata|wizard)/.test(location.hash || '#/home') && !H.classList.contains('transparentDocument'); }
  function feBau() {
    [].forEach.call(document.querySelectorAll('.bf-fzu'), function (r) { r.parentNode.removeChild(r); });
    var w = el('<div id="bf-f" class="' + (mob() ? 'handy' : '') + '"><div class="feld"></div></div>');
    w.addEventListener('mousedown', function (e) { w.bfAuf = e.target; });
    w.addEventListener('click', function (e) { if ((e.target === w || e.target === w.firstChild) && w.bfAuf === e.target) { fensterZu(); } });
    document.body.appendChild(w); return w;
  }
  function feZeige(id) {
    if (!fe) { return; } var A = api(), uid = A.getCurrentUserId(), w = fe.w, n;
    aufraeumen(); detailId = id; n = lauf; w.firstChild.innerHTML = '<div class="warte"></div>'; w.scrollTop = 0; clearTimeout(fe.uhr);
    A.getItem(uid, id).then(function (i) {
      if (n !== lauf) { return; } if (FE_ARTEN.indexOf(i.Type) < 0) { feWeiter(); return; }
      var ur = i, folge = i.Type === 'Episode' ? i : null, st = i.Type === 'Season' ? i.Id : i.SeasonId;
      return (i.SeriesId ? A.getItem(uid, i.SeriesId).then(null, function () { return ur; }) : Promise.resolve(i)).then(function (i) {
        var ist = i.Type === 'Series', stv = ist ? A.getSeasons(i.Id, { userId: uid, Fields: 'Overview,ChildCount' }).then(function (r) { return r.Items || []; }, function () { return []; }) : Promise.resolve([]);
        var nx = folge ? Promise.resolve(folge) : ist ? naechsteFolge(A, uid, i, ur) : Promise.resolve(null);
        return Promise.all([stv, nx, A.getCurrentUser(), top10Lauf]).then(function (r) {
          if (n !== lauf || !fe) { return; } var f = w.firstChild; f.innerHTML = '';
          aufbauen(A, uid, i, f, n, r[0], r[1], st, r[2] && r[2].Policy && r[2].Policy.EnableContentDownloading);
          H.classList.remove('bf-detail'); w.classList.add('da'); var z = f.querySelector('#bf-zu'); if (z && !mob()) { z.focus({ preventScroll: true }); }
        });
      });
    }).then(null, function (e) { if (window.console) { console.warn('blokiflix fenster', e); } if (n === lauf) { feWeiter(); } });
  }
  /* Titel-Art, die wir nicht selbst zeigen (Person, Sender …): Eintrag zurücknehmen und Jellyfins eigene Seite öffnen */
  function feWeiter() { var id = detailId; feSchliess(true); feNach = function () { if (feShow0) { feShow0.call(window.Emby.Page, '/details?id=' + id + '&serverId=' + api().serverId()); } else { location.hash = '/details?id=' + id; } }; history.back(); }
  /* Schließen: Karte sinkt und verblasst, Hintergrund wird hell; blockiert dabei keine Klicks. Beim Start eines Films ohne Animation */
  function feWeg(w) {
    var d = w.querySelector('#bf-d'), h = w.classList.contains('handy'), t = h ? 320 : 280;
    function raus() { if (w.parentNode) { w.parentNode.removeChild(w); } }
    if (!w.classList.contains('bf-fzu') || !d) { raus(); return; }
    d.style.transformOrigin = '50% ' + Math.round(w.scrollTop + window.innerHeight / 2) + 'px';
    d.animate([{ opacity: 1, transform: 'none' }, h ? { opacity: .3, transform: 'translateY(' + Math.round(window.innerHeight * .55) + 'px)' } : { opacity: 0, transform: 'translateY(26px) scale(.94)' }], { duration: t, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' });
    w.animate([{ backgroundColor: 'rgba(0,0,0,.7)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: t, easing: 'ease-in-out', fill: 'forwards' }); setTimeout(raus, t);
  }
  function feSchliess(sofort) {
    if (!fe) { return; } var w = fe.w; clearTimeout(fe.uhr);
    if (!sofort && w.classList.contains('da') && w.animate && !H.classList.contains('transparentDocument') && !/^#\/video/.test(location.hash) && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { w.classList.add('bf-fzu'); }
    fe = null; aufraeumen(); H.classList.remove('bf-ov'); document.documentElement.style.removeProperty('--bf-sb'); feWeg(w);
  }
  function feOeffne(h, schonDa) {
    var id = schonDa ? h : feId(h), s = history.state || {}, n = {}, k; if (!id) { return; } zu();
    if (!schonDa) { for (k in s) { n[k] = s[k]; } n.idx = (s.idx == null ? 0 : s.idx) + 1; n.bfI = id; feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); } finally { feEigen = false; } }
    if (!fe) { document.documentElement.style.setProperty('--bf-sb', (window.innerWidth - document.documentElement.clientWidth) + 'px'); fe = { w: feBau() }; H.classList.add('bf-ov'); }
    feZeige(id);
  }
  /* Anzeige folgt immer dem Verlaufseintrag */
  function feAbgleich() {
    if (feIstDlg() || feNach) { return; } var id = (history.state || {}).bfI;
    if (id && feErlaubt()) { if (!fe) { feOeffne(id, true); } else if (detailId !== id) { feZeige(id); } } else if (fe) { feSchliess(); }
  }
  function feGeh(h) { if (feErlaubt()) { feOeffne(h); } else { location.hash = h.slice(1); } }
  function fensterZu() { if (!fe) { return false; } if ((history.state || {}).bfI) { history.back(); } else { feSchliess(); } return true; }

  /* Klicks auf Titel-Links abfangen (Jellyfins eigene Karten und unsere) */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !e.target.closest) { return; }
    if (!fe && !feErlaubt()) { return; }
    var k = e.target.closest('button, input, select, .itemAction[data-action]:not([data-action="link"])'), a = e.target.closest('a[href*="#/details?"]'); if (!a || (k && a.contains(k) && k !== a)) { return; }
    if (a.target === '_blank' || a.hasAttribute('download')) { return; }
    var h = a.getAttribute('href'), t = (a.closest('[data-type]') || a).getAttribute('data-type'); h = h.slice(h.indexOf('#')); if (!feId(h) || (t && FE_ARTEN.indexOf(t) < 0) || /^#\/details\?id=[0-9a-f]+&(?:amp;)?type=/i.test(h)) { return; }
    if (a.closest('.rechts2, .infos')) { return; }
    e.preventDefault(); e.stopPropagation(); feOeffne(h.replace(/&amp;/g, '&'));
  }, true);
  /* Jellyfins eigene Navigation (Banner, Karten ohne Link) läuft über Emby.Page.show */
  function feHaken() {
    var P = window.Emby && window.Emby.Page; feAbgleich(); if (!P || !P.show || P.show.bfFe) { return; } var alt = feShow0 = P.show;
    P.show = function (pfad, o) {
      var h = '#' + String(pfad || '').replace(/^#?\/?/, '/'), i = o && o.item;
      if (feId(h) && feErlaubt() && !(i && i.Type && FE_ARTEN.indexOf(i.Type) < 0)) { feOeffne(h); return Promise.resolve(); }
      return alt.apply(this, arguments);
    }; P.show.bfFe = true;
  }
  window.addEventListener('popstate', function () {
    var neu2 = feLetzt !== location.hash, f = feNach; feLetzt = location.hash; if (f) { feNach = null; setTimeout(f, 0); return; }
    feAbgleich(); if (neu2) { feHole(location.hash); }
  });
  /* Jellyfin ändert den Verlauf selbst (aufgerufen aus der pushState-/replaceState-Umleitung) */
  function feSeite(art) {
    var s = history.state || {}, k, n = {}; if (feEigen) { return; }
    if (fe && art === 'replaceState' && !s.bfI && location.hash === feLetzt && !feIstDlg()) { for (k in s) { n[k] = s[k]; } n.bfI = detailId; feErsatz.call(history, n, '', location.hash); }
    feLetzt = location.hash; feAbgleich();
  }
  /* Position der Seite merken und nach dem Neuladen der Seite (z. B. nach dem Player) wieder anfahren */
  function feMerk() { var h = location.hash; if (/^#\/(home|movies|tv)/.test(h) && !H.classList.contains('transparentDocument')) { fePos = fePos || {}; if (window.pageYOffset > 0 || !fe) { fePos[h] = window.pageYOffset; } } }
  function feHole(h) {
    var y = fePos && fePos[h], t = Date.now(); if (!y || y < 200) { return; }
    function stopp() { t = 0; } ['wheel', 'touchstart', 'keydown'].forEach(function (x) { window.addEventListener(x, stopp, { passive: true, once: true }); });
    (function ruck() { if (Date.now() - t > 6000 || location.hash !== h) { return; } if (document.documentElement.scrollHeight >= y + window.innerHeight * .8 && Math.abs(window.pageYOffset - y) > 4) { window.scrollTo(0, y); } setTimeout(ruck, 120); })();
  }
  /* „Weitere Optionen“ im Fenster: Jellyfins Kontextmenü zum Titel */
  var urKnopf0 = urKnopf;
  urKnopf = function (s, k, b) {
    if (!s || s.closest && !s.closest('#bf-f')) { return urKnopf0(s, k, b); }
    var d = document.getElementById('bf-d'), i = d && d.bfItem; if (!i) { return; }
    var h = el('<div is="emby-itemscontainer" class="itemsContainer bf-hilf"><div data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '"><button type="button" class="itemAction" data-action="menu"></button></div></div>');
    b.parentNode.insertBefore(h, b.nextSibling); setTimeout(function () { h.querySelector('button').click(); }, 160); setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
  };
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !fe || e.defaultPrevented) { return; } if (document.querySelector('.actionSheet.opened')) { e.preventDefault(); if (feIstDlg()) { history.back(); } return; } if (!document.querySelector('#bf-pf, .dialogContainer .dialog.opened')) { e.preventDefault(); fensterZu(); } });

  /* Folge für „Fortsetzen/Abspielen“ einer Serie: angefangene Folge zuerst, dann die nächste, sonst die erste */
  function naechsteFolge(A, uid, i, ur) {
    function passt(f) { return f && f.LocationType !== 'Virtual' && (ur.Type !== 'Season' || f.SeasonId === ur.Id) ? f : null; } var F = 'Overview,MediaStreams';
    return hole({ ParentId: ur.Id, IncludeItemTypes: 'Episode', Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 1, Fields: F }).then(function (l) { return l[0]; }, function () {}).then(function (a) {
      return A.getNextUpEpisodes({ SeriesId: i.Id, UserId: uid, Limit: 1, Fields: F }).then(function (r) { return (r.Items || [])[0]; }, function () {}).then(function (n) {
        var da = a && a.UserData && a.UserData.LastPlayedDate;
        /* seit dem Anfangen der Folge wurde weitergeschaut -> nächste Folge */
        if (a && n && a.Id !== n.Id && da && (n.ParentIndexNumber * 1000 + n.IndexNumber) > (a.ParentIndexNumber * 1000 + a.IndexNumber) && n.UserData && n.UserData.LastPlayedDate > da) { return passt(n) || a; }
        return a || passt(n) || hole({ ParentId: ur.Id, IncludeItemTypes: 'Episode', SortBy: 'ParentIndexNumber,IndexNumber', Limit: 1, Fields: F, MinIndexNumber: 1, ExcludeLocationTypes: 'Virtual' }).then(function (l) { return l[0]; }, function () {});
      });
    });
  }
  /* Titel einer Sammlung. Jellyfin fasst darin Filme zu anderen Sammlungen zusammen (auch zu den Personen-Sammlungen) -> selbst auflösen */
  function sammlungTitel(b) {
    var o = { ParentId: b.Id, Fields: 'Overview,ChildCount,Studios,ProviderIds,Tags', SortBy: 'PremiereDate' }, tg = b.Tags || [];
    return hole({ ParentId: b.Id, Recursive: false, Fields: o.Fields, SortBy: o.SortBy }).then(function (l) {
      var kisten = l.filter(function (x) { return x.Type === 'BoxSet'; }), da = l.filter(function (x) { return x.Type !== 'BoxSet'; }); if (!kisten.length) { return l; }
      o.IncludeItemTypes = 'Movie,Series';
      return hole(o).then(function (alle) {
        if (tg.indexOf('Personen-Sammlung') >= 0) { return alle; }
        var w = String(b.Name).split(/[\s.+]/), wort = (/^studio$/i.test(w[0]) && w[1] || w[0]).toLowerCase(), tm = (b.ProviderIds || {}).Tmdb, st = tg.indexOf('Studio-Sammlung') >= 0;
        return alle.filter(function (x) {
          if (da.some(function (y) { return y.Id === x.Id; })) { return true; }
          return st ? (x.Studios || []).some(function (s) { return s.Name.toLowerCase().indexOf(wort) >= 0; }) : !!tm && (x.ProviderIds || {}).TmdbCollection === tm;
        });
      });
    });
  }
