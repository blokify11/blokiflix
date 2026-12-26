  /* ── Fernseher: Suche, Kategorien, Neu und beliebt, Meine Liste (alles unter #/search, damit Zurueck normal funktioniert) ── */
  var tsS = null, tsVor = '', tsX = -1, tsY = -1;
  function tsArt() { return (/[?&]bf=(\w+)/.exec(location.hash) || [])[1] || 'suche'; }
  function tsWahl() { return decodeURIComponent((/[?&]l=([^&]+)/.exec(location.hash) || [])[1] || ''); }
  function tsWeg(ganz) {
    H.classList.remove('bf-tvs'); if (!tsS) { return; }
    if (tsS.w.parentNode) { tsS.w.parentNode.removeChild(tsS.w); }
    if (ganz) { tsS.lauf++; clearTimeout(tsS.uhr); tsS = null; }
  }
  function tvSuche() {
    var A = api(), an = /^#\/search(\.html)?(\?|$)/.test(location.hash);
    if (!an) { tsVor = location.hash; tsWeg(!A); return; }
    if (!A) { tsWeg(true); return; }
    if (tsArt() === 'verlauf') { tsWeg(true); return; } /* eigene Ebene: verlauf.js */
    H.classList.add('bf-tvs');
    var uid = A.getCurrentUserId(), art = tsArt(), wahl = tsWahl(), key = uid + art + wahl;
    if (tsS && tsS.w.parentNode && tsS.key === key) { tsFokusHalten(); return; }
    /* aus einer Detailseite/Wiedergabe zurueck: alles wie vorher, sonst frisch anfangen */
    if (tsS && tsS.key === key && /^#\/(details|video)/.test(tsVor)) {
      document.body.appendChild(tsS.w); tsS.re.scrollTop = tsS.reY || 0; tsS.ls.scrollTop = tsS.lsY || 0; tsFokus(tsS.fokus); return;
    }
    tsWeg(true); tsBau(key, art, wahl);
  }
  function tsOffen() { return H.classList.contains('bf-tvm-auf') || !!document.querySelector('.dialogContainer .dialog.opened, .dialogContainer .opened, dialog[open]'); }
  function tsFokus(e) { if (!tsS || !e || !tsS.w.contains(e)) { e = tsS && (tsS.ta ? tsS.ta.children[2] : tsS.ls.querySelector('.an') || tsS.ls.firstChild); } if (e) { tsS.fokus = e; e.focus({ preventScroll: true }); } }
  function tsFokusHalten() {
    var a = document.activeElement; if (!tsS || tsS.w.contains(a) || tsOffen()) { return; }
    if (!a || a === document.body || a === H || !a.offsetParent || (a.closest && a.closest('#reactRoot, .skinHeader, #slides-container'))) { tsFokus(tsS.fokus); }
  }
  function tsBau(key, art, wahl) {
    var w = el('<div id="bf-tvs" class="bf-tve ' + esc(art) + '"' + ttEig + '><div class="li"></div><div class="re"' + ttEig + '><h1></h1><div class="ra"></div><p class="nix"></p></div></div>');
    var S = tsS = { w: w, key: key, art: art, li: w.firstChild, re: w.lastChild, h: w.querySelector('h1'), ra: w.querySelector('.ra'), nix: w.querySelector('.nix'), text: '', lauf: 0, uhr: 0, quelle: null, q: '', fokus: null };
    if (art === 'suche') {
      S.tx = el('<div class="tx"></div>'); S.li.appendChild(S.tx);
      S.ta = el('<div class="ta"><div class="ks br bf-f" tabindex="-1" data-t=" " aria-label="Leerzeichen">' + icon('space_bar') + '</div><div class="ks br bf-f" tabindex="-1" data-t="weg" aria-label="Löschen">' + icon('backspace') + '</div>' +
        'abcdefghijklmnopqrstuvwxyz1234567890'.split('').map(function (c) { return '<div class="ks bf-f" tabindex="-1" data-t="' + c + '">' + c + '</div>'; }).join('') + '</div>');
      S.li.appendChild(S.ta);
    }
    S.ls = el('<div class="ls"' + ttEig + '></div>'); S.li.appendChild(S.ls);
    S.neuK = {}; S.wp = el('<p class="wp"></p>'); S.re.insertBefore(S.wp, S.ra);
    w.addEventListener('click', tsKlick);
    w.addEventListener('mousemove', function (e) { /* Magic Remote: Zeiger waehlt aus, aber nicht wenn nur der Inhalt darunter wegrollt */
      if (tsOffen()) { return; }
      if (Math.abs(e.clientX - tsX) + Math.abs(e.clientY - tsY) < 4) { return; } tsX = e.clientX; tsY = e.clientY;
      var f = e.target.closest && e.target.closest('.bf-f'); if (f && f !== document.activeElement) { f.focus({ preventScroll: true }); }
    });
    w.addEventListener('focusin', function (e) { var f = e.target; if (!f.classList || !f.classList.contains('bf-f')) { return; } S.fokus = f; tsBeiFokus(S, f); });
    S.re.addEventListener('scroll', function () { if (w.parentNode) { S.reY = S.re.scrollTop; } tsBilder(S); tsNachladen(S); }, { passive: true });
    S.ls.addEventListener('scroll', function () { if (w.parentNode) { S.lsY = S.ls.scrollTop; } }, { passive: true });
    document.body.appendChild(w);
    var start = null;
    if (art === 'suche') { tsText(S); tsGenres(S, false); start = S.ta.children[2]; tsBeliebt(S); } else {
      if (art === 'kategorien') { tsGenres(S, true); } else if (art === 'liste') { tsListe(S, [['Alles', 'alles', 'Movie,Series'], ['Filme', 'filme', 'Movie'], ['Serien', 'serien', 'Series']].map(function (x) { return { n: x[0], k: x[1], h: x[0] === 'Alles' ? 'Meine Liste' : 'Meine Liste: ' + x[0], leer: 'Noch nichts auf deiner Liste. Öffne einen Titel und wähle „Meine Liste“.', q: { IncludeItemTypes: x[2], Filters: 'IsFavorite', SortBy: 'SortName' } }; })); } else {
        tsListe(S, [{ n: 'Neu hinzugefügt', k: 'neu', q: { IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending' } }, { n: 'Neue Folgen', k: 'folgen', q: { IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending' } },
          { n: 'Top 10 Filme', k: 'filme', ids: 'Movie' }, { n: 'Top 10 Serien', k: 'serien', ids: 'Series' }]);
      }
      Array.prototype.forEach.call(S.ls.children, function (z) { if (!start || (wahl && (z.bfE.k === wahl || z.bfE.n === wahl))) { start = z; } });
      if (start) { tsQuelle(S, start.bfE, start); tsZeileZeigen(S, start); }
    }
    tsFokus(start);
  }
  function tsListe(S, l) {
    S.ls.innerHTML = ''; S.ls.scrollTop = 0;
    l.forEach(function (e) { var z = el('<div class="lz bf-f" tabindex="-1">' + (e.i ? icon(e.i) : '') + '<span>' + esc(e.n) + '</span></div>'); z.bfE = e; S.ls.appendChild(z); });
  }
  function tsGenreE(g) { return { n: g[0], k: g[0], q: { IncludeItemTypes: 'Movie,Series', Genres: g[1], SortBy: 'DateCreated', SortOrder: 'Descending' } }; }
  function tsGenres(S, alle) {
    tsListe(S, (alle ? [{ n: 'Alle Filme', k: 'filme', h: 'Alle Filme von A bis Z', q: { IncludeItemTypes: 'Movie', SortBy: 'SortName' } }, { n: 'Alle Serien', k: 'serien', h: 'Alle Serien von A bis Z', q: { IncludeItemTypes: 'Series', SortBy: 'SortName' } },
      { n: 'Sammlungen', k: 'sammlungen', leer: 'Hier gibt es für dich keine Sammlungen.', q: { IncludeItemTypes: 'BoxSet', SortBy: 'SortName' } }] : []).concat(GENRES.map(tsGenreE)));
  }
  function tsText(S) { S.tx.innerHTML = S.text ? '<span>' + esc(S.text.length > 22 ? '…' + S.text.slice(-21) : S.text).replace(/ /g, '&nbsp;') + '</span><i></i>' : '<em>Filme, Serien, Personen</em>'; }

  /* Raster rechts fuellen: e = { h|n Ueberschrift, q Abfrage | ids Top-10-Liste | l fertige Liste } */
  function tsQuelle(S, e, zeile) {
    if (S.quelle === e) { return; }
    clearTimeout(S.uhr); S.quelle = e; var lauf2 = ++S.lauf; S.ab = 0; S.fertig = !e.q; S.laedt = false; S.ids = {};
    Array.prototype.forEach.call(S.ls.children, function (z) { z.classList.toggle('an', z === zeile); });
    S.h.textContent = e.h || e.n; S.nix.textContent = ''; S.postSig = ''; S.wp.textContent = ''; S.wp.style.display = 'none';
    if (e.l) {
      S.ra.innerHTML = ''; S.ra.bfBis = 0; S.re.scrollTop = 0; tsKacheln(S, e.l);
      if (!S.ra.children.length && !e.warten) { S.nix.textContent = e.leer || 'Hier ist noch nichts.'; } return;
    }
    S.leeren = true;
    if (e.ids) {
      top10Lauf.then(function () { var ids = (top10 || {})[e.ids] || []; return ids.length ? nachIds(ids) : []; }).then(function (l) { if (S.lauf !== lauf2) { return; } tsLeeren(S); tsKacheln(S, l.slice(0, 10), true); if (!l.length) { S.nix.textContent = 'Gerade gibt es keine Top 10.'; } }, function () { tsFehler(S, lauf2); });
    } else { tsMehr(S); }
  }
  function tsLeeren(S) { if (S.leeren) { S.leeren = false; S.ra.innerHTML = ''; S.ra.bfBis = 0; S.re.scrollTop = 0; } }
  function tsFehler(S, lauf2) { if (S.lauf !== lauf2) { return; } S.laedt = false; S.fertig = true; tsLeeren(S); if (!S.ra.children.length) { S.nix.textContent = 'Das konnte gerade nicht geladen werden.'; } S.quelle = null; }
  function tsMehr(S) {
    var e = S.quelle, lauf2 = S.lauf, q = {}, k; if (!e || !e.q || S.fertig || S.laedt) { return; } S.laedt = true;
    for (k in e.q) { q[k] = e.q[k]; } q.StartIndex = S.ab; q.Limit = 40;
    hole(q).then(function (l) {
      if (S.lauf !== lauf2) { return; } tsLeeren(S); S.ab += 40; S.fertig = l.length < 40; S.laedt = false; tsKacheln(S, l);
      if (!S.ra.children.length) { S.nix.textContent = e.leer || 'Hier ist noch nichts.'; } else { tsNachladen(S); }
    }, function () { tsFehler(S, lauf2); });
  }
  function tsNachladen(S) { if (S === tsS && S.w.parentNode && !S.fertig && !S.laedt && S.re.scrollTop + S.re.clientHeight * 2 > S.re.scrollHeight) { tsMehr(S); } }
  /* Plakat, gemeinsam fuer Suche, Startseite und Titelseite. o = { nr: Zahl auf rotem Eck, gross: Top-10-Ziffer, breit: Querbild, px: Bildbreite }.
     Bilder haengen an data-src und werden erst geholt, wenn man in die Naehe kommt (tvBilder) */
  function tvKachel(i, o) {
    o = o || {}; var ep = i.Type === 'Episode' || i.Type === 'Season', t = ep ? i.SeriesPrimaryImageTag : (i.ImageTags || {}).Primary, px = o.px || 360, p = (i.UserData || {}).PlayedPercentage;
    var u = o.breit ? ((i.ImageTags || {}).Thumb ? bild(i.Id, 'Thumb', i.ImageTags.Thumb, 480) : quer(i, 480)) : t ? bild(ep ? i.SeriesId : i.Id, 'Primary', t, px) : quer(i, 480);
    var in10 = !o.nr && !o.gross && ['Movie', 'Series'].some(function (x) { return ((top10 || {})[x] || []).indexOf(i.Id) >= 0; });
    var s = i.Type === 'Series' && neu(i.DateLastMediaAdded, 10) && !neu(i.DateCreated, 10) ? 'Neue Folgen' : !ep && i.Type !== 'BoxSet' && neu(i.DateCreated, 10) ? 'Neu' : '', name = (i.SeriesName ? i.SeriesName + ': ' : '') + i.Name;
    var k = el('<a class="tk bf-f' + (o.gross ? ' t10' : '') + (o.breit ? ' breit' : '') + '" tabindex="-1" href="' + esc(link(i)) + '" aria-label="' + esc((o.gross ? 'Platz ' + o.gross + ': ' : '') + name) + '">' + (o.gross ? '<b class="zi z' + o.gross + '" data-n="' + o.gross + '" aria-hidden="true">' + o.gross + '</b>' : '') +
      '<span class="b">' + (u ? '<img alt="" data-src="' + esc(u) + '">' : '<b>' + esc(i.SeriesName || i.Name) + '</b>') + (o.nr ? '<span class="nr">' + o.nr + '</span>' : in10 ? '<span class="top">TOP<br>10</span>' : '') + (s && !p ? '<span class="sch">' + s + '</span>' : '') +
      (i.Type === 'Episode' && i.IndexNumber != null ? '<span class="sf">S' + i.ParentIndexNumber + ':F' + i.IndexNumber + '</span>' : '') + (p ? '<span class="fo"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</span></a>');
    var f = t && !o.breit && !ep ? bfFarbe(i, t) : ''; if (f) { k.querySelector('.b').style.backgroundColor = f; }
    k.bfItem = i; k.addEventListener('click', function () { ttStub[i.Id] = i; }); return k;
  }
  function tvBilder(z, bis) { /* z = Element mit Kacheln als Kinder: Bilder bis Nummer bis holen */
    var k = z.children, n, g; for (n = z.bfBis || 0; n < k.length && n < bis; n++) { g = k[n].querySelector('img[data-src]'); if (g) { g.src = g.getAttribute('data-src'); g.removeAttribute('data-src'); } }
    z.bfBis = Math.max(z.bfBis || 0, Math.min(n, k.length));
  }
  function tsKacheln(S, l, nummern) {
    l.forEach(function (i, n) { if (!S.ids[i.Id]) { S.ids[i.Id] = 1; S.ra.appendChild(tvKachel(i, { nr: nummern ? n + 1 : 0, px: 360 })); } });
    tsBilder(S);
  }
  function tsBilder(S) { var h = window.innerHeight, zh = S.ra.firstChild ? S.ra.firstChild.offsetHeight || h * .4 : h * .4; tvBilder(S.ra, 4 * (Math.ceil((S.re.scrollTop + h) / zh) + 2)); }
  function tsBeliebt(S) { /* Top 10 Filme und Serien abwechselnd, danach gut bewertete Titel */
    var e = S.basis = { h: 'Beliebte Suchen', l: [] }, lauf2 = ++S.lauf; S.quelle = e; S.h.textContent = e.h; S.fertig = true;
    Promise.all([top10Lauf.then(function () { var f = (top10 || {}).Movie || [], s = (top10 || {}).Series || [], ids = [], n; for (n = 0; n < 10; n++) { if (f[n]) { ids.push(f[n]); } if (s[n]) { ids.push(s[n]); } } return ids.length ? nachIds(ids) : []; }).then(null, function () { return []; }),
      hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'CommunityRating', SortOrder: 'Descending', MinCommunityRating: 7, Limit: 40 }).then(null, function () { return []; })]).then(function (r) {
      e.l = r[0].concat(r[1].filter(function (x) { return !r[0].some(function (y) { return y.Id === x.Id; }); }));
      if (S.lauf !== lauf2) { return; } S.quelle = null; tsQuelle(S, e);
    });
  }

  /* Suchen */
  function tsTippe(S, t) {
    var neuT = t === 'weg' ? S.text.slice(0, -1) : S.text.length < 40 ? (S.text + t).replace(/^ +/, '').replace(/ {2,}/g, ' ') : S.text;
    if (neuT === S.text) { return; } S.text = neuT; tsText(S); clearTimeout(S.suchUhr); clearTimeout(S.uhr); S.sLauf = (S.sLauf || 0) + 1;
    if (!S.text.trim()) { tsGenres(S); if (S.beliebt || (S.basis && S.basis.h === 'Beliebte Suchen')) { S.quelle = null; tsQuelle(S, S.beliebt || S.basis); S.basis = S.beliebt || S.basis; } return; }
    if (!S.beliebt) { S.beliebt = S.basis; }
    S.suchUhr = setTimeout(function () { tsSuchen(S, S.text.trim(), S.sLauf); }, 300);
  }
  function tsRang(n, t) { n = tsGlatt(n); t = tsGlatt(t); return n === t ? 0 : n.indexOf(t) === 0 ? 1 : (' ' + n).indexOf(' ' + t) >= 0 ? 2 : 3; }
  function tsGlatt(s) { s = String(s).toLowerCase(); return (s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s).replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function tsSuchen(S, t, sl) {
    var A = api(), uid = A.getCurrentUserId(), q = { IncludeItemTypes: 'Movie,Series', Limit: 60 };
    function titel(x) { var o = {}, k; for (k in q) { o[k] = q[k]; } o.searchTerm = x; return hole(o); }
    /* ohne Umlaut-Tasten: „koenig“ findet auch „König“ */
    var um = t.replace(/([aou])e/gi, '$1');
    titel(t).then(function (l) { return l.length || um === t ? l : titel(um); }).then(function (l) {
      if (S.sLauf !== sl) { return; }
      l = l.map(function (i, n) { return [tsRang(i.Name, t), n, i]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
      var e = S.basis = { h: 'Ergebnisse für „' + t + '“', l: l, leer: 'Zu „' + t + '“ wurde nichts gefunden. Probiere einen anderen Titel, eine Person oder ein Genre.' };
      var pers = [];
      var gen = GENRES.filter(function (g) { return tsRang(spGen(g[0]), t) < 3; }).slice(0, 3).map(function (g) { var x = tsGenreE(g); x.i = 'category'; return x; });
      function zeigen() {
        var fi = S.w.parentNode && S.ls.contains(document.activeElement) ? Array.prototype.indexOf.call(S.ls.children, document.activeElement) : -1;
        tsListe(S, gen.concat(l.slice(0, 6).map(function (i) { return { n: i.Name + (l.some(function (x) { return x !== i && x.Name === i.Name; }) && i.ProductionYear ? ' (' + i.ProductionYear + ')' : ''), i: i.Type === 'Series' ? 'tv' : 'movie', zu: link(i), titel: i }; })).concat(pers));
        if (fi >= 0) { tsFokus(S.ls.children[Math.min(fi, S.ls.children.length - 1)] || S.ta.children[2]); }
      }
      S.quelle = null; tsQuelle(S, e); zeigen();
      if (t.length < 2) { return; }
      A.getPeople(uid, { searchTerm: t, Limit: 12 }).then(function (r) {
        var p = (r.Items || r || []).map(function (x, n) { return [tsRang(x.Name, t), n, x]; }).filter(function (x) { return x[0] < 3; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, 6).map(function (x) { return x[2]; });
        /* nur Personen, zu denen es fuer diesen Benutzer auch Titel gibt */
        return Promise.all(p.map(function (x) { return hole({ PersonIds: x.Id, IncludeItemTypes: 'Movie,Series', Limit: 1 }).then(function (y) { return y.length ? { n: x.Name, i: 'person', h: 'Titel mit ' + x.Name, q: { PersonIds: x.Id, IncludeItemTypes: 'Movie,Series', SortBy: 'PremiereDate', SortOrder: 'Descending' } } : null; }, function () { return null; }); }));
      }).then(function (p) {
        p = p.filter(Boolean).slice(0, 4); if (S.sLauf !== sl || !p.length) { return; } var aktiv = S.quelle; pers = p; zeigen();
        if (!l.length && aktiv === e && !S.ra.contains(document.activeElement)) { S.quelle = null; tsQuelle(S, p[0], S.ls.querySelectorAll('.lz')[gen.length]); } /* nur eine Person passt -> gleich ihre Titel zeigen */
      }, function () {});
    }, function () { if (S.sLauf === sl) { S.quelle = null; tsQuelle(S, { h: 'Ergebnisse für „' + t + '“', l: [], leer: 'Die Suche antwortet gerade nicht.' }); } });
  }

  /* Bedienung */
  function tsBeiFokus(S, f) {
    clearTimeout(S.uhr);
    if (f.bfSatz) { S.wp.textContent = f.bfSatz.filter(Boolean).join(' · '); }
    if (f.bfE) {
      var e = f.bfE.zu ? S.basis : f.bfE; if (S.quelle !== e) { S.uhr = setTimeout(function () { if (S.fokus === f) { tsQuelle(S, e, f.bfE.zu ? null : f); } }, 380); }
    } else if (S.ta && S.ta.contains(f) && S.basis && S.quelle !== S.basis && S.basis.l.length) { S.uhr = setTimeout(function () { tsQuelle(S, S.basis); }, 380); }
  }
  function tsKlick(e) {
    var f = e.target.closest && e.target.closest('.bf-f'), S = tsS; if (!f || !S) { return; }
    if (f.getAttribute('data-t')) { e.preventDefault(); tsTippe(S, f.getAttribute('data-t')); if (f !== document.activeElement) { f.focus({ preventScroll: true }); } return; }
    if (f.bfE) { if (f.bfE.zu) { S.fokus = f; ttStub[f.bfE.titel.Id] = f.bfE.titel; location.hash = f.bfE.zu; } else { tsQuelle(S, f.bfE, f); } }
  }
  function tsZeileZeigen(S, z) { var a = z.offsetTop, b = a + z.offsetHeight, L = S.ls; if (a < L.scrollTop + 8) { L.scrollTop = Math.max(0, a - z.offsetHeight); } else if (b > L.scrollTop + L.clientHeight - z.offsetHeight) { L.scrollTop = b - L.clientHeight + z.offsetHeight; } }
  function tsHin(S, z, schnell) {
    if (!z) { return; } z.focus({ preventScroll: true });
    if (S.ls.contains(z)) { tsZeileZeigen(S, z); } else if (S.ra.contains(z)) {
      var y = z.offsetTop < S.ra.offsetTop + 10 ? 0 : z.offsetTop - Math.round(window.innerHeight * .05);
      if (schnell || !S.re.scrollTo) { S.re.scrollTop = y; } else { S.re.scrollTo({ top: y, behavior: 'smooth' }); }
      tvBilder(S.ra, Array.prototype.indexOf.call(S.ra.children, z) + 14);
    }
  }
  function tsLinks(S) { /* zurueck in die linke Spalte: dorthin, wo man war */
    var z = S.links && S.li.contains(S.links) ? S.links : null; return z || S.ls.querySelector('.an') || (S.ta ? S.ta.children[2] : S.ls.firstChild);
  }
  function tsRechts(S) { /* erstes sichtbares Plakat, bzw. das zuletzt gewaehlte */
    var k = S.ra.children, n; if (S.rechts && S.ra.contains(S.rechts) && S.rechtsLauf === S.lauf) { return S.rechts; }
    for (n = 0; n < k.length; n++) { if (k[n].offsetTop >= S.re.scrollTop) { return k[n]; } } return k[0];
  }
  function tsTaste(e) {
    var S = tsS; if (!S || !S.w.parentNode || !tv() || e.ctrlKey || e.altKey || e.metaKey) { return; }
    var a = document.activeElement, c = e.keyCode, r = { 37: 'l', 38: 'h', 39: 'r', 40: 'u' }[c] || { ArrowLeft: 'l', ArrowUp: 'h', ArrowRight: 'r', ArrowDown: 'u' }[e.key];
    if (tsOffen()) { return; } /* offenes Menue oder Dialog hat Vorrang */
    if (!S.w.contains(a)) { tsFokusHalten(); a = document.activeElement; if (!S.w.contains(a)) { return; } }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (c === 13 || e.key === 'Enter') { halt(); if (!e.repeat || a.getAttribute('data-t') === 'weg') { a.click(); } return; }
    if (S.ta && e.key === 'Backspace' && S.text) { halt(); if (!S.ta.contains(a)) { S.ta.children[1].focus({ preventScroll: true }); } tsTippe(S, 'weg'); return; }
    if (S.ta && e.key && e.key.length === 1 && (e.key !== ' ' || S.text)) { halt(); if (!S.ta.contains(a)) { S.ta.children[2].focus({ preventScroll: true }); } tsTippe(S, e.key.toLowerCase()); return; }
    if (!r) { return; } halt();
    var z = null, n, v, oben = e.repeat ? null : 'menue'; /* ganz oben geht „hoch“ in die Leiste */
    if (S.ra.contains(a)) {
      n = Array.prototype.indexOf.call(S.ra.children, a); v = S.ra.children;
      if (r === 'l') { z = n % 4 ? v[n - 1] : tsLinks(S); } else if (r === 'r') { z = n % 4 < 3 ? v[n + 1] : null; } else if (r === 'h') { z = v[n - 4] || oben; } else { z = v[n + 4] || (Math.floor(n / 4) < Math.floor((v.length - 1) / 4) ? v[v.length - 1] : null); }
      if (z && z.nodeType && S.ra.contains(z)) { S.rechts = z; S.rechtsLauf = S.lauf; }
    } else {
      S.links = a;
      if (S.ta && S.ta.contains(a)) {
        v = S.ta.children; n = Array.prototype.indexOf.call(v, a);
        if (n < 2) { z = r === 'l' ? (n ? v[0] : null) : r === 'r' ? (n ? 'rechts' : v[1]) : r === 'u' ? v[n ? 6 : 2] : oben; } else {
          var sp = (n - 2) % 6; z = r === 'l' ? (sp ? v[n - 1] : null) : r === 'r' ? (sp < 5 ? v[n + 1] : 'rechts') : r === 'h' ? (n < 8 ? v[sp < 3 ? 0 : 1] : v[n - 6]) : v[n + 6] || S.ls.firstChild;
        }
      } else if (r === 'l') { return; } else if (r === 'r') { z = 'rechts'; if (a.bfE && S.quelle !== (a.bfE.zu ? S.basis : a.bfE)) { tsQuelle(S, a.bfE.zu ? S.basis : a.bfE, a.bfE.zu ? null : a); return; } } else { z = r === 'u' ? a.nextElementSibling : a.previousElementSibling || (S.ta ? S.ta.children[S.taUnten || 32] : oben); }
      if (S.ta && S.ta.contains(a) && z && z.nodeType && S.ls.contains(z)) { S.taUnten = Array.prototype.indexOf.call(S.ta.children, a); }
    }
    if (z === 'menue') { if (typeof tvAuf === 'function') { tvAuf(); } return; }
    if (z === 'rechts') { z = tsRechts(S); if (S.leeren || !z) { return; } if (z) { S.rechts = z; S.rechtsLauf = S.lauf; } }
    tsHin(S, z, e.repeat);
  }
  window.addEventListener('keydown', tsTaste, true);
