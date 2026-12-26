  /* ═══ „Auf Gerät übertragen“: Titel direkt am Fernseher (oder Handy, Computer) starten, ohne ihn hier abzuspielen, und von hier aus bedienen ═══
     Fenster #bf-g mit drei Ansichten: Geräte -> Gerät (Fernbedienung + Titel aussuchen) -> Serie (Folge aussuchen); Leiste #bf-gl, solange dort etwas läuft.
     Weg: POST /Sessions/<Sitzung>/Playing – am Gerät muss Blokiflix offen sein. Verwalter sehen alle Geräte, andere nur die mit ihrem eigenen Konto. */
  var geF = null, geB = null, geListe = null, geWahl = null, geZuletzt = 0, geZieht = false, geWartet = null, geStill = 0, geAb = null, geSw = null;
  function geUid() { return api().getCurrentUserId(); }
  function geName(s) { if (s.bfName) { return s.bfName; } var n = String(s.DeviceName || 'Gerät').replace(/\+/g, ' '); return /^(Chrome|Firefox|Edge.*|Safari|Opera)$/i.test(n) ? 'Computer (' + n + ')' : / (Android|iPhone)$/.test(n) ? 'Handy (' + n.replace(/ (Android|iPhone)$/, '') + ')' : n; }
  function geArt(s) { var n = s.DeviceName + ' ' + s.Client; return /TV|Tizen|webOS|Moonfin|Roku|Kodi/i.test(n) ? 'tv' : /iPad|\bTab/i.test(n) ? 'tablet' : /Android|iPhone|iOS|Phone|Galaxy|Pixel/i.test(n) ? 'smartphone' : 'computer'; }
  function geLaeuft(s) { var i = s && s.NowPlayingItem; return i && !vsIst(i) ? i : null; }
  function geTitel(i) { return i.Type === 'Episode' ? (i.SeriesName || i.Name) : i.Name; }
  function geUnter(i) { return i.Type === 'Episode' ? 'S' + i.ParentIndexNumber + ':F' + i.IndexNumber + ' „' + i.Name + '“' : [jahr(i), i.Type === 'Series' ? '' : dauer(i.RunTimeTicks)].filter(Boolean).join(' · '); }
  function geBild(i, w) { return quer(i, w) || (i.SeriesId && i.SeriesPrimaryImageTag ? bfUrl(i.SeriesId, 'Primary', i.SeriesPrimaryImageTag, w) : (i.ImageTags || {}).Primary ? bfUrl(i.Id, 'Primary', i.ImageTags.Primary, w) : ''); }
  function geUhrzeit(t) { var s = Math.max(0, Math.floor((t || 0) / 1e7)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; s = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function geMerk(s) { geWahl = s ? { dev: s.DeviceId, name: geName(s) } : null; try { if (geWahl) { sessionStorage.setItem('bf-ge', JSON.stringify(geWahl)); } else { sessionStorage.removeItem('bf-ge'); } } catch (e) {} }
  try { geWahl = JSON.parse(sessionStorage.getItem('bf-ge') || 'null'); } catch (e) {}
  function geSitzung() { return geWahl && (geListe || []).filter(function (s) { return s.DeviceId === geWahl.dev; })[0] || null; }
  function geJetzt(s) { var p = s.PlayState || {}, i = s.NowPlayingItem || {}, t = p.PositionTicks || 0; if (!t && geAb && geAb.dev === s.DeviceId && geAb.id === i.Id) { return Math.min(geAb.ab + (Date.now() - geAb.zeit) * 1e4, i.RunTimeTicks || 9e15); } if (!p.IsPaused && s.bfAb) { t += (Date.now() - s.bfAb) * 1e4; } return Math.min(t, i.RunTimeTicks || t); }

  /* Eigenes Gerät = dort ist das eigene Konto angemeldet. Das Fenster zeigt alle steuerbaren Geräte (beim Verwalter die aller Konten), die Leiste unten nur eigene – sonst stört sie, wenn jemand anderes schaut */
  function geMeins(s) { return !!s && String(s.UserId || '').replace(/-/g, '').toLowerCase() === String(geUid() || '').replace(/-/g, '').toLowerCase(); }
  /* Geräte holen: nur solche, die gerade verbunden sind und sich steuern lassen */
  function geHole() {
    var A = api(); if (!A) { return Promise.resolve([]); } geZuletzt = Date.now();
    return A.getSessions({ ControllableByUserId: geUid() }).then(function (l) {
      var ich = A.deviceId(), alt = geListe || [], da = {};
      l = (l || []).filter(function (s) { return s.SupportsMediaControl && s.DeviceId !== ich; }).sort(function (a, b) { return (geArt(b) === 'tv') - (geArt(a) === 'tv') || String(b.LastActivityDate).localeCompare(String(a.LastActivityDate)); }).filter(function (s) { var k = s.DeviceId; if (da[k]) { return false; } da[k] = 1; return true; });
      /* Der Fernseher meldet seine Stelle nur alle 10 s: dazwischen selbst weiterzählen */
      l.forEach(function (s) { var v = alt.filter(function (x) { return x.Id === s.Id; })[0], p = (s.PlayState || {}).PositionTicks; s.bfAb = v && v.bfAb && (v.PlayState || {}).PositionTicks === p && !!(v.PlayState || {}).IsPaused === !!(s.PlayState || {}).IsPaused && (v.NowPlayingItem || {}).Id === (s.NowPlayingItem || {}).Id ? v.bfAb : Date.now(); });
      geListe = l; geStand(); return l;
    }, function () { return geListe || []; });
  }


  /* ── Starten ── */
  function geSende(sid, id, ab) { var o = { PlayCommand: 'PlayNow', ItemIds: id }; if (ab) { o.StartPositionTicks = Math.floor(ab); } return api().sendPlayCommand(sid, o); }
  function geStart(s, i, vonVorn) {
    var A = api(), w = geWartet = { dev: s.DeviceId, item: i, zeit: Date.now(), nochmal: false }; geMerk(s); geAnsicht('geraet'); if (tl) { tlRaus(); } /* der Sender läuft jetzt dort: hier beenden (sonst zwei Empfänger belegt) */
    /* Weiterschauen: Stand des Kontos, das am Gerät angemeldet ist */
    return (s.UserId ? A.getItem(s.UserId, i.Id).then(null, function (e) { if (s.UserId !== geUid() && e && (e.status === 404 || e.status === 403)) { throw e; } return i; }) : Promise.resolve(i)).then(function (x) {
      var ab = vonVorn ? 0 : ((x.UserData || {}).PlaybackPositionTicks || 0); w.ab = ab; return geSende(s.Id, i.Id, ab);
    }).then(function () { geTakten(700); }, function (e) {
      if (geWartet !== w) { return; } w.fehler = e && (e.status === 404 || e.status === 403) ? 'Das Konto auf diesem Gerät darf den Titel nicht abspielen.' : 'Das Gerät hat den Befehl nicht angenommen. Ist Blokiflix dort noch offen?'; geStand();
    });
  }
  function geWarteStand() { /* Befehl kam nicht an (App war noch am Laden): nach 12 s einmal wiederholen, nach 30 s Bescheid sagen */
    var w = geWartet, s, i; if (!w || w.fehler) { return; } s = (geListe || []).filter(function (x) { return x.DeviceId === w.dev; })[0]; i = s && s.NowPlayingItem;
    if (i && (i.Id === w.item.Id || i.SeriesId && i.SeriesId === w.item.Id) && Date.now() - w.zeit > 600) { geWartet = null; geAb = w.ab ? { dev: w.dev, id: i.Id, ab: w.ab, zeit: Date.now() } : null; return; }
    if (i && vsIst(i)) { w.zeit = Math.max(w.zeit, Date.now() - 11000); return; }
    if (s && !i && !w.nochmal && Date.now() - w.zeit > 12000) { w.nochmal = true; geSende(s.Id, w.item.Id, w.ab).then(null, function () {}); }
    if (Date.now() - w.zeit > 30000) { w.fehler = s ? 'Das Gerät hat nicht reagiert. Öffne Blokiflix dort neu und versuch es noch einmal.' : 'Das Gerät ist nicht mehr verbunden. Öffne Blokiflix dort und versuch es noch einmal.'; }
  }
  function geBefehl(k, o) { var s = geSitzung(), p; if (!s) { return; } p = s.PlayState || {}; if (k === 'PlayPause') { s.PlayState.PositionTicks = geJetzt(s); p.IsPaused = !p.IsPaused; s.bfAb = Date.now(); } if (k === 'Seek') { p.PositionTicks = o.SeekPositionTicks; s.bfAb = Date.now(); } if (k === 'Stop') { s.NowPlayingItem = null; geWartet = null; } geStand(); api().sendPlayStateCommand(s.Id, k, o).then(null, function () { hinweis('Das Gerät hat nicht reagiert'); }); geTakten(1500); }
  function geTaste(n, a) { var s = geSitzung(); if (s) { api().sendCommand(s.Id, { Name: n, Arguments: a || {} }).then(null, function () { hinweis('Das Gerät hat nicht reagiert'); }); geTakten(900); } }
  function geSpule(sek) { var s = geSitzung(), i = geLaeuft(s); if (i) { geBefehl('Seek', { SeekPositionTicks: Math.round(Math.max(0, Math.min((i.RunTimeTicks || 9e15) - 5e7, geJetzt(s) + sek * 1e7))) }); } }

  /* ── Fenster ── */
  function geOeffne(item) {
    if (!api() || tv()) { return; } if (geF) { geZu(true); }
    geF = { w: el('<div id="bf-g" class="' + (mob() ? 'handy' : '') + '"><div class="ge-d" role="dialog" aria-modal="true" aria-label="Auf Gerät übertragen" tabindex="-1"><div class="ge-kopf"><button type="button" class="ge-zur" aria-label="Zurück">' + icon('arrow_back') + '</button><h2></h2><button type="button" class="ge-x" aria-label="Schließen">' + icon('close') + '</button></div><div class="ge-in"></div></div></div>'), vor: document.activeElement, item: null, an: '' };
    var w = geF.w; document.body.appendChild(w); H.classList.add('bf-go');
    w.addEventListener('mousedown', function (e) { w.bfAuf = e.target; }); w.addEventListener('click', function (e) { if (e.target === w && w.bfAuf === w) { geZu(); } });
    w.querySelector('.ge-x').onclick = function () { geZu(); }; w.querySelector('.ge-zur').onclick = geZurueck;
    if (mob()) { var s = history.state || {}, n = {}, k; for (k in s) { n[k] = s[k]; } n.idx = (s.idx == null ? 0 : s.idx) + 1; n.bfG = 1; feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); geF.verlauf = true; } catch (e) {} finally { feEigen = false; } }
    w.firstChild.focus({ preventScroll: true });
    if (!item) { geAnsicht(geSitzung() && geLaeuft(geSitzung()) ? 'geraet' : 'geraete'); geHole(); return; }
    geF.item = item; geAnsicht('geraete');
    if (item.Type === 'Series' || item.Type === 'Season') { /* welche Folge startet? angefangene bzw. nächste */
      var f = geF, A = api(); (item.Type === 'Season' && item.SeriesId ? A.getItem(geUid(), item.SeriesId) : Promise.resolve(item)).then(function (r) { f.serie = r; return naechsteFolge(A, geUid(), r, item); }).then(function (x) { if (geF === f && f.item === item) { f.item = x || item; f.leer = !x; f.an2 = ''; geMalen(); } }, function () {});
    } else if (item.Type === 'Episode' && item.SeriesId) { geF.serie = { Id: item.SeriesId, Name: item.SeriesName, Type: 'Series' }; }
    geHole();
  }
  function geZu(sofort) {
    if (!geF) { return; } var f = geF, w = f.w; geF = null; H.classList.remove('bf-go'); clearTimeout(geB);
    if (f.verlauf && !sofort && (history.state || {}).bfG) { history.back(); }
    if (w.animate && !sofort) { w.style.pointerEvents = 'none'; w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }); setTimeout(function () { if (w.parentNode) { w.parentNode.removeChild(w); } }, 160); } else if (w.parentNode) { w.parentNode.removeChild(w); }
    if (f.vor && f.vor.isConnected && f.vor.focus) { f.vor.focus({ preventScroll: true }); } geLeiste();
  }
  function geZurueck() { if (!geF) { return; } if (geF.an === 'serie') { geAnsicht(geF.von || 'geraet'); } else { geAnsicht('geraete'); } }
  function geAnsicht(a) { if (!geF) { geLeiste(); return; } if (geF.an !== a) { geF.von = geF.an; geF.an = a; geF.an2 = ''; geF.w.querySelector('.ge-in').scrollTop = 0; } geMalen(); }
  function geMalen() {
    if (!geF) { return; } var f = geF, h = f.w.querySelector('h2'), z = f.w.querySelector('.ge-in'), s = geSitzung(); f.w.querySelector('.ge-zur').style.visibility = f.an === 'geraete' ? 'hidden' : '';
    if (f.an === 'geraete') { h.textContent = 'Auf Gerät übertragen'; geMalGeraete(z); } else if (f.an === 'serie') { h.textContent = f.serie ? f.serie.Name : 'Folgen'; } else { h.textContent = s ? geName(s) : geWahl ? geWahl.name : 'Gerät'; geMalGeraet(z, s); }
  }
  function geMalGeraete(z) {
    var f = geF, i = f.item, l = geListe, k = JSON.stringify([(l || [0]).map(function (s) { return typeof s === 'object' && [s.Id, (geLaeuft(s) || {}).Id, (s.PlayState || {}).IsPaused]; }), i && i.Id, !!f.leer]); if (f.an2 === k) { return; } f.an2 = k;
    z.innerHTML = (i ? '<div class="ge-was"><span class="b" style="' + (geBild(i, 320) ? css(geBild(i, 320)) : '') + '"></span><div><b></b><small></small>' + (f.serie ? '<button type="button" class="ge-link ge-andere">Andere Folge wählen</button>' : '') + '</div></div><p class="ge-frage">Wo soll es laufen?</p>' : '<p class="ge-frage">Gerät wählen, danach suchst du dir hier aus, was dort laufen soll.</p>') +
      '<div class="ge-geraete"></div>' + (l && !l.length ? '<div class="ge-leer">' + icon('tv') + '<b>Noch kein Gerät gefunden</b><p>Öffne Blokiflix am Fernseher und warte, bis die Startseite da ist. Er erscheint hier dann von selbst.</p><p class="kl">Der Fernseher muss mit deinem Konto angemeldet sein.</p></div>' : '') +
      '<p class="ge-such"><i></i>Suche nach Geräten</p>' + (urBar('CastIcon') ? '<button type="button" class="ge-link ge-cc">Chromecast suchen</button>' : '');
    if (i && i.Type !== 'TvChannel' && typeof gpDarf === 'function' && gpDarf()) { var gz = el('<button type="button" class="ge-link gp-statt">Stattdessen zusammen schauen</button>'); gz.onclick = function () { var x = f.item; geZu(true); gpOeffne(x); }; z.insertBefore(gz, z.querySelector('.ge-such')); }
    if (i) { z.querySelector('.ge-was b').textContent = geTitel(i); z.querySelector('.ge-was small').textContent = i.Type === 'Series' ? '' : geUnter(i); }
    if (f.serie && z.querySelector('.ge-andere')) { z.querySelector('.ge-andere').onclick = function () { geSerie(f.serie); }; }
    if (z.querySelector('.ge-cc')) { z.querySelector('.ge-cc').onclick = function () { geZu(); setTimeout(function () { var b = urBar('CastIcon'); if (b) { b.click(); } }, 220); }; }
    (l || []).forEach(function (s) {
      var n = geLaeuft(s), b = el('<button type="button" class="ge-g">' + icon(geArt(s)) + '<span><b></b><small></small></span>' + icon(i ? 'play_arrow' : 'chevron_right') + '</button>'); b.querySelector('b').textContent = geName(s); b.setAttribute('data-geraet', s.DeviceId);
      b.querySelector('small').textContent = [s.UserName || '', n ? (s.PlayState && s.PlayState.IsPaused ? 'Pause: ' : 'Läuft: ') + geTitel(n) : 'Bereit'].filter(Boolean).join(' · ');
      b.onclick = function () { if (i && i.Type !== 'Series' && i.Type !== 'Season') { geStart(s, i); } else { geMerk(s); if (f.serie && i) { geSerie(f.serie); } else { geAnsicht('geraet'); } } }; z.querySelector('.ge-geraete').appendChild(b);
    });
  }

  /* Gerät: oben Fernbedienung (wenn etwas läuft), darunter Titel aussuchen */
  function geMalGeraet(z, s) {
    var f = geF; if (f.an2 !== 'da') { f.an2 = 'da'; z.innerHTML = '<div class="ge-fern"></div><div class="ge-aus"><h3>Was soll laufen?</h3><label class="ge-feld">' + icon('search') + '<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Film oder Serie suchen" aria-label="Film oder Serie suchen"></label><div class="ge-erg"></div></div>'; f.fern = ''; geAussuchen(z); }
    geFern(z.querySelector('.ge-fern'), s);
  }
  /* Auf dem Gerät läuft ein Sender: Nummer, Sendung und hoch/runter statt Spulen. Umgeschaltet wird erst 0,7 s nach dem letzten Druck */
  function geSenderSchritt(r) {
    var s = geSitzung(), l = tlKan(), i = geSw ? geSw.k : geWartet ? geWartet.item : geLaeuft(s), n, x; if (!s || !i || !l.length) { return; }
    for (n = 0; n < l.length && l[n].Id !== i.Id; n++) {} x = l[n >= l.length ? 0 : (n + r + l.length) % l.length]; if (geSw) { clearTimeout(geSw.uhr); }
    geSw = { k: x, dev: s.DeviceId, uhr: setTimeout(function () { var t = geSitzung(), w = geSw; geSw = null; if (t && w && t.DeviceId === w.dev) { geStart(t, w.k); } }, 700) }; geStand();
  }
  function geFernSender(z, s, i, w) {
    var f = geF, k = tlSender(i.Id), n = Date.now(), p, q; function g(x) { return z.querySelector(x); } function tu(x, b) { g(x).onclick = b; }
    if (f.fern !== 'sender') {
      f.fern = 'sender'; geZieht = false;
      z.innerHTML = '<div class="ge-was gross sender"><span class="b"></span><div><small class="nm"></small><b></b><div class="ge-sz"><i></i></div><small class="re"></small></div></div><div class="ge-tasten sender"><button type="button" class="ab" title="Sender runter">' + icon('expand_more') + '</button><button type="button" class="pp" title="Pause">' + icon('pause') + '</button><button type="button" class="auf" title="Sender hoch">' + icon('expand_less') + '</button><button type="button" class="st" title="Beenden">' + icon('stop') + '</button><span class="luecke"></span><button type="button" class="ll" title="Leiser">' + icon('volume_down') + '</button><button type="button" class="lh" title="Lauter">' + icon('volume_up') + '</button></div>';
      tu('.ab', function () { geSenderSchritt(-1); }); tu('.auf', function () { geSenderSchritt(1); }); tu('.pp', function () { geBefehl('PlayPause'); }); tu('.st', function () { if (geSw) { clearTimeout(geSw.uhr); geSw = null; } geBefehl('Stop'); }); tu('.ll', function () { geTaste('VolumeDown'); }); tu('.lh', function () { geTaste('VolumeUp'); });
      tlHole().then(function () { if (geF === f && f.fern === 'sender') { geStand(); } });
    }
    p = k && lvJetzt(k); q = (k && lvLogo(k, 240)) || geBild(i, 240); if (f.sBild !== i.Id + q) { f.sBild = i.Id + q; g('.b').style.backgroundImage = q ? 'url("' + q + '")' : ''; }
    tlText(g('.nm'), (k && tlNummer(k) ? tlNummer(k) + '  ' : '') + i.Name); tlText(g('b'), p ? p.Name : i.Name); g('.nm').style.display = p || (k && tlNummer(k)) ? '' : 'none';
    g('.ge-sz').style.visibility = p ? '' : 'hidden'; if (p) { g('.ge-sz i').style.width = Math.max(1, Math.min(100, (n - p.s) / (p.e - p.s) * 100)) + '%'; } tlText(g('.re'), geSw || w ? 'Startet auf dem Gerät …' : p ? lvRest(p.e) : '');
    g('.ab').style.display = g('.auf').style.display = tlKan().length > 1 ? '' : 'none';
  }
  function geFern(z, s) {
    var f = geF, w = geWartet && geWahl && geWartet.dev === geWahl.dev ? geWartet : null, i = w ? null : geLaeuft(s), k, a, u, p;
    p = geSw && geWahl && geSw.dev === geWahl.dev ? geSw.k : w && !w.fehler ? w.item : w ? null : i;
    if (p && p.Type === 'TvChannel') { geFernSender(z, s, p, w); a = geF.w.querySelector('.ge-aus h3'); if (a) { a.textContent = 'Etwas anderes abspielen'; } a = ((s || {}).PlayState || {}).IsPaused && !w; z.querySelector('.pp').innerHTML = icon(a ? 'play_arrow' : 'pause'); z.querySelector('.pp').title = a ? 'Weiter' : 'Pause'; return; }
    k = w ? 'w' + w.item.Id + (w.fehler || '') : !s ? 'weg' : i ? 'i' + i.Id : 'frei';
    if (f.fern !== k) {
      f.fern = k; geZieht = false;
      if (w) { z.innerHTML = '<div class="ge-was gross"><span class="b" style="' + (geBild(w.item, 480) ? css(geBild(w.item, 480)) : '') + '"></span><div><b></b><small></small><p class="ge-lage"></p></div></div>'; z.querySelector('b').textContent = geTitel(w.item); z.querySelector('small').textContent = geUnter(w.item); z.querySelector('.ge-lage').innerHTML = w.fehler ? '' : '<i class="ge-dreh"></i>Startet auf dem Gerät …'; if (w.fehler) { z.querySelector('.ge-lage').className = 'ge-lage fehl'; z.querySelector('.ge-lage').textContent = w.fehler; var nb = el('<button type="button" class="ge-weiss">Noch einmal versuchen</button>'); nb.onclick = function () { var t = geSitzung(); if (t) { geStart(t, w.item); } else { geWartet = null; f.item = w.item; geAnsicht('geraete'); } }; z.querySelector('.ge-was > div').appendChild(nb); } return; }
      if (!i) { z.innerHTML = '<p class="ge-frei">' + icon(s ? geArt(s) : 'cast') + '<span>' + (s ? 'Bereit. Such dir unten etwas aus, es startet dann direkt dort.' : 'Das Gerät ist gerade nicht verbunden. Öffne Blokiflix dort wieder.') + '</span></p>'; return; }
      a = (i.MediaStreams || []).filter(function (x) { return x.Type === 'Audio'; }); u = (i.MediaStreams || []).filter(function (x) { return x.Type === 'Subtitle'; });
      z.innerHTML = '<div class="ge-was gross"><span class="b" style="' + (geBild(i, 480) ? css(geBild(i, 480)) : '') + '"></span><div><b></b><small></small></div></div><div class="ge-zeit"><span class="t0"></span><input type="range" min="0" max="1000" step="1" value="0" aria-label="Stelle"><span class="t1"></span></div>' +
        '<div class="ge-tasten"><button type="button" class="z" title="10 Sekunden zurück">' + icon('replay_10') + '</button><button type="button" class="pp" title="Pause">' + icon('pause') + '</button><button type="button" class="v" title="10 Sekunden vor">' + icon('forward_10') + '</button>' + (i.Type === 'Episode' ? '<button type="button" class="nf" title="Nächste Folge">' + icon('skip_next') + '</button>' : '') + '<button type="button" class="st" title="Beenden">' + icon('stop') + '</button><span class="luecke"></span><button type="button" class="ll" title="Leiser">' + icon('volume_down') + '</button><button type="button" class="lh" title="Lauter">' + icon('volume_up') + '</button></div>' +
        '<div class="ge-spuren">' + (a.length > 1 ? '<label><span>Ton</span><select class="sa"></select></label>' : '') + (u.length ? '<label><span>Untertitel</span><select class="su"></select></label>' : '') + '</div>';
      z.querySelector('b').textContent = geTitel(i); z.querySelector('small').textContent = geUnter(i);
      var tu = function (q, g) { var b = z.querySelector(q); if (b) { b.onclick = g; } };
      tu('.z', function () { geSpule(-10); }); tu('.v', function () { geSpule(10); }); tu('.pp', function () { geBefehl('PlayPause'); }); tu('.nf', function () { geBefehl('NextTrack'); }); tu('.st', function () { geBefehl('Stop'); }); tu('.ll', function () { geTaste('VolumeDown'); }); tu('.lh', function () { geTaste('VolumeUp'); });
      var r = z.querySelector('.ge-zeit input'); r.oninput = function () { geZieht = true; z.querySelector('.t0').textContent = geUhrzeit(r.value / 1000 * i.RunTimeTicks); r.style.setProperty('--p', r.value / 10 + '%'); }; r.onchange = function () { geZieht = false; geBefehl('Seek', { SeekPositionTicks: Math.round(r.value / 1000 * i.RunTimeTicks) }); };
      var spur = function (q, l, aus, bef) { var e = z.querySelector(q); if (!e) { return; } if (aus) { e.appendChild(new Option('Aus', -1)); } l.forEach(function (x) { e.appendChild(new Option(geSpur(x), x.Index)); }); e.onchange = function () { geTaste(bef, { Index: String(e.value) }); e.bfBis = Date.now() + 6000; }; };
      spur('.sa', a, false, 'SetAudioStreamIndex'); spur('.su', u, true, 'SetSubtitleStreamIndex');
    }
    var ue = geF.w.querySelector('.ge-aus h3'); if (ue) { ue.textContent = i ? 'Etwas anderes abspielen' : 'Was soll laufen?'; }
    if (i) { p = s.PlayState || {}; var pp = z.querySelector('.pp'); pp.innerHTML = icon(p.IsPaused ? 'play_arrow' : 'pause'); pp.title = p.IsPaused ? 'Weiter' : 'Pause'; [['.sa', p.AudioStreamIndex], ['.su', p.SubtitleStreamIndex == null ? -1 : p.SubtitleStreamIndex]].forEach(function (x) { var e = z.querySelector(x[0]); if (e && x[1] != null && !(e.bfBis > Date.now()) && document.activeElement !== e) { e.value = x[1]; } }); geZeiten(); }
  }
  function geSpur(x) { var n = { ger: 'Deutsch', deu: 'Deutsch', eng: 'Englisch', ita: 'Italienisch', jpn: 'Japanisch', fre: 'Französisch', fra: 'Französisch', spa: 'Spanisch', tur: 'Türkisch' }[x.Language], t = x.DisplayTitle || x.Title || x.Language || 'Spur ' + x.Index; return n ? n + (x.IsForced ? ' (nur fremde Stellen)' : /SDH|hearing/i.test(x.Title + ' ' + (x.IsHearingImpaired ? 'SDH' : '')) ? ' (für Hörgeschädigte)' : x.Type === 'Audio' && x.ChannelLayout ? ' ' + x.ChannelLayout : '') : t; }
  function geZeiten() {
    var s = geSitzung(), i = geLaeuft(s), t, z; if (!i || !i.RunTimeTicks) { return; } t = geJetzt(s);
    z = geF && geF.w.querySelector('.ge-zeit'); if (z && !geZieht) { var r = z.querySelector('input'); r.value = t / i.RunTimeTicks * 1000; r.style.setProperty('--p', t / i.RunTimeTicks * 100 + '%'); z.querySelector('.t0').textContent = geUhrzeit(t); z.querySelector('.t1').textContent = geUhrzeit(i.RunTimeTicks); }
    z = document.querySelector('#bf-gl .f'); if (z) { z.style.width = t / i.RunTimeTicks * 100 + '%'; }
  }

  /* Titel aussuchen: ohne Suchwort Weiterschauen, Meine Liste und Neues; ein Film startet sofort, bei Serien kommt die Folgenwahl */
  function geKachel(i, k) {
    var b = el('<button type="button" class="ge-k"><span class="b"></span><b></b><small></small></button>'), u = i.UserData || {}, q = geBild(i, 400); if (q) { b.querySelector('.b').style.backgroundImage = 'url("' + q + '")'; } if (u.PlayedPercentage) { b.querySelector('.b').innerHTML = '<i style="width:' + Math.min(100, u.PlayedPercentage) + '%"></i>'; }
    b.querySelector('b').textContent = geTitel(i); b.querySelector('small').textContent = i.Type === 'Series' ? 'Serie' : geUnter(i);
    b.onclick = function () { if (k) { k(i); return; } if (i.Type === 'Series') { geSerie(i); return; } var s = geSitzung(); if (s) { geStart(s, i); } else { geF.item = i; geAnsicht('geraete'); } }; return b;
  }
  function geReihe(z, t, l, k) { if (!l.length) { return; } var d = el('<section><h4></h4><div class="ge-r"></div></section>'); d.firstChild.textContent = t; if (!t) { d.removeChild(d.firstChild); } l.forEach(function (i) { d.lastChild.appendChild(geKachel(i, k)); }); z.appendChild(d); }
  function geAussuchen(z, k, da) { /* k(i): eigene Wahl (Gruppe), da(): Ansicht noch da? */
    var f = geF; da = da || function () { return geF === f; }; var e = z.querySelector('.ge-erg'), inp = z.querySelector('.ge-feld input'), n = 0, uhr = 0;
    function leer(g) { return function () { return g || []; }; }
    function start() {
      var m = ++n, A = api(); e.innerHTML = '<p class="ge-such"><i></i>Lädt</p>';
      Promise.all([A.getResumableItems(geUid(), { Limit: 12, MediaTypes: 'Video', Recursive: true, Fields: FELDER }).then(function (r) { return (r.Items || []).filter(function (x) { return x.Type === 'Movie' || x.Type === 'Episode'; }); }).then(null, leer()),
        hole({ IncludeItemTypes: 'Movie,Series', Filters: 'IsFavorite', SortBy: 'SortName', Limit: 24 }).then(null, leer()), hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 24 }).then(null, leer())]).then(function (r) {
        if (m !== n || !da()) { return; } e.innerHTML = ''; geReihe(e, 'Weiterschauen', r[0], k); geReihe(e, 'Meine Liste', r[1], k); geReihe(e, 'Neu auf Blokiflix', r[2], k);
      });
    }
    function such() {
      var t = inp.value.trim(), m; if (t.length < 2) { start(); return; } m = ++n;
      hole({ IncludeItemTypes: 'Movie,Series', SearchTerm: t, Limit: 40 }).then(function (l) { if (m !== n || !da()) { return; } e.innerHTML = ''; l = suSort(l, t); geReihe(e, '', l, k); e.classList.toggle('feld', !!l.length); if (!l.length) { e.innerHTML = '<p class="ge-nix">Dazu gibt es hier nichts.</p>'; } }, function () { if (m === n) { e.innerHTML = '<p class="ge-nix">Die Suche hat nicht geklappt.</p>'; } });
    }
    inp.addEventListener('input', function () { clearTimeout(uhr); e.classList.remove('feld'); uhr = setTimeout(such, 260); }); ['keydown', 'keyup', 'keypress'].forEach(function (x) { inp.addEventListener(x, function (y) { if (y.key !== 'Escape') { y.stopPropagation(); } }); }); start();
  }
  function geSerie(i) {
    if (!geF) { return; } var f = geF, A = api(), z; f.serie = i; f.von = f.an === 'serie' ? f.von : f.an; f.an = 'serie'; f.an2 = 'serie'; geMalen(); z = f.w.querySelector('.ge-in'); z.scrollTop = 0; z.innerHTML = '<p class="ge-such"><i></i>Lädt</p>';
    function nimm(x) { var s = geSitzung(); if (s && f.von === 'geraet') { geStart(s, x); } else if (s && f.item && f.von !== 'geraete') { geStart(s, x); } else { f.item = x; geAnsicht('geraete'); } }
    geFolgen(z, i, nimm, function () { return geF === f && f.an === 'serie'; });
  }
  function geFolgen(z, i, nimm, da) { /* Folgenliste mit Staffelwahl, nimm(folge) bei Klick */
    var A = api(), wahl;
    function zeile(x, k) { var u = x.UserData || {}, b = el('<button type="button" class="ge-f ' + (k || '') + '"><span class="b" style="' + (geBild(x, 320) ? css(geBild(x, 320)) : '') + '">' + icon('play_arrow') + (u.PlayedPercentage || u.Played ? '<i style="width:' + (u.Played ? 100 : u.PlayedPercentage) + '%"></i>' : '') + '</span><span class="t"><b></b><small></small></span></button>'); b.querySelector('b').textContent = (x.IndexNumber == null ? '' : x.IndexNumber + '. ') + x.Name; b.querySelector('small').textContent = k ? (u.PlaybackPositionTicks ? 'Weiterschauen' : 'Als Nächstes') + ' · S' + x.ParentIndexNumber + ':F' + x.IndexNumber : dauer(x.RunTimeTicks); b.onclick = function () { nimm(x); }; return b; }
    Promise.all([A.getSeasons(i.Id, { userId: geUid() }).then(function (r) { return r.Items || []; }), naechsteFolge(A, geUid(), i, i).then(null, function () { return null; })]).then(function (r) {
      if (!da()) { return; } var st = r[0], nx = r[1]; z.innerHTML = '<div class="ge-nx"></div><label class="ge-staffel"><select aria-label="Staffel"></select></label><div class="ge-fl"></div>'; if (nx) { z.firstChild.appendChild(zeile(nx, 'dran')); }
      wahl = z.querySelector('select'); st.forEach(function (x) { wahl.appendChild(new Option(stName(x), x.Id)); }); if (nx && nx.SeasonId) { wahl.value = nx.SeasonId; } if (st.length < 2) { wahl.parentNode.style.display = 'none'; }
      function lade() { var l = z.querySelector('.ge-fl'), sid = wahl.value; l.style.opacity = .4; A.getEpisodes(i.Id, { userId: geUid(), seasonId: sid }).then(function (e) { if (wahl.value !== sid) { return; } l.innerHTML = ''; l.style.opacity = 1; (e.Items || []).filter(function (x) { return !kaFehlt(x); }).forEach(function (x) { l.appendChild(zeile(x)); }); if (!l.firstChild) { l.innerHTML = '<p class="ge-nix">In dieser Staffel ist noch keine Folge da.</p>'; } }, function () { l.style.opacity = 1; l.innerHTML = '<p class="ge-nix">Die Folgen konnten nicht geladen werden.</p>'; }); }
      wahl.onchange = lade; if (st.length) { lade(); }
    }, function () { if (da()) { z.innerHTML = '<p class="ge-nix">Die Folgen konnten nicht geladen werden.</p>'; } });
  }

  /* ── Leiste unten ── */
  function geLeiste() {
    var l = document.getElementById('bf-gl'), s = geSitzung(), i = geLaeuft(s), an = !!i && geMeins(s) && !geF && !!api() && !tv() && !H.classList.contains('transparentDocument') && !/^#\/(video|login|selectserver|wizard|forgotpassword)/.test(location.hash); H.classList.toggle('bf-gla', an);
    if (!an) { if (l) { l.parentNode.removeChild(l); } return; }
    if (!l || l.bfId !== s.Id + i.Id) {
      if (l) { l.parentNode.removeChild(l); } l = el('<div id="bf-gl"><button type="button" class="wo" aria-label="Fernbedienung öffnen">' + icon(geArt(s)) + '<span><b></b><small></small></span></button><button type="button" class="pp" aria-label="Pause"></button><button type="button" class="st" aria-label="Beenden">' + icon('stop') + '</button><i class="f"></i></div>'); l.bfId = s.Id + i.Id;
      l.querySelector('b').textContent = geTitel(i) + (i.Type === 'Episode' ? ' · S' + i.ParentIndexNumber + ':F' + i.IndexNumber : ''); l.querySelector('small').textContent = geName(s); l.querySelector('.wo').onclick = function () { geOeffne(null); }; l.querySelector('.pp').onclick = function () { geBefehl('PlayPause'); }; l.querySelector('.st').onclick = function () { geBefehl('Stop'); }; document.body.appendChild(l);
    }
    l.querySelector('.pp').innerHTML = icon((s.PlayState || {}).IsPaused ? 'play_arrow' : 'pause'); geZeiten();
  }
  function geStand() { geWarteStand(); if (geF && geF.an !== 'serie') { geMalen(); } geLeiste(); if (geWahl && !geF && !geWartet) { if (geLaeuft(geSitzung())) { geStill = 0; } else { geStill = geStill || Date.now(); if (Date.now() - geStill > 6e4) { geStill = 0; geMerk(null); } } } }
  function geTakten(ms) { clearTimeout(geB); geB = setTimeout(geHole, ms); }
  /* Takt: offenes Fenster alle 2,5 s, sonst nur solange von hier aus etwas gestartet wurde */
  function geTakt() {
    if (!api() || !api().getCurrentUserId()) { if (geF) { geZu(true); } return; } if (geF && !tl && /^#\/(video|login)/.test(location.hash)) { geZu(true); }
    if ((geF || geWahl) && !document.hidden && Date.now() - geZuletzt > (geF || geWartet ? 2500 : 5000)) { geHole(); }
    if (geWahl || geF) { geLeiste(); geZeiten(); }
  }
  window.addEventListener('popstate', function () { if (geF && geF.verlauf && !(history.state || {}).bfG) { geF.verlauf = false; geZu(); } });
  window.addEventListener('keydown', function (e) {
    if (!geF) { return; } if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (geF.an === 'serie') { geZurueck(); } else { geZu(); } return; }
    if (e.key === 'Tab') { var l = [].filter.call(geF.w.querySelectorAll('button, input, select'), function (x) { return x.offsetWidth && x.style.visibility !== 'hidden'; }), a = document.activeElement; if (!l.length) { return; } if (e.shiftKey && (a === l[0] || !geF.w.contains(a))) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && (a === l[l.length - 1] || !geF.w.contains(a))) { e.preventDefault(); l[0].focus(); } }
  }, true);
  /* Übertragen-Knopf an einer Folge (Folgenliste am PC) */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.kf-ge'); if (!b) { return; } e.preventDefault(); e.stopPropagation(); b.disabled = true; api().getItem(geUid(), b.getAttribute('data-ge')).then(function (i) { b.disabled = false; geOeffne(i); }, function () { b.disabled = false; hinweis('Die Folge konnte nicht geladen werden'); }); }, true);
