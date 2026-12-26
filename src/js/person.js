  /* ═══ Seite zu Schauspielern und Regie (#/search?bf=person&id=…): Name, rundes Foto, alle Titel auf Blokiflix.
     PC: eigene Ebene #bf-pp. Handy: eigene Seite #bf-ms mit unserer Kopfzeile und Leiste (mobil.js ruft ppSeite). ═══ */
  var ppS = null, ppMerk = [];
  function ppAdr(id) { return '#/search?bf=person&id=' + encodeURIComponent(id); }
  function ppId(h) { return /^#\/search\?(?:.*&)?bf=person(&|$)/.test(h) ? (/[?&]id=([0-9a-f]{32})/.exec(h) || [])[1] || '' : ''; }
  /* Jellyfins eigene Personenseite (z. B. aus seinen Listen) wird zu unserer */
  function ppUmleiten(id) { if (!tv() && location.hash.indexOf(id) >= 0) { location.replace(location.pathname + location.search + ppAdr(id)); } }
  function ppTakt() {
    var h = adr(), id = api() && !H.classList.contains('transparentDocument') ? ppId(h) : '';
    H.classList.toggle('bf-pp', !!id);
    if (ppS && (!id || mob() || ppS.h !== h)) { ppWeg(); }
    if (!id || mob() || ppS || !document.body) { return; }
    var alt = ppMerk.filter(function (x) { return x.h === h && Date.now() - x.t < 6e5; })[0];
    if (alt) { ppS = alt; document.body.appendChild(alt.w); alt.w.scrollTop = alt.y; return; }
    ppS = { h: h, w: el('<div id="bf-pp"></div>'), y: 0 }; var S = ppS;
    S.w.addEventListener('scroll', function () { if (S.w.offsetHeight) { S.y = S.w.scrollTop; } }, { passive: true });
    document.body.appendChild(S.w); ppSeite(S.w, h);
  }
  function ppWeg() {
    var s = ppS; ppS = null; s.t = Date.now(); if (s.w.parentNode) { s.w.parentNode.removeChild(s.w); }
    ppMerk = ppMerk.filter(function (x) { return x.h !== s.h; }).slice(-3); if (!s.fehler) { ppMerk.push(s); }
  }
  function ppAlter(p) {
    var g = p.PremiereDate && new Date(p.PremiereDate), t = p.EndDate && new Date(p.EndDate), bis = t || new Date(), a;
    if (!g || isNaN(g) || g.getFullYear() < 1850) { return ''; }
    a = bis.getFullYear() - g.getFullYear() - (bis.getMonth() < g.getMonth() || (bis.getMonth() === g.getMonth() && bis.getDate() < g.getDate()) ? 1 : 0);
    return t ? g.getFullYear() + '–' + t.getFullYear() + ' (' + a + ' Jahre)' : a + ' Jahre';
  }
  /* nur der Anfang der Beschreibung: erster Absatz, höchstens etwa 400 Zeichen, am Satzende */
  function ppKurz(t) {
    var a = String(t || '').trim().split(/\n\s*\n/)[0], n;
    if (a.length <= 420) { return a; }
    a = a.slice(0, 400); n = a.lastIndexOf('. ');
    return n > 150 ? a.slice(0, n + 1) : a.slice(0, a.lastIndexOf(' ')) + ' …';
  }
  function ppSeite(ort, h) {
    var A = api(), uid = A.getCurrentUserId(), id = ppId(h);
    var w = el('<div class="pp"><button type="button" class="pp-z" aria-label="Zurück">' + icon('arrow_back') + '</button><header class="pp-k"><i class="pp-f leer"></i><div><h1></h1><p class="pp-m"></p></div></header><div class="pp-i"><div class="bf-gitter">' +
      '123456789012'.split('').map(function () { return '<span class="pp-leer"></span>'; }).join('') + '</div></div></div>');
    var kopf2 = w.querySelector('.pp-k'), name = w.querySelector('h1'), meta2 = w.querySelector('.pp-m'), foto = w.querySelector('.pp-f'), z = w.querySelector('.pp-i');
    ort.appendChild(w);
    w.querySelector('.pp-z').onclick = function () { if (history.length > 1) { history.back(); } else { location.hash = '#/home'; } };
    function fehler() { if (ppS && ppS.w === ort) { ppS.fehler = true; } foto.parentNode.removeChild(foto); z.innerHTML = ''; z.appendChild(el('<div class="nix"><p>Diese Seite konnte nicht geladen werden.</p><a href="#/home">Zur Startseite</a></div>')); }
    function mitLeuten(q) { var o = { PersonIds: id, Fields: FELDER + ',People', SortBy: 'PremiereDate', SortOrder: 'Descending' }, k; for (k in q) { o[k] = q[k]; } return hole(o); }
    A.getItem(uid, id).then(function (p) {
      if (p.Type !== 'Person') { throw new Error('keine Person'); }
      var tg = (p.ImageTags || {}).Primary, m = [ppAlter(p), (p.ProductionLocations || [])[0]].filter(Boolean), bio = ppKurz(p.Overview);
      name.textContent = p.Name; meta2.textContent = m.join(' · ');
      if (tg) { foto.classList.remove('leer'); foto.style.backgroundImage = "url('" + bild(p.Id, 'Primary', tg, 300) + "')"; } else { foto.parentNode.removeChild(foto); }
      if (bio) {
        var mehr = el('<div class="pp-bio"><button type="button" aria-expanded="false">Mehr über diese Person' + icon('expand_more') + '</button><p></p></div>'); mehr.querySelector('p').textContent = bio;
        mehr.firstChild.onclick = function () { var an = mehr.classList.toggle('auf'); this.setAttribute('aria-expanded', an); this.querySelector('.material-icons').className = 'material-icons ' + (an ? 'expand_less' : 'expand_more'); };
        w.insertBefore(mehr, z);
      }
      return Promise.all([mitLeuten({ IncludeItemTypes: 'Movie,Series' }), mitLeuten({ IncludeItemTypes: 'Episode', Fields: 'People', Limit: 200 }).then(null, function () { return []; })]).then(function (r) {
        /* Gastauftritte stehen nur an der Folge: deren Serien dazunehmen */
        var da = {}, ser = []; r[0].forEach(function (i) { da[i.Id] = 1; });
        r[1].forEach(function (f) { if (f.SeriesId && !da[f.SeriesId]) { da[f.SeriesId] = 1; ser.push(f.SeriesId); } });
        return (ser.length ? nachIds(ser.slice(0, 60)).then(null, function () { return []; }) : Promise.resolve([])).then(function (gast) {
          var vor = [], hinter = [], arten = {};
          r[0].forEach(function (i) {
            var t = (i.People || []).filter(function (x) { return x.Id === id; }).map(function (x) { return x.Type; }), spielt = !t.length || t.indexOf('Actor') >= 0 || t.indexOf('GuestStar') >= 0;
            if (spielt) { vor.push(i); } else { hinter.push(i); t.forEach(function (x) { arten[x] = 1; }); }
          });
          vor = vor.concat(gast).sort(function (a, b) { var x = a.PremiereDate || String(a.ProductionYear || ''), y = b.PremiereDate || String(b.ProductionYear || ''); return x < y ? 1 : x > y ? -1 : 0; });
          function gitter4(l) { var g = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); l.forEach(function (i) { g.appendChild(kachel(i)); }); return g; }
          z.innerHTML = '';
          if (vor.length) { z.appendChild(gitter4(vor)); }
          if (hinter.length) { z.appendChild(abschnitt(arten.Director ? 'Regie' : arten.Writer ? 'Drehbuch' : 'Hinter der Kamera', gitter4(hinter))); }
          if (!vor.length && !hinter.length) { var n = el('<div class="nix"><p></p><a href="#/home">Titel entdecken</a></div>'); n.firstChild.textContent = 'Von ' + p.Name + ' gibt es hier noch nichts.'; z.appendChild(n); }
        });
      });
    }).then(null, function (e) { if (window.console) { console.warn('blokiflix person', e); } fehler(); });
  }
