  /* ═══ Suche (PC: Feld im Menü + Kachelraster, Handy: Liste + Plakatraster) ═══ */
  var suS = null, suMerk = [], suFeld = null, suTop = null;
  function suGlatt(s) { s = String(s == null ? '' : s).toLowerCase(); return (s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s).replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').replace(/([aou])e/g, '$1').trim(); }
  function suRang(n, t) { n = suGlatt(n); t = suGlatt(t); return n === t ? 0 : n.indexOf(t) === 0 ? 1 : (' ' + n).indexOf(' ' + t) >= 0 ? 2 : 3; }
  function suSort(l, t) { return l.map(function (i, n) { return [suRang(i.Name, t), n, i]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); }
  function suHier() { return typeof adr === 'function' ? adr() : location.hash; }
  function suWert(k) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(suHier()); try { return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; } catch (e) { return ''; } }
  function suAdr(o) { var a = []; ['q', 'g', 'p', 'n'].forEach(function (k) { if (o[k] !== undefined && o[k] !== '') { a.push(k + '=' + encodeURIComponent(o[k])); } }); return '#/search' + (a.length ? '?' + a.join('&') : ''); }
  function suFeldBau(k) {
    var f = el('<label class="bf-sf ' + k + '">' + icon('search') + '<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Suche" placeholder="' + (k === 'inn' ? 'Serien, Filme, Personen …' : 'Titel, Personen, Genres') + '"><button type="button" aria-label="Löschen">' + icon('close') + '</button></label>'), i = f.querySelector('input');
    i.addEventListener('input', function () { suTippe(i.value); });
    ['keydown', 'keyup', 'keypress'].forEach(function (e) { i.addEventListener(e, function (x) { x.stopPropagation(); if (e !== 'keydown') { return; } if (x.key === 'Enter') { i.blur(); } else if (x.key === 'Escape') { if (i.value) { suTippe(''); } else { history.back(); } } }); });
    f.querySelector('button').onclick = function (e) { e.preventDefault(); suTippe(''); i.focus(); };
    return f;
  }
  function suSync() { Array.prototype.forEach.call(document.querySelectorAll('.bf-sf'), function (f) { var i = f.querySelector('input'), t = suS ? suS.t : ''; if (i.value !== t) { i.value = t; } f.classList.toggle('voll', !!t); }); }
  function suche() {
    var h = suHier(), an = !!api() && /^#\/search(\?|$)/.test(h) && !/[?&]bf=/.test(h);
    H.classList.toggle('bf-su', an);
    if (!an) { if (suS) { suWeg(); } return; }
    /* Feld in der Kopfzeile (React kann es beim Neuzeichnen entfernen) */
    var lupe = document.querySelector('.MuiAppBar-root a.bf-suche');
    if (lupe && !lupe.parentNode.querySelector('.bf-sf')) { suFeld = suFeld || suFeldBau('kopf'); lupe.parentNode.insertBefore(suFeld, lupe); }
    if (!suS || suS.key !== h) { suWeg(); suAuf(); }
  }
  function suWeg() {
    if (!suS) { return; } var s = suS; suS = null; s.zeit = Date.now(); clearTimeout(s.uhr);
    if (s.w.parentNode) { s.w.parentNode.removeChild(s.w); } suMerk = suMerk.filter(function (x) { return x.key !== s.key; }).slice(-4); suMerk.push(s);
  }
  function suAuf() {
    var key = suHier(), alt = suMerk.filter(function (x) { return x.key === key && Date.now() - x.zeit < 6e5; })[0];
    if (alt) { suS = alt; document.body.appendChild(alt.w); alt.w.scrollTop = alt.y; suSync(); return; }
    var w = el('<div id="bf-sus"><div class="erg"></div></div>'), S = suS = { key: key, w: w, lauf: 0, t: suWert('q') || suWert('query'), e: w.firstChild };
    S.y = 0; w.addEventListener('scroll', function () { if (w.offsetHeight) { S.y = w.scrollTop; } }, { passive: true });
    w.insertBefore(suFeldBau('inn'), S.e); document.body.appendChild(w); suSync(); suZeige(S);
    if (!mob() && !suWert('g') && !suWert('p')) { var f = window.innerWidth >= 900 && suFeld ? suFeld : w.firstChild; setTimeout(function () { f.querySelector('input').focus(); }, 60); }
  }
  function suTippe(t) {
    var S = suS; if (!S) { return; } S.t = t; suSync(); clearTimeout(S.uhr);
    if (suHier() === location.hash) { var neuA = suAdr({ q: t.trim() }); S.key = neuA; try { history.replaceState(history.state, '', neuA); S.key = location.hash; } catch (e) {} }
    S.uhr = setTimeout(function () { if (suS === S) { S.w.scrollTop = 0; suZeige(S); } }, t.trim() ? 260 : 0);
  }
  /* Querformat-Kachel mit Vorschau beim Überfahren */
  function suKarte(i, unter) {
    var u = i.UserData || {}, l = i.Type === 'Episode' ? '' : logo(i, 300), in10 = top10 && ((top10.Movie || []).indexOf(i.Id) >= 0 || (top10.Series || []).indexOf(i.Id) >= 0);
    var k = el('<div class="bf-sk" data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '') + '><a class="b" href="' + esc(link(i)) + '" aria-label="' + esc((i.SeriesName ? i.SeriesName + ': ' : '') + i.Name) + '"><img class="g" alt="" loading="lazy" src="' + esc(quer(i, 640)) + '">' +
      (l ? '<img class="lg" alt="" loading="lazy" src="' + esc(l) + '">' : unter ? '' : '<b>' + esc(i.Name) + '</b>') + (in10 ? '<span class="top">TOP<br>10</span>' : '') + (u.PlayedPercentage ? '<span class="fort"><i style="width:' + Math.min(100, u.PlayedPercentage) + '%"></i></span>' : '') + '</a>' +
      (unter ? '<div class="un"><b>' + esc(i.SeriesName || i.Name) + '</b><span>' + esc(unter) + '</span></div>' : '<div class="hu"><div class="kn"><button class="bf-rund play itemAction" data-action="resume" title="Abspielen">' + icon('play_arrow') + '</button><button class="bf-rund liste" title="Meine Liste">' + icon(u.IsFavorite ? 'check' : 'add') + '</button>' + lbKnopf(i) + '<a class="bf-rund mehr" href="' + esc(link(i)) + '" title="Mehr Infos">' + icon('expand_more') + '</a></div>' + meta(i) + '<div class="gn">' + (i.Genres || []).slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</div></div>') + '</div>');
    k.bfItem = i; return k;
  }
  /* Handy: Zeile mit Vorschaubild, Titel und Abspielknopf */
  function suZeile(i) {
    var l = logo(i, 300), k = el('<div class="bf-sk bf-sz" data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"><a href="' + esc(link(i)) + '"><span class="b"><img class="g" alt="" loading="lazy" src="' + esc(quer(i, 480)) + '">' + (l ? '<img class="lg" alt="" loading="lazy" src="' + esc(l) + '">' : '') + '</span><b>' + esc(i.Name) + '</b></a><button class="itemAction" data-action="resume" aria-label="Abspielen">' + icon('play_circle_outline') + '</button></div>');
    k.bfItem = i; return k;
  }
  function suBand(k) { return el('<div is="emby-itemscontainer" class="itemsContainer ' + k + '"></div>'); }
  function suTitel(l) { var b, handy = mob() || window.innerWidth < 900; b = suBand(handy ? 'bf-gitter' : 'bf-sr'); l.forEach(function (i) { b.appendChild(handy ? kachel(i) : suKarte(i)); }); return b; }
  function suAbs(titel, inhalt, k) { var s = el('<section class="' + (k || '') + '">' + (titel ? '<h2>' + titel + '</h2>' : '') + '</section>'); if (inhalt) { s.appendChild(inhalt); } return s; }
  function suWege(l, vor, an) {
    var d = el('<div class="wg">' + (vor ? '<span>' + vor + '</span>' : '') + '</div>');
    l.forEach(function (x, n) { d.appendChild(el('<a' + (n === an ? ' class="an"' : '') + ' href="' + esc(x[1]) + '">' + esc(x[0]) + '</a>')); }); return d;
  }
  function suBeliebt() {
    if (!suTop) {
      suTop = Promise.all([top10Lauf.then(function () { var f = (top10 || {}).Movie || [], s = (top10 || {}).Series || [], ids = [], n; for (n = 0; n < 10; n++) { if (s[n]) { ids.push(s[n]); } if (f[n]) { ids.push(f[n]); } } return ids.length ? nachIds(ids) : []; }),
        hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'CommunityRating', SortOrder: 'Descending', MinCommunityRating: 7, Limit: 40, ImageTypes: 'Backdrop' })]).then(function (r) { return r[0].concat(r[1].filter(function (x) { return !r[0].some(function (y) { return y.Id === x.Id; }); })).filter(function (x) { return quer(x, 10); }).slice(0, 36); });
      suTop.then(null, function () { suTop = null; }); setTimeout(function () { suTop = null; }, 6e5);
    }
    return suTop;
  }
  function suZeige(S) {
    var lauf2 = ++S.lauf, t = S.t.trim(), g = suWert('g'), p = suWert('p');
    function gilt() { return S.lauf === lauf2; }
    if (g !== '' && GENRES[g]) { S.e.innerHTML = ''; var gw = suWege(GENRES.map(function (x, n) { return [x[0], suAdr({ g: n })]; }), '', +g); S.e.appendChild(gw); if (gw.scrollWidth > gw.clientWidth) { gw.scrollLeft = gw.children[g].offsetLeft - 14; } return suEndlos(S, GENRES[g][0], { Genres: GENRES[g][1], SortBy: 'CommunityRating', SortOrder: 'Descending' }, gilt); }
    if (p) { S.e.innerHTML = ''; return suEndlos(S, 'Titel mit ' + esc(suWert('n')), { PersonIds: p, SortBy: 'PremiereDate', SortOrder: 'Descending' }, gilt); }
    if (!t) {
      S.e.innerHTML = ''; S.e.appendChild(suWege(GENRES.map(function (x, n) { return [x[0], suAdr({ g: n })]; })));
      var s0 = suAbs(mob() ? 'Empfohlene Serien und Filme' : 'Beliebt auf Blokiflix', el('<div class="wart">' + new Array(13).join('<i></i>') + '</div>')); S.e.appendChild(s0);
      suBeliebt().then(function (l) { if (!gilt()) { return; } var b; if (mob()) { b = suBand('bf-szl'); l.forEach(function (i) { b.appendChild(suZeile(i)); }); } else { b = suTitel(l); } s0.replaceChild(b, s0.lastChild); }, function () { if (gilt()) { S.e.removeChild(s0); } });
      return;
    }
    S.w.classList.add('sucht');
    var A = api(), uid = A.getCurrentUserId(), um = t.replace(/([aou])e/gi, '$1');
    function such(x, typ, n) { return hole({ searchTerm: x, IncludeItemTypes: typ, Limit: n, Fields: FELDER + ',MediaStreams' }); }
    such(t, 'Movie,Series', 60).then(function (l) { return l.length || um === t ? l : such(um, 'Movie,Series', 60); }).then(function (l) {
      if (!gilt()) { return; } l = suSort(l, t); S.w.classList.remove('sucht'); S.e.innerHTML = ''; S.w.scrollTop = 0;
      var o = {}; ['wege', 'titel', 'genre', 'mit', 'wunsch', 'aehnlich', 'personen', 'folgen', 'sammlungen', 'tv'].forEach(function (k) { o[k] = el('<div class="t-' + k + '"></div>'); S.e.appendChild(o[k]); });
      var w = GENRES.map(function (x, n) { return [x[0], suAdr({ g: n })]; }).filter(function (x) { return t.length > 1 && suRang(spGen(x[0]), t) < 3; }), wp = [], ws = [];
      function wege() { var da = {}, tl = l.slice(0, 8).map(function (i) { return [i.Name, link(i)]; }), a = (l.length > 5 ? w.concat(ws, tl, wp) : w.concat(wp, ws, tl)).filter(function (x) { if (da[x[0]]) { return false; } da[x[0]] = 1; return true; }).slice(0, 14); o.wege.innerHTML = ''; if (a.length) { o.wege.appendChild(suWege(a, 'Titel entdecken zu:')); } }
      wege();
      if (l.length) { o.titel.appendChild(suAbs(mob() ? 'Filme und Serien' : '', suTitel(l))); }
      /* Ohne eigene Treffer: Hinweis und Anfrage-Titel oben; sobald Genre- oder Personentreffer da sind, stehen die Anfrage-Titel darunter */
      var wz = null; /* null = Antwort steht aus, sonst Zahl der anfragbaren Titel */
      function lege() {
        if (l.length || !gilt()) { return; } var eigen = o.genre.firstChild || o.mit.firstChild;
        S.e.insertBefore(o.wunsch, eigen ? o.aehnlich : o.titel.nextSibling);
        o.titel.innerHTML = eigen ? '' : wz === null ? '<div class="nix kurz"><p>Einen Moment …</p></div>' : wz ? '<div class="nix kurz"><p>„' + esc(t) + '“ gibt es hier noch nicht. Du kannst es gleich anfragen:</p></div>' : '<div class="nix"><p>Zu „' + esc(t) + '“ gibt es hier keinen Film und keine Serie.</p><ul><li>Prüfe die Schreibweise</li><li>Suche nach einer Schauspielerin oder einem Schauspieler</li><li>Suche nach einem Genre, zum Beispiel Komödien oder Thriller</li></ul></div>';
      }
      if (t.length < 2) { wz = 0; lege(); return; }
      lege();
      var ge = t.length > 2 ? GENRES.filter(function (x) { return suRang(spGen(x[0]), t) < 2; })[0] : null;
      if (ge) { hole({ IncludeItemTypes: 'Movie,Series', Genres: ge[1], SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 36, Fields: FELDER }).then(function (x) { if (gilt() && x.length) { o.genre.appendChild(suAbs(ge[0], suTitel(x))); lege(); } }, function () {}); }
      such(t, 'Episode', 24).then(function (x) { x = suSort(x, t).filter(function (i) { return i.ParentIndexNumber && i.LocationType !== 'Virtual' && suRang(i.Name, t) < 3 && quer(i, 10); }).slice(0, 12); if (!gilt() || !x.length) { return; } var b = suBand('bf-sr'); x.forEach(function (i) { b.appendChild(suKarte(i, 'S' + i.ParentIndexNumber + ' F' + i.IndexNumber + ' · ' + i.Name)); }); o.folgen.appendChild(suAbs('Folgen', b)); }, function () {});
      such(t, 'BoxSet', 12).then(function (x) { x = x.filter(function (i) { return suRang(i.Name, t) < 3; }); if (!gilt() || !x.length) { return; } ws = x.slice(0, 3).map(function (i) { return [i.Name, link(i)]; }); wege(); o.sammlungen.appendChild(suAbs('Sammlungen', suTitel(x))); }, function () {});
      function nah() { if (!l.length || l.length > 8) { return; } aehnlich(A, uid, l[0]).then(function (x) { x = x.filter(function (y) { return !l.some(function (z) { return z.Id === y.Id; }) && quer(y, 10); }).slice(0, 18); if (gilt() && x.length > 2) { o.aehnlich.appendChild(suAbs('Ähnlich wie „' + esc(l[0].Name) + '“', suTitel(x))); } }, function () {}); }
      if (t.length < 3) { nah(); } else { suPersonen(A, uid, t).then(function (r) {
        if (!gilt()) { return; } var x = r.p, mt = r.t.filter(function (y) { return !l.some(function (z) { return z.Id === y.Id; }); }); if (!x.length) { nah(); return; }
        wp = x.filter(function (q) { return l.length < 6 || q.bfN >= 3; }).slice(0, 5).map(function (q) { return [q.Name, ppAdr(q.Id)]; }); wege();
        var d = el('<div class="ps"></div>'); x.slice(0, 12).forEach(function (q) { var tg = (q.ImageTags || {}).Primary; d.appendChild(el('<a href="' + esc(ppAdr(q.Id)) + '"><i style="' + (tg ? css(bild(q.Id, 'Primary', tg, 240)) : '') + '">' + (tg ? '' : icon('person')) + '</i><span>' + esc(q.Name) + '</span></a>')); });
        o.personen.appendChild(suAbs('Personen', d));
        if (mt.length && (l.length < 6 || (l.length < 25 && x[0].bfN >= 4))) { var na = x.slice(0, 2).filter(function (q, n) { return !n || q.bfN >= 3; }).map(function (q) { return '<a href="' + esc(ppAdr(q.Id)) + '">' + esc(q.Name) + '</a>'; }); o.mit.appendChild(suAbs('Mit ' + na.join(x.length > 2 ? ', ' : ' und ') + (x.length > na.length ? ' und anderen' : ''), suTitel(mt.slice(0, 36)))); lege(); } else { nah(); }
      }).then(null, function () { if (gilt()) { nah(); } }); }
      hole({ searchTerm: t, IncludeItemTypes: 'LiveTvChannel,LiveTvProgram', Limit: 40, Fields: 'ChannelInfo' }).then(function (x) {
        var da = {}; x = x.filter(function (i) { return suRang(i.Name, t) < 3; }).sort(function (a, b) { return a.StartDate ? b.StartDate ? new Date(a.StartDate) - new Date(b.StartDate) : 1 : b.StartDate ? -1 : 0; }).filter(function (i) { var k = i.Name + (i.StartDate ? '' : i.Id); if (da[k]) { return false; } da[k] = 1; return true; }).slice(0, 9); if (!gilt() || !x.length) { return; } var d = el('<div class="tvl"></div>');
        x.forEach(function (i) { var s = i.StartDate && new Date(i.StartDate), z = i.Type === 'TvChannel' || !s ? 'Sender' + (i.ChannelNumber ? ' ' + i.ChannelNumber : '') : (s < Date.now() ? 'Läuft gerade' : s.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ', ' + s.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr') + (i.ChannelName ? ' · ' + i.ChannelName : ''); d.appendChild(el('<a href="' + esc(link(i)) + '">' + icon('live_tv') + '<span><b>' + esc(i.Name) + '</b><small>' + esc(z) + '</small></span></a>')); });
        o.tv.appendChild(suAbs('Im Fernsehen', d));
      }, function () {});
      wz = 0; lege();
    }, function () { if (gilt()) { S.w.classList.remove('sucht'); S.e.innerHTML = '<div class="nix"><p>Die Suche antwortet gerade nicht. Versuche es gleich noch einmal.</p></div>'; } });
  }
  /* Personen nach Zahl ihrer Titel hier (eine Abfrage statt einer je Person), dazu diese Titel */
  function suPersonen(A, uid, t) {
    return A.getPeople(uid, { searchTerm: t, Limit: 150 }).then(function (r) {
      var c = suSort((r.Items || []).filter(function (q) { return suRang(q.Name, t) < 3; }), t).slice(0, 40); if (!c.length) { return { p: [], t: [] }; }
      return hole({ PersonIds: c.map(function (q) { return q.Id; }).join(','), IncludeItemTypes: 'Movie,Series', SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 120, Fields: FELDER + ',People' }).then(function (l) {
        var z = {}; l.forEach(function (i) { var da = {}; (i.People || []).forEach(function (p, n) { if (!da[p.Id]) { da[p.Id] = 1; z[p.Id] = (z[p.Id] || 0) + (n < 8 ? 1.5 : 1); } }); });
        c.forEach(function (q) { q.bfN = z[q.Id] || 0; }); c = c.filter(function (q) { return q.bfN; }).sort(function (a, b) { return suRang(a.Name, t) - suRang(b.Name, t) || z[b.Id] - z[a.Id]; });
        var top = c.slice(0, 8).map(function (q) { return q.Id; });
        return { p: c, t: l.filter(function (i) { return quer(i, 10) && (i.People || []).slice(0, 12).some(function (p) { return top.indexOf(p.Id) >= 0; }); }) };
      });
    });
  }
  function suEndlos(S, titel, q, gilt) {
    var s = suAbs(titel), b = null, ab = 0, laedt = false, fertig = false, e = el('<div style="height:2px"></div>'); S.e.appendChild(s); S.e.appendChild(e);
    function mehr() {
      if (laedt || fertig || !gilt()) { return; } laedt = true; var o = { IncludeItemTypes: 'Movie,Series', StartIndex: ab, Limit: 48 }, k; for (k in q) { o[k] = q[k]; }
      hole(o).then(function (l) { if (!gilt()) { return; } if (!b) { b = suTitel(l); s.appendChild(b); } else { var n = suTitel(l); while (n.firstChild) { b.appendChild(n.firstChild); } } ab += 48; fertig = l.length < 48; laedt = false; if (!ab || !window.IntersectionObserver) { mehr(); } }, function () { laedt = false; });
    }
    if (window.IntersectionObserver) { new IntersectionObserver(function (x) { if (x[0].isIntersecting) { mehr(); } }, { root: S.w, rootMargin: '900px' }).observe(e); } mehr();
  }
  window.addEventListener('hashchange', function () { if (!tv()) { try { suche(); } catch (e) {} } });
