  /* ═══ Titelkarte + Folgenliste (ersetzt aufbauen/folgeHtml/folgenListe aus dem Grundskript) ═══ */
  function karteTon(d, url) { /* Farbton des Bildes als --kt an die Karte; untere Bildhaelfte zaehlt staerker, damit der Uebergang passt */
    if (!url) { return; } var im = new Image();
    im.onload = function () {
      try {
        var c = document.createElement('canvas'), x = c.getContext('2d'), r = 0, g = 0, b = 0, s = 0, p, n; c.width = 24; c.height = 14; x.drawImage(im, 0, 0, 24, 14); p = x.getImageData(0, 0, 24, 14).data;
        for (n = 0; n < p.length; n += 4) { var hi = Math.max(p[n], p[n + 1], p[n + 2]), lo = Math.min(p[n], p[n + 1], p[n + 2]), w = (hi - lo + 6) * (n / 96 > 6 ? 2 : 1); r += p[n] * w; g += p[n + 1] * w; b += p[n + 2] * w; s += w; }
        r /= s; g /= s; b /= s; var mi = Math.min(r, g, b) * .6, ma = Math.max(r, g, b, 1), k = Math.min(1.1, 66 / Math.max(1, ma - mi));
        var f = function (v) { return Math.round(16 + Math.max(0, v - mi) * k * .8); };
        d.style.setProperty('--kt', 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'); d.classList.add('farbe');
      } catch (e) {}
    }; im.src = url;
  }
  function minuten(t) { return Math.max(1, Math.round((t || 0) / 6e8)); }
  function daumen(b, i, A, uid, wert) { /* Daumen hoch/runter = Jellyfins "gefaellt mir / gefaellt mir nicht" */
    var u = i.UserData || (i.UserData = {}), an = u.Likes !== wert, d = b.closest('#bf-d');
    (an ? A.updateUserItemRating(uid, i.Id, wert) : A.clearUserItemRating(uid, i.Id)).then(function () {
      u.Likes = an ? wert : null; Array.prototype.forEach.call(d.querySelectorAll('.k-mag'), function (x) { x.classList.toggle('an', u.Likes === true); }); Array.prototype.forEach.call(d.querySelectorAll('.k-nicht'), function (x) { x.classList.toggle('an', u.Likes === false); });
      hinweis(!an ? 'Bewertung entfernt' : wert ? 'Gefällt dir' : 'Gefällt dir nicht');
    });
  }

  /* ── Folgen ── */
  /* Folge ohne Datei (LocationType Virtual): nicht abspielbar, statt der Laufzeit steht, wann sie kommt bzw. dass sie fehlt */
  function kaFehlt(f) { return !!f && f.LocationType === 'Virtual'; }
  function kaWann(f, tmdb) {
    var d = new Date(f.PremiereDate || ''), h = new Date();
    if (d > h) { return '<em>Kommt am ' + d.getDate() + '. ' + ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][d.getMonth()] + (d.getFullYear() === h.getFullYear() ? '' : ' ' + d.getFullYear()) + '</em>'; }
    return '<em>Noch nicht da</em>';
  }
  function folgeHtml(f, laden, akt, tmdb) {
    var u = f.UserData || {}, p = u.Played ? 100 : u.PlayedPercentage, b = quer(f, 400), nr = f.IndexNumber == null ? '' : f.IndexNumber;
    var x = kaFehlt(f);
    return '<div class="bf-folge' + (akt && akt === f.Id ? ' dran' : '') + '"><div class="' + (x ? 'bf-fk fehlt"' : 'itemAction bf-fk" tabindex="0" role="button" aria-label="' + esc((nr === '' ? '' : nr + '. ') + f.Name) + '" ' + abspielAttr(f)) + '><span class="nr">' + nr + '</span>' +
      '<div class="b">' + (b ? '<img alt="" loading="lazy" src="' + esc(b) + '">' : '') + (x ? '' : icon('play_arrow')) + '</div>' + (p && !x ? '<i class="f"><u style="width:' + Math.min(100, p) + '%"></u></i>' : '') +
      '<div class="t"><b>' + (nr === '' ? '' : '<span class="n2">' + nr + '. </span>') + esc(f.Name) + '</b>' + (x ? '<span class="kf-wann">' + kaWann(f, tmdb) + '</span>' : '<em>' + dauer(f.RunTimeTicks) + '</em>') + '</div><p>' + esc(f.Overview) + '</p></div>' +
      (laden && !x ? '<a class="dl" title="Herunterladen" ' + ladeAttr(f.Id) + '>' + icon('file_download') + '</a>' : '') + (x || tv() ? '' : '<button type="button" class="kf-ge" data-ge="' + esc(f.Id) + '" title="Auf Gerät übertragen">' + icon('cast') + '</button>') + '</div>';
  }
  /* Staffeln mit eigenem Namen: "Staffel 11 - Sabaody Archipel" -> ["Sabaody Archipel", "Staffel 11"], sonst [Name, ''] */
  function stTeile(s) {
    var n = String(s.Name || '').trim(), m = /^(?:Staffel|Season|Stagione)\s*0*(\d+)\s*[-\u2013\u2014:]\s*(\S.*)$/i.exec(n); if (m) { return [m[2], 'Staffel ' + m[1]]; }
    return !n || !(s.IndexNumber > 0) || /^(?:Staffel|Season|Stagione|Series|Book|Teil)?\s*[\d.]+$/i.test(n) ? [n, ''] : [n, 'Staffel ' + s.IndexNumber];
  }
  function stName(s) { var t = stTeile(s); return t[0] + (t[1] ? ' (' + t[1] + ')' : ''); }
  function staffelWahl(ort, st, jetzt, neu) { /* eigener Auswahlknopf statt <select>; PC: Liste darunter, Handy: ganzer Bildschirm */
    function zahl(s) { return s.ChildCount ? s.ChildCount + (s.ChildCount === 1 ? ' Folge' : ' Folgen') : ''; }
    if (st.length < 2) { ort.innerHTML = '<span class="eine">' + esc(stName(st[0])) + '</span>'; return; }
    ort.innerHTML = '<button type="button" class="stk" aria-haspopup="listbox" aria-expanded="false"><span></span><i></i></button>';
    var k = ort.firstChild, liste = null, uhr = 0;
    function schrift() { var s = st.filter(function (x) { return x.Id === jetzt; })[0]; k.firstChild.textContent = s ? stName(s) : 'Alle Folgen'; } schrift();
    function weg(fokus) {
      if (!liste) { return; } if (liste.parentNode) { liste.parentNode.removeChild(liste); } liste = null; clearInterval(uhr); k.setAttribute('aria-expanded', 'false');
      window.removeEventListener('keydown', taste, true); document.removeEventListener('mousedown', aussen, true); if (fokus) { k.focus(); }
    }
    function aussen(e) { if (liste && !liste.contains(e.target) && !k.contains(e.target)) { weg(false); } }
    function nimm(id) { weg(true); if (id !== jetzt) { jetzt = id; schrift(); neu(id); } }
    function taste(e) {
      if (!liste) { return; } var l = Array.prototype.slice.call(liste.querySelectorAll('[role="option"]')), n = l.indexOf(document.activeElement), t = e.key;
      if (!k.isConnected) { weg(false); return; }
      if (t === 'Tab') { weg(false); return; }
      if (['Escape', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].indexOf(t) < 0) { return; } e.preventDefault(); e.stopImmediatePropagation();
      if (t === 'Escape') { weg(true); } else if (t === 'Enter' || t === ' ') { if (n >= 0) { nimm(l[n].getAttribute('data-s')); } } else { l[t === 'Home' ? 0 : t === 'End' ? l.length - 1 : (n + (t === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }
    }
    function auf2() {
      var gross = window.innerWidth < 900, h = st.map(function (s) { return '<div role="option" tabindex="-1" data-s="' + esc(s.Id) + '" aria-selected="' + (s.Id === jetzt) + '"><b>' + esc(stName(s)) + '</b> <small>' + zahl(s) + '</small></div>'; }).join('') + '<hr><div role="option" tabindex="-1" data-s="alle" aria-selected="' + (jetzt === 'alle') + '"><b>Alle Folgen anzeigen</b></div>';
      if (gross) { liste = el('<div id="bf-sta" role="listbox" aria-label="Staffel"><div class="innen">' + h + '</div><button type="button" aria-label="Schließen">' + icon('close') + '</button></div>'); document.body.appendChild(liste); }
      else { liste = el('<div class="stl" role="listbox" aria-label="Staffel">' + h + '</div>'); ort.appendChild(liste); }
      liste.addEventListener('click', function (e) { var o = e.target.closest('[role="option"]'); e.stopPropagation(); if (o) { nimm(o.getAttribute('data-s')); } else if (gross) { weg(true); } });
      k.setAttribute('aria-expanded', 'true'); var an = liste.querySelector('[aria-selected="true"]') || liste.querySelector('[role="option"]'), z = gross ? liste.firstChild : liste; z.scrollTop = an.offsetTop - z.clientHeight / 2 + an.offsetHeight / 2; an.focus({ preventScroll: true });
      window.addEventListener('keydown', taste, true); document.addEventListener('mousedown', aussen, true);
      uhr = setInterval(function () { if (!k.isConnected || !k.offsetWidth) { weg(false); } }, 150);
    }
    k.onclick = function (e) { e.stopPropagation(); if (liste) { weg(false); } else { auf2(); } };
    k.onkeydown = function (e) { if (e.key === 'ArrowDown' && !liste) { e.preventDefault(); auf2(); } };
  }
  function folgenListe(A, uid, i, d, st, wahl, laden, gilt, akt) {
    if (!st.length) { return Promise.resolve(); }
    d.innerHTML = '<div class="kopf"><h2>Folgen</h2><div class="sw"></div><button type="button" class="info" title="Über diese Staffel">i</button></div><p class="stinfo"></p><div is="emby-itemscontainer" class="bf-liste itemsContainer"></div>';
    var l = d.querySelector('.bf-liste'), si = d.querySelector('.stinfo'), echte = st.filter(function (x) { return x.IndexNumber > 0; }), imPlayer = !!d.closest('#bf-pf'), lauf3 = 0;
    var start = wahl && st.some(function (x) { return x.Id === wahl; }) ? wahl : (echte[0] || st[0]).Id;
    d.querySelector('.info').onclick = function () { si.classList.toggle('an'); };
    var tmdb = +((i.ProviderIds || {}).Tmdb || 0);
    l.addEventListener('click', function (e) { if (e.target.closest('.bf-fk.fehlt')) { e.preventDefault(); e.stopPropagation(); } });
    function mehrKnopf(z, n) { /* lange Staffeln: erst 10 Folgen (die aktuelle bleibt sichtbar), Rest per Pfeil */
      var f = Array.prototype.slice.call(z.querySelectorAll('.bf-folge')), dran = f.map(function (x) { return x.classList.contains('dran'); }).indexOf(true), bis = Math.max(n, dran + 2), b;
      if (imPlayer || window.innerWidth < 900 || f.length <= bis + 2) { return; }
      f.slice(bis).forEach(function (x) { x.classList.add('zu'); });
      b = el('<div class="bf-mehr"><button type="button" class="bf-rund" title="Mehr anzeigen" aria-expanded="false">' + icon('expand_more') + '</button></div>'); z.appendChild(b);
      b.firstChild.onclick = function (e) {
        e.stopPropagation(); var auf3 = b.classList.toggle('offen'); f.slice(bis).forEach(function (x) { x.classList.toggle('zu', !auf3); }); this.title = auf3 ? 'Weniger anzeigen' : 'Mehr anzeigen'; this.setAttribute('aria-expanded', auf3); if (!auf3) { f[bis - 1].scrollIntoView({ block: 'center' }); }
      };
    }
    function lade(sid) {
      var x = st.filter(function (q) { return q.Id === sid; })[0];
      var n = ++lauf3, o = { userId: uid, Fields: 'Overview' }; l.style.opacity = .4; if (x) { o.seasonId = sid; } d.classList.toggle('alle', !x);
      si.textContent = [x ? stName(x) : i.Name || 'Alle Folgen', x && jahr(x), x && x.ChildCount ? x.ChildCount + ' Folgen' : ''].filter(Boolean).join(' · ') + ((x && x.Overview) || i.Overview ? ' – ' + ((x && x.Overview) || i.Overview) : '');
      return A.getEpisodes(i.Id, o).then(function (e) {
        if (!gilt() || n !== lauf3) { return; } var f = e.Items || [];
        if (x) { l.innerHTML = f.map(function (y) { return folgeHtml(y, laden, akt); }).join(''); }
        else { l.innerHTML = st.map(function (s) { var g = f.filter(function (y) { return y.SeasonId === s.Id; }); return g.length ? '<h3 class="stt">' + esc(stName(s)) + '</h3>' + g.map(function (y) { return folgeHtml(y, laden, akt); }).join('') : ''; }).join(''); }
        l.style.opacity = 1; if (x) { mehrKnopf(l, 10); }
      }, function () { if (n === lauf3) { l.style.opacity = 1; l.innerHTML = '<p class="leer">Die Folgen konnten nicht geladen werden.</p>'; } });
    }
    staffelWahl(d.querySelector('.sw'), st, start, lade);
    l.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList.contains('bf-fk')) { e.target.click(); } });
    return lade(start);
  }

  /* ── Trailer, Details, Plakatreihen (Trailer, Weitere Details, dann erst andere Titel) ── */
  function trailerHtml(l, namen, film) {
    return '<h2>Trailer' + (l.length > 3 ? '<button type="button" class="alle">Alle ' + l.length + ' anzeigen</button>' : '') + '</h2><div class="trailer">' + l.map(function (t) {
      var n = namen[t] || 'Trailer'; if (n.toLowerCase().indexOf(film.toLowerCase()) === 0) { n = n.slice(film.length).replace(/^[\s:|\u2013\u2014-]+/, '') || 'Trailer'; } return '<div class="tk"><button type="button" data-yt="' + t + '" aria-label="' + esc(n) + ' ansehen" style="background-image:url(https://i.ytimg.com/vi/' + t + '/hqdefault.jpg)">' + icon('play_arrow') + '</button><b>' + esc(n) + '</b></div>';
    }).join('') + '</div>';
  }
  function dZeile(t, l) { return l.length ? '<p><b>' + t + '</b>' + l.join(', ') + '</p>' : ''; }
  function plakate(d, titel, l, o) { /* Hochkant-Plakate ohne Text. o.feld = mehrere Zeilen mit Name (Sammlungsfenster), sonst eine Reihe mit Pfeilen */
    o = o || {}; l = l.filter(function (x) { return (x.ImageTags || {}).Primary || quer(x, 10); }).slice(0, o.max || 12); if (!l.length) { return false; }
    d.innerHTML = '<h2>' + esc(titel) + (o.zusatz ? ' <small>' + esc(o.zusatz) + '</small>' : '') + '</h2><div class="bf-pr' + (o.feld ? ' gitter' : '') + '"><div class="zug"></div>' + (o.feld ? '' : '<button type="button" class="pf li" aria-label="Zurück" tabindex="-1">' + icon('chevron_left') + '</button><button type="button" class="pf re" aria-label="Weiter" tabindex="-1">' + icon('chevron_right') + '</button>') + '</div>';
    var r = d.querySelector('.bf-pr'), z = r.firstChild;
    l.forEach(function (x) {
      var p = (x.ImageTags || {}).Primary, k = el('<a class="bf-rk bf-ap" href="' + esc(link(x)) + '" title="' + esc(x.Name) + '"><span class="pb"><img class="p" alt="' + esc(x.Name) + '" loading="lazy" decoding="async" src="' + esc(p ? bfUrl(x.Id, 'Primary', p, bfPw()) : quer(x, 480)) + '"><button type="button" class="bf-rund liste" title="Meine Liste">' + icon(x.UserData && x.UserData.IsFavorite ? 'check' : 'add') + '</button></span>' + (o.feld ? '<b>' + esc(x.Name) + '</b><small>' + [jahr(x), x.Type === 'Series' ? 'Serie' : dauer(x.RunTimeTicks)].filter(Boolean).join(' · ') + '</small>' : '') + '</a>');
      k.bfItem = x; if (p) { bfWeich(k, x, p); } z.appendChild(k);
    });
    if (o.feld) { return true; }
    function stand() { r.classList.toggle('hatli', z.scrollLeft > 4); r.classList.toggle('hatre', z.scrollLeft < z.scrollWidth - z.clientWidth - 4); }
    function schub(w) { z.scrollBy({ left: w * z.clientWidth * .82, behavior: 'smooth' }); }
    r.querySelector('.li').onclick = function () { schub(-1); }; r.querySelector('.re').onclick = function () { schub(1); };
    z.addEventListener('scroll', stand, { passive: true }); r.addEventListener('mouseenter', stand); setTimeout(stand, 0); return true;
  }
  /* Filmreihe, zu der ein Film gehört (Jellyfin-Sammlung mit derselben TMDB-Nummer), ohne den Film selbst */
  var kaKisten = null;
  function filmreihe(i) {
    var t = (i.ProviderIds || {}).TmdbCollection; if (i.Type !== 'Movie' || !t) { return Promise.resolve(null); }
    kaKisten = kaKisten || hole({ IncludeItemTypes: 'BoxSet', Fields: 'ProviderIds,Tags' }); kaKisten.then(null, function () { kaKisten = null; });
    return kaKisten.then(function (l) {
      var b = l.filter(function (x) { return String((x.ProviderIds || {}).Tmdb) === String(t); })[0];
      return b ? sammlungTitel(b).then(function (f) { f = f.filter(function (x) { return x.Id !== i.Id; }); return f.length ? { name: b.Name, titel: f } : null; }) : null;
    }).then(null, function () { return null; });
  }

  /* ── Karte ── */
  function aufbauen(A, uid, i, s, n, st, folge, staffel, laden) {
    var serie = i.Type === 'Series', box = i.Type === 'BoxSet', ziel = folge || i, u = ziel.UserData || {}, l = logo(i), m = folge || i, wm = wortmarke(), tn0 = {}, tr = eindeutig(trVon(i).map(function (t) { var y = yt(t.Url); if (y && !tn0[y] && !/^https?:/.test(t.Name || '')) { tn0[y] = t.Name; } return y; }).filter(Boolean)).slice(0, 6);
    var weiter = u.PlaybackPositionTicks > 0, likes = (i.UserData || {}).Likes, fav = i.UserData && i.UserData.IsFavorite, t10 = ((top10 || {})[i.Type] || []).indexOf(i.Id) + 1, bs = leute(i, ['Actor', 'GuestStar']), rg = leute(i, ['Director']), au = leute(i, ['Writer', 'Creator']);
    var text = (folge && (weiter || staffel) && folge.Overview) || i.Overview || '', gb = quer(i, 1600);
    var d = el('<div id="bf-d" class="' + (serie ? 'serie' : box ? 'sammlung' : 'film') + (l ? ' mitlogo' : '') + '"><div class="hero"><div class="bi" style="' + bfZwei(gb, quer(i, 300)) + '"></div>' +
      (tr.length ? '<button class="vor" title="Trailer ansehen">' + icon('play_arrow') + '</button><span class="vort">Vorschau</span>' : '') + '<button id="bf-zu" class="bf-rund" title="Schließen">' + icon('close') + '</button></div>' +
      '<div class="haupt"><div class="links"><div class="hl"><div class="marke">' + (box || !wm ? '<img class="b" alt="" src="' + esc(bZeichen()) + '"><span>' + (serie ? 'SERIE' : box ? 'SAMMLUNG' : 'FILM') + '</span>' : '<img class="wm" alt="" src="' + esc(wm) + '">') + '</div>' +
      (l ? '<img class="bf-dlogo" alt="' + esc(i.Name) + '" src="' + esc(l) + '">' : '') + '<h1>' + esc(i.Name) + '</h1>' +
      (weiter ? '<div class="stand"><i><u style="width:' + Math.min(100, u.PlayedPercentage || 0) + '%"></u></i><span class="pc">' + minuten(u.PlaybackPositionTicks) + ' von ' + minuten(ziel.RunTimeTicks) + ' Min.</span><span class="hy">Noch ' + kurzDauer(ziel.RunTimeTicks - u.PlaybackPositionTicks) + '</span></div>' : '') +
      '<div is="emby-itemscontainer" class="itemsContainer knoepfe">' + (box || kaFehlt(ziel) ? '' : '<button class="itemAction weiss" ' + abspielAttr(ziel) + '>' + icon('play_arrow') + (weiter ? 'Fortsetzen' : 'Abspielen') + '</button>') +
      '<button class="bf-rund k-liste liste" title="Meine Liste">' + icon(fav ? 'check' : 'add') + '</button><button class="bf-rund k-mag' + (likes === true ? ' an' : '') + '" title="Gefällt mir">' + icon('thumb_up_alt') + '</button><button class="bf-rund k-nicht' + (likes === false ? ' an' : '') + '" title="Gefällt mir nicht">' + icon('thumb_down_alt') + '</button>' + (box || kaFehlt(ziel) ? '' : '<button class="bf-rund k-geraet" title="Auf Gerät übertragen">' + icon('cast') + '</button>') + (box || kaFehlt(ziel) || mob() || !gpDarf() ? '' : '<button class="bf-rund k-gruppe" title="Zusammen schauen">' + icon('groups') + '</button>') + '</div></div>' +
      detailMeta(i, m) + (t10 ? '<div class="beliebt"><span class="top">TOP<br>10</span>Platz ' + t10 + (serie ? ' bei Serien' : ' bei Filmen') + '</div>' : i.CommunityRating >= 8 ? '<div class="beliebt"><span class="top">' + icon('thumb_up_alt') + '</span>Sehr beliebt</div>' : '') +
      (laden && !box && !kaFehlt(ziel) ? '<a class="laden" ' + ladeAttr(ziel.Id) + '>' + icon('file_download') + (folge && folge.IndexNumber != null ? 'S' + folge.ParentIndexNumber + ':F' + folge.IndexNumber + ' herunterladen' : 'Herunterladen') + '</a>' : '') +
      (folge && (weiter || staffel) ? '<h3><span>S' + folge.ParentIndexNumber + ':F' + folge.IndexNumber + ' </span>„' + esc(folge.Name) + '“</h3>' : '') +
      '<p class="text">' + esc(text) + '</p></div><div class="rechts2">' + zeile('Besetzung', bs.slice(0, 3)).replace(/<\/div>$/, bs.length > 3 ? ', <button class="mehrl">mehr</button></div>' : '</div>') + (rg.length ? zeile('Regie', rg.slice(0, 2)) : zeile('Drehbuch', au.slice(0, 2))) +
      '<div class="nurpc">' + zeile('Genres', (i.Genres || []).map(esc)) + '</div></div><div class="aktionen"><button class="k-liste2">' + icon(fav ? 'check' : 'add') + 'Meine Liste</button><button class="k-mag' + (likes === true ? ' an' : '') + '">' + icon('thumb_up_alt') + 'Bewerten</button>' + (box || kaFehlt(ziel) ? '' : '<button class="k-geraet">' + icon('cast') + 'Übertragen</button>') + '<button class="k-teilen">' + icon('send') + 'Teilen</button>' + ((ziel && ziel.UserData || {}).PlaybackPositionTicks ? '<button class="k-weg">' + icon('close') + 'Aus Reihe entfernen</button>' : '') + '</div></div>' +
      '<div class="reiter" role="tablist"></div><div class="fach f-folgen"></div>' + (box ? '<div class="fach f-aehnlich"></div>' : '') + '<div class="fach f-mehr f-trailer"></div><div class="fach f-mehr f-details"></div>' + (box ? '' : '<div class="fach f-reihe"></div><div class="fach f-aehnlich"></div>') + '</div>');
    d.bfItem = i; s.insertBefore(d, s.firstChild); H.classList.add('bf-detail'); karteTon(d, quer(i, 200));
    function q(k) { return d.querySelector(k); }
    q('#bf-zu').onclick = function () { if (typeof fensterZu === 'function' && fensterZu()) { return; } if (history.length > 1) { history.back(); } else { location.hash = '#/home'; } };
    if (tr.length) { q('.vor').onclick = function () { var h = q('.hero'); h.classList.add('spielt'); h.querySelector('.bi').innerHTML = ytRahmen(tr[0]); }; }
    if (t10) { d.classList.add('t10'); }
    Array.prototype.forEach.call(d.querySelectorAll('.k-mag, .k-nicht'), function (b) { b.onclick = function () { daumen(b, i, A, uid, b.classList.contains('k-mag')); }; });
    q('.text').onclick = function () { this.classList.toggle('auf'); };
    q('.k-teilen').onclick = function () { teilen(i); };
    Array.prototype.forEach.call(d.querySelectorAll('.k-geraet'), function (b) { b.onclick = function () { geOeffne(folge || i); }; });
    if (q('.k-gruppe')) { q('.k-gruppe').onclick = function () { gpOeffne(folge || i); }; }
    if (q('.k-weg')) { q('.k-weg').onclick = function () { var b = this; b.disabled = true; fortWeg(ziel).then(function (ok) { if (ok) { b.style.display = 'none'; } else { b.disabled = false; } }); }; }
    q('.k-liste2').onclick = function () { var b = this, f = !(i.UserData && i.UserData.IsFavorite); A.updateFavoriteStatus(uid, i.Id, f).then(function () { (i.UserData = i.UserData || {}).IsFavorite = f; b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'check' : 'add'); hinweis(f ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt'); }); };
    /* Reiter (nur Handy sichtbar) */
    var rt = [[serie, 'f-folgen', 'Folgen'], [box, 'f-aehnlich', 'Titel'], [!box, 'f-aehnlich', 'Ähnliche Titel'], [true, 'f-mehr', tr.length ? 'Trailer & mehr' : 'Mehr']].filter(function (x) { return x[0]; });
    var gewaehlt = false;
    function reiterAn(k) { Array.prototype.forEach.call(d.querySelectorAll('.fach'), function (f) { f.classList.toggle('an', f.classList.contains(k)); }); Array.prototype.forEach.call(q('.reiter').children, function (b) { b.classList.toggle('an', b.bfK === k); }); }
    function reiter(k, t, vor) { var b = el('<button role="tab">' + esc(t) + '</button>'); b.bfK = k; b.onclick = function () { gewaehlt = true; reiterAn(k); }; q('.reiter').insertBefore(b, vor || null); }
    rt.forEach(function (x) { reiter(x[1], x[2]); });
    reiterAn(rt[0][1]);
    var ml = q('.mehrl'); if (ml) { ml.onclick = function () { gewaehlt = true; reiterAn('f-mehr'); (q('.infos .kb') || q('.infos')).scrollIntoView({ behavior: 'smooth', block: 'center' }); }; }
    /* Trailer und Infos */
    var tn = eindeutig(spuren(m, 'Audio').map(sprache)), ut = eindeutig(spuren(m, 'Subtitle').map(sprache)), v = spuren(m, 'Video')[0];
    if (tr.length) { q('.f-trailer').innerHTML = trailerHtml(tr, tn0, String(i.Name || '')); if (q('.f-trailer .alle')) { q('.f-trailer .alle').onclick = function () { q('.f-trailer').classList.add('auf'); this.parentNode.removeChild(this); }; } }
    var info = [
      dZeile('Genres', (i.Genres || []).map(esc)) + dZeile('Altersfreigabe', i.OfficialRating ? [esc(i.OfficialRating)] : []) + dZeile('Studios', (i.Studios || []).slice(0, 5).map(function (x) { return esc(x.Name); })) + dZeile('Originaltitel', i.OriginalTitle && i.OriginalTitle !== i.Name ? [esc(i.OriginalTitle)] : []),
      dZeile('Ton', tn.map(esc)) + dZeile('Untertitel', ut.slice(0, 12).map(esc)) + dZeile('Bild', v ? [esc(v.DisplayTitle || '')] : []),
      dZeile('Besetzung', bs.slice(0, 15)) + dZeile('Regie', rg) + dZeile('Drehbuch', au.slice(0, 6))];
    q('.f-details').innerHTML = '<h2>Weitere Details</h2><div class="infos">' + info.map(function (h, x) { return h ? '<div class="ka' + (x === 2 ? ' kb' : '') + '">' + h + '</div>' : ''; }).join('') + '</div><div class="werk"><button class="w-ges">' + icon('check') + '<span>' + (i.UserData && i.UserData.Played ? 'Als nicht gesehen markieren' : 'Als gesehen markieren') + '</span></button><button class="w-mehr">' + icon('more_horiz') + 'Weitere Optionen</button></div>';
    q('.f-trailer').addEventListener('click', function (e) { var b = e.target.closest('[data-yt]'); if (b) { b.parentNode.outerHTML = '<div class="yt">' + ytRahmen(b.getAttribute('data-yt')) + '</div>'; } });
    q('.w-ges').onclick = function () { var b = this, an = !(i.UserData && i.UserData.Played); (an ? A.markPlayed(uid, i.Id, new Date()) : A.markUnplayed(uid, i.Id)).then(function () { (i.UserData = i.UserData || {}).Played = an; b.lastChild.textContent = an ? 'Als nicht gesehen markieren' : 'Als gesehen markieren'; hinweis(an ? 'Als gesehen markiert' : 'Als nicht gesehen markiert'); }); };
    q('.w-mehr').onclick = function () { urKnopf(s, '.btnMoreCommands', this); };
    var gilt = function () { return n === lauf; };
    if (serie) { folgenListe(A, uid, i, q('.f-folgen'), st, staffel || (folge && folge.SeasonId), laden, gilt, folge && folge.Id).then(null, function () {}); }
    if (box) { sammlungTitel(i).then(function (l) { if (gilt()) { plakate(q('.f-aehnlich'), 'Titel in dieser Sammlung', l, { feld: true, max: 60 }); } }).then(null, function () {}); return; }
    Promise.all([filmreihe(i), aehnlich(A, uid, i)]).then(function (x) {
      if (!gilt()) { return; } var f = x[0], drin = {};
      if (f && plakate(q('.f-reihe'), 'Sammlung', f.titel, { zusatz: f.name, max: 30 })) { f.titel.forEach(function (y) { drin[y.Id] = 1; }); reiter('f-reihe', 'Sammlung', q('.reiter').children[serie ? 1 : 0]); if (!gewaehlt && !serie) { reiterAn('f-reihe'); } }
      plakate(q('.f-aehnlich'), 'Ähnliche Titel', x[1].filter(function (y) { return !drin[y.Id]; }));
    }).then(null, function () {});
  }
