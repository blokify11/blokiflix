  /* ═══ Film-Ende ═══
     Nach einem Film bzw. nach der letzten Folge einer Serie: beim Abspann ein Knopfpaar („Abspann ansehen“ / „Vorschläge ansehen“, füllt sich in 10 s),
     danach eine Seite (#bf-fz) mit bis zu 4 Vorschlägen, die nacheinander groß gezeigt werden. Ein ganzer Film startet nie von selbst.
     fzW = laufende Wiedergabe, fzK = Knopfpaar, fzS = offene Seite. fzOffen() ist auch für andere Bausteine gedacht (keine Vorschau unter der Seite). */
  var fzW = null, fzK = null, fzS = null, fzUhr = 0, fzTaste = 0, fzNr = 0;
  var FZ_FUELL = 10000, FZ_BILD = 8000;
  function fzAn() { try { return localStorage.getItem('bf-filmende') !== '0'; } catch (e) { return true; } }
  function fzOffen() { return !!fzS; }
  function fzDa(e) { return !!e && document.documentElement.contains(e); }
  function fzVideo() { return /^#\/video/.test(location.hash) ? document.querySelector('video.htmlvideoplayer') : null; }
  function fzGruppe() { try { return !!slGruppe(); } catch (e) { return false; } }
  function fzLaeuft() { /* { m, p, i } des Films bzw. der Folge auf diesem Gerät, sonst null */
    var m = tlMgr(), p = tlSpieler(), i = null; if (!m || !p || p.isLocalPlayer === false) { return null; }
    try { i = m.currentItem(p); } catch (e) {}
    return i && (i.Type === 'Movie' || i.Type === 'Episode') && !vsIst(i) ? { m: m, p: p, i: i } : null;
  }
  function fzFolgtNoch(m) {
    try { var q = m._playQueueManager, n = q.getCurrentPlaylistIndex(), l = q.getPlaylist(); return n >= 0 && n < l.length - 1; } catch (e) { return false; }
  }
  function fzDarf() { /* Umstände, unter denen am Ende nichts von uns kommt */
    var m = tlMgr();
    if (!fzAn() || (sl && sl.art === 'ende') || tl || (m && fzFolgtNoch(m))) { return false; }
    var d = document.querySelector('#videoOsdPage:not(.hide) .upNextContainer.upNextDialog:not(.hide):not(.upNextDialog-hidden)'); /* Jellyfins „Nächste Folge“ (alte, ausgeblendete Seiten zählen nicht) */
    return !d;
  }
  function fzStreng(e) { return String(e).replace(/-/g, ''); }
  /* Gehört die Wiedergabe zu denen mit Vorschlägen (Film / letzte Folge), und wo beginnt der Abspann? */
  function fzPruefe(x) {
    var A = api(), uid = x.uid;
    A.getItem(uid, x.id).then(function (i) {
      x.item = i;
      if (i.Type === 'Movie') { return true; }
      var s = i.ParentIndexNumber, e = i.IndexNumberEnd || i.IndexNumber;
      if (i.Type !== 'Episode' || !i.SeriesId || !(s > 0) || e == null) { return false; }
      return A.getEpisodes(i.SeriesId, { userId: uid }).then(function (r) {
        return !(r.Items || []).some(function (f) { return f.Id !== i.Id && f.LocationType !== 'Virtual' && f.ParentIndexNumber > 0 && f.IndexNumber != null && (f.ParentIndexNumber > s || (f.ParentIndexNumber === s && f.IndexNumber > e)); });
      });
    }).then(function (ja) {
      x.ok = ja; if (!ja) { return; }
      return A.getJSON(A.getUrl('MediaSegments/' + x.id, { includeSegmentTypes: 'Outro' })).then(function (r) {
        var d = (x.item.RunTimeTicks || 0) / 1e7;
        (r.Items || []).forEach(function (g) { var t = g.StartTicks / 1e7; if (g.Type === 'Outro' && d && t >= d * .85 && t < d - 4 && t > (x.outro || 0)) { x.outro = t; } });
      });
    }).then(null, function () {});
  }

  /* ── Takt ── */
  function fzTakt() {
    var A = api(), v, l, x, m, t, d;
    fzSchalter();
    if (fzS) { if (!A || A.getCurrentUserId() !== fzS.uid || (fzS.bereit && vid())) { fzWeg(); } return; }
    v = fzVideo(); if (!v || !A) { fzKnopfWeg(); if (fzW && !/^#\/video/.test(location.hash) && !document.querySelector('video.htmlvideoplayer')) { fzW = null; } return; }
    if (!fzAn()) { fzKnopfWeg(); return; }
    l = fzLaeuft(); if (!l) { return; } /* Vorspann-Video, Trailer, Live TV */
    if (!fzW || fzW.id !== l.i.Id) { fzKnopfWeg(); fzW = { id: l.i.Id, uid: A.getCurrentUserId(), outro: 0 }; fzPruefe(fzW); return; }
    x = fzW; if (!x.ok || x.fertig || !x.item || v.readyState < 1) { return; }
    try { t = l.m.getCurrentTicks(l.p) / 1e7; } catch (e) { return; }
    d = (x.item.RunTimeTicks || 0) / 1e7; if (!d) { return; }
    if (t > d - 240 && fzDarf()) { fzLaden(x); }
    if (fzK) { if (t < x.outro - 2 || !fzDarf() || fzGruppe()) { fzKnopfWeg(); } return; }
    if (x.outro && !x.weg && t >= x.outro && t < d - 1.5 && !v.paused && !fzGruppe() && fzDarf() && !H.classList.contains('bf-vorspann')) { fzKnopf(x, d - t); }
  }

  /* ── Knopfpaar beim Abspann (Aussehen wie „Nächste Folge“) ── */
  function fzKnopf(x, rest) {
    var w = el('<div id="bf-fzk"><button type="button" class="fz-ab"><span class="tx">Abspann ansehen</span></button><button type="button" class="fz-go"><span class="fu"><i></i></span><span class="tx">' + icon('play_arrow') + '<span>Vorschläge ansehen</span></span></button></div>');
    var k = fzK = { w: w, x: x, i: w.querySelector('.fu i'), ms: Math.max(3000, Math.min(FZ_FUELL, (rest - 1) * 1000)), da: 0, t: Date.now(), wahl: 1 };
    w.querySelector('.fz-ab').onclick = function () { x.weg = true; fzKnopfWeg(); };
    w.querySelector('.fz-go').onclick = function () { fzLos(x, 'knopf'); };
    ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick'].forEach(function (n) { w.addEventListener(n, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(w); H.classList.add('bf-fzk'); fzKnopfMal();
    fzUhr = setInterval(function () {
      var v = fzVideo(), jetzt = Date.now(), dt = jetzt - k.t; k.t = jetzt; if (fzK !== k) { return; } if (!v) { fzKnopfWeg(); return; }
      w.classList.toggle('hoch', osdDa());
      if (!v.paused && !document.hidden && dt < 1500) { k.da += dt; }
      k.i.style.transform = k.i.style.webkitTransform = 'scaleX(' + Math.min(1, k.da / k.ms) + ')';
      if (k.da >= k.ms) { fzLos(x, 'knopf'); }
    }, 200);
  }
  function fzKnopfMal() { if (!fzK) { return; } var l = fzK.w.children; l[0].classList.toggle('wahl', tv() && fzK.wahl === 0); l[1].classList.toggle('wahl', tv() && fzK.wahl === 1); }
  function fzKnopfWeg() { clearInterval(fzUhr); H.classList.remove('bf-fzk'); if (fzK) { if (fzK.w.parentNode) { fzK.w.parentNode.removeChild(fzK.w); } fzK = null; } }

  /* ── Übergang ── */
  function fzLos(x, grund) {
    var l = fzLaeuft(), A = api(); if (fzS || x.fertig || !A) { return; } x.fertig = true; fzKnopfWeg();
    fzLaden(x); fzAuf(x);
    if (grund === 'ende' || !l || l.i.Id !== x.id) { return; } /* echtes Ende: Jellyfin meldet selbst und geht zurück */
    var R = A.reportPlaybackStopped, eigen = Object.prototype.hasOwnProperty.call(A, 'reportPlaybackStopped'), fertig = false;
    function gesehen() { /* erst nach der Stopp-Meldung, sonst überschreibt die wieder die Stelle */
      if (fertig) { return; } fertig = true; if (eigen) { A.reportPlaybackStopped = R; } else { delete A.reportPlaybackStopped; }
      try { A.markPlayed(x.uid, x.id, new Date()).then(null, function () {}); } catch (e) {}
    }
    A.reportPlaybackStopped = function () { var r = R.apply(A, arguments); r.then(gesehen, gesehen); return r; };
    setTimeout(gesehen, 4000);
    try { var v = fzVideo(); if (v) { v.pause(); } l.m.stop(l.p); } catch (e) { history.back(); }
  }
  window.addEventListener('ended', function (e) {
    var v = e.target, x = fzW, l; if (!x || !x.ok || x.fertig || !v || v.tagName !== 'VIDEO' || !v.classList.contains('htmlvideoplayer') || H.classList.contains('bf-vorspann') || !fzDarf()) { return; }
    l = fzLaeuft(); if (l && l.i.Id === x.id) { fzLos(x, 'ende'); }
  }, true);

  /* ── Auswahl der Vorschläge (alles über den angemeldeten Benutzer, Jugendschutz gilt damit von selbst) ── */
  function fzFrei(t, x) {
    var u = t.UserData || {};
    return !!t && t.Id !== x.id && t.Id !== x.item.SeriesId && (t.Type === 'Movie' || t.Type === 'Series') && t.LocationType !== 'Virtual' && !u.Played && !u.PlaybackPositionTicks && !(t.Type === 'Series' && u.PlayedPercentage > 0);
  }
  function fzLaden(x) {
    if (x.vl) { return x.vl; }
    var A = api(), uid = x.uid, F = 'Overview,Genres,ChildCount,ProviderIds';
    x.vl = Promise.resolve(x.item || A.getItem(uid, x.id)).then(function (it) {
      x.item = it;
      return it.SeriesId ? A.getItem(uid, it.SeriesId) : it;
    }).then(function (r) {
      var i = r, name = i.Name, weil = spW('Weil du „' + name + '“ gesehen hast', 'Perché hai visto “' + name + '”', 'Because you watched “' + name + '”'), reihe = i.Type === 'Movie' ? filmreihe(i) : Promise.resolve(null);
      var aehn = A.getSimilarItems(i.Id, { userId: uid, limit: 30, fields: F }).then(function (a) { return a.Items || []; }, function () { return []; });
      return Promise.all([reihe, aehn]).then(function (q) {
        var teil = null, l = q[1].filter(function (t) { return fzFrei(t, x); });
        if (q[0]) {
          var rest = q[0].titel.filter(function (t) { return t.Type === 'Movie' && fzFrei(t, x); });
          teil = rest.filter(function (t) { return (t.PremiereDate || '') > (i.PremiereDate || ''); })[0] || rest[0] || null;
        }
        var mehr = l.length >= 8 || !(i.Genres || []).length ? Promise.resolve([]) :
          hole({ IncludeItemTypes: i.Type, Genres: i.Genres.join('|'), Filters: 'IsUnplayed', Fields: F, SortBy: 'Random', Limit: 60 }).then(function (g) {
            function w(t) { var n = 0; (t.Genres || []).forEach(function (z) { if (i.Genres.indexOf(z) >= 0) { n++; } }); return n * 2 - (t.Genres || []).length; }
            return g.sort(function (a, b) { return w(b) - w(a); });
          }, function () { return []; });
        return mehr.then(function (g) {
          g.forEach(function (t) { if (fzFrei(t, x) && !l.some(function (z) { return z.Id === t.Id; })) { l.push(t); } });
          if (l.length + (teil ? 1 : 0) >= 4) { return fzWaehle(l, teil, weil); }
          return hole({ IncludeItemTypes: 'Movie,Series', Filters: 'IsUnplayed', Fields: F, SortBy: 'Random', Limit: 24 }).then(function (z) {
            z.forEach(function (t) { if (fzFrei(t, x) && !l.some(function (y) { return y.Id === t.Id; })) { l.push(t); } }); return fzWaehle(l, teil, weil);
          });
        });
      });
    });
    x.vl.then(null, function () { x.vl = null; });
    return x.vl;
  }
  function fzWaehle(l, teil, weil) {
    var aus = teil ? [{ i: teil, warum: 'Als Nächstes in der Reihe' }] : [], genre = {}, kand;
    if (teil) { l = l.filter(function (t) { return t.Id !== teil.Id; }); genre[(teil.Genres || [])[0]] = 1; }
    kand = l.map(function (t, n) { return { t: t, w: n }; });
    while (aus.length < 4 && kand.length) { /* Abwechslung: jedes schon vertretene erste Genre schiebt weiter nach hinten */
      kand.sort(function (a, b) { return (a.w + 9 * (genre[(a.t.Genres || [])[0]] || 0)) - (b.w + 9 * (genre[(b.t.Genres || [])[0]] || 0)); });
      var k = kand.shift(), g = (k.t.Genres || [])[0]; genre[g] = (genre[g] || 0) + 1; aus.push({ i: k.t, warum: weil });
    }
    return aus;
  }

  /* ── Die Seite ── */
  function fzAuf(x) {
    var w, s;
    if (fzS) { return; }
    w = el('<div id="bf-fz" role="dialog" aria-modal="true" aria-label="Vorschläge"><div class="bu"></div><div class="sch"></div><button type="button" class="zu" aria-label="Schließen">' + icon('close') + '</button>' +
      '<div class="in"><div class="wa"></div><div class="lg"></div><div class="me"></div><p></p><div class="kn"><button type="button" class="ab">' + icon('play_arrow') + '<span>Abspielen</span></button><button type="button" class="if">' + icon('info_outline') + '<span>Weitere Infos</span></button><button type="button" class="ml" aria-label="Meine Liste" title="Meine Liste">' + icon('add') + '</button></div></div>' +
      '<button type="button" class="tn" aria-label="Ton">' + icon('volume_off') + '</button><div class="re"></div><div class="lade"></div></div>');
    s = fzS = { w: w, x: x, uid: x.uid, l: [], n: 0, gen: 0, ton: true, weiter: 0, zone: 'reihe', knopf: 0, seit: Date.now(), bereit: false };
    w.querySelector('.zu').onclick = function () { fzZu(); };
    w.querySelector('.ab').onclick = function () { fzSpielen(s.l[s.n] && s.l[s.n].i); };
    w.querySelector('.if').onclick = function () { fzInfo(); };
    w.querySelector('.ml').onclick = function () { fzListe(); };
    w.querySelector('.tn').onclick = function () { s.ton = !s.clip || s.clip.v.muted; if (s.clip) { s.clip.ton(s.ton); } fzTonMal(); };
    ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick', 'wheel', 'touchmove'].forEach(function (n) { w.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    var tx = 0, ty = 0;
    w.addEventListener('touchstart', function (e) { e.stopPropagation(); var t = e.touches[0]; tx = t.clientX; ty = t.clientY; if (e.target.closest && e.target.closest('.re')) { tx = null; } }, { passive: true });
    w.addEventListener('touchend', function (e) {
      e.stopPropagation(); var t = e.changedTouches[0], dx; if (tx === null) { return; } dx = t.clientX - tx;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - ty)) { fzGeh(dx < 0 ? 1 : -1); }
    }, { passive: true });
    document.body.appendChild(w); H.classList.add('bf-fzo');
    x.vl.then(function (l) { s.l = l; }, function () { s.l = []; s.leer = true; });
    /* erst zeigen, wenn die Vorschläge da sind und Jellyfin seinen Player weggeräumt hat (auf Fernsehern gibt es nur einen Video-Decoder) */
    s.warte = setInterval(function () {
      var t = Date.now() - s.seit, weg = !/^#\/video/.test(location.hash) && !vid();
      if (fzS !== s) { clearInterval(s.warte); return; }
      if (!weg && t > 1800 && /^#\/video/.test(location.hash) && !s.zurueck) { s.zurueck = true; history.back(); }
      if (s.leer || (x.vl && s.l.length === 0 && t > 12000)) { fzWeg(); return; }
      if ((weg || t > 7000) && s.l.length) { clearInterval(s.warte); setTimeout(function () { if (fzS === s) { fzStart(s); } }, 300); }
      else if (t > 15000) { fzWeg(); }
    }, 100);
  }
  function fzStart(s) {
    var re = s.w.querySelector('.re');
    s.l.forEach(function (e, n) {
      var i = e.i, u = quer(i, 480), b = el('<button type="button" class="k"><span class="b"><span class="z"><i></i></span></span><span class="t">' + esc(i.Name) + '</span></button>');
      if (u) { b.firstChild.style.backgroundImage = 'url("' + u + '")'; }
      b.onclick = function () { if (s.n === n) { fzSpielen(i); } else { fzZeig(n, true); } };
      re.appendChild(b);
    });
    s.bereit = true; s.w.classList.add('da'); fzVerlauf(s); fzZeig(0, false);
    s.uhr = setInterval(function () { fzTick(s); }, 200);
  }
  /* eigener Verlaufseintrag: Zurück schließt nur diese Seite (Titelfenster darunter bleibt) */
  function fzVerlauf(s) {
    if (tv()) { return; }
    var h = history.state || {}, n = {}, k; for (k in h) { n[k] = h[k]; } n.idx = (h.idx == null ? 0 : h.idx) + 1; n.bfFz = 1;
    feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); s.verlauf = true; } catch (e) {} finally { feEigen = false; }
  }
  function fzZeig(n, hand) {
    var s = fzS, e, i, alt, bu, neu1, u, lg, m, g, w, gen; if (!s || !s.l.length) { return; }
    n = (n + s.l.length) % s.l.length; e = s.l[n]; i = e.i; w = s.w; s.n = n; gen = ++s.gen; if (hand) { s.weiter = 0; } s.steht = false;
    bu = w.querySelector('.bu'); alt = bu.lastChild; neu1 = el('<div class="bi"></div>'); u = ttGross(i); if (u) { neu1.style.backgroundImage = 'url("' + u + '")'; }
    bu.appendChild(neu1); setTimeout(function () { neu1.classList.add('da'); }, 30);
    while (bu.children.length > 2) { bu.removeChild(bu.firstChild); }
    w.querySelector('.wa').textContent = e.warum;
    lg = w.querySelector('.lg'); lg.innerHTML = ''; u = logo(i, 600);
    function name() { if (s.gen === gen) { lg.innerHTML = '<h1' + (i.Name.length > 26 ? ' class="lang"' : '') + '>' + esc(i.Name) + '</h1>'; } }
    if (u) { g = new Image(); g.alt = i.Name; g.onerror = name; g.src = u; lg.appendChild(g); } else { name(); }
    m = [jahr(i) ? '<span>' + jahr(i) + '</span>' : '', i.OfficialRating ? '<span class="fsk">' + esc(i.OfficialRating) + '</span>' : '',
      i.Type === 'Series' ? (i.ChildCount ? '<span>' + i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln') + '</span>' : '') : (i.RunTimeTicks ? '<span>' + dauer(i.RunTimeTicks) + '</span>' : '')];
    w.querySelector('.me').innerHTML = m.join('');
    w.querySelector('.in p').textContent = i.Overview || '';
    fzListeMal(i);
    [].forEach.call(w.querySelectorAll('.re .k'), function (k, z) { k.classList.toggle('an', z === n); var b = k.querySelector('.z i'); b.style.transform = b.style.webkitTransform = 'scaleX(0)'; if (z === n) { fzRollen(k); } });
    fzMal();
    s.clip = null; s.still = 0; s.seit = Date.now(); clearTimeout(s.spaet);
    function still() { if (fzS === s && s.gen === gen) { s.clip = null; s.still = s.still || 1; w.querySelector('.tn').classList.remove('da'); } }
    still();
  }
  function fzRollen(k) { var r = k.parentNode; if (r.scrollWidth > r.clientWidth) { var z = k.offsetLeft - (r.clientWidth - k.offsetWidth) / 2; if (r.scrollTo && mob()) { try { r.scrollTo({ left: z, behavior: 'smooth' }); return; } catch (e) {} } r.scrollLeft = z; } }
  function fzTick(s) {
    var k, b, p = 0, v, dt; if (fzS !== s || !s.l.length || s.steht) { return; }
    k = s.w.querySelectorAll('.re .k')[s.n]; b = k && k.querySelector('.z i'); if (!b) { return; }
    if (s.clip && s.clip.v) { v = s.clip.v; if (v.duration > 0) { p = v.currentTime / v.duration; } s.letzt = Date.now(); }
    else if (s.still) { dt = Date.now() - (s.letzt || Date.now()); s.letzt = Date.now(); if (!document.hidden && dt < 1500) { s.still += dt; } p = s.still / FZ_BILD; if (p >= 1) { fzNaechster(); return; } }
    else { s.letzt = Date.now(); }
    b.style.transform = b.style.webkitTransform = 'scaleX(' + Math.min(1, p) + ')';
  }
  function fzNaechster() {
    var s = fzS; if (!s) { return; }
    if (++s.weiter >= 2 * s.l.length || (tv() && s.zone === 'kn')) { /* zwei Runden (bzw. am Fernseher gerade bei den Knöpfen): stehen bleiben */
      s.steht = true; s.clip = null; s.still = 0; s.w.querySelector('.tn').classList.remove('da'); var b = s.w.querySelector('.re .k.an .z i'); if (b) { b.style.transform = b.style.webkitTransform = 'scaleX(0)'; } return;
    }
    fzZeig(s.n + 1, false);
  }
  function fzGeh(d) { var s = fzS; if (s && s.l.length) { fzZeig(s.n + d, true); } }
  function fzTonMal() { var s = fzS; if (!s) { return; } var i = s.w.querySelector('.tn .material-icons'); i.className = 'material-icons ' + (s.clip && s.clip.v && !s.clip.v.muted ? 'volume_up' : 'volume_off'); }
  function fzListeMal(i) { var s = fzS; s.w.querySelector('.ml .material-icons').className = 'material-icons ' + (i.UserData && i.UserData.IsFavorite ? 'check' : 'add'); }
  function fzListe() {
    var s = fzS, A = api(), e = s && s.l[s.n], i, neu2; if (!e || !A) { return; } i = e.i; neu2 = !(i.UserData && i.UserData.IsFavorite);
    A.updateFavoriteStatus(s.uid, i.Id, neu2).then(function () { (i.UserData = i.UserData || {}).IsFavorite = neu2; if (fzS === s && s.l[s.n] === e) { fzListeMal(i); } hinweis(neu2 ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt'); }, function () { hinweis('Das hat nicht geklappt'); });
  }
  /* Auswahl am Fernseher */
  function fzMal() {
    var s = fzS; if (!s) { return; } var t = tv(), kn = s.w.querySelectorAll('.zu, .kn button, .tn.da'), k = s.w.querySelectorAll('.re .k');
    [].forEach.call(s.w.querySelectorAll('.wahl'), function (e) { e.classList.remove('wahl'); });
    if (!t) { return; }
    if (s.zone === 'reihe') { if (k[s.n]) { k[s.n].classList.add('wahl'); } } else { kn = fzKnoepfe(); if (kn[s.knopf]) { kn[s.knopf].classList.add('wahl'); } }
  }
  function fzKnoepfe() { var w = fzS.w, l = [w.querySelector('.ab'), w.querySelector('.if'), w.querySelector('.ml')], t = w.querySelector('.tn.da'); if (t) { l.push(t); } l.push(w.querySelector('.zu')); return l; }

  /* ── verlassen ── */
  function fzWeg() { /* sofort alles abbauen, ohne Verlauf anzufassen */
    var s = fzS; if (!s) { return; } fzS = null; clearInterval(s.warte); clearInterval(s.uhr); clearTimeout(s.spaet); clearTimeout(s.los2);  H.classList.remove('bf-fzo'); if (s.w.parentNode) { s.w.parentNode.removeChild(s.w); }
  }
  function fzZu(danach) { /* erst den eigenen Verlaufseintrag zurücknehmen */
    var s = fzS; if (!s || s.geht) { return; } s.geht = true; clearTimeout(s.spaet);
    function fertig() { if (fzS !== s) { return; } clearTimeout(s.los2); if (!danach) { s.w.classList.add('weg'); fzS = null; clearInterval(s.warte); clearInterval(s.uhr); H.classList.remove('bf-fzo'); setTimeout(function () { if (s.w.parentNode) { s.w.parentNode.removeChild(s.w); } }, 300); return; } danach(); }
    if (s.verlauf && (history.state || {}).bfFz) { s.verlauf = false; s.los = fertig; s.los2 = setTimeout(fertig, 700); history.back(); } else { fertig(); }
  }
  window.addEventListener('popstate', function () {
    var s = fzS; if (!s || !s.bereit) { return; }
    if (s.los) { var f = s.los; s.los = null; setTimeout(f, 40); return; }
    if (!s.geht) { s.verlauf = false; if (tv()) { fzWeg(); } else { fzZu(); } }
  });
  window.addEventListener('hashchange', function () { var s = fzS; if (s && s.bereit && !s.geht) { fzWeg(); } });
  function fzSpielen(i) {
    var s = fzS, A = api(); if (!s || !i || !A || s.geht) { return; }
    var was = i.Type !== 'Series' ? Promise.resolve(i) : A.getNextUpEpisodes({ SeriesId: i.Id, UserId: s.uid, Limit: 1 }).then(function (r) {
      return (r.Items || [])[0] || A.getEpisodes(i.Id, { userId: s.uid }).then(function (q) { return (q.Items || []).filter(function (f) { return f.LocationType !== 'Virtual' && f.ParentIndexNumber > 0; })[0]; });
    });
    was.then(function (f) {
      if (!f) { hinweis('Das hat nicht geklappt'); return; }
      fzZu(function () {
        var h = el('<div is="emby-itemscontainer" class="itemsContainer" style="display:none"><button type="button" class="itemAction"></button></div>'), k = h.firstChild;
        h.style.display = 'none'; (abspielAttr(f).match(/data-[a-z]+="[^"]*"/g) || []).forEach(function (a) { var q = /^([a-z-]+)="(.*)"$/.exec(a); h.firstChild.setAttribute(q[1], q[2]); });
        document.body.appendChild(h);
        setTimeout(function () { var b = h.querySelector('button'); if (b) { wbFrei = b; try { b.click(); } finally { wbFrei = null; } } setTimeout(fzWeg, 60); }, 170);
        setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
      });
    }, function () { hinweis('Das hat nicht geklappt'); });
  }
  function fzInfo() {
    var s = fzS, e = s && s.l[s.n]; if (!e) { return; } var h = link(e.i);
    fzZu(function () { fzWeg(); if (tv()) { location.hash = h.slice(1); } else { feGeh(h); } });
  }

  /* ── Tasten ── */
  function fzTasten(ev) {
    var c = ev.keyCode || ev.which, n = ev.key || '', s = fzS, k, l;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || /^F\d/.test(n) || c === 116 || (!s && !(fzK && tv()))) { return; }
    var links = c === 37 || n === 'ArrowLeft', rechts = c === 39 || n === 'ArrowRight', hoch = c === 38 || n === 'ArrowUp', runter = c === 40 || n === 'ArrowDown';
    var ok = c === 13 || n === 'Enter', zurueck = c === 461 || c === 10009 || c === 27 || c === 8 || n === 'Escape' || n === 'GoBack' || n === 'BrowserBack';
    var spiel = c === 415 || c === 10252 || c === 179 || n === 'MediaPlay' || n === 'MediaPlayPause';
    function halt() { ev.preventDefault(); ev.stopImmediatePropagation(); fzTaste = c || 1; }
    if (!s) { /* Knopfpaar am Fernseher */
      if ((links || rechts) && !osdDa()) { halt(); fzK.wahl = links ? 0 : 1; fzKnopfMal(); }
      else if (ok && !osdDa()) { halt(); if (!ev.repeat) { fzK.w.children[fzK.wahl].click(); } }
      else if (zurueck) { halt(); fzK.x.weg = true; fzKnopfWeg(); }
      return;
    }
    if (!tv()) { /* PC: Tab, Enter und Leertaste wirken wie gewohnt auf den Knopf */
      ev.stopImmediatePropagation();
      if (zurueck) { halt(); if (!ev.repeat) { fzZu(); } } else if (links || rechts) { halt(); fzGeh(links ? -1 : 1); }
      return;
    }
    halt(); if (s.geht) { return; }
    if (zurueck) { if (!ev.repeat) { if (s.bereit) { fzZu(); } else { fzWeg(); } } return; }
    if (!s.bereit) { return; }
    if (spiel) { if (!ev.repeat) { fzSpielen(s.l[s.n].i); } return; }
    if (s.zone === 'reihe') {
      if (links || rechts) { fzGeh(links ? -1 : 1); }
      else if (hoch) { s.zone = 'kn'; s.knopf = 0; fzMal(); }
      else if (ok && !ev.repeat && Date.now() - s.seit > 400) { fzSpielen(s.l[s.n].i); }
    } else {
      l = fzKnoepfe(); if (links || rechts) { s.knopf = Math.max(0, Math.min(l.length - 1, s.knopf + (links ? -1 : 1))); fzMal(); }
      else if (runter) { s.zone = 'reihe'; if (s.steht) { s.weiter = 0; fzZeig(s.n, false); } fzMal(); }
      else if (hoch) { s.knopf = l.length - 1; fzMal(); }
      else if (ok && !ev.repeat) { k = l[s.knopf]; if (k) { k.click(); } }
    }
  }
  window.addEventListener('keydown', fzTasten, true);
  window.addEventListener('keyup', function (e) { if (fzTaste && (e.keyCode || 1) === fzTaste) { fzTaste = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* Einstellungen → Wiedergabe: Schalter (gilt für dieses Gerät, wirkt sofort) */
  function fzSchalter() {
    if (!H.classList.contains('bf-ein')) { return; }
    var f = document.querySelector('.bf-eig.bf-eif[data-ei="play"]:not(.hide) .fldEpisodeAutoPlay'), b, c;
    if (!f || f.parentNode.querySelector('.fz-ei')) { return; }
    b = el('<div class="checkboxContainer bf-ja fz-ei"><label class="emby-checkbox-label"><input type="checkbox" class="emby-checkbox"><span class="checkboxLabel">Vorschläge nach dem Film</span><span class="checkboxOutline"></span></label></div>');
    c = b.querySelector('input'); c.checked = fzAn(); c.onchange = function () { try { if (c.checked) { localStorage.removeItem('bf-filmende'); } else { localStorage.setItem('bf-filmende', '0'); } } catch (e) {} };
    f.parentNode.insertBefore(b, f.nextSibling);
  }
