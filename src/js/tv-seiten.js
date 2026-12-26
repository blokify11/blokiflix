  /* ═══ Fernseher: Startseite, Filme, Serien (#bf-tvh) und Titelseite (#bf-tvt) ═══
     Eigene Ebenen ueber Jellyfins Seiten (die sind solange ausgeblendet, html.bf-tvo). Adresse und Verlauf bleiben die von Jellyfin, darum arbeitet
     „Zurueck“ normal. ttS = sichtbare Ebene; ttLager merkt sich die letzten Ebenen samt Fokus, damit „Zurueck“ sofort an derselben Stelle landet.
     Abspielen laeuft ueber Jellyfins eigene Klick-Aktionen (emby-itemscontainer + data-action). */
  var ttS = null, ttLager = {}, ttFolge = [], ttUid = '', ttGespielt = 0, ttNativ = {}, ttStub = {}, ttX = -1, ttY = -1, ttRad = 0, ttTakt = 0;
  var ttEig = ' data-scroll-mode-x="custom" data-scroll-mode-y="custom"'; /* sonst schiebt Jellyfins Scroll-Hilfe (TV, bei jedem Fokus) unsere Ebenen aus dem Bild */
  function ttZiel() {
    var h = location.hash, m, p; if (!tvZeigbar()) { return ''; }
    if (/^#?(\/(home(\.html)?)?)?(\?tab=0)?$/.test(h)) { return 'start'; }
    m = /^#\/(movies|tv|tvshows)\?/.exec(h); p = m && !/[?&]tab=[1-9]/.test(h) && (/topParentId=([0-9a-f]{32})/.exec(h) || [])[1];
    if (p) { return (m[1] === 'movies' ? 'filme:' : 'serien:') + p; }
    if (tmViews.livetv && /^#\/livetv\b/.test(h) && !/[?&]tab=[1-9]/.test(h)) { return 'livetv'; }
    m = /^#\/details\?(?:.*&)?id=([0-9a-f]{32})/.exec(h); return m && !ttNativ[m[1]] ? 'titel:' + m[1] : '';
  }
  var ttRueck = 0; /* wann zuletzt „Zurueck“ gedrueckt wurde: Jellyfin fuehrt auf Titelseiten keine Verlaufsnummer */
  function ttLeeren2(S) { Array.prototype.forEach.call(document.querySelectorAll('#bf-tvh'), function (w) { if (w !== S.unter.w) { ttRaus(w); } }); }
  function ttRaus(w) { if (w.parentNode) { w.parentNode.removeChild(w); } }
  function ttFort(S) { clearTimeout(S.geht); S.geht = 0; S.w.classList.remove('rein', 'geht'); if (S !== ttS) { ttRaus(S.w); } }
  function ttLeeren(x) { Array.prototype.forEach.call(document.querySelectorAll('#bf-tvh, #bf-tvt'), function (w) { if (w !== x && !w.classList.contains('geht')) { ttRaus(w); } }); }
  function ttNachher(w, f) { /* f laeuft, wenn das Ausblenden wirklich zu Ende ist (nicht nach Uhr: langsame Fernseher fangen spaeter an) */
    var t = 0; function ab(e) { if (e && e.target !== w) { return; } clearTimeout(t); w.removeEventListener('animationend', ab); w.removeEventListener('webkitAnimationEnd', ab); f(); } w.addEventListener('animationend', ab); w.addEventListener('webkitAnimationEnd', ab); t = setTimeout(ab, 1500);
  }
  function ttWeg(art) { /* art: 'geht' = Ebene blendet oben aus, 'bleibt' = liegt weiter fertig unter der neuen (Titel nur kurz), sonst sofort weg */
    var S = ttS; H.classList.remove('bf-tvo', 'bf-ttv'); if (!S) { return; } ttS = null; clearTimeout(S.zuUhr); if (S.zu) { S.zu = false; art = ''; }
    if (!art || !S.w.parentNode) { ttFort(S); return; } clearTimeout(S.geht); S.w.classList.remove('rein');
    if (art === 'geht') { S.w.classList.add('geht'); if (S.w.contains(document.activeElement)) { document.activeElement.blur(); } ttNachher(S.w, function () { if (S !== ttS) { ttFort(S); } }); }
    else if (S.art === 'titel') { S.geht = setTimeout(function () { ttFort(S); }, 700); }
  }
  function ttSchliessen(S) { /* „Zurueck“ auf der Titelseite: erst ausblenden, dann die Adresse wechseln. Andersherum baut Jellyfin gleichzeitig seine Seite auf und am Fernseher faellt die Animation aus */
    var u = S.unter; if (S.zu) { return true; } ttRueck = Date.now(); if (!u || u === S || !ttLager[u.key]) { return false; }
    S.zu = true; if (u.w.parentNode !== document.body) { document.body.insertBefore(u.w, S.w); u.zeigen(); } clearTimeout(S.geht); S.w.classList.remove('rein', 'her', 'auf');
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (ttS !== S || !S.zu) { return; } if (u.art === 'start') { H.classList.remove('bf-ttv'); } S.w.classList.add('geht');
      ttNachher(S.w, function () { if (ttS === S && S.zu) { ttRueck = Date.now(); history.back(); S.zuUhr = setTimeout(function () { if (ttS === S && S.zu) { S.zu = false; S.w.classList.remove('geht'); } }, 2500); } });
    }); });
    return true;
  }
  function tvSeiten() {
    var A = api(), z = ttZiel(), uid = A ? A.getCurrentUserId() : '', S, x;
    if (/^#\/video/.test(location.hash) || H.classList.contains('bf-osd')) { ttGespielt = Date.now(); }
    if (ttUid !== uid) { ttWeg(); ttLeeren(); ttLager = {}; ttFolge = []; ttUid = uid; }
    if (!z) { ttWeg(ttS && ttS.art === 'titel' && !/^#\/video/.test(location.hash) ? 'geht' : ''); ttLeeren(); return; }
    if (ttS && ttS.key === z && ttS.w.parentNode) { ttHalten(); return; }
    var vor = ttS, titel = z.indexOf('titel:') === 0, back = vor && vor.art === 'titel' && (!titel || Date.now() - ttRueck < 4000); ttRueck = 0;
    ttWeg(back ? 'geht' : titel ? 'bleibt' : ''); S = ttLager[z];
    if (S && Date.now() - S.stand > 36e5) { S = null; }
    ttFolge = ttFolge.filter(function (k) { return k !== z; }); ttFolge.push(z);
    while (ttFolge.length > 6) { x = ttFolge.shift(); delete ttLager[x]; }
    var alt = S && S.stand < ttGespielt; if (!S) { S = ttLager[z] = z.indexOf('titel:') === 0 ? ttTitel(z, z.slice(6)) : z === 'livetv' ? tlvSeite(z) : ttStart(z); }
    ttS = S; ttFort(S); if (titel && !back) { S.w.classList.remove('her', 'auf'); S.w.classList.add('rein'); S.geht = setTimeout(function () { S.w.classList.remove('rein'); }, 900); } H.classList.add('bf-tvo'); H.classList.toggle('bf-ttv', S.art === 'titel' && !S.nurSub); if (titel) { if (!back && (vor || Date.now() - ttGespielt > 6000)) { S.unter = vor; } document.body.appendChild(S.w); if (S.unter && S.unter.art === 'start') { ttLeeren2(S); } } else { if (S.w.parentNode !== document.body) { document.body.appendChild(S.w); } ttLeeren(S.w); }
    if (titel && !back && vor && S.rl && !S.nurSub) { if (S.sicht) { S.zurueck(); } S.wo = ''; S.fokus = S.rl.querySelector('.kz'); S.beiMaus(S.fokus); } /* neu geoeffnet: wieder auf „Abspielen“ */
    if (alt) { S.stand = Date.now(); S.frisch(); } S.zeigen(); ttFokus(S.fokus);
  }
  function ttFokus(e) {
    var S = ttS; if (!S) { return; } if (!e || !S.w.contains(e) || !e.getClientRects().length) { e = S.erst() || S.w; }
    if (e !== S.w) { S.fokus = e; } try { e.focus({ preventScroll: true }); } catch (x) {}
  }
  function ttHalten() { var a = document.activeElement; if (!ttS || tsOffen() || (a !== ttS.w && ttS.w.contains(a))) { return; } if (a === ttS.w && !ttS.erst()) { return; } ttFokus(ttS.fokus); }
  function ttTasteL(e) { /* l h r u = links hoch rechts unten, z = zurueck, ok */
    var c = e.keyCode || e.which, n = e.key;
    return { 37: 'l', 38: 'h', 39: 'r', 40: 'u', 13: 'ok', 461: 'z', 10009: 'z', 27: 'z', 8: 'rueck' }[c] || { ArrowLeft: 'l', ArrowUp: 'h', ArrowRight: 'r', ArrowDown: 'u', Enter: 'ok', Escape: 'z', GoBack: 'z', BrowserBack: 'z', Backspace: 'rueck' }[n] || '';
  }
  function ttTaste(e) {
    var S = ttS, r; if (!S || !S.w.parentNode || !tv() || e.ctrlKey || e.altKey || e.metaKey || tsOffen()) { return; } r = ttTasteL(e); if (!r) { return; }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (S.zu) { halt(); return; }
    if (r === 'z' || r === 'rueck') { if (S.zurueck()) { halt(); } else if (S.art === 'titel' && ttSchliessen(S)) { halt(); } else if (r === 'z' && S.art === 'start' && typeof tvHuelle === 'function' && tvHuelle()) { halt(); tvBeenden()(); } else if (r === 'rueck') { halt(); if (S.art !== 'start') { history.back(); } } return; }
    if (!S.w.contains(document.activeElement) || document.activeElement === S.w) { ttFokus(S.fokus); }
    if (r === 'l' && document.activeElement === S.w) { return; }
    halt(); if (r === 'ok') { if (!e.repeat && document.activeElement !== S.w) { if (!S.ok || !S.ok()) { document.activeElement.click(); } } return; }
    /* gedrueckt gehalten: nicht schneller, als der Fernseher zeichnen kann */
    if (e.repeat && Date.now() - ttTakt < 95) { return; } ttTakt = Date.now(); S.geh(r, e.repeat);
  }
  window.addEventListener('keydown', ttTaste, true);
  function ttMaus(S) { /* Magic Remote: Zeiger waehlt aus, Rad blaettert */
    S.w.addEventListener('mousemove', function (e) {
      if (tsOffen() || Math.abs(e.clientX - ttX) + Math.abs(e.clientY - ttY) < 4) { return; } ttX = e.clientX; ttY = e.clientY;
      var f = e.target.closest && e.target.closest('.bf-f'); if (f && f !== document.activeElement) { S.fokus = f; f.focus({ preventScroll: true }); if (S.beiMaus) { S.beiMaus(f); } }
      if (S.rand) { S.rand(e); }
    });
    if (S.rad) { S.w.addEventListener('wheel', function (e) { if (tsOffen() || Date.now() - ttRad < 260 || Math.abs(e.deltaY) < 2) { return; } ttRad = Date.now(); S.rad(e.deltaY > 0 ? 'u' : 'h'); }, { passive: true }); }
  }
  function ttIndex(l, e) { return Array.prototype.indexOf.call(l, e); }
  /* grosses Bild: Hintergrund des Titels, bei Folgen der der Serie */
  function ttGross(i) {
    var b = i.BackdropImageTags || [], p = i.ParentBackdropImageTags || [];
    return b.length ? bild(i.Id, 'Backdrop', b[0], 1280) : i.ParentBackdropItemId && p.length ? bild(i.ParentBackdropItemId, 'Backdrop', p[0], 1280) : i.Type === 'BoxSet' ? '' : quer(i, 1280);
  }
  function ttBild(d, u, dann) { /* erst laden, dann zeigen */
    if (d.bfU === u) { return; } d.bfU = u; if (!u) { d.classList.remove('da'); d.style.backgroundImage = ''; return; }
    var g = new Image(); g.onload = function () { if (d.bfU !== u) { return; } d.style.backgroundImage = 'url("' + u + '")'; d.classList.add('da'); if (dann) { dann(); } }; g.src = u;
  }
  function ttKopf(i) { var l = logo(i, 500), n = i.SeriesName || i.Name; return l ? '<img class="lg" alt="' + esc(n) + '" src="' + esc(l) + '">' : '<h1' + (String(n).length > 26 ? ' class="lang"' : '') + '>' + esc(n) + '</h1>'; }
  function ttFn(f) { return !f.Name || /S\d+E\d+/i.test(f.Name) ? '' : f.Name; } /* Dateiname statt Titel: weglassen */
  function ttStand(i) { var u = i.UserData || {}; return u.PlaybackPositionTicks && i.RunTimeTicks ? '<div class="stand"><i><u style="width:' + Math.min(100, u.PlayedPercentage || 0) + '%"></u></i><span>Noch ' + kurzDauer(i.RunTimeTicks - u.PlaybackPositionTicks) + '</span></div>' : ''; }
  function ttKn(ic, t, o) { o = o || {}; return '<' + (o.a ? 'a href="' + esc(o.a) + '"' : 'button type="button"') + ' tabindex="-1" class="kz bf-f' + (o.k ? ' ' + o.k : '') + '"' + (o.d ? ' data-tt="' + o.d + '"' : '') + (o.p ? ' ' + o.p : '') + '>' + icon(ic) + '<span>' + esc(t) + '</span>' + (o.r ? '<em>' + esc(o.r) + '</em>' : '') + '</' + (o.a ? 'a' : 'button') + '>'; }

  /* ── Startseite, Filme, Serien: oben Banner, darunter Reihen. Banner zuerst; in den Reihen zeigt der obere Teil den gewaehlten Titel ── */
  function ttStart(key) {
    var art = key.split(':')[0], pid = key.split(':')[1] || '', typ = art === 'filme' ? 'Movie' : art === 'serien' ? 'Series' : 'Movie,Series', A = api(), uid = A.getCurrentUserId();
    var w = el('<div id="bf-tvh" class="bf-tve ' + art + '" tabindex="-1"' + ttEig + '><div class="hb gross"></div><div class="hb klein"></div><div class="hv"></div><div class="ba"></div><div class="in"></div><div class="hr"><div class="hz"></div></div></div>');
    var S = { key: key, art: art, w: w, ba: w.querySelector('.ba'), info: w.querySelector('.in'), z: w.querySelector('.hz'), zeile: -1, reihen: [], fokus: null, stand: Date.now(), uhr: 0 };
    function q(o) { var r = { IncludeItemTypes: typ, Fields: FELDER + ',Overview', Limit: 20 }, k; if (pid) { r.ParentId = pid; } for (k in o) { r[k] = o[k]; } return hole(r); }
    function dazu(t, hol, o) { var r = o || {}; r.t = t; r.hol = hol; r.n = 0; r.stand = 0; S.reihen.push(r); }
    function zehn(t) { return function () { return top10Lauf.then(function () { var ids = (top10 || {})[t] || []; return ids.length ? hole({ Ids: ids.join(','), Fields: FELDER + ',Overview' }) : []; }).then(function (l) { var ids = (top10 || {})[t] || []; return l.sort(function (a, b) { return ids.indexOf(a.Id) - ids.indexOf(b.Id); }).slice(0, 10); }); }; }
    function naechste() { return A.getNextUpEpisodes({ UserId: uid, Limit: 20, Fields: FELDER + ',Overview', ImageTypeLimit: 1, EnableTotalRecordCount: false, EnableResumable: false }).then(function (r) { return r.Items || []; }); }
    var film = art !== 'serien', serie = art !== 'filme', gen = GENRES.slice();
    if (art === 'start') { dazu('Top 10 Filme', zehn('Movie'), { zehn: true, min: 5 }); } else { dazu(film ? 'Top 10 Filme' : 'Top 10 Serien', zehn(typ), { zehn: true, min: 5 }); }
    dazu('Weiterschauen', function () { return q({ IncludeItemTypes: art === 'start' ? 'Movie,Episode' : film ? 'Movie' : 'Episode', Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 40 }).then(function (l) { var da = {}; return l.filter(function (i) { var k = i.SeriesId || i.Id; if (da[k]) { return false; } da[k] = 1; return true; }).slice(0, 20); }); }, { min: 1, stets: true });
    if (serie) { dazu('Nächste Folge', naechste, { min: 1, stets: true }); }
    if (art === 'start') { dazu('Nach deinem Geschmack', lbHole, { min: 5 }); }
    dazu('Neu auf Blokiflix', function () { return q({ SortBy: 'DateCreated', SortOrder: 'Descending' }); });
    if (art === 'start') { dazu('Top 10 Serien', zehn('Series'), { zehn: true, min: 5 }); }
    if (serie) { dazu('Neue Folgen', function () { return q({ IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending' }); }); }
    dazu('Meine Liste', function () { return q({ Filters: 'IsFavorite', SortBy: 'DateCreated', SortOrder: 'Descending' }); }, { min: 1 });
    if (art === 'start') { dazu('Studios & Sender', function () { return hole({ IncludeItemTypes: 'BoxSet', Tags: 'Studio-Sammlung', SortBy: 'SortName', Fields: 'Overview,ChildCount,Tags' }); }, { breit: true }); }
    if (art === 'start') { gen = gen.sort(function () { return Math.random() - .5; }).slice(0, 9); }
    gen.forEach(function (g) { dazu(g[0] === 'Liebesfilme' && art !== 'filme' ? 'Romantik' : g[0], function () { return q({ Genres: g[1], SortBy: 'Random' }); }); });
    S.reihen.forEach(function (r) {
      r.d = el('<div class="hs' + (r.zehn ? ' zehn' : '') + (r.breit ? ' brt' : '') + '"><h2>' + esc(r.t) + '</h2><div class="hl"></div></div>'); r.l = r.d.lastChild; r.d.bfR = r; S.z.appendChild(r.d);
      r.l.innerHTML = '123456789'.split('').map(function () { return '<span class="tk leer' + (r.zehn ? ' t10' : '') + '"><span class="b"></span></span>'; }).join('');
    });

    function karten(r) { return r.stand === 2 ? r.l.children : []; }
    function fuellen(r, l) {
      var war = S.fokus && r.l.contains(S.fokus), v = r.l.children[r.n], id = r.stand === 2 && v && v.bfItem && v.bfItem.Id;
      r.stand = 2; r.weg = l.length < (r.min || 4); r.l.innerHTML = ''; r.l.bfBis = 0; r.n = 0;
      if (r.weg) { if (r.d.parentNode) { S.z.removeChild(r.d); } } else {
        l.forEach(function (i, n) { r.l.appendChild(tvKachel(i, { gross: r.zehn ? n + 1 : 0, breit: r.breit, px: 240 })); if (i.Id === id) { r.n = n; } });
        if (!r.d.parentNode) { var n = S.reihen.indexOf(r) + 1; while (S.reihen[n] && !S.reihen[n].d.parentNode) { n++; } S.z.insertBefore(r.d, S.reihen[n] ? S.reihen[n].d : null); }
        tvBilder(r.l, 9);
      }
      if (S.zeile >= 0 && r === S.reihen[S.zeile] && r.weg) { S.zeile = S.reihen.indexOf(nachbar(S.zeile, 1) || nachbar(S.zeile, -1) || r); if (S.reihen[S.zeile].weg) { S.zeile = -1; } war = true; }
      stellen(true); if (war && ttS === S && !tsOffen()) { zielen(); }
      nachladen();
    }
    function lade(r) {
      if (r.stand === 1) { return; } var neuLauf = r.lauf = (r.lauf || 0) + 1; if (!r.stand) { r.stand = 1; }
      r.hol().then(function (l) { if (r.lauf === neuLauf) { fuellen(r, l); } }, function () { if (r.lauf === neuLauf && r.stand !== 2) { fuellen(r, []); } });
    }
    /* immer drei Reihen im Voraus */
    function nachladen() { var n = Math.max(0, S.zeile), z = 0; for (; n < S.reihen.length && z < 4; n++) { if (!S.reihen[n].weg) { z++; if (!S.reihen[n].stand) { lade(S.reihen[n]); } } } }
    function nachbar(n, d) { for (n += d; n >= 0 && n < S.reihen.length; n += d) { if (!S.reihen[n].weg) { return S.reihen[n]; } } return null; }
    function schieb(e, ax, px, hart) { if (hart) { e.style.transition = 'none'; } e.style.transform = 'translate' + ax + '(' + -px + 'px)'; if (hart) { e.offsetWidth; /* ohne Uebergang anwenden */ e.style.transition = ''; } }
    function maxX(r) { var k = r.l.lastElementChild; return k ? Math.max(0, k.offsetLeft + k.offsetWidth - Math.round(window.innerWidth * .93)) : 0; }
    function reiheStellen(r, hart) {
      var k = karten(r)[r.n]; if (!k) { return; } var x = Math.min(k.offsetLeft, maxX(r)); r.x = x; schieb(r.l, 'X', x, hart); tvBilder(r.l, r.n + 11);
    }
    function stellen(hart) {
      var ob = S.zeile < 0, r = S.reihen[S.zeile]; if (S.w.classList.contains('oben') !== ob) { S.w.classList.toggle('oben', ob); }
      schieb(S.z, 'Y', ob || !r || !r.d.parentNode ? 0 : r.d.offsetTop, hart); if (!ob && r) { reiheStellen(r, hart); }
    }
    function zeigInfo(i) {
      if (!i || S.item === i) { return; } S.item = i; var ep = i.Type === 'Episode';
      S.info.innerHTML = ttKopf(i) + (i.Type === 'BoxSet' ? '<div class="bf-meta"><span>Sammlung' + (i.ChildCount ? ' • ' + i.ChildCount + ' Titel' : '') + '</span></div>' : detailMeta(i, null)) + (ep ? '<h3>S' + i.ParentIndexNumber + ':F' + i.IndexNumber + (ttFn(i) ? ' „' + esc(ttFn(i)) + '“' : '') + '</h3>' : '') + ttStand(i) + '<p>' + esc(i.Overview) + '</p>';
      clearTimeout(S.uhr); S.uhr = setTimeout(function () { if (S.item === i) { ttBild(w.querySelector('.klein'), ttGross(i)); } }, S.item0 ? 280 : 0); S.item0 = true;
    }
    function zielen() { /* Fokus auf das Element der aktuellen Stelle */
      var e; if (S.zeile < 0) { e = S.kn && S.ba.contains(S.kn) ? S.kn : S.ba.querySelector('.bf-f'); } else { e = karten(S.reihen[S.zeile])[S.reihen[S.zeile].n]; if (e) { zeigInfo(e.bfItem); } }
      if (e) { ttFokus(e); }
    }
    function abgleich() { /* der Zeiger hat vielleicht eine andere Kachel gewaehlt */
      var a = document.activeElement, d = a && a.closest && a.closest('.hs'); if (!d) { if (S.ba.contains(a)) { S.zeile = -1; S.kn = a; } return; } S.zeile = S.reihen.indexOf(d.bfR); d.bfR.n = Math.max(0, ttIndex(d.bfR.l.children, a));
    }
    S.erst = function () { return S.zeile < 0 ? S.ba.querySelector('.bf-f') : karten(S.reihen[S.zeile])[S.reihen[S.zeile].n]; };
    S.geh = function (r, rep) {
      abgleich(); var z, k, l, n;
      if (S.zeile < 0) {
        l = S.ba.querySelectorAll('.bf-f'); n = ttIndex(l, document.activeElement);
        if (r === 'l') { if (n > 0) { S.kn = l[n - 1]; } else { return; } } else if (r === 'r') { S.kn = l[Math.min(l.length - 1, n + 1)]; } else if (r === 'u') { z = nachbar(-1, 1); if (z && z.stand === 2) { S.zeile = S.reihen.indexOf(z); } } else { if (!rep) { tvAuf(); } return; }
      } else {
        z = S.reihen[S.zeile]; k = karten(z);
        if (r === 'l') { if (z.n > 0) { z.n--; } else { return; } } else if (r === 'r') { z.n = Math.min(k.length - 1, z.n + 1); } else {
          z = nachbar(S.zeile, r === 'u' ? 1 : -1); if (z && z.stand === 2) { S.zeile = S.reihen.indexOf(z); } else if (!z && r === 'h' && !rep) { if (!S.ba.firstChild) { tvAuf(); return; } S.zeile = -1; } else { return; }
        }
      }
      stellen(); zielen(); nachladen();
    };
    S.oben = function () { if (S.ba.firstChild) { S.zeile = -1; S.reihen.forEach(function (x) { if (x.stand === 2 && !x.weg && x.n) { x.n = 0; reiheStellen(x, true); } }); } else { S.zeile = S.reihen.indexOf(nachbar(-1, 1) || S.reihen[0]); S.reihen[S.zeile].n = 0; } stellen(); zielen(); };
    S.zurueck = function () { if (S.zeile < 0 || !S.ba.firstChild) { return false; } S.oben(); return true; };
    S.rad = function (r) { if (r === 'h' && (S.zeile < 0 || (!S.ba.firstChild && !nachbar(S.zeile, -1)))) { return; } S.geh(r); };
    S.beiMaus = function (f) { if (S.zeile >= 0 && f.bfItem) { zeigInfo(f.bfItem); } if (S.ba.contains(f)) { S.kn = f; } };
    S.rand = function (e) { /* Zeiger am Rand einer Reihe: weiterschieben */
      var d = e.target.closest('.hs'), r = d && d.bfR, b = window.innerWidth, k; if (!r || r.stand !== 2 || Date.now() - (S.randT || 0) < 420) { return; } k = r.l.children; r.x = r.x || 0;
      var dx = e.clientX > b * .95 ? 1 : e.clientX < b * .06 && r.x > 0 ? -1 : 0, x; if (!dx) { return; } S.randT = Date.now();
      x = Math.max(0, Math.min(r.x + dx * b * .5, maxX(r))); r.x = x; schieb(r.l, 'X', x); tvBilder(r.l, Math.ceil((x + b * 1.6) / k[0].offsetWidth));
    };
    S.frisch = function () { S.reihen.forEach(function (r) { if (r.stets && r.stand === 2) { lade(r); } }); if (S.held) { banner(S.held); } };
    S.zeigen = function () { stellen(true); nachladen(); };

    /* Banner */
    function banner(i) {
      S.held = i; (i.Type === 'Series' ? naechsteFolge(A, uid, i, i).then(null, function () { return null; }) : A.getItem(uid, i.Id).then(null, function () { return i; })).then(function (f) {
        var u = f && f.UserData || {}, weiter = u.PlaybackPositionTicks > 0, war = S.kn && S.ba.contains(S.kn) ? ttIndex(S.ba.querySelectorAll('.bf-f'), S.kn) : 0, leer = !S.ba.firstChild, l;
        var t10 = ((top10 || {})[i.Type] || []).indexOf(i.Id) + 1;
        S.ba.innerHTML = ttKopf(i) + detailMeta(i, i.Type === 'Series' ? null : f) + (t10 ? '<div class="beliebt"><span class="top">TOP<br>10</span>Platz ' + t10 + (i.Type === 'Series' ? ' bei Serien' : ' bei Filmen') + '</div>' : '') + '<p>' + esc(i.Overview) + '</p><div class="kn">' +
          (f ? '<div is="emby-itemscontainer" class="itemsContainer">' + ttKn('play_arrow', weiter ? 'Fortsetzen' : 'Abspielen', { k: 'itemAction', p: abspielAttr(f) }) + '</div>' : '') + ttKn('info_outline', 'Weitere Infos', { a: link(i) }) + '</div>';
        ttStub[i.Id] = i; ttBild(w.querySelector('.gross'), ttGross(i)); l = S.ba.querySelectorAll('.bf-f'); S.kn = l[Math.min(war, l.length - 1)];
        if (leer && S.wartet) { S.wartet = false; S.zeile = -1; stellen(true); }
        if (S.zeile < 0) { S.fokus = S.kn; if (ttS === S && !tsOffen()) { ttFokus(S.kn); } }
      });
    }
    var bq = { SortBy: 'Random', Limit: 16, ImageTypes: 'Backdrop', Filters: 'IsUnplayed', MinCommunityRating: 6 };
    function gut(l) { return l.filter(function (x) { return x.Overview && x.BackdropImageTags && x.BackdropImageTags.length && x.ImageTags && x.ImageTags.Logo; })[0] || l.filter(function (x) { return x.BackdropImageTags && x.BackdropImageTags.length; })[0]; }
    S.w.classList.add('oben');
    q(bq).then(function (l) { var i = gut(l); return i ? i : q({ SortBy: 'Random', Limit: 16, ImageTypes: 'Backdrop' }).then(gut); }).then(null, function () { return null; }).then(function (i) {
      if (i) { banner(i); return; }
      /* kein Banner moeglich: gleich in die erste Reihe */
      S.wartet = true; (function w2(n) { var r = nachbar(-1, 1); if (S.ba.firstChild) { return; } if (r && r.stand === 2) { S.zeile = S.reihen.indexOf(r); stellen(true); if (ttS === S) { zielen(); } } else if (n < 40) { setTimeout(function () { w2(n + 1); }, 250); } else { S.info.innerHTML = '<h1>Blokiflix</h1><p>Hier gibt es gerade nichts zu sehen. Versuch es gleich noch einmal.</p>'; } })(0);
    });
    ttMaus(S); return S;
  }

  var ttWunsch = null; /* vorab gewaehlte Ton-/Untertitelspur: {id, a, u} */
  function ttListe(an) { return an ? 'Aus „Meine Liste“ entfernen' : 'Zu „Meine Liste“ hinzufügen'; }
  function ttWunschAn() { /* vom Player gerufen, sobald die laufenden Spuren bekannt sind */
    var x = ttWunsch; if (!x || !osdItem || x.id !== osdItem.Id) { return; } ttWunsch = null; function ut() { if (x.u != null && x.u !== utAn) { waehle('u', x.u); } }
    if (x.a != null && x.a !== tonAn) { waehle('a', x.a, function () { setTimeout(ut, 600); }); } else { ut(); }
  }
  /* ── Titelseite ── */
  function ttTitel(key, id) {
    var A = api(), uid = A.getCurrentUserId(), w = el('<div id="bf-tvt" class="bf-tve" tabindex="-1"' + ttEig + '><div class="hb gross"></div><div class="hv"></div><div class="ti"></div><div class="sf"></div></div>');
    var S = { key: key, art: 'titel', w: w, ti: w.querySelector('.ti'), sf: w.lastChild, fokus: null, stand: Date.now(), sicht: '', lauf: 0, folgen: {} }, i = null, ziel = null, st = [], tr = [];
    if (ttStub[id]) { vorab(ttStub[id]); }
    function vorab(x) { if (x.Type === 'BoxSet' || x.Type === 'Person') { return; } ttBild(w.querySelector('.gross'), ttGross(x)); S.ti.innerHTML = '<div class="tx">' + ttKopf(x) + (x.Type === 'Episode' ? '' : detailMeta(x, null) + '<p>' + esc(x.Overview) + '</p>') + '</div>'; }
    function laden(auf) {
      var n = ++S.lauf;
      A.getItem(uid, id).then(function (ur) {
        if (n !== S.lauf) { return; }
        if (['Movie', 'Series', 'Season', 'Episode', 'BoxSet', 'Video'].indexOf(ur.Type) < 0) { ttNativ[id] = 1; delete ttLager[key]; takt(); return; }
        if (ur.Type === 'BoxSet') { i = ur; kiste(); return; }
        return (ur.SeriesId ? A.getItem(uid, ur.SeriesId).then(null, function () { return ur; }) : Promise.resolve(ur)).then(function (x) {
          var ist = x.Type === 'Series';
          return Promise.all([ist ? A.getSeasons(x.Id, { userId: uid, Fields: 'ChildCount' }).then(function (r) { return r.Items || []; }, function () { return []; }) : [], ur.Type === 'Episode' ? ur : ist ? naechsteFolge(A, uid, x, ur).then(null, function () { return null; }) : null, top10Lauf]).then(function (r) {
            if (n !== S.lauf) { return; } i = x; st = r[0]; ziel = ist ? r[1] : x; if (ziel && ziel.LocationType === 'Virtual') { ziel = null; }
            tr = eindeutig(trVon(x).map(function (t) { return yt(t.Url); }).filter(Boolean)); malen(auf);
            if (ur.Type === 'Season' && !auf) { unter('folgen', ur.Id); } else if (auf && S.sicht === 'folgen') { S.folgen = {}; staffel(S.sid, true); }
          });
        });
      }).then(null, function () {
        if (n !== S.lauf || i) { return; } S.ti.innerHTML = '<h1>Das hat nicht geklappt</h1><p>Dieser Titel lässt sich gerade nicht öffnen.</p><div class="kn">' + ttKn('arrow_back', 'Zurück', { d: 'zurueck' }) + '</div>'; if (ttS === S) { ttFokus(S.erst()); }
      });
    }
    function malen(auf) { /*: Text oben links, darunter Daumen und eine schlichte Liste, nur die gewaehlte Zeile ist weiss */
      var serie = i.Type === 'Series', u = (ziel || {}).UserData || {}, weiter = u.PlaybackPositionTicks > 0, t10 = ((top10 || {})[i.Type] || []).indexOf(i.Id) + 1, nrT = serie && ziel ? 'S' + ziel.ParentIndexNumber + ':F' + ziel.IndexNumber : '', bs = namen('Actor'), rg = namen('Director');
      var text = (weiter && serie && ziel.Overview) || i.Overview || '', echte = st.filter(function (x) { return x.IndexNumber > 0; }).length || st.length, ud = i.UserData || {}, attr = ziel ? abspielAttr(ziel) : '';
      function z(k, ic, t, o) { o = o || {}; o.p = (o.p || '') + ' data-k="' + k + '"'; return ttKn(ic, t, o); }
      function du(k, ic, t, an) { return '<button type="button" tabindex="-1" class="du bf-f' + (an ? ' an' : '') + '" data-tt="' + k + '" data-k="' + k + '" aria-label="' + t + '">' + (ic ? icon(ic) : lbBild('liebe')) + '</button>'; }
      S.cvId = i.Id; ttBild(w.querySelector('.gross'), ttGross(i));
      S.ti.innerHTML = '<div class="tx">' + ttKopf(i) + detailMeta(i, ziel && !serie ? ziel : null) + (t10 ? '<div class="beliebt"><span class="top">TOP<br>10</span>Platz ' + t10 + (serie ? ' bei Serien' : ' bei Filmen') + '</div>' : '') +
        (weiter && serie ? '<h3>' + nrT + (ttFn(ziel) ? ' „' + esc(ttFn(ziel)) + '“' : '') + '</h3>' : '') + (weiter ? ttStand(ziel) : '') + '<p>' + esc(text) + '</p>' + (bs.length ? '<div class="le">Besetzung: ' + bs.slice(0, 3).join(', ') + '</div>' : '') + (rg.length ? '<div class="le">Regie: ' + rg.slice(0, 2).join(', ') + '</div>' : '') + '</div>' +
        '<div class="ro"><div is="emby-itemscontainer" class="itemsContainer rl"><div class="dr">' + du('nicht', 'thumb_down_alt', 'Nichts für mich', lbWert(ud) === 'nicht') + du('mag', 'thumb_up_alt', 'Gefällt mir', lbWert(ud) === 'mag') + du('liebe', '', 'Liebe ich', lbWert(ud) === 'liebe') + '<span class="dt"></span></div>' +
        (ziel ? z('play', 'play_arrow', (weiter ? 'Fortsetzen' : 'Abspielen') + (nrT ? ' ' + nrT : ''), { k: 'itemAction', p: attr }) : '') +
        (weiter ? z('vorn', 'replay', 'Von Anfang an ansehen', { k: 'itemAction', p: attr.replace('data-action="resume"', 'data-action="play"').replace(/ data-positionticks="\d+"/, '') }) : '') +
        (serie && st.length ? z('folgen', 'video_library', 'Folgen', { d: 'folgen', r: echte + (echte === 1 ? ' Staffel' : ' Staffeln') }) : '') + (tr.length ? z('trailer', 'theaters', 'Trailer', { d: 'trailer' }) : '') + z('aehnlich', 'view_list', 'Ähnliche Titel', { d: 'aehnlich' }) +
        (ziel ? z('ton', 'subtitles', 'Audio und Untertitel', { d: 'ton' }) : '') + z('liste', ud.IsFavorite ? 'check' : 'add', ttListe(ud.IsFavorite), { d: 'liste' }) + z('mehr', 'info_outline', 'Besetzung und weitere Infos', { d: 'mehr' }) +
        z('gesehen', ud.Played ? 'visibility_off' : 'visibility', ud.Played ? 'Als ungesehen markieren' : 'Als gesehen markieren', { d: 'gesehen' }) + '</div></div>';
      S.rl = S.ti.querySelector('.rl'); S.stand = Date.now(); if (!auf) { S.o = 0; S.wo = ''; }
      var f = (S.wo && S.rl.querySelector('[data-k="' + S.wo + '"]')) || S.rl.querySelector('.kz'); if (S.sicht) { S.haupt = f; } else { S.fokus = f; if (ttS === S && !tsOffen()) { ttFokus(f); } } rollen(f);
    }
    function namen(art) { return eindeutig((i.People || []).filter(function (p) { return p.Type === art; }).map(function (p) { return esc(p.Name); })); }
    function rollen(f) { /* fuenf Zeilen sind zu sehen; am Rand wird blass, was noch kommt */
      if (!S.rl || !f) { return; } var l = S.rl.children, n = ttIndex(l, f.classList.contains('du') ? f.parentNode : f), m = l.length, N = 5, o = S.o || 0, k; if (n < 0) { return; }
      if (m <= N) { o = 0; } else { if (n <= o) { o = Math.max(0, n - 1); } if (n >= o + N - 1) { o = Math.min(m - N, n - N + 2); } }
      S.o = o; S.rl.style.transform = 'translateY(' + (-.062 * o * window.innerHeight).toFixed(1) + 'px)'; /* px: alte Fernseher koennen hier kein vh */
      for (k = 0; k < m; k++) { l[k].classList.toggle('blass', (o > 0 && k === o) || (k === o + N - 1 && o + N < m)); l[k].classList.toggle('fort', k < o || k > o + N - 1); }
      S.rl.querySelector('.dt').textContent = f.classList.contains('du') ? f.getAttribute('aria-label') : '';
    }
    function unter(art, wahl) {
      S.haupt = S.fokus; S.sicht = art; w.className = 'bf-tve sub auf ' + art; S.sf.innerHTML = '';
      if (art === 'folgen') {
        S.sf.innerHTML = '<div class="fl">' + ttKopf(i) + '<div class="ls"' + ttEig + '></div></div><div is="emby-itemscontainer" class="itemsContainer fr"' + ttEig + '></div>'; S.ls = S.sf.querySelector('.ls'); S.fr = S.sf.querySelector('.fr');
        st.forEach(function (x) { var z = el('<div class="lz bf-f" tabindex="-1"><span>' + esc(stTeile(x)[0]) + (stTeile(x)[1] ? ' <small>(' + stTeile(x)[1] + ')</small>' : '') + '</span></div>'); z.bfSt = x; S.ls.appendChild(z); });
        S.ls.addEventListener('focusin', function (e) { var z = e.target; clearTimeout(S.uhr); if (z.bfSt && z.bfSt.Id !== S.sid) { S.uhr = setTimeout(function () { if (document.activeElement === z) { staffel(z.bfSt.Id); } }, 320); } });
        S.fr.addEventListener('scroll', function () { S.frY = S.fr.scrollTop; }, { passive: true });
        staffel(wahl || (ziel && ziel.SeasonId) || (st.filter(function (x) { return x.IndexNumber > 0; })[0] || st[0]).Id, true);
      } else if (art === 'aehnlich') {
        rasterBau('Ähnliche Titel'); S.lauf2 = (S.lauf2 || 0) + 1; var n = S.lauf2; aehnlich(A, uid, i).then(null, function () { return []; }).then(function (l) { if (S.sicht === 'aehnlich' && n === S.lauf2) { rasterFuellen(l.slice(0, 18), 'Dazu gibt es gerade nichts Ähnliches.'); } });
      } else if (art === 'mehr') { infos(); } else if (art === 'ton') { tonWahl(); }
      else if (art === 'trailer') { S.sf.innerHTML = '<div class="tr">' + ytRahmen(tr[0]) + '</div><div class="trz">Zurück: Trailer beenden</div>'; S.fokus = null; w.focus({ preventScroll: true }); }
    }
    function infos() {
      function sp(t, l) { return l.length ? '<div class="ig"><h3>' + t + '</h3>' + l.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>' : ''; }
      var bs = eindeutig((i.People || []).filter(function (p) { return p.Type === 'Actor'; }).slice(0, 12).map(function (p) { return esc(p.Name) + (p.Role ? ' <span>' + esc(p.Role) + '</span>' : ''); }));
      S.sf.innerHTML = '<div class="mi">' + ttKopf(i) + '<p>' + esc(i.Overview) + '</p><div class="is">' + sp('Besetzung', bs) + '<div>' + sp('Regie', namen('Director').slice(0, 4)) + sp('Drehbuch', namen('Writer').slice(0, 4)) + sp('Genres', (i.Genres || []).slice(0, 5).map(esc)) + '</div><div>' +
        sp('Altersfreigabe', i.OfficialRating ? [esc(i.OfficialRating)] : []) + sp('Bewertung', i.CommunityRating ? [Math.round(i.CommunityRating * 10) + ' %'] : []) + sp('Erschienen', jahr(i) ? [String(jahr(i))] : []) + sp('Studio', (i.Studios || []).slice(0, 3).map(function (x) { return esc(x.Name); })) + '</div></div></div>';
      S.fokus = null; w.focus({ preventScroll: true });
    }
    function tonWahl() { /* Sprache schon vor dem Start waehlen; gilt fuer das naechste Abspielen dieses Titels (ttWunsch) */
      S.sf.innerHTML = '<div class="mi"></div>'; S.fokus = null; w.focus({ preventScroll: true });
      A.getItem(uid, ziel.Id).then(function (v) {
        if (S.sicht !== 'ton') { return; } var a = spuren(v, 'Audio'), t = spuren(v, 'Subtitle'), w2 = ttWunsch && ttWunsch.id === v.Id ? ttWunsch : {}, an = w2.a != null ? w2.a : (a.filter(function (x) { return x.IsDefault; })[0] || a[0] || {}).Index, as = a.filter(function (x) { return x.Index === an; })[0] || {}, ut = w2.u != null ? w2.u : (t.filter(function (x) { return x.IsForced && x.Language === as.Language; })[0] || { Index: -1 }).Index; /* erzwungene Untertitel laufen von selbst mit */
        var mehrfach = function (x) { return a.filter(function (q) { return sprache(q) === sprache(x); }).length > 1; };
        function z(art, n, tx, da) { return '<button type="button" tabindex="-1" class="tz bf-f' + (da ? ' da' : '') + '" data-tt="spur" data-art="' + art + '" data-nr="' + n + '">' + icon('check') + '<span>' + esc(tx) + '</span></button>'; }
        S.sf.innerHTML = '<div class="mi">' + ttKopf(i) + '<div class="is ton"><div class="ig"><h3>Audio</h3>' + (a.length ? a.map(function (x) { return z('a', x.Index, sprache(x) + (mehrfach(x) ? ' – ' + (x.Title && x.Title !== x.Language ? x.Title : [x.Codec ? x.Codec.toUpperCase() : '', x.ChannelLayout || ''].join(' ')) : ''), x.Index === an); }).join('') : '<div>Keine Auswahl</div>') + '</div><div class="ig"><h3>Untertitel</h3>' + z('u', -1, 'Aus', ut === -1) + t.map(function (x) { return z('u', x.Index, utName(x), x.Index === ut); }).join('') + '</div></div></div>';
        S.wahlId = v.Id; S.fokus = S.sf.querySelector('.tz.da') || S.sf.querySelector('.tz'); if (ttS === S && !tsOffen()) { ttFokus(S.fokus); }
      }, function () { if (S.sicht === 'ton') { S.zurueck(); hinweis('Das hat nicht geklappt'); } });
    }
    function rasterBau(t) { S.sf.innerHTML = '<div class="rz"' + ttEig + '><h1>' + esc(t) + '</h1><div class="ra">' + '123456789012'.split('').map(function () { return '<span class="tk leer"><span class="b"></span></span>'; }).join('') + '</div><p class="nix"></p></div>'; S.rz = S.sf.firstChild; S.ra = S.sf.querySelector('.ra'); S.fokus = null; if (ttS === S) { w.focus({ preventScroll: true }); } }
    function rasterFuellen(l, leer) {
      S.ra.innerHTML = ''; S.ra.bfBis = 0; l.forEach(function (x) { S.ra.appendChild(tvKachel(x, { px: 360 })); }); tvBilder(S.ra, 24); S.sf.querySelector('.nix').textContent = l.length ? '' : leer;
      S.rz.addEventListener('scroll', function () { S.rzY = S.rz.scrollTop; if (S.ra.firstChild) { tvBilder(S.ra, 6 * (Math.ceil((S.rzY + window.innerHeight) / S.ra.firstChild.offsetHeight) + 2)); } }, { passive: true });
      S.fokus = S.ra.firstChild; if (ttS === S && !tsOffen()) { ttFokus(S.fokus); }
    }
    function kiste() { S.nurSub = true; if (ttS === S) { H.classList.remove('bf-ttv'); } S.sicht = 'aehnlich'; w.className = 'bf-tve sub aehnlich kiste'; rasterBau(i.Name); sammlungTitel(i).then(null, function () { return []; }).then(function (l) { rasterFuellen(l, 'In dieser Sammlung ist für dich noch nichts.'); }); }
    function staffel(sid, hin) {
      S.sid = sid; clearTimeout(S.uhr); Array.prototype.forEach.call(S.ls.children, function (z) { z.classList.toggle('an', z.bfSt.Id === sid); });
      var z = S.ls.querySelector('.an'); if (hin && z) { zeile(S.ls, z); S.fokus = z; if (ttS === S && !tsOffen()) { ttFokus(z); } }
      function da(l) {
        if (S.sid !== sid || S.sicht !== 'folgen') { return; } S.folgen[sid] = l; S.fr.innerHTML = ''; S.fr.scrollTop = 0; S.fr.bfBis = 0;
        l.forEach(function (f) {
          var u = f.UserData || {}, p = u.Played ? 100 : u.PlayedPercentage, fehlt = f.LocationType === 'Virtual', b = quer(f, 480);
          var k = el('<div class="fz bf-f' + (fehlt ? ' fehlt' : ' itemAction') + '" tabindex="-1" role="button" ' + (fehlt ? '' : abspielAttr(f)) + '><span class="b">' + (b ? '<img alt="" data-src="' + esc(b) + '">' : '') + (u.Played ? '<span class="ges">' + icon('check') + '</span>' : '') + (p ? '<span class="fo"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</span>' +
            '<span class="t"><b>' + (ttFn(f) ? (f.IndexNumber == null ? '' : f.IndexNumber + '. ') + esc(f.Name) : f.IndexNumber == null ? esc(f.Name) : 'Folge ' + f.IndexNumber) + '</b><em>' + (fehlt ? 'Noch nicht verfügbar' : dauer(f.RunTimeTicks)) + '</em><p>' + esc(f.Overview) + '</p></span></div>');
          k.bfItem = f; S.fr.appendChild(k);
        });
        tvBilder(S.fr, 8); if (!l.length) { S.fr.innerHTML = '<p class="nix">Hier ist noch keine Folge.</p>'; }
        if (hin || S.rueber) { S.rueber = false; var v = ziel && Array.prototype.filter.call(S.fr.children, function (k) { return k.bfItem && k.bfItem.Id === ziel.Id; })[0] || S.fr.querySelector('.bf-f'); if (v) { hinz(v, true); } }
      }
      if (S.folgen[sid]) { da(S.folgen[sid]); return; }
      S.fr.innerHTML = '1234'.split('').map(function () { return '<div class="fz leer"><span class="b"></span></div>'; }).join('');
      A.getEpisodes(i.Id, { seasonId: sid, userId: uid, Fields: 'Overview' }).then(function (e) { da(e.Items || []); }, function () { if (S.sid === sid && S.sicht === 'folgen') { S.fr.innerHTML = '<p class="nix">Die Folgen konnten gerade nicht geladen werden.</p>'; } });
    }
    function zeile(L, z) { var a = z.offsetTop, b = a + z.offsetHeight; if (a < L.scrollTop + z.offsetHeight) { L.scrollTop = Math.max(0, a - z.offsetHeight); } else if (b > L.scrollTop + L.clientHeight - z.offsetHeight) { L.scrollTop = b - L.clientHeight + z.offsetHeight; } }
    function hinz(z, hart) { /* Folge anwaehlen: steht etwas unterhalb des oberen Randes */
      var y = Math.max(0, z.offsetTop - Math.round(window.innerHeight * .24)); if (hart || !S.fr.scrollTo) { S.fr.scrollTop = y; } else { S.fr.scrollTo({ top: y, behavior: 'smooth' }); }
      tvBilder(S.fr, ttIndex(S.fr.children, z) + 7); S.fokus = z; if (ttS === S && !tsOffen()) { ttFokus(z); }
    }
    S.erst = function () { return S.sicht === 'trailer' || S.sicht === 'mehr' ? null : S.sicht === 'ton' || S.sicht === 'ital' || S.sicht === 'empf' ? S.sf.querySelector('.tz') : S.sicht === 'folgen' ? S.ls.querySelector('.an') || S.ls.firstChild : S.sicht === 'aehnlich' ? S.ra.querySelector('.bf-f') : S.ti.querySelector('.kz'); };
    S.geh = function (r, rep) {
      var a = document.activeElement, l, n, z;
      if (S.sicht === 'trailer' || S.sicht === 'mehr') { return; }
      if (S.sicht === 'ton' || S.sicht === 'ital' || S.sicht === 'empf') {
        if (!a.classList.contains('tz')) { return; } n = a.parentNode; if (r === 'l' || r === 'r') { z = r === 'l' ? n.previousElementSibling : n.nextElementSibling; z = z && (z.querySelector('.tz.da') || z.querySelector('.tz')); } else { z = r === 'u' ? a.nextElementSibling : a.previousElementSibling; if (z && !z.classList.contains('tz')) { z = null; } }
        if (z) { ttFokus(z); if (z.scrollIntoView) { z.scrollIntoView({ block: 'nearest' }); } } return;
      }
      if (S.sicht === 'folgen') {
        if (S.fr.contains(a)) { if (r === 'l') { z = S.ls.querySelector('.an'); if (z) { zeile(S.ls, z); ttFokus(z); } } else { z = r === 'u' ? a.nextElementSibling : r === 'h' ? a.previousElementSibling : null; if (z) { hinz(z, rep); } } return; }
        if (r === 'l') { return; }
        if (r === 'r') { if (a.bfSt && a.bfSt.Id !== S.sid) { S.rueber = true; staffel(a.bfSt.Id); } else if (S.folgen[S.sid]) { z = ziel && ziel.SeasonId === S.sid && Array.prototype.filter.call(S.fr.children, function (k) { return k.bfItem && k.bfItem.Id === ziel.Id; })[0]; z = S.fz && S.fr.contains(S.fz) ? S.fz : z || S.fr.querySelector('.bf-f'); if (z) { hinz(z, true); } } else { S.rueber = true; } return; }
        z = r === 'u' ? a.nextElementSibling : a.previousElementSibling; if (z) { zeile(S.ls, z); ttFokus(z); } return;
      }
      if (S.sicht === 'aehnlich') {
        l = S.ra.children; n = ttIndex(l, a); if (n < 0) { return; }
        if (r === 'l') { z = n % 6 ? l[n - 1] : null; } else if (r === 'r') { z = n % 6 < 5 ? l[n + 1] : null; } else if (r === 'h') { z = l[n - 6]; if (!z && S.nurSub && !rep) { tvAuf(); return; } } else { z = l[n + 6] || (Math.floor(n / 6) < Math.floor((l.length - 1) / 6) ? l[l.length - 1] : null); }
        if (z) { tvBilder(S.ra, ttIndex(l, z) + 20); n = z.offsetTop < S.ra.offsetTop + 10 ? 0 : z.offsetTop - Math.round(window.innerHeight * .08); if (rep || !S.rz.scrollTo) { S.rz.scrollTop = n; } else { S.rz.scrollTo({ top: n, behavior: 'smooth' }); } ttFokus(z); } return;
      }
      if (!S.rl) { return; } l = S.rl.querySelectorAll('.kz'); var d = S.rl.querySelectorAll('.du');
      if (a.classList.contains('du')) { z = r === 'u' ? l[0] : r === 'l' ? d[ttIndex(d, a) - 1] : r === 'r' ? d[ttIndex(d, a) + 1] : null; } else if (r === 'u') { z = l[ttIndex(l, a) + 1]; } else if (r === 'h') { n = ttIndex(l, a); z = n > 0 ? l[n - 1] : d[1]; }
      if (z) { rollen(z); ttFokus(z); }
    };
    S.beiMaus = function (f) { if (!S.sicht) { rollen(f); } };
    S.ok = function () { if (S.sicht === 'trailer' || S.sicht === 'mehr') { S.zurueck(); return true; } return false; };
    S.zurueck = function () {
      if (!S.sicht || S.nurSub) { return false; } if (S.sicht === 'folgen') { clearTimeout(S.uhr); } S.sicht = ''; S.sid = ''; w.className = 'bf-tve her'; S.sf.innerHTML = ''; S.fokus = S.haupt && S.ti.contains(S.haupt) ? S.haupt : S.ti.querySelector('.kz'); rollen(S.fokus); ttFokus(S.fokus); return true;
    };
    S.zeigen = function () { if (S.sicht === 'folgen') { S.fr.scrollTop = S.frY || 0; } if (S.sicht === 'aehnlich' && S.rz) { S.rz.scrollTop = S.rzY || 0; } };
    S.frisch = function () { if (!S.nurSub) { laden(true); } };
    w.addEventListener('focusin', function (e) { var k = e.target.getAttribute('data-k'); if (k && !S.sicht) { S.wo = k; } if (S.sicht === 'folgen' && e.target.classList.contains('fz')) { S.fz = e.target; } });
    w.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-tt]'), d = b && b.getAttribute('data-tt'), u, f; if (e.target.closest('.lz')) { staffel(e.target.closest('.lz').bfSt.Id); return; } if (!b) { return; } e.preventDefault(); u = i && (i.UserData = i.UserData || {});
      if (d === 'zurueck') { history.back(); } else if (d === 'folgen' || d === 'aehnlich' || d === 'trailer' || d === 'mehr' || d === 'ton' || d === 'empf') { S.fokus = b; unter(d); }
      else if (d === 'liste') { f = !u.IsFavorite; A.updateFavoriteStatus(uid, i.Id, f).then(function () { u.IsFavorite = f; b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'check' : 'add'); b.querySelector('span:not(.material-icons)').textContent = ttListe(f); hinweis(f ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt'); }, function () { hinweis('Das hat nicht geklappt'); }); }
      else if (d === 'mag' || d === 'nicht' || d === 'liebe') { lbTv(S.rl, i, d); }
      else if (d === 'spur') {
        if (!ttWunsch || ttWunsch.id !== S.wahlId) { ttWunsch = { id: S.wahlId }; } ttWunsch[b.getAttribute('data-art')] = +b.getAttribute('data-nr'); Array.prototype.forEach.call(b.parentNode.querySelectorAll('.tz'), function (x) { x.classList.toggle('da', x === b); });
      }
      else if (d === 'gesehen') { f = !u.Played; (f ? A.markPlayed(uid, i.Id, new Date()) : A.markUnplayed(uid, i.Id)).then(function () { u.Played = f; ttGespielt = Date.now(); b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'visibility_off' : 'visibility'); b.querySelector('span:not(.material-icons)').textContent = f ? 'Als ungesehen markieren' : 'Als gesehen markieren'; hinweis(f ? 'Als gesehen markiert' : 'Als ungesehen markiert'); }, function () { hinweis('Das hat nicht geklappt'); }); }
    });
    laden(); ttMaus(S); return S;
  }

  /* ── Banner-Plugin (Media Bar) am Fernseher stilllegen: es laedt sonst Bilder in voller Groesse und YouTube-Trailer hinter unserer Startseite ── */
  function ttBannerAus(mb) {
    var m = mb && mb.SlideshowManager, alt = m && m.loadSlideshowData; if (!alt || m.bfTv) { return; } m.bfTv = true;
    m.loadSlideshowData = function () { if (tv()) { try { mb.CONFIG.enableTrailers = false; } catch (e) {} return Promise.resolve(); } return alt.apply(this, arguments); };
  }
  try { if (window.slideshowPure) { ttBannerAus(window.slideshowPure); } else { document.addEventListener('DOMContentLoaded', function () { ttBannerAus(window.slideshowPure); }); } } catch (e) {}
