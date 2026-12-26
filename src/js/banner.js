  /* ═══ Eigenes Banner auf der Startseite (ersetzt das Plugin „Media Bar“): 8 Titel, blaettert von selbst um.
     PC: grosse Karte als erstes Kind der Startseite (scrollt mit). Handy: dieselbe Liste in der Plakatkarte aus mobil.js.
     Der Balken im aktiven Punkt IST die Uhr (CSS-Animation, weiter bei animationend) – angehalten steht er einfach still. ═══ */
  var BN_ZAHL = 8, BN_NEU_TAGE = 42, bnP = null, bnZeit = 0, bnWer = '', bnWeg = false, bnPc = null, bnHy = null, bnLeer = false;
  var BN_MAUS = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);

  /* ── Plugin stilllegen: keine Abfragen, keine Bilder, keine Uhr (Weg wie ttBannerAus() in tv-seiten.js) ── */
  function bnPluginAus() {
    var mb = window.slideshowPure; if (!mb || tv()) { return; }
    try {
      var m = mb.SlideshowManager, u = mb.ApiUtils, c = document.getElementById('slides-container'), leer = function () { return Promise.resolve([]); };
      if (!m.bfBn) {
        m.bfBn = true; m.loadSlideshowData = leer; mb.CONFIG.enableTrailers = false;
        /* laeuft das Laden schon: seine zwei Quellen liefern nichts mehr */
        if (u) { u.fetchListEntries = function () { return Promise.resolve({ ids: [], filters: [] }); }; u.fetchItemsFromServer = leer; u.fetchListedItems = leer; }
      }
      if (c && c.querySelector('.slide')) { mb.reset(); } /* war schon fertig: abraeumen, Uhr anhalten */
      mb.STATE.slideshow.hasInitialized = true; /* slidesInit() kehrt damit sofort um */
    } catch (e) {}
  }

  /* ── Auswahl: neu hinzugefuegt (gute Wertung) zuerst, dann Top 10; je Tag feste Reihenfolge; Rechte des Kontos gelten in jeder Abfrage ── */
  function bnZahl(t) { var h = 2166136261, i; for (i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24); } return h >>> 0; }
  function bnGut(i) {
    var u = i.UserData || {};
    return (i.Type === 'Movie' || i.Type === 'Series') && i.BackdropImageTags && i.BackdropImageTags.length && i.ImageTags && i.ImageTags.Logo &&
      !u.Played && !u.PlaybackPositionTicks && !(i.Type === 'Series' && u.PlayedPercentage > 0);
  }
  function bnWahl(neue, tops, rest, tag) {
    var aus = [], da = {}, nr = {}, grenze = Date.now() - BN_NEU_TAGE * 864e5;
    function misch(l) { return l.map(function (i) { return [bnZahl(tag + i.Id), i]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); }
    function nimm(i, art, bis) {
      var k = (i.Name || '').toLowerCase() + '|' + (i.ProductionYear || ''); if (aus.length >= bis || !bnGut(i) || da[i.Id] || da[k]) { return; }
      da[i.Id] = da[k] = 1; aus.push({ i: i, art: nr[i.Id] ? 'top' : art, nr: nr[i.Id] || 0 });
    }
    ['Movie', 'Series'].forEach(function (t) { ((top10 || {})[t] || []).forEach(function (id, n) { nr[id] = n + 1; }); });
    var frisch = misch(neue.filter(function (i) { return new Date(i.DateCreated).getTime() > grenze && (i.CommunityRating || 0) >= 6; }));
    var beliebt = tops.slice().sort(function (a, b) { return (nr[a.Id] || 99) - (nr[b.Id] || 99) || (a.Type === 'Movie' ? -1 : 1); });
    frisch.forEach(function (i) { nimm(i, 'neu', BN_ZAHL / 2); });
    beliebt.forEach(function (i) { nimm(i, 'top', BN_ZAHL); });
    frisch.forEach(function (i) { nimm(i, 'neu', BN_ZAHL); });
    misch(rest.filter(function (i) { return (i.CommunityRating || 0) >= 6.5; })).concat(rest).forEach(function (i) { nimm(i, '', BN_ZAHL); });
    return aus;
  }
  function bnLaden() {
    var A = api(), d = new Date(), tag, wer; if (!A) { return Promise.resolve([]); }
    tag = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); wer = A.getCurrentUserId() + tag;
    /* neu laden nur nach 30 Minuten UND wenn man zwischendurch woanders war - nie unter den Augen */
    if (bnP && bnWer === wer && !(bnWeg && Date.now() - bnZeit > 18e5)) { bnWeg = false; return bnP; }
    bnWer = wer; bnZeit = Date.now(); bnWeg = false;
    var F = FELDER + ',Overview';
    function q(o) { o.Fields = F; o.ImageTypeLimit = 1; return hole(o).then(null, function () { return null; }); }
    bnP = top10Lauf.then(function () {
      var ids = ((top10 || {}).Movie || []).concat((top10 || {}).Series || []);
      return Promise.all([
        q({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 40, Filters: 'IsUnplayed', ImageTypes: 'Backdrop,Logo' }),
        ids.length ? q({ Ids: ids.join(',') }) : Promise.resolve([])
      ]);
    }).then(function (r) {
      if (!r[0] && !r[1]) { throw 0; }
      var l = bnWahl(r[0] || [], r[1] || [], [], tag); if (l.length >= BN_ZAHL) { return l; }
      return q({ IncludeItemTypes: 'Movie,Series', SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 60, Filters: 'IsUnplayed', ImageTypes: 'Backdrop,Logo' }).then(function (rest) { return bnWahl(r[0] || [], r[1] || [], rest || [], tag); });
    });
    bnP.then(null, function () { bnP = null; bnZeit = 0; });
    return bnP;
  }

  /* ── Karussell (PC und Handy) ── */
  function bnFsk(t) { var m = /^(?:FSK|DE)?[-: ]?(0|6|12|16|18)\+?$/i.exec(t || ''); return m ? 'FSK ' + m[1] : t || ''; }
  function bnSchild(x) { return x.art === 'top' ? 'Nr. ' + x.nr + ' der Top 10' : x.art === 'neu' ? 'Neu auf Blokiflix' : ''; }
  function bnDaten(i) {
    var u = i.UserData || {};
    return ' data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '');
  }
  function bnFolie(x) {
    var i = x.i, lg = logo(i), f = bnFsk(i.OfficialRating), s = bnSchild(x), z = [], d;
    if (i.ProductionYear) { z.push('<span>' + i.ProductionYear + '</span>'); }
    if (f) { z.push('<span class="bn-k">' + esc(f) + '</span>'); }
    if (i.Type === 'Series' && i.ChildCount) { z.push('<span>' + i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln') + '</span>'); }
    if (i.Type !== 'Series' && i.RunTimeTicks) { z.push('<span>' + dauer(i.RunTimeTicks) + '</span>'); }
    if ((i.Genres || []).length) { z.push('<span class="bn-g">' + i.Genres.slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</span>'); }
    d = el('<div class="bn-s"' + bnDaten(i) + '><img class="bn-bg" alt="" draggable="false" src="' + esc(quer(i, 1920)) + '"><div class="bn-in">' +
      (s ? '<span class="bn-schild">' + s + '</span>' : '') +
      (lg ? '<img class="bn-lg" alt="' + esc(i.Name) + '" src="' + esc(lg) + '">' : '<h2>' + esc(i.Name) + '</h2>') +
      '<div class="bn-info">' + z.join('') + '</div><p>' + esc(i.Overview || '') + '</p><div class="bn-kn"><button type="button" class="itemAction weiss" data-action="' + ((i.UserData || {}).PlaybackPositionTicks ? 'resume' : 'play') + '">' + icon('play_arrow') + 'Abspielen</button><a class="grau" href="' + esc(link(i)) + '">' + icon('info_outline') + 'Weitere Infos</a></div></div>' +
      (f ? '<span class="bn-fsk">' + esc(f) + '</span>' : '') + '</div>');
    var bild1 = d.querySelector('.bn-lg');
    if (bild1) { bild1.onerror = function () { var h = el('<h2>' + esc(i.Name) + '</h2>'); bild1.parentNode.replaceChild(h, bild1); }; }
    d.addEventListener('click', function (e) { if (!e.target.closest('button, a')) { feGeh(link(i)); } });
    return d;
  }
  /* Serien: „Abspielen“ meint die naechste Folge – erst nachschlagen, wenn der Titel dran ist */
  function bnFolge(d, i) {
    var A = api(), b = d.querySelector('.itemAction'); if (!A || !b || i.Type !== 'Series' || d.bfFolge) { return; } d.bfFolge = true;
    naechsteFolge(A, A.getCurrentUserId(), i, i).then(function (f) {
      if (!f) { return; } var v = el('<button ' + abspielAttr(f) + '></button>').attributes, n;
      for (n = 0; n < v.length; n++) { b.setAttribute(v[n].name, v[n].value); }
    }, function () { d.bfFolge = false; });
  }
  function bnBau(s, n) {
    if (s.folien[n]) { return s.folien[n]; }
    var x = s.l[n], d;
    if (s.handy) {
      d = mheld(x.i); d.classList.add('bn-s'); var t = bnSchild(x);
      if (t) { d.querySelector('.in').insertBefore(el('<span class="bn-schild">' + t + '</span>'), d.querySelector('.in').firstChild); }
    } else { d = bnFolie(x); }
    d.setAttribute('aria-hidden', 'true'); s.folien[n] = d; s.bahn.appendChild(d); return d;
  }
  function bnZeige(s, n, richtung) {
    var z = s.l.length, alt = s.folien[s.n], neuF, p;
    n = (n % z + z) % z; neuF = bnBau(s, n);
    if (alt && alt !== neuF) {
      alt.classList.remove('an'); alt.setAttribute('aria-hidden', 'true');
      if (s.handy) { neuF.style.transition = 'none'; neuF.style.transform = 'translateX(' + (richtung < 0 ? -104 : 104) + '%)'; void neuF.offsetWidth; neuF.style.transition = ''; alt.style.transform = 'translateX(' + (richtung < 0 ? 104 : -104) + '%)'; } else { void neuF.offsetWidth; }
    }
    if (s.handy) { neuF.style.transform = ''; }
    s.n = n; neuF.classList.add('an'); neuF.removeAttribute('aria-hidden'); bnFolge(neuF, s.l[n].i);
    p = s.punkte.children; Array.prototype.forEach.call(p, function (b, k) { b.classList.remove('an'); b.removeAttribute('aria-current'); if (k === n) { void b.offsetWidth; b.classList.add('an'); b.setAttribute('aria-current', 'true'); } });
    clearTimeout(s.vorUhr); s.vorUhr = setTimeout(function () { if (z > 1) { bnBau(s, (s.n + 1) % z); } }, 1800); /* naechstes Bild vorladen */
    bnFarbe(s); bnPruef(s);
  }
  function bnFarbe(s) { if (s && H.classList.contains('bf-start') && s.wurzel.offsetParent && s.l[s.n]) { ton(quer(s.l[s.n].i, 200)); } }
  function bnOffen() {
    if (H.classList.contains('bf-ov')) { return true; }
    return Array.prototype.some.call(document.querySelectorAll('#bf-g, #bf-f, #bf-sus, #bf-mf, #bf-npw, #bf-gw, #bf-kat, #bf-na, .dialogContainer .dialog, [aria-modal="true"], .MuiModal-root, .bf-ov'), function (x) { return x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden'; });
  }
  function bnVideo() { return H.classList.contains('transparentDocument') || Array.prototype.some.call(document.querySelectorAll('video'), function (v) { return !v.paused && !v.ended && !(v.parentNode && /(^| )bf-cl( |$)/.test(v.parentNode.className)); }); }
  function bnPruef(s) {
    if (!s || !s.wurzel.isConnected) { return; }
    var h = !!(document.hidden || !s.sicht || s.finger || s.tast || (BN_MAUS && !s.handy && s.wurzel.matches(':hover')) || !H.classList.contains('bf-start') || bnOffen() || bnVideo());
    if (h !== s.steht) { s.steht = h; s.wurzel.classList.toggle('bn-halt', h); }
  }
  function bnKarussell(l, handy) {
    var w = el('<div class="' + (handy ? 'bnm' : 'bn') + '" tabindex="0" role="region" aria-label="Ausgewählte Titel"><div is="emby-itemscontainer" class="itemsContainer bn-bahn"></div>' +
      (handy || l.length < 2 ? '' : '<button type="button" class="bn-pf l" aria-label="Voriger Titel">' + icon('chevron_left') + '</button><button type="button" class="bn-pf r" aria-label="Nächster Titel">' + icon('chevron_right') + '</button>') +
      '<div class="bn-punkte">' + (l.length < 2 ? '' : l.map(function (x, n) { return '<button type="button" aria-label="Titel ' + (n + 1) + ' von ' + l.length + '"><i></i></button>'; }).join('')) + '</div></div>');
    var s = { wurzel: w, l: l, handy: handy, n: 0, folien: [], bahn: w.querySelector('.bn-bahn'), punkte: w.querySelector('.bn-punkte'), sicht: false, finger: false, tast: false, steht: false, vorUhr: 0 };
    function geh(d) { if (l.length < 2) { return; } var fokus = s.folien[s.n] && s.folien[s.n].contains(document.activeElement); bnZeige(s, s.n + d, d); if (fokus) { w.focus({ preventScroll: true }); } }
    s.punkte.addEventListener('click', function (e) { var b = e.target.closest('button'), n; if (!b) { return; } n = Array.prototype.indexOf.call(s.punkte.children, b); if (n !== s.n) { bnZeige(s, n, n > s.n ? 1 : -1); } });
    s.punkte.addEventListener('animationend', function (e) { if (e.target.parentNode.classList.contains('an')) { bnPruef(s); if (!s.steht) { geh(1); } } });
    Array.prototype.forEach.call(w.querySelectorAll('.bn-pf'), function (b) { b.onclick = function () { geh(b.classList.contains('l') ? -1 : 1); }; });
    w.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); s.tast = true; geh(e.key === 'ArrowRight' ? 1 : -1); bnPruef(s); } });
    ['mouseenter', 'mouseleave'].forEach(function (n) { w.addEventListener(n, function () { bnPruef(s); }); });
    /* Tastaturfokus haelt an; ein Mausklick (kein :focus-visible) nicht dauerhaft */
    w.addEventListener('focusin', function (e) { try { s.tast = e.target.matches(':focus-visible'); } catch (x) { s.tast = false; } bnPruef(s); });
    w.addEventListener('focusout', function (e) { if (!w.contains(e.relatedTarget)) { s.tast = false; bnPruef(s); } });
    var x0 = 0, y0 = 0, dx = 0, quer1 = false, gewischt = 0;
    w.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) { return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; quer1 = false; s.finger = true; bnPruef(s); }, { passive: true });
    w.addEventListener('touchmove', function (e) {
      if (!s.finger) { return; } var a = e.touches[0].clientX - x0, b = e.touches[0].clientY - y0; if (!quer1 && Math.abs(a) > 10 && Math.abs(a) > Math.abs(b) * 1.4) { quer1 = l.length > 1; }
      if (quer1) { dx = a; if (handy && s.folien[s.n]) { s.folien[s.n].style.transition = 'none'; s.folien[s.n].style.transform = 'translateX(' + a + 'px)'; } }
    }, { passive: true });
    function los() {
      if (!s.finger) { return; } s.finger = false; var f = s.folien[s.n]; if (handy && f) { f.style.transition = ''; }
      if (quer1) { gewischt = Date.now(); }
      if (quer1 && Math.abs(dx) > 45) { geh(dx < 0 ? 1 : -1); } else if (handy && f) { f.style.transform = ''; }
      bnPruef(s);
    }
    w.addEventListener('touchend', los); w.addEventListener('touchcancel', los);
    w.addEventListener('click', function (e) { if (Date.now() - gewischt < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
    if (window.IntersectionObserver) { new IntersectionObserver(function (e) { var x = e[e.length - 1]; s.sicht = x.isIntersecting && x.intersectionRatio >= .35; bnPruef(s); }, { threshold: [0, .35, .7] }).observe(w); } else { s.sicht = true; }
    bnZeige(s, 0, 1);
    return s;
  }
  document.addEventListener('visibilitychange', function () { bnPruef(bnPc); bnPruef(bnHy); });

  /* ── PC: Karte als erstes Kind der Startseite ── */
  function bnSeite() {
    var c = null; Array.prototype.forEach.call(document.querySelectorAll('.homeSectionsContainer'), function (x) { if (x.offsetParent) { c = x; } });
    if (!c) { bnLaden(); return; }
    var box = bnSeite.box || (bnSeite.box = el('<div id="bf-bn" class="laedt"></div>'));
    if (box.parentNode !== c) { c.insertBefore(box, c.firstChild); }
    c.classList.add('bn-da'); c.classList.toggle('bn-leer', bnLeer);
    bnLaden().then(function (l) {
      if (box.bfL === l) { return; } box.bfL = l; bnLeer = !l.length;
      var ids = l.map(function (x) { return x.i.Id; }).join(); if (bnPc && box.bfIds === ids) { return; } box.bfIds = ids;
      if (bnPc) { clearTimeout(bnPc.vorUhr); box.removeChild(bnPc.wurzel); bnPc = null; }
      box.classList.remove('laedt'); if (l.length) { bnPc = bnKarussell(l, false); box.appendChild(bnPc.wurzel); bnFarbe(bnPc); }
      if (box.parentNode) { box.parentNode.classList.toggle('bn-leer', bnLeer); }
    }, function () {});
  }
  /* ── Handy: ersetzt den Platzhalter .pl der Kopfkarte aus mobil.js ── */
  function bnHandy(k) {
    bnLaden().then(function (l) {
      var p = k.querySelector('.pl'), sk = document.getElementById('bf-msk');
      if (!l.length) { if (p) { k.removeChild(p); } if (sk) { sk.parentNode.removeChild(sk); } return; }
      var ids = l.map(function (x) { return x.i.Id; }).join(), alt = k.querySelector('.bnm');
      if (!bnHy || bnHy.ids !== ids) { if (bnHy) { clearTimeout(bnHy.vorUhr); } bnHy = bnKarussell(l, true); bnHy.ids = ids; }
      if (p || (alt && alt !== bnHy.wurzel)) { k.replaceChild(bnHy.wurzel, p || alt); }
      bnFarbe(bnHy);
    }, function () { var p = k.querySelector('.pl'), sk = document.getElementById('bf-msk'); if (p) { k.removeChild(p); } if (sk) { sk.parentNode.removeChild(sk); } });
  }
  function bnTakt() {
    bnPluginAus(); if (!api()) { return; }
    if (!H.classList.contains('bf-start')) { bnWeg = true; bnPruef(bnPc); bnPruef(bnHy); return; }
    if (mob()) {
      var k = document.querySelector('.homePage:not(.hide) .bf-mkarte') || document.querySelector('.bf-mkarte'); if (k && bnWeg) { bnHandy(k); }
      bnFarbe(bnHy); bnPruef(bnHy);
    } else { bnSeite(); bnFarbe(bnPc); bnPruef(bnPc); }
  }
  bnPluginAus();
