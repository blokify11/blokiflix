  /* ═══ Live TV: die Reiter Sender, Aufnahmen, Geplant und Serienaufnahmen im eigenen Design (nicht im TV-Layout) ═══ */
  var lrR = null, lrFrageAuf = null;

  /* darf das Konto aufnehmen und abbrechen? Einmal je Konto erfragt */
  function lrRecht() {
    var A = api(), u = A.getCurrentUserId();
    if (!lrR || lrR.u !== u) { lrR = { u: u, darf: false }; lrR.p = A.getCurrentUser().then(function (x) { lrR.darf = !!(x && x.Policy && x.Policy.EnableLiveTvManagement); return lrR.darf; }, function () { lrR = null; return false; }); }
    return lrR.p;
  }
  function lrDarf() { return !!(lrR && lrR.darf); }
  function lrSeiteZu(id) { return '#/details?id=' + encodeURIComponent(id) + '&serverId=' + encodeURIComponent(api().serverId()); }
  function lrJson(pfad, q) { var A = api(); return A.getJSON(A.getUrl(pfad, q || {})); }
  function lrDatum(t) { var a = new Date(), b = new Date(t), n, m; a.setHours(0, 0, 0, 0); m = new Date(t); m.setHours(0, 0, 0, 0); n = Math.round((m - a) / 864e5); return n === 0 ? 'Heute' : n === 1 ? 'Morgen' : n === -1 ? 'Gestern' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][b.getDay()] + ', ' + b.getDate() + '.' + (b.getMonth() + 1) + '.'; }
  function lrLeer(titel, text, sym) { return el('<div class="lr-leer">' + icon(sym) + '<b>' + titel + '</b><p>' + text + '</p><a href="#/livetv?collectionType=livetv&amp;tab=1">Zum Programm</a></div>'); }

  /* Rueckfrage vor Loeschen und Abbrechen */
  function lrFrageZu() { var w = lrFrageAuf; if (!w) { return; } lrFrageAuf = null; document.removeEventListener('keydown', lrTaste, true); if (w.parentNode) { w.parentNode.removeChild(w); } if (w.bfVor && w.bfVor.focus && w.bfVor.isConnected) { w.bfVor.focus({ preventScroll: true }); } }
  function lrTaste(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); lrFrageZu(); } }
  function lrFrage(titel, name, ja, fn) {
    lrFrageZu(); var w = el('<div id="bf-lrf" role="alertdialog" aria-modal="true" aria-label="' + esc(titel) + '"><div class="feld"><h2>' + titel + '</h2><p></p><div class="kn"><button type="button" class="ja">' + ja + '</button><button type="button" class="nein">Behalten</button></div></div></div>');
    w.querySelector('p').textContent = name; w.bfVor = document.activeElement; lrFrageAuf = w; document.body.appendChild(w); w.querySelector('.nein').focus({ preventScroll: true }); document.addEventListener('keydown', lrTaste, true);
    w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('.nein')) { lrFrageZu(); } else if (e.target.closest('.ja')) { lrFrageZu(); fn(); } });
  }
  window.addEventListener('popstate', function () { lrFrageZu(); }, true);
  function lrTun(p, gut, danach) { p.then(function () { hinweis(gut); if (danach) { danach(); } }, function () { hinweis('Das hat nicht geklappt'); }); }
  function lrNeu() { if (lvW) { var z = lvW.querySelector('.rt'); if (z) { z.lrZeit = 0; z.lrSig = ''; } } }

  /* ── Sender ── */
  function lrKachel(k) {
    var p = lvJetzt(k), x = lvKachel(k, p, true), b = x.querySelector('.kb'), m = x.querySelector('.live'), r = el('<div class="lr-bild"></div>');
    x.lv.lr = 1; b.classList.remove('itemAction'); b.removeAttribute('data-action'); b.setAttribute('aria-label', k.Name + ': Programm ansehen');
    if (m && k.nr < 9999) { m.className = 'um'; m.textContent = k.nr; }
    x.insertBefore(r, b); r.appendChild(b); r.appendChild(el('<button type="button" class="lr-play itemAction" data-action="resume" title="Ansehen" aria-label="' + esc(k.Name + ' ansehen') + '">' + icon('play_arrow') + '</button>'));
    function hin(e) { e.preventDefault(); e.stopPropagation(); location.hash = lrSeiteZu(k.Id); }
    b.onclick = hin; x.querySelector('.tx').onclick = hin; return x;
  }
  function lrSender(z, d) {
    var f = document.createDocumentFragment();
    [['Sender', d.kan]].forEach(function (g) {
      if (!g[1].length) { return; } var r = el('<div is="emby-itemscontainer" class="itemsContainer lr-raster"></div>'); g[1].forEach(function (k) { r.appendChild(lrKachel(k)); }); f.appendChild(abschnitt(g[0], r, 'lr-ab'));
    });
    z.innerHTML = ''; z.appendChild(f);
  }

  /* ── Aufnahmen ── */
  /* mit TVHeadend liegen sie in einem Ordner, sonst unter /LiveTv/Recordings; beides immer fuer den angemeldeten Benutzer */
  function lrAufnahmenHole() {
    var A = api(), u = A.getCurrentUserId(), alle = [], da = {};
    function nimm(l) { (l || []).forEach(function (i) { if (!i.IsFolder && i.Type !== 'Channel' && !da[i.Id]) { da[i.Id] = 1; alle.push(i); } }); }
    function ordner(id, tief) {
      return lrJson('Items', { userId: u, parentId: id, Fields: 'CanDelete,DateCreated', ImageTypeLimit: 1 }).then(function (r) {
        var l = r.Items || []; nimm(l); if (tief > 1) { return null; }
        return Promise.all(l.filter(function (i) { return i.IsFolder; }).slice(0, 60).map(function (i) { return ordner(i.Id, tief + 1); }));
      });
    }
    return Promise.all([lrJson('LiveTv/Recordings', { userId: u, Fields: 'CanDelete,DateCreated' }).then(function (r) { nimm(r.Items); }),
      lrJson('LiveTv/Recordings/Folders', { userId: u }).then(function (r) { return Promise.all((r.Items || []).map(function (o) { return ordner(o.Id, 0); })); })
    ]).then(function () { return alle.sort(function (a, b) { return String(b.StartDate || b.DateCreated || '').localeCompare(String(a.StartDate || a.DateCreated || '')); }); });
  }
  function lrSichtbar(d, l) { return (l || []).filter(function (t) { return !t.ChannelId || !!d.nach[t.ChannelId]; }); }
  function lrLaeuft(t) { return t.Status === 'InProgress'; }
  function lrAufKachel(d, i, t) {
    var k = t && d.nach[t.ChannelId], b = i ? quer(i, 480) : '', wann = (i && (i.StartDate || i.PremiereDate || i.DateCreated)) || (t && t.StartDate), name = i ? i.Name : t.Name, unter = [], x, r;
    if (wann) { unter.push(lrDatum(wann)); }
    if (k) { unter.push(k.Name); } if (i && i.RunTimeTicks && !t) { unter.push(dauer(i.RunTimeTicks)); }
    var spiel = i ? ' data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="Video" data-isfolder="false" data-positionticks="' + ((i.UserData || {}).PlaybackPositionTicks || 0) + '"' : k ? lvDaten(k) : '';
    x = el('<div class="lv-k lr-auf' + (b ? ' mitbild' : '') + '"><div class="lr-bild"' + spiel + '><button type="button" class="kb' + (spiel ? ' itemAction" data-action="resume"' : '"') + ' aria-label="' + esc(name + ' abspielen') + '">' + (b ? '<img class="b" loading="lazy" alt="" src="' + esc(b) + '">' : k ? lvSenderHtml(k, 240) : icon('movie')) +
      (t ? '<i class="live">AUFNAHME</i>' : '') + (i && i.UserData && i.UserData.PlayedPercentage ? '<span class="fort"><i style="width:' + Math.min(100, i.UserData.PlayedPercentage) + '%"></i></span>' : '') + '</button></div><div class="tx"><div><b></b><span></span></div></div></div>');
    x.querySelector('.tx b').textContent = name; x.querySelector('.tx span').textContent = unter.join(' · '); if (k) { lvAnmalen(x, k); }
    r = x.querySelector('.tx');
    var weg = null;
    if (t && lrDarf()) { weg = el('<button type="button" class="lr-weg" title="Aufnahme stoppen" aria-label="' + esc(name + ': Aufnahme stoppen') + '">' + icon('stop') + '</button>'); weg.onclick = function () { lrFrage('Aufnahme stoppen?', name, 'Stoppen', function () { lrTun(api().cancelLiveTvTimer(t.Id), 'Aufnahme gestoppt', lrNeu); }); }; }
    else if (!t && i && i.CanDelete) { weg = el('<button type="button" class="lr-weg" title="Löschen" aria-label="' + esc(name + ' löschen') + '">' + icon('delete') + '</button>'); weg.onclick = function () { lrFrage('Aufnahme löschen?', name, 'Löschen', function () { lrTun(api().deleteItem(i.Id), 'Aufnahme gelöscht', lrNeu); }); }; }
    if (weg) { r.appendChild(weg); }
    return x;
  }
  function lrAufnahmen(z, d, l, timer) {
    var lauf = lrSichtbar(d, timer).filter(lrLaeuft), r = el('<div is="emby-itemscontainer" class="itemsContainer lr-raster"></div>'), rest = l.slice();
    z.innerHTML = '';
    lauf.forEach(function (t) {
      var i = rest.filter(function (x) { return lvNorm(x.Name) === lvNorm(t.Name) && (!x.StartDate || Math.abs(new Date(x.StartDate) - new Date(t.StartDate)) < 36e5); })[0];
      if (i) { rest.splice(rest.indexOf(i), 1); } r.appendChild(lrAufKachel(d, i, t));
    });
    rest.forEach(function (i) { r.appendChild(lrAufKachel(d, i)); });
    if (r.firstChild) { z.appendChild(r); } else { z.appendChild(lrLeer('Noch keine Aufnahmen', lrDarf() ? 'Tippe im Programm auf eine Sendung und wähle „Aufnehmen“. Sie erscheint dann hier.' : 'Aufnehmen kann nur, wer dafür freigeschaltet ist. Fertige Aufnahmen erscheinen hier.', 'fiber_manual_record')); }
  }

  /* ── Geplant und Serienaufnahmen ── */
  function lrZeile(d, t, serie) {
    var k = d.nach[t.ChannelId], unter = [], x, b, name = t.Name || 'Aufnahme';
    if (serie) { unter.push(k && !t.RecordAnyChannel ? k.Name : 'Alle Sender'); unter.push(t.RecordAnyTime ? 'Jede Uhrzeit' : t.StartDate ? 'um ' + lvZeit(t.StartDate) : ''); if (t.RecordNewOnly) { unter.push('Nur neue Folgen'); } }
    else { unter.push(lvZeit(t.StartDate) + ' – ' + lvZeit(t.EndDate)); if (k) { unter.push(k.Name); } if (t.EpisodeTitle) { unter.push(t.EpisodeTitle); } }
    x = el('<div class="lr-z"><button type="button" class="hin"><span class="lo">' + (k && (!serie || !t.RecordAnyChannel) ? lvSenderHtml(k, 160) : icon('fiber_smart_record')) + '</span><span class="tt"><b></b><span></span></span></button>' + (!serie && lrLaeuft(t) ? '<i class="live">AUFNAHME</i>' : !serie && t.SeriesTimerId ? '<i class="um">Serie</i>' : '') + '</div>');
    x.querySelector('.tt b').textContent = name; x.querySelector('.tt span').textContent = unter.filter(Boolean).join(' · '); if (k) { lvAnmalen(x, k); }
    var ziel = t.ProgramId || (k && k.Id); b = x.querySelector('.hin'); if (ziel) { b.onclick = function () { location.hash = lrSeiteZu(ziel); }; } else { b.disabled = true; }
    if (lrDarf()) {
      b = el('<button type="button" class="lr-ab-knopf" aria-label="' + esc(name + ': Abbrechen') + '">' + icon('close') + '<span>Abbrechen</span></button>');
      b.onclick = function () { lrFrage(serie ? 'Serienaufnahme abbrechen?' : 'Aufnahme abbrechen?', name, 'Abbrechen', function () { lrTun(serie ? api().cancelLiveTvSeriesTimer(t.Id) : api().cancelLiveTvTimer(t.Id), 'Aufnahme abgebrochen', lrNeu); }); };
      x.appendChild(b);
    }
    return x;
  }
  function lrGeplant(z, d, l) {
    var tage = [], nach = {}; z.innerHTML = '';
    lrSichtbar(d, l).filter(function (t) { return t.Status !== 'Cancelled' && t.Status !== 'Completed' && t.Status !== 'Error'; }).sort(function (a, b) { return new Date(a.StartDate) - new Date(b.StartDate); }).forEach(function (t) { var s = lrDatum(t.StartDate); if (!nach[s]) { nach[s] = []; tage.push(s); } nach[s].push(t); });
    tage.forEach(function (s) { var r = el('<div class="lr-liste"></div>'); nach[s].forEach(function (t) { r.appendChild(lrZeile(d, t)); }); z.appendChild(abschnitt(s, r, 'lr-ab')); });
    if (!tage.length) { z.appendChild(lrLeer('Nichts geplant', lrDarf() ? 'Tippe im Programm auf eine Sendung und wähle „Aufnehmen“.' : 'Aufnehmen kann nur, wer dafür freigeschaltet ist.', 'schedule')); }
  }
  function lrSerien(z, d, l) {
    var r = el('<div class="lr-liste"></div>'); z.innerHTML = '';
    lrSichtbar(d, l).forEach(function (t) { r.appendChild(lrZeile(d, t, true)); });
    if (r.firstChild) { z.appendChild(r); } else { z.appendChild(lrLeer('Keine Serienaufnahmen', lrDarf() ? 'Öffne eine Folge im Programm und wähle „Serie aufnehmen“. Dann wird jede neue Folge aufgenommen.' : 'Aufnehmen kann nur, wer dafür freigeschaltet ist.', 'fiber_smart_record')); }
  }

  /* aus livetv(): laedt den Reiter und frischt Aufnahmen und Listen jede Minute auf, ohne bei gleichem Stand neu aufzubauen */
  function lrZeige(w, tab) {
    var z = w.querySelector('.rt'), an = tab > '1'; z.style.display = an ? '' : 'none'; lrRecht(); if (!an) { z.lrTab = ''; return; }
    if (z.lrTab !== tab) { z.lrTab = tab; z.lrZeit = 0; z.lrSig = ''; z.lrLaedt = 0; z.innerHTML = '<div class="lv-warte"><b></b><b></b><b></b><b></b></div>'; }
    if (z.lrLaedt || z.lrZeit && Date.now() - z.lrZeit < (tab === '2' ? 36e5 : 6e4)) { return; }
    var n = z.lrLaedt = Date.now(), A = api(), u = A.getCurrentUserId();
    function gilt() { return w === lvW && z.lrTab === tab && z.lrLaedt === n; }
    function fehler() { if (!gilt()) { return; } z.lrLaedt = 0; z.lrZeit = Date.now() - (tab === '2' ? 354e4 : 45e3); if (!z.lrSig) { z.innerHTML = '<p class="lv-nix">Live TV ist gerade nicht erreichbar.</p>'; } }
    function fertig(sig, bau) { if (!gilt()) { return; } z.lrLaedt = 0; z.lrZeit = Date.now(); if (sig !== z.lrSig) { z.lrSig = sig; bau(); } }
    Promise.all([lvHole(), lrRecht()]).then(function (r) {
      var d = r[0]; if (!gilt()) { return null; }
      if (!d.kan.length) { fertig('keine', function () { z.innerHTML = '<p class="lv-nix">Für dieses Profil ist Live TV nicht freigegeben.</p>'; }); return null; }
      if (tab === '2') { fertig('s' + d.zeit, function () { lrSender(z, d); }); return null; }
      var tm = tab === '5' ? lrJson('LiveTv/SeriesTimers', { SortBy: 'SortName' }) : lrJson('LiveTv/Timers');
      return Promise.all([tm, tab === '3' ? lrAufnahmenHole() : null]).then(function (x) {
        var t = x[0].Items || [], sig = tab + lrDarf() + JSON.stringify([t.map(function (i) { return [i.Id, i.Status, i.StartDate]; }), (x[1] || []).map(function (i) { return [i.Id, (i.UserData || {}).PlayedPercentage]; })]);
        fertig(sig, function () { if (tab === '3') { lrAufnahmen(z, d, x[1], t); } else if (tab === '4') { lrGeplant(z, d, t); } else { lrSerien(z, d, t); } });
      });
    }).then(null, function (e) { if (window.console) { console.warn('livetv reiter', e); } fehler(); });
  }
