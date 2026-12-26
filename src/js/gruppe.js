  /* ═══ „Zusammen schauen“: eigene Oberfläche vor Jellyfins SyncPlay ═══
     Das Synchronhalten macht Jellyfin selbst (Nachrichten über ApiClient/ServerNotifications) – hier nur Fenster #bf-g.gp, Leiste #bf-gpl,
     Hinweis im Player #bf-gpp und Karte auf der Startseite #bf-gph. Fenster und Folgenwahl benutzen die Klassen und Bausteine aus geraet.js. */
  var gpF = null, gpG = null, gpItem = null, gpItemId = '', gpListe = null, gpZuletzt = 0, gpRecht = '', gpName = '', gpFuer = '', gpHoerer = null, gpWarten = null, gpInfos = {}, gpKarteZeit = 0, gpPUhr = 0, gpLaeuftAn = false, gpKern = null;
  var GP_NULL = ['\u200b', '\u200c', '\u200d', '\u2060'];
  function gpId(x) { return String(x || '').replace(/-/g, '').toLowerCase(); }
  function gpJson(r) { return r && typeof r.json === 'function' ? r.json() : r; }
  function gpDarf() { return !!api() && !tv() && gpRecht !== 'None'; }
  function gpDarfNeu() { return gpDarf() && gpRecht !== 'JoinGroups'; }
  function gpVideo() { return H.classList.contains('transparentDocument') || /^#\/video/.test(location.hash); }
  /* Die Gruppenliste sagt nicht, was läuft: der Titel steckt unsichtbar (nur die ID) hinter dem Gruppennamen. Wer den Titel nicht sehen darf, bekommt ihn auch nicht angezeigt. */
  function gpVerstecke(id) { return gpId(id).split('').map(function (c) { var n = parseInt(c, 16); return GP_NULL[n >> 2] + GP_NULL[n & 3]; }).join(''); }
  function gpVersteckt(n) { var t = String(n || '').split('').map(function (c) { return GP_NULL.indexOf(c); }).filter(function (x) { return x >= 0; }), a = '', i; if (t.length < 64) { return ''; } for (i = 0; i < 64; i += 2) { a += (t[i] * 4 + t[i + 1]).toString(16); } return a; }
  function gpSehe(g) { return !!gpG && gpId(g.GroupId) === gpId(gpG.GroupId) || g.Participants.indexOf(gpName) >= 0 || true; }
  function gpKlar(n) { return String(n || '').replace(/[\u200b\u200c\u200d\u2060]/g, ''); }
  function gpGruppenName(id) { var n = gpName; return (!n ? spW('Unsere Gruppe', 'Il nostro gruppo', 'Our group') : spW(n + (/[sxzß]$/i.test(n) ? '’' : 's') + ' Gruppe', 'Gruppo di ' + n, n + '’s group')) + (id ? gpVerstecke(id) : ''); }
  function gpInfo(id) { if (!id) { return Promise.resolve(null); } if (!gpInfos[id]) { gpInfos[id] = api().getItem(api().getCurrentUserId(), id).then(null, function () { delete gpInfos[id]; return null; }); } return gpInfos[id]; }
  function gpDabei(l) { return (l || []).map(function (n) { return n === gpName ? 'Du' : n; }).join(', '); }
  function gpStandText(st) { return st === 'Playing' ? 'Läuft gerade' : st === 'Paused' ? 'Pausiert' : st === 'Waiting' ? 'Wartet, bis alle geladen haben' : 'Noch nichts ausgewählt'; }

  /* ── Nachrichten von Jellyfin mitlesen (nur lesen) ── */
  function gpHaken() {
    var S = window.ServerNotifications; if (!S || gpHoerer === S) { return; } gpHoerer = S; S._callbacks = S._callbacks || {};
    (S._callbacks.SyncPlayGroupUpdate = S._callbacks.SyncPlayGroupUpdate || []).push(function (e, a, m) { try { gpNachricht(m || {}); } catch (x) { if (window.console) { console.warn('gruppe', x); } } });
  }
  function gpKopie(d) { return { GroupId: d.GroupId, GroupName: d.GroupName, State: d.State, Participants: (d.Participants || []).slice() }; }
  function gpNachricht(m) {
    var d = m.Data, q;
    if (m.Type === 'GroupJoined') { gpG = gpKopie(d); gpGleich(); gpKarteWeg(); if (gpWarten) { q = gpWarten; gpWarten = null; q(); } }
    else if (m.Type === 'GroupUpdate' && d && d.GroupId) { gpG = gpKopie(d); }
    else if (m.Type === 'GroupLeft' || m.Type === 'NotInGroup') { gpG = null; gpItem = null; gpItemId = ''; gpPille(''); }
    else if (!gpG) { return; }
    else if (m.Type === 'UserJoined') { gpG.Participants.push(d); gpMeldung(d + ' ist dabei', d); }
    else if (m.Type === 'UserLeft') { var n = gpG.Participants.indexOf(d); if (n >= 0 && gpG.Participants.length > 1) { gpG.Participants.splice(n, 1); } gpMeldung(d + ' ist gegangen', d); }
    else if (m.Type === 'StateUpdate') { gpG.State = d.State; if (!gpPUhr) { if (d.State === 'Waiting' && gpG.Participants.length > 1) { gpPille('Warte, bis alle geladen haben …', true); } else { gpPille(''); } } }
    else if (m.Type === 'PlayQueue') { gpSetzeTitel(((d.Playlist || [])[d.PlayingItemIndex] || {}).ItemId); }
    gpStand();
  }
  function gpSetzeTitel(id) { id = gpId(id); if (id === gpItemId) { return; } gpItemId = id; gpItem = null; gpInfo(id).then(function (i) { if (gpItemId === id) { gpItem = i; gpStand(); } }); }

  /* ── Player: wer kommt, wer geht, worauf gewartet wird ── */
  function gpPille(text, dreht) {
    var p = document.getElementById('bf-gpp'); if (!dreht) { clearTimeout(gpPUhr); gpPUhr = 0; }
    if (!text || !gpVideo()) { if (p) { p.parentNode.removeChild(p); } return; }
    if (!p) { p = el('<div id="bf-gpp" role="status"><i></i><span></span></div>'); document.body.appendChild(p); }
    p.className = dreht ? 'dreht' : ''; p.lastChild.textContent = text;
  }
  function gpMeldung(text, name) {
    if (!gpVideo()) { hinweis(text); } else { gpPille(text); gpPUhr = setTimeout(function () { gpPUhr = 0; gpPille(gpG && gpG.State === 'Waiting' && gpG.Participants.length > 1 ? 'Warte, bis alle geladen haben …' : '', true); }, 4000); }
    /* Jellyfins eigene Meldung dazu ausblenden, sonst steht es doppelt da */
    [0, 80, 400].forEach(function (ms) { setTimeout(function () { [].forEach.call(document.querySelectorAll('.toast'), function (t) { if (t.textContent.indexOf(name) >= 0) { t.style.display = 'none'; } }); }, ms); });
  }

  /* Jellyfins eigene SyncPlay-Steuerung (nicht öffentlich): wird am Quelltext ihres Moduls erkannt, nur wenn sie schon geladen ist. Fehlt sie, geht es ohne weiter. */
  function gpManager() {
    if (gpKern) { return gpKern; }
    try { window.webpackChunk.push([['bf-gp' + Date.now()], {}, function (q) { for (var k in q.m) { if (/PlayerFactory:/.test(String(q.m[k])) && /Manager:/.test(String(q.m[k])) && /GenericPlayer:/.test(String(q.m[k]))) { var x = q(k); x = x && x.default; if (x && x.Manager && x.Manager.resumeGroupPlayback) { gpKern = x.Manager; return; } } } }]); } catch (e) { if (window.console) { console.warn('gruppe', e); } }
    return gpKern;
  }
  /* Ab Werk gleicht Jellyfin Unterschiede nicht aus (enableSyncCorrection aus). Hier: ab 1,5 s einmal nachspringen, kein Schneller-/Langsamerlaufen (hört man). */
  function gpGleich() { var M = gpManager(), k; try { k = M && M.getPlaybackCore(); if (k) { k.enableSyncCorrection = true; k.useSpeedToSync = false; k.useSkipToSync = true; k.minDelaySkipToSync = 1500; } } catch (e) {} }
  /* Vor einem neuen Titel wieder „mitschauen“ melden: wer den Player geschlossen hatte, auf den wartet die Gruppe sonst nicht */
  function gpFolge() { var M = gpManager(); try { return M && M.isSyncPlayEnabled() ? Promise.resolve(M.followGroupPlayback(api())).then(null, function () {}) : Promise.resolve(); } catch (e) { return Promise.resolve(); } }
  /* Wer in dieselbe Gruppe zurückkommt, bekommt die gleiche Titelliste noch einmal; Jellyfin hält sie für veraltet und startet nichts, die anderen warten dann ewig. */
  function gpVergiss() { var M = gpManager(); try { if (M) { M.getQueueCore().lastPlayQueueUpdate = null; } } catch (e) {} }

  /* ── Gruppen holen ── */
  function gpHole() {
    var A = api(); if (!A || !gpDarf()) { return Promise.resolve([]); } gpZuletzt = Date.now();
    return Promise.all([A.getSyncPlayGroups().then(gpJson)]).then(function (x) {
      var l = (x[0] || []).filter(gpSehe);
      /* Wer läuft wo: aus den Sitzungen (sieht man nur für eigene bzw. als Verwalter), sonst aus dem Gruppennamen */
      return (l.length ? A.getSessions().then(null, function () { return []; }) : Promise.resolve([])).then(function (s) {
        return Promise.all(l.map(function (g) {
          var lief = (s || []).filter(function (x) { return x.NowPlayingItem && !vsIst(x.NowPlayingItem) && g.Participants.indexOf(x.UserName) >= 0 && g.State !== 'Idle'; })[0];
          return gpInfo(lief ? lief.NowPlayingItem.Id : gpVersteckt(g.GroupName)).then(function (i) { g.bfItem = i; return g; });
        }));
      });
    }).then(function (l) {
      var mein; gpListe = l;
      if (gpG) { mein = l.filter(function (g) { return gpId(g.GroupId) === gpId(gpG.GroupId); })[0]; if (mein) { gpG.Participants = mein.Participants.slice(); gpG.State = mein.State; if (!gpItemId && mein.bfItem) { gpItemId = gpId(mein.bfItem.Id); gpItem = mein.bfItem; } } else if (!gpWarten) { gpG = null; gpItem = null; gpItemId = ''; } }
      gpStand(); return l;
    }, function () { gpListe = gpListe || []; gpStand(); return gpListe; });
  }

  /* ── Gruppe erstellen, beitreten, Titel starten, verlassen ── */
  function gpFehler(t) { gpLaeuftAn = false; hinweis(t); gpHole(); }
  function gpBeigetreten(tun) { /* wartet, bis Jellyfin die Gruppe bestätigt hat – erst dann hört es auf die Befehle */
    return new Promise(function (ja, nein) { var uhr = setTimeout(function () { gpWarten = null; nein(); }, 7000); gpHaken(); gpWarten = function () { clearTimeout(uhr); ja(); }; tun().then(null, function () { clearTimeout(uhr); gpWarten = null; nein(); }); });
  }
  /* Nach dem Erstellen erst die Uhr abgleichen lassen (erkennbar am ersten Ping). Sonst führt Jellyfin das anfängliche „Stopp“ der neuen Gruppe
     erst aus, wenn der Titel schon lädt, und bricht ihn damit ab. */
  function gpUhr() {
    var A = api(), alt = A.sendSyncPlayPing, fertig, p = new Promise(function (ja) {
      var uhr = 0; fertig = function (ms) { clearTimeout(uhr); if (A.sendSyncPlayPing === neu) { A.sendSyncPlayPing = alt; } setTimeout(ja, ms); };
      var neu = function () { fertig(300); return alt.apply(this, arguments); };
      A.sendSyncPlayPing = neu; uhr = setTimeout(function () { fertig(0); }, 6000);
    });
    return p;
  }
  function gpFolgende(i) { /* bei Folgen die nächsten gleich mit, damit es von selbst weiterläuft */
    if (i.Type !== 'Episode' || !i.SeriesId) { return Promise.resolve([i.Id]); }
    return api().getEpisodes(i.SeriesId, { userId: geUid(), startItemId: i.Id, limit: 30 }).then(function (r) { var l = (r.Items || []).filter(function (x) { return !kaFehlt(x); }).map(function (x) { return x.Id; }); return l[0] && gpId(l[0]) === gpId(i.Id) ? l : [i.Id]; }, function () { return [i.Id]; });
  }
  function gpSpiele(i) {
    return Promise.all([gpFolgende(i), gpFolge()]).then(function (x) { var ids = x[0]; gpSetzeTitel(i.Id); return api().requestSyncPlaySetNewQueue({ PlayingQueue: ids, PlayingItemPosition: 0, StartPositionTicks: (i.UserData || {}).PlaybackPositionTicks || 0 }); });
  }
  /* Fenster zuerst schließen (am Handy geht dabei der Verlauf zurück), dann erst starten – sonst kommt sich beides mit dem Player in die Quere */
  function gpNachZu(tun) { var warte = gpF && gpF.verlauf ? 400 : 30; gpZu(); setTimeout(tun, warte); }
  function gpStarte(i) {
    var A = api(), da = !!gpG; if (gpLaeuftAn) { return; } if (!da && !gpDarfNeu()) { hinweis('Du darfst nur bei anderen mitschauen'); return; } gpLaeuftAn = true;
    gpNachZu(function () {
      hinweis(da ? 'Wird für alle gestartet …' : 'Gruppe wird gestartet …');
      (da ? Promise.resolve() : Promise.all([gpUhr(), gpBeigetreten(function () { return A.createSyncPlayGroup({ GroupName: gpGruppenName(i.Id) }); })])).then(function () { return gpSpiele(i); }).then(function () { gpLaeuftAn = false; }, function () { if (!da && !gpG) { gpRaus(); } gpFehler('Das hat nicht geklappt. Versuch es noch einmal.'); });
    });
  }
  /* Kam die Bestätigung nicht an, führt der Server uns trotzdem als Mitglied: abmelden, sonst bleibt die Gruppe als Geist stehen */
  function gpRaus() { try { api().leaveSyncPlayGroup().then(null, function () {}); } catch (e) {} }
  function gpMit(g) {
    var A = api(), still = g.State === 'Idle'; if (gpLaeuftAn) { return; } gpLaeuftAn = true;
    function los() { gpVergiss(); gpBeigetreten(function () { return A.joinSyncPlayGroup({ GroupId: g.GroupId }); }).then(function () { gpLaeuftAn = false; if (gpF) { gpAnsicht('meine'); } }, function () { gpRaus(); gpFehler('Beitreten hat nicht geklappt. Vielleicht gibt es die Gruppe nicht mehr.'); }); }
    if (still || !gpF) { if (still && !gpF) { gpOeffne(); } los(); } else { gpNachZu(los); }
  }
  function gpVerlasse() { api().leaveSyncPlayGroup().then(function () { gpG = null; gpItem = null; gpItemId = ''; hinweis('Du hast die Gruppe verlassen'); if (gpF) { gpAnsicht('start'); gpHole(); } else { gpStand(); } }, function () { hinweis('Verlassen hat nicht geklappt'); }); }
  /* Player wurde geschlossen, die Gruppe schaut noch: wieder einsteigen */
  function gpWieder() {
    var A = api(), id = gpG.GroupId, i = gpItem, M = gpManager(); if (M && M.isSyncPlayEnabled() && !M.getQueueCore().isPlaylistEmpty()) { gpNachZu(function () { M.resumeGroupPlayback(A); }); return; }
    if (gpG.Participants.length < 2) { if (i) { gpNachZu(function () { gpSpiele(i).then(null, function () { hinweis('Das hat nicht geklappt'); }); }); } return; }
    gpNachZu(function () { gpLaeuftAn = true; A.leaveSyncPlayGroup().then(function () { setTimeout(function () { gpBeigetreten(function () { return A.joinSyncPlayGroup({ GroupId: id }); }).then(function () { gpLaeuftAn = false; }, function () { gpFehler('Wiedereinsteigen hat nicht geklappt'); }); }, 500); }, function () { gpFehler('Wiedereinsteigen hat nicht geklappt'); }); });
  }

  /* ── Fenster ── */
  function gpOeffne(item) {
    if (!gpDarf()) { return; } if (gpF) { gpZu(true); } if (geF) { geZu(true); } gpHaken();
    gpF = { w: el('<div id="bf-g" class="gp' + (mob() ? ' handy' : '') + '"><div class="ge-d" role="dialog" aria-modal="true" aria-label="Zusammen schauen" tabindex="-1"><div class="ge-kopf"><button type="button" class="ge-zur" aria-label="Zurück">' + icon('arrow_back') + '</button><h2></h2><button type="button" class="ge-x" aria-label="Schließen">' + icon('close') + '</button></div><div class="ge-in"></div></div></div>'), vor: document.activeElement, item: null, an: '', an2: '' };
    var w = gpF.w; document.body.appendChild(w); H.classList.add('bf-go');
    w.addEventListener('mousedown', function (e) { w.bfAuf = e.target; }); w.addEventListener('click', function (e) { if (e.target === w && w.bfAuf === w) { gpZu(); } });
    w.querySelector('.ge-x').onclick = function () { gpZu(); }; w.querySelector('.ge-zur').onclick = gpZurueck;
    if (mob() && (history.state || {}).bfG) { gpF.verlauf = true; } /* kommt aus dem Übertragen-Fenster: dessen Verlaufseintrag übernehmen */
    else if (mob()) { var s = history.state || {}, n = {}, k; for (k in s) { n[k] = s[k]; } n.idx = (s.idx == null ? 0 : s.idx) + 1; n.bfG = 1; feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); gpF.verlauf = true; } catch (e) {} finally { feEigen = false; } }
    w.firstChild.focus({ preventScroll: true });
    if (item && (item.Type === 'Series' || item.Type === 'Season')) { /* welche Folge? angefangene bzw. nächste */
      var f = gpF, A = api(); (item.Type === 'Season' && item.SeriesId ? A.getItem(geUid(), item.SeriesId) : Promise.resolve(item)).then(function (r) { f.serie = r; return naechsteFolge(A, geUid(), r, item); }).then(function (x) { if (gpF === f) { f.item = x || null; f.an2 = ''; gpMalen(); } }, function () {});
      f.serie = item;
    } else if (item) { gpF.item = item; if (item.Type === 'Episode' && item.SeriesId) { gpF.serie = { Id: item.SeriesId, Name: item.SeriesName, Type: 'Series' }; } }
    gpAnsicht(gpG && !item ? 'meine' : 'start'); gpHole();
  }
  function gpZu(sofort) {
    if (!gpF) { return; } var f = gpF, w = f.w; gpF = null; H.classList.remove('bf-go');
    if (f.verlauf && !sofort && (history.state || {}).bfG) { history.back(); }
    if (w.animate && !sofort) { w.style.pointerEvents = 'none'; w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }); setTimeout(function () { if (w.parentNode) { w.parentNode.removeChild(w); } }, 160); } else if (w.parentNode) { w.parentNode.removeChild(w); }
    if (f.vor && f.vor.isConnected && f.vor.focus) { f.vor.focus({ preventScroll: true }); } gpStand();
  }
  function gpZurueck() { if (!gpF) { return; } if (gpF.an === 'serie') { gpAnsicht(gpF.von || 'start'); } else { gpAnsicht(gpG ? 'meine' : 'start'); } }
  function gpAnsicht(a) { if (!gpF) { return; } if (gpF.an !== a) { if (a === 'serie') { gpF.von = gpF.an; } gpF.an = a; gpF.an2 = ''; gpF.w.querySelector('.ge-in').scrollTop = 0; } gpMalen(); }
  function gpMalen() {
    if (!gpF) { return; } var f = gpF, z = f.w.querySelector('.ge-in');
    if (f.an === 'meine' && !gpG) { f.an = 'start'; f.an2 = ''; }
    f.w.querySelector('.ge-zur').style.visibility = f.an === 'serie' || f.an === 'wahl' || f.an === 'start' && gpG ? '' : 'hidden';
    f.w.querySelector('h2').textContent = f.an === 'serie' ? (f.serie || {}).Name || 'Folgen' : f.an === 'wahl' ? 'Anderen Titel aussuchen' : f.an === 'meine' ? 'Deine Gruppe' : 'Zusammen schauen';
    if (f.an === 'start') { gpMalStart(z); } else if (f.an === 'meine') { gpMalMeine(z); } else if (f.an === 'wahl' && f.an2 !== 'da') { f.an2 = 'da'; z.innerHTML = ''; gpSuche(z, f); } else if (f.an === 'serie' && f.an2 !== 'da') { f.an2 = 'da'; z.innerHTML = '<p class="ge-such"><i></i>Lädt</p>'; geFolgen(z, f.serie, gpNimm, function () { return gpF === f && f.an === 'serie'; }); }
  }
  function gpNimm(x) { gpStarte(x); }
  function gpSerie(i) { gpF.serie = i; gpF.an2 = ''; gpAnsicht('serie'); }
  function gpSuche(z, f) {
    z.appendChild(el('<div class="ge-aus"><label class="ge-feld">' + icon('search') + '<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Film oder Serie suchen" aria-label="Film oder Serie suchen"></label><div class="ge-erg"></div></div>'));
    var an = f.an; geAussuchen(z.lastChild, function (i) { if (i.Type === 'Series') { gpSerie(i); } else { gpStarte(i); } }, function () { return gpF === f && f.an === an; });
  }
  function gpMalStart(z) {
    var f = gpF, i = f.item, neu = gpDarfNeu(), k;
    if (f.an2 !== 'da') {
      f.an2 = 'da'; f.k = ''; f.ik = '';
      z.innerHTML = '<div class="gp-da"></div><h3 class="gp-h">Offene Gruppen</h3><div class="gp-l"><p class="ge-such"><i></i>Lädt</p></div><div class="gp-neu"></div>';
      if (neu) { var n = z.querySelector('.gp-neu'); n.appendChild(el('<h3>' + (gpG ? 'Für deine Gruppe' : 'Neue Gruppe starten') + '</h3>')); n.appendChild(el('<div class="gp-vor"></div>')); gpSuche(n, f); } else { z.querySelector('.gp-neu').innerHTML = '<p class="ge-nix">Du kannst bei offenen Gruppen mitschauen.</p>'; }
    }
    k = i ? i.Id : '';
    if (neu && f.ik !== k) {
      f.ik = k; var v = z.querySelector('.gp-vor'); v.innerHTML = '';
      if (i) {
        v.innerHTML = '<div class="ge-was"><span class="b" style="' + (geBild(i, 320) ? css(geBild(i, 320)) : '') + '"></span><div><b></b><small></small>' + (f.serie ? '<button type="button" class="ge-link">Andere Folge wählen</button>' : '') + '</div></div><button type="button" class="ge-weiss gp-los">' + icon('play_arrow') + 'Gemeinsam ansehen</button><p class="gp-oder">Oder etwas anderes aussuchen:</p>';
        v.querySelector('b').textContent = geTitel(i); v.querySelector('small').textContent = geUnter(i); v.querySelector('.gp-los').onclick = function () { gpStarte(i); };
        if (f.serie) { v.querySelector('.ge-link').onclick = function () { gpSerie(f.serie); }; }
      }
    }
    gpMalListe(z.querySelector('.gp-l'));
  }
  function gpMalListe(z) {
    var f = gpF, l = gpListe && gpListe.filter(function (g) { return !gpG || gpId(g.GroupId) !== gpId(gpG.GroupId); }), k; if (!l) { return; }
    k = JSON.stringify(l.map(function (g) { return [g.GroupId, g.State, g.Participants, (g.bfItem || {}).Id]; })); if (f.k === k) { return; } f.k = k;
    z.innerHTML = l.length ? '' : '<p class="gp-keine">Gerade schaut niemand gemeinsam.' + (gpDarfNeu() ? ' Starte unten eine Gruppe, die anderen können dann dazukommen.' : '') + '</p>';
    l.forEach(function (g) {
      var i = g.bfItem, q = i ? geBild(i, 320) : '', c = el('<div class="gp-k"><span class="b" style="' + (q ? css(q) : '') + '">' + (q ? '' : icon('groups')) + '</span><span class="t"><b></b><small class="w"></small><small class="d"></small></span><button type="button" class="ge-weiss">Mitschauen</button></div>');
      c.querySelector('b').textContent = gpKlar(g.GroupName); c.querySelector('.w').textContent = i && g.State !== 'Idle' ? geTitel(i) + (i.Type === 'Episode' ? ' · S' + i.ParentIndexNumber + ':F' + i.IndexNumber : '') : gpStandText(g.State); c.querySelector('.d').textContent = gpDabei(g.Participants);
      c.querySelector('button').onclick = function () { this.disabled = true; gpMit(g); }; z.appendChild(c);
    });
  }
  function gpMalMeine(z) {
    var f = gpF, i = gpItem, g = gpG, drin = gpVideo(), k = JSON.stringify([g.State, g.Participants, i && i.Id, drin]); if (f.an2 === k) { return; } f.an2 = k;
    var q = i ? geBild(i, 480) : '';
    z.innerHTML = '<div class="ge-was gross"><span class="b" style="' + (q ? css(q) : '') + '"></span><div><b></b><small></small><p class="gp-stand ' + g.State.toLowerCase() + '"><i></i><span></span></p></div></div><h4>Dabei</h4><ul class="gp-wer"></ul><div class="gp-knoepfe">' +
      (i && g.State !== 'Idle' && !drin ? '<button type="button" class="ge-weiss gp-zum">' + icon('play_arrow') + 'Zum Video</button>' : '') + '<button type="button" class="gp-grau gp-anders">' + icon('search') + (i ? 'Anderen Titel aussuchen' : 'Titel aussuchen') + '</button><button type="button" class="gp-grau gp-raus">' + icon('logout') + 'Gruppe verlassen</button></div><p class="gp-tipp">Die anderen finden deine Gruppe unter „Zusammen schauen“.</p>';
    z.querySelector('.ge-was b').textContent = i ? geTitel(i) : gpKlar(g.GroupName); z.querySelector('.ge-was small').textContent = i ? geUnter(i) : ''; z.querySelector('.gp-stand span').textContent = gpStandText(g.State);
    g.Participants.forEach(function (n) { var li = el('<li><i></i><span></span></li>'); li.firstChild.textContent = String(n).charAt(0).toUpperCase(); li.lastChild.textContent = n === gpName ? n + ' (du)' : n; z.querySelector('.gp-wer').appendChild(li); });
    z.querySelector('.gp-anders').onclick = function () { gpAnsicht('wahl'); }; z.querySelector('.gp-raus').onclick = gpVerlasse; if (z.querySelector('.gp-zum')) { z.querySelector('.gp-zum').onclick = gpWieder; }
  }

  /* ── Leiste unten, solange ich in einer Gruppe bin ── */
  function gpFrei() { return !!api() && !tv() && !gpF && !geF && !gpVideo() && !/^#\/(login|selectserver|wizard|forgotpassword)/.test(location.hash); }
  function gpLeiste() {
    var l = document.getElementById('bf-gpl'), an = !!gpG && gpFrei(), k; if (!an) { if (l) { l.parentNode.removeChild(l); } return; }
    if (!l) { l = el('<div id="bf-gpl" class="bf-gpu"><button type="button" class="wo" aria-label="Deine Gruppe öffnen">' + icon('groups') + '<span><b></b><small></small></span></button><button type="button" class="st" aria-label="Gruppe verlassen" title="Gruppe verlassen">' + icon('logout') + '</button></div>'); l.querySelector('.wo').onclick = function () { gpOeffne(); }; l.querySelector('.st').onclick = gpVerlasse; document.body.appendChild(l); }
    k = [gpItem && gpItem.Id, gpG.Participants.length, gpG.State].join(); if (l.bfK === k) { return; } l.bfK = k;
    l.querySelector('b').textContent = gpItem ? geTitel(gpItem) : 'Zusammen schauen'; l.querySelector('small').textContent = gpG.Participants.length === 1 ? 'Nur du bist dabei' : gpG.Participants.length + ' schauen zusammen';
  }

  /* ── Startseite: schmale Karte, wenn andere gemeinsam schauen ── */
  function gpWeggeklickt() { try { return JSON.parse(sessionStorage.getItem('bf-gp-weg') || '[]'); } catch (e) { return []; } }
  function gpKarteWeg() { var k = document.getElementById('bf-gph'); if (k) { k.parentNode.removeChild(k); } }
  function gpKarteTakt() {
    var an = gpFrei() && !gpG && !gpLaeuftAn && /^#\/home(\.html)?(\?(?!.*tab=[1-9]).*)?$/.test(location.hash) && !document.hidden, g, k;
    if (!an) { gpKarteWeg(); return; }
    if (Date.now() - gpKarteZeit > 6e4) { gpKarteZeit = Date.now(); gpHole(); return; }
    g = (gpListe || []).filter(function (x) { return x.State !== 'Idle' && Date.now() - gpZuletzt < 7e4 && gpWeggeklickt().indexOf(x.GroupId) < 0 && x.Participants.indexOf(gpName) < 0; })[0];
    k = document.getElementById('bf-gph'); if (!g) { gpKarteWeg(); return; } if (k && k.bfId === g.GroupId + (g.bfItem || {}).Id) { return; } gpKarteWeg();
    k = el('<div id="bf-gph" class="bf-gpu">' + icon('groups') + '<p><span></span><b></b></p><button type="button" class="ja">Mitschauen</button><button type="button" class="nein" aria-label="Ausblenden">' + icon('close') + '</button></div>'); k.bfId = g.GroupId + (g.bfItem || {}).Id;
    k.querySelector('p span').textContent = (g.Participants[0] || 'Jemand') + ' schaut gerade gemeinsam'; k.querySelector('b').textContent = g.bfItem ? geTitel(g.bfItem) : gpKlar(g.GroupName);
    k.querySelector('.ja').onclick = function () { gpKarteWeg(); gpMit(g); }; k.querySelector('.nein').onclick = function () { var w = gpWeggeklickt(); w.push(g.GroupId); try { sessionStorage.setItem('bf-gp-weg', JSON.stringify(w)); } catch (e) {} gpKarteWeg(); };
    document.body.appendChild(k);
  }

  function gpStand() { if (gpF) { gpMalen(); } gpLeiste(); }
  function gpTakt() {
    var A = api(), id = A && A.getCurrentUserId();
    if (!id) { if (gpF) { gpZu(true); } gpG = null; gpListe = null; gpItem = null; gpItemId = ''; gpFuer = ''; gpKarteWeg(); gpLeiste(); return; }
    if (tv()) { return; }
    if (gpFuer !== id) { gpFuer = id; gpRecht = ''; gpName = ''; gpListe = null; gpG = null; gpKarteZeit = Date.now() - 55000; A.getCurrentUser().then(function (u) { if (gpFuer === id) { gpName = u.Name; gpRecht = (u.Policy || {}).SyncPlayAccess || 'CreateAndJoinGroups'; } }, function () { gpFuer = ''; }); return; }
    if (!gpRecht || gpRecht === 'None') { return; }
    gpHaken(); if (gpF && /^#\/(video|login)/.test(location.hash)) { gpZu(true); }
    if (!gpVideo()) { if (document.getElementById('bf-gpp')) { gpPille(''); } }
    if ((gpF && Date.now() - gpZuletzt > 3000 || gpG && !gpVideo() && Date.now() - gpZuletzt > 10000) && !document.hidden) { gpHole(); }
    gpLeiste(); gpKarteTakt();
  }
  window.addEventListener('popstate', function () { if (gpF && gpF.verlauf && !(history.state || {}).bfG) { gpF.verlauf = false; gpZu(); } });
  window.addEventListener('keydown', function (e) {
    if (!gpF) { return; } if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (gpF.an === 'serie' || gpF.an === 'wahl') { gpZurueck(); } else { gpZu(); } return; }
    if (e.key === 'Tab') { var l = [].filter.call(gpF.w.querySelectorAll('button, input, select'), function (x) { return x.offsetWidth && x.style.visibility !== 'hidden'; }), a = document.activeElement; if (!l.length) { return; } if (e.shiftKey && (a === l[0] || !gpF.w.contains(a))) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && (a === l[l.length - 1] || !gpF.w.contains(a))) { e.preventDefault(); l[0].focus(); } }
  }, true);
