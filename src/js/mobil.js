  /* ═══ Handy: Startseite (Kopfzeile, Umschalter, Plakatkarte, Leiste unten) ═══ */
  var mHeldP = null, mHeldZeit = 0, mSeite = '', mLeiste = null, mKopf = null, mUser = null;
  function mob() { return H.classList.contains('layout-mobile'); }
  function bZeichen() { return 'data:image/png;base64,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'; }
  function urBar(t) { var s = document.querySelector('.MuiAppBar-root [data-testid="' + t + '"]'); return s && s.closest('button, a'); }
  function mHeldHole() {
    if (!mHeldP || Date.now() - mHeldZeit > 18e5) {
      mHeldZeit = Date.now();
      mHeldP = hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Limit: 12, ImageTypes: 'Backdrop,Logo', Filters: 'IsUnplayed' }).then(function (l) { if (!l.length) { throw 0; } return l[0]; });
      mHeldP.then(null, function () { mHeldP = null; });
    }
    return mHeldP;
  }
  function mheld(i) {
    var lg = logo(i), h = el('<div is="emby-itemscontainer" class="itemsContainer bf-heldrahmen"><div class="bf-held bf-mheld" data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '" style="background-image:url(&quot;' + esc(quer(i, 1280)) + '&quot;),url(&quot;' + esc(quer(i, 200)) + '&quot;)"><img class="bz" alt="" src="' + esc(bZeichen()) + '"><div class="in">' +
      (lg ? '<img class="lg" alt="' + esc(i.Name) + '" src="' + esc(lg) + '">' : '<h1>' + esc(i.Name) + '</h1>') + '<div class="gn">' + (i.Genres || []).slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</div><div class="kn"><button class="itemAction weiss" data-action="resume">' + icon('play_arrow') + 'Abspielen</button><button class="grau liste">' + icon(i.UserData && i.UserData.IsFavorite ? 'check' : 'add') + 'Meine Liste</button></div></div></div></div>');
    var k = h.querySelector('.bf-held'); k.bfItem = i; k.addEventListener('click', function (e) { if (!e.target.closest('button')) { feGeh(link(i)); } });
    return h;
  }
  function mUmschalter() {
    var A = api(), c = el('<nav class="bf-chips"></nav>');
    A.getUserViews({}, A.getCurrentUserId()).then(function (r) {
      var v = {}; (r.Items || []).forEach(function (x) { if (!v[x.CollectionType]) { v[x.CollectionType] = x; } });
      var l = []; if (v.tvshows) { l.push(['Serien', '#/tv?topParentId=' + v.tvshows.Id + '&collectionType=tvshows']); } if (v.movies) { l.push(['Filme', '#/movies?topParentId=' + v.movies.Id + '&collectionType=movies']); }
      if (v.livetv) { l.push(['Live TV', '#/livetv?collectionType=livetv']); } l.push(['Neu und beliebt', '#/search?bf=neu']);
      c.innerHTML = l.map(function (x) { return '<a href="' + esc(x[1]) + '">' + x[0] + '</a>'; }).join('') + '<button type="button">Kategorien' + icon('arrow_drop_down') + '</button>';
      c.querySelector('button').onclick = mKategorien;
    });
    return c;
  }
  function mKategorien() {
    var w = el('<div id="bf-kat"><div class="li"></div><button class="zu" aria-label="Schließen">' + icon('close') + '</button></div>'), li = w.firstChild;
    function weg() { if (w.parentNode) { w.parentNode.removeChild(w); } }
    li.innerHTML = '<b>Startseite</b>' + GENRES.map(function (g, n) { return '<a href="#/search?bf=genre&g=' + n + '">' + g[0] + '</a>'; }).join('');
    w.addEventListener('click', weg); document.body.appendChild(w); setTimeout(function () { w.classList.add('an'); }, 20);
  }
  /* Kopfkarte + Umschalter stehen fest in der Seite vor den Reihen (nichts kann sich mehr ueberlappen) */
  function mStart() {
    var c = null; Array.prototype.forEach.call(document.querySelectorAll('.homeSectionsContainer'), function (x) { if (x.offsetParent) { c = x; } });
    var sk = document.getElementById('bf-msk');
    if (!c) { if (!sk) { document.body.appendChild(el('<div id="bf-msk"><i class="c"></i><i class="c"></i><i class="c"></i><b></b><u></u><i class="p"></i><i class="p"></i><i class="p"></i></div>')); } if (typeof bnLaden === 'function') { bnLaden(); } else { mHeldHole(); } return; }
    if (sk && c.querySelector('.bf-mheld')) { sk.parentNode.removeChild(sk); }
    if (c.querySelector('.bf-mkarte')) { return; }
    var k = el('<div class="bf-mkarte bf-eigen"></div>'); k.appendChild(mUmschalter()); k.appendChild(el('<div class="pl"></div>')); c.insertBefore(k, c.firstChild);
    if (typeof bnHandy === 'function') { bnHandy(k); return; }
    mHeldHole().then(function (i) { var p = k.querySelector('.pl'); if (p) { k.replaceChild(mheld(i), p); } ton(quer(i, 200)); }, function () { var p = k.querySelector('.pl'); if (p) { k.removeChild(p); } var s = document.getElementById('bf-msk'); if (s) { s.parentNode.removeChild(s); } });
  }
  function mZahl() { /* Punkt an der Glocke: neuer Titel seit dem letzten Ansehen */
    hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 1 }).then(function (l) { var t = ''; try { t = localStorage.getItem('bfNeuGesehen') || ''; } catch (e) {} if (l[0] && l[0].DateCreated > t && mKopf) { mKopf.querySelector('.gl').classList.add('neu'); } });
  }
  function mPunkt(sym, text, ziel, k) { return '<a href="' + ziel + '" data-k="' + k + '">' + sym + '<span>' + text + '</span></a>'; }
  function mRahmen() {
    var A = api();
    mKopf = el('<header id="bf-mk"><img alt="" src="' + esc(bZeichen()) + '"><h1></h1><button class="ca" aria-label="Auf Gerät übertragen">' + icon('cast') + '</button><button class="zf" aria-label="Überrasch mich">' + icon('shuffle') + '</button><a class="gl" href="#/search?bf=neu" aria-label="Benachrichtigungen">' + icon('notifications_none') + '</a></header>');
    mKopf.querySelector('.ca').onclick = function () { geOeffne(null); };
    mKopf.querySelector('.zf').onclick = function () { hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Limit: 1, Filters: 'IsUnplayed' }).then(function (l) { if (l[0]) { feGeh(link(l[0])); } }); };
    mLeiste = el('<nav id="bf-nav">' + mPunkt(icon('home'), 'Startseite', '#/home', 'start') + mPunkt(icon('search'), 'Suche', '#/search', 'suche') + mPunkt('<i class="av"></i>', 'Mein Blokiflix', '#/search?bf=mein', 'mein') + '</nav>');
    document.body.appendChild(mKopf); document.body.appendChild(mLeiste);
    mLeiste.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a && a.classList.contains('an')) { window.scrollTo({ top: 0, behavior: 'smooth' }); var s = document.getElementById('bf-ms'); if (s) { s.scrollTo({ top: 0, behavior: 'smooth' }); } } });
    A.getCurrentUser().then(function (u) { mUser = u; mLeiste.querySelector('.av').outerHTML = mBild(u, 60); });
    mZahl();
  }
  function mBild(u, w) { return u.PrimaryImageTag ? '<i class="av" style="' + css(api().getUserImageUrl(u.Id, { type: 'Primary', tag: u.PrimaryImageTag, width: w })) + '"></i>' : '<i class="av">' + esc((u.Name || '?').charAt(0).toUpperCase()) + '</i>'; }
  function mobil() {
    var A = api(), h = adr(), m = mob() && A && !/^#\/(login|selectserver|addserver|forgotpassword|wizard|video|dashboard|queue)/.test(h) && !H.classList.contains('transparentDocument');
    if (m && !mLeiste) { if (!document.body) { return; } mRahmen(); }
    var det = /^#\/details\?/.test(h), start = H.classList.contains('bf-start'), eig = (/^#\/search\?(?:.*&)?bf=(\w+)/.exec(h) || [])[1] || '', film = /^#\/movies\?(?!.*tab=[1-9])/.test(h), ser = /^#\/tv\?(?!.*tab=[1-9])/.test(h), su = /^#\/search/.test(h);
    H.classList.toggle('bf-m', !!m); H.classList.toggle('bf-mnav', !!(m && !det)); H.classList.toggle('bf-mkopf', !!(m && !det && (start || su || film || ser)));
    H.classList.toggle('bf-ms', !!(m && eig)); H.classList.toggle('bf-clips', !!(m && eig === 'clips')); if (!m) { mSeiteWeg(); return; }
    var titel = eig === 'person' || eig === 'verlauf' ? '' : eig === 'neu' ? 'Neu und beliebt' : eig === 'mein' ? 'Mein Blokiflix' : eig === 'genre' ? (GENRES[+(/[?&]g=(\d+)/.exec(h) || [])[1]] || ['Kategorie'])[0] : su ? 'Suche' : film ? 'Filme' : ser ? 'Serien' : 'Startseite', t = mKopf.querySelector('h1');
    if (t.textContent !== titel) { t.textContent = titel; }
    var an = start ? 'start' : eig === 'clips' ? 'clips' : eig === 'mein' ? 'mein' : su && !eig ? 'suche' : '';
    Array.prototype.forEach.call(mLeiste.children, function (a) { a.classList.toggle('an', a.getAttribute('data-k') === an); });
    if (start) { mStart(); } else { var sk = document.getElementById('bf-msk'); if (sk) { sk.parentNode.removeChild(sk); } }
    if (eig) { if (mSeite !== h) { mSeiteWeg(); mSeite = h; mSeiteAuf(eig, h); } } else { mSeiteWeg(); }
  }
  var mAlt = {};
  function mSeiteWeg() { var s = document.getElementById('bf-ms'); if (s) { mAlt = { h: mSeite, el: s, y: s.scrollTop, t: Date.now() }; s.parentNode.removeChild(s); } mSeite = ''; }
  function mSeiteAuf(art, h) {
    var A = api(), uid = A.getCurrentUserId(), s;
    if (mAlt.h === h && mAlt.el && Date.now() - mAlt.t < 6e5) { s = mAlt.el; document.body.appendChild(s); s.scrollTop = mAlt.y; return; }
    s = el('<div id="bf-ms" class="s-' + art + '"></div>'); document.body.appendChild(s);
    function platz(titel, hol, k) { var a = abschnitt(titel, null, 'leer'); s.appendChild(a); hol().then(function (l) { if (!l.length) { s.removeChild(a); return; } a.appendChild(reihe(l)); a.classList.remove('leer'); }, function () { if (a.parentNode) { s.removeChild(a); } }); }
    if (art === 'neu') {
      try { localStorage.setItem('bfNeuGesehen', new Date().toISOString()); } catch (e) {} mKopf.querySelector('.gl').classList.remove('neu');
      var ort = el('<div></div>'); s.appendChild(ort);
      top10Lauf.then(function () { return Promise.all(top10Reihen(['Movie', 'Series'])); }).then(function (l) { l.forEach(function (x) { if (x) { ort.appendChild(x); } }); });
      platz('Neue Filme', function () { return hole({ IncludeItemTypes: 'Movie', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 24 }); });
      platz('Neue Folgen', function () { return hole({ IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending', Limit: 24 }); });
      platz('Neu im Kino und Stream', function () { return hole({ IncludeItemTypes: 'Movie', SortBy: 'PremiereDate', SortOrder: 'Descending', Limit: 24, MaxPremiereDate: new Date().toISOString() }); });
    } else if (art === 'genre') {
      var g = GENRES[+(/[?&]g=(\d+)/.exec(h) || [])[1]] || GENRES[0], z = el('<div class="mgitter"></div>'); s.appendChild(z); gitter(z, null, 'Movie,Series', g);
    } else if (art === 'verlauf') { veSeite(s); } else if (art === 'person') { ppSeite(s, h); } else if (art === 'mein') { mMein(s, A, uid, platz); }
  }
  function mMein(s, A, uid, platz) {
    A.getCurrentUser().then(function (u) {
      s.insertBefore(el('<div class="prof">' + mBild(u, 160) + '<b>' + esc(u.Name) + '</b></div>'), s.firstChild);
    });
    platz('Weiterschauen', function () { return hole({ IncludeItemTypes: 'Movie,Episode', Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 20 }); });
    platz('Meine Liste', function () { return hole({ IncludeItemTypes: 'Movie,Series', Filters: 'IsFavorite', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 60 }); });
    var l = el('<div class="wege"></div>'); s.appendChild(l); s.appendChild(bfVon());
    function weg(sym, t, ziel) { var a = el('<a href="' + (typeof ziel === 'string' ? esc(ziel) : 'javascript:void 0') + '">' + icon(sym) + '<span>' + esc(t) + '</span>' + icon('chevron_right') + '</a>'); if (typeof ziel === 'function') { a.onclick = function (e) { e.preventDefault(); ziel(); }; } l.appendChild(a); }
    weg('check', 'Meine Liste', '#/home?tab=1');
    Promise.all([A.getUserViews({}, uid).then(null, function () { return {}; }), A.getCurrentUser()]).then(function (r) {
      (r[0].Items || []).forEach(function (v) {
        var id = encodeURIComponent(v.Id); if (/recordings|aufnahmen/i.test(v.Name)) { return; }
        if (v.CollectionType === 'livetv') { weg('live_tv', 'Live TV', '#/livetv?collectionType=livetv'); } else if (v.CollectionType === 'boxsets') { weg('video_library', v.Name, '#/boxsets?topParentId=' + id + '&collectionType=boxsets'); }
        else if (v.CollectionType !== 'movies' && v.CollectionType !== 'tvshows') { weg('folder', v.Name, '#/list?parentId=' + id + '&serverId=' + encodeURIComponent(v.ServerId || A.serverId())); }
      });
      exId = uid; exNutzer = r[1]; extras().forEach(function (x) { weg(x[2], x[1], x[3].charAt(0) === '#' ? x[3] : function () { window.open(x[3], '_blank', 'noopener'); }); });
      if (typeof apWege === 'function') { apWege(weg); }
      if ((r[1].Policy || {}).SyncPlayAccess !== 'None') { weg('groups', 'Zusammen schauen', function () { gpOeffne(null); }); } weg('settings', 'Einstellungen', '#/mypreferencesmenu');
      if ((r[1].Policy || {}).IsAdministrator) { weg('dashboard', 'Verwaltung', '#/dashboard'); }
      weg('logout', 'Abmelden', function () { if (window.Dashboard && window.Dashboard.logout) { window.Dashboard.logout(); } else { var b = document.querySelector('button[aria-controls="app-user-menu"]'); if (b) { b.click(); } } });
    });
  }
