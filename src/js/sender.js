  /* ═══ Live TV im Player: umschalten, Senderanzeige, Senderliste (Fernseher, PC, Handy) ═══
     Nur wenn ein Sender läuft; bei Filmen und Serien tut diese Datei nichts. Eigene Ebene #bf-tl über Jellyfins Player-Seite, dessen Leiste ist solange unsichtbar (html.bf-tl).
     Umgeschaltet wird mit Jellyfins eigenem Abspiel-Verwalter: der beendet die alte Wiedergabe und meldet sie ab, bevor er die neue holt (es gibt nur 4 Empfänger).
     Es läuft immer höchstens ein Start; wer weiterschaltet, merkt nur das nächste Ziel vor (tl.ziel). Sender und Programm kommen aus livetv.js (lvHole). */
  var tl = null, tlKern = null, tlKernZeit = 0, tlMuell = null, tlVor = null, tlUid = '', tlNr = null, tlFinger = null, tlFingerT = 0, tlMausX = -1, tlMausY = -1, tlAlarm = null, tlErwart = 0, tlRep = 0, tlSperre = 0;
  var tlIt = {}, TL_ALT = /Tizen 2\./.test(navigator.userAgent), TL_WARTE = 450, TL_ZEIG = 5000, TL_ZIFFER = 1500;
  var TL_SYM = { liste: 'view_list', anf: 'replay', ab: 'expand_more', auf: 'expand_less', vor: 'history', pause: 'pause', ton: 'volume_up', audio: 'audiotrack', ut: 'closed_caption', zahn: 'settings', cast: 'cast', bib: 'picture_in_picture_alt', air: 'airplay', voll: 'fullscreen', schlaf: 'brightness_3' };
  var TL_NAME = { liste: 'Sender', anf: 'Von Anfang an', ab: 'Sender runter', auf: 'Sender hoch', vor: 'Zurück zu', pause: 'Pause', ton: 'Ton aus', audio: 'Audio', ut: 'Untertitel', zahn: 'Einstellungen', cast: 'Auf Gerät übertragen', bib: 'Bild im Bild', air: 'AirPlay', voll: 'Vollbild', schlaf: 'Schlaf-Timer' };
  /* unsichtbare Knöpfe von Jellyfin, die unsere bedienen */
  var TL_JF = { audio: '.btnAudio', ut: '.btnSubtitles', zahn: '.btnVideoOsdSettings', bib: '.btnPip', air: '.btnAirPlay', voll: '.btnFullscreen' };
  /* Tasten am Fernseher: Pfeile, Sendertasten (Samsung 427/428, LG 33/34, Spur vor/zurück 10233/10232), vorheriger Sender, Senderliste, Info */
  var TL_TV = { 38: 'auf', 40: 'ab', 427: 'auf', 428: 'ab', 33: 'auf', 34: 'ab', 10233: 'auf', 10232: 'ab', 10190: 'vor', 10073: 'liste', 458: 'liste', 457: 'info', 37: 'l', 39: 'r', 13: 'ok', 461: 'z', 10009: 'z', 27: 'z', 8: 'z' };

  function tlText(e, t) { t = String(t == null ? '' : t); if (e.bfT !== t) { e.bfT = t; e.textContent = t; } } /* nicht textContent vergleichen: auf Italienisch steht dort die Übersetzung */
  function tlSender(id) { return (lvD && id && lvD.nach[id]) || null; }
  function tlKan() { return lvD ? lvD.kan : []; }
  function tlKlein(i) { return { Id: i.Id, Name: i.Name || '', ServerId: i.ServerId, ImageTags: i.ImageTags || {}, nr: parseInt(i.ChannelNumber || i.Number, 10) || 9999, prg: [] }; }
  function tlNummer(k) { return k.nr < 9999 ? String(k.nr) : ''; }
  function tlHole(alt) { /* Sender und Programm; alt = so alt darf es sein (sonst 3 Stunden). Ohne Live-TV-Recht kommt nichts, ohne Meldung */
    var A = api(); if (!A) { return Promise.resolve(null); } tlKonto(A);
    if (lvD && Date.now() - lvD.zeit < (alt || 108e5)) { return Promise.resolve(lvD); }
    return lvHole().then(null, function () { return lvD; });
  }
  function tlKonto(A) { var u = A.getCurrentUserId(); if (tlUid !== u) { if (tlUid) { lvD = null; tlVor = null; } tlUid = u; } }

  /* Jellyfins playbackManager: Modul am Quelltext erkennen, die Nummern wechseln mit jeder Version */
  function tlMgr() {
    if (tlKern || Date.now() - tlKernZeit < 5000) { return tlKern; } tlKernZeit = Date.now();
    try {
      window.webpackChunk.push([['bf-tl' + tlKernZeit], {}, function (q) {
        var k, t, x, n; for (k in q.m) {
          t = String(q.m[k]); if (t.indexOf('getPlaybackMediaSources=') < 0 || t.indexOf('"getCurrentPlayer"') < 0) { continue; }
          x = q(k); for (n in x) { if (x[n] && x[n].getCurrentPlayer && x[n].currentMediaSource && x[n].play) { tlKern = x[n]; return; } }
        }
      }]);
    } catch (e) { if (window.console) { console.warn('sender', e); } }
    return tlKern;
  }
  function tlSpieler() { var m = tlMgr(); try { return (m && m.getCurrentPlayer()) || null; } catch (e) { return null; } }
  function tlLauft() { /* der Sender, den Jellyfin gerade spielt oder startet, sonst null */
    var m = tlMgr(), p = tlSpieler(), i = null; try { i = p && m.currentItem(p); } catch (e) {} return i && i.Type === 'TvChannel' ? i : null;
  }
  function tlImPlayer() { return /^#\/video/.test(location.hash); }
  /* Angaben eines Senders schon beim Drücken bzw. für die Nachbarn vorab holen, sonst fragt Jellyfin sie erst beim Umschalten ab */
  function tlVorab(k) {
    var A = api(), v = k && tlIt[k.Id]; if (!A || !k || (v && Date.now() - v.t < 5e5)) { return; } v = tlIt[k.Id] = { t: Date.now() };
    A.getItem(A.getCurrentUserId(), k.Id).then(function (i) { v.i = i; }, function () { delete tlIt[k.Id]; });
  }
  function tlNachbarn() { var l = tlKan(), i, n = -1; if (!tl || tl.start || !tl.lauf || l.length < 3) { return; } for (i = 0; i < l.length; i++) { if (l[i].Id === tl.lauf.Id) { n = i; } } if (n >= 0) { tlVorab(l[(n + 1) % l.length]); tlVorab(l[(n - 1 + l.length) % l.length]); } }
  function tlRufe(k) { /* Sender starten. Ohne Verwalter (Jellyfin geändert) als Fernbefehl an uns selbst */
    var m = tlMgr(), A = api(), P = m && m.getCurrentPlayer(); if (P && P.stop && !tlFrei(k) && !(tl && tl.lauf && tlFrei(tl.lauf))) { tlErstStopp(A, P); } var v = tlIt[k.Id]; if (m && v && v.i && Date.now() - v.t < 6e5) { return m.play({ items: [v.i], fullscreen: true }); } if (m) { return m.play({ ids: [k.Id], serverId: k.ServerId || A.serverId(), fullscreen: true }); }
    return A.getSessions({ DeviceId: A.deviceId() }).then(function (l) { var s = (l || []).filter(function (x) { return x.SupportsMediaControl; })[0]; if (!s) { throw new Error('keine Sitzung'); } return A.sendPlayCommand(s.Id, { PlayCommand: 'PlayNow', ItemIds: k.Id }); });
  }
  /* true = dieser Sender belegt keinen Empfänger (Internet-Sender), dann nicht auf das Abmelden des alten warten */
  function tlFrei() { return false; }
  /* Jellyfin bestellt den neuen Sender im selben Augenblick, in dem es den alten abmeldet -> kurz wären zwei Empfänger belegt.
     Darum wartet genau dieser eine Start (er fragt vorher den Benutzer ab), bis der Server das Abmelden beantwortet hat, höchstens 1,5 s. */
  function tlErstStopp(A, P) {
    var R = A.reportPlaybackStopped, G = A.getCurrentUser, S = P.stop, eR = tlEigen(A, 'reportPlaybackStopped'), eG = tlEigen(A, 'getCurrentUser'), eS = tlEigen(P, 'stop'), weg = false, halt = false, ok, da = new Promise(function (f) { ok = f; });
    function zurueck(o, n, w, eigen) { if (eigen) { o[n] = w; } else { delete o[n]; } }
    function auf() { ok(); if (weg) { return; } weg = true; zurueck(A, 'reportPlaybackStopped', R, eR); zurueck(A, 'getCurrentUser', G, eG); zurueck(P, 'stop', S, eS); }
    P.stop = function () { halt = true; setTimeout(auf, 1500); return S.apply(P, arguments); };
    A.reportPlaybackStopped = function () { var r = R.apply(A, arguments); r.then(auf, auf); return r; };
    A.getCurrentUser = function () { var r = G.apply(A, arguments); return halt ? Promise.all([r, da]).then(function (l) { return l[0]; }) : r; };
    setTimeout(auf, 8000);
  }
  function tlEigen(o, n) { return Object.prototype.hasOwnProperty.call(o, n); }
  function tlOeffne(k) { /* von einer Seite aus (nicht im Player) */
    if (tlMuell) { var gleich = tlMuell.id === k.Id && !tlMuell.halt; tlMuellWeg(); if (gleich) { vorhAn(k.Id); return; } }
    tlErwart = Date.now(); tlSperre = 0; vorhAn(k.Id); tlRufe(k).then(null, function () { hinweis('Der Sender ließ sich nicht starten'); });
  }

  /* ── zuletzt gesehen (je Konto, nur auf diesem Gerät) ── */
  function tlZuletzt() { try { return JSON.parse(localStorage.getItem('bf-tl-zuletzt-' + tlUid)) || []; } catch (e) { return []; } }
  function tlMerke(id) { var l = tlZuletzt().filter(function (x) { return x !== id; }); l.unshift(id); try { localStorage.setItem('bf-tl-zuletzt-' + tlUid, JSON.stringify(l.slice(0, 14))); } catch (e) {} }
  function tlLetzter() { var jetzt = tl && (tl.lauf || tl.k).Id, l = (tlVor ? [tlVor.Id] : []).concat(tlZuletzt()), n; for (n = 0; n < l.length; n++) { if (l[n] !== jetzt && tlSender(l[n])) { return tlSender(l[n]); } } return null; }

  /* ── Takt ── */
  function tlTakt() {
    var A = api(), da = tlImPlayer(), i; if (!A) { if (tl) { tlEnde(); } return; } tlKonto(A);
    if (!tl) { /* erst nachsehen, wenn es ein Sender sein kann: bei Filmen wird Jellyfins Verwalter gar nicht erst gesucht */
      if (da && !tlMuell && Date.now() > tlSperre && (osdNein || Date.now() - tlErwart < 9e4)) { i = tlLauft(); if (i) { tlAn(i); } } return;
    }
    if (tl.start) { tlPruef(); return; }
    if (tl.pech) { if (location.hash !== tl.ort && Date.now() - tl.pechT > 1200) { tlEnde(); } else if (Date.now() - tl.pechT <= 1200) { tl.ort = location.hash; } tlDialogWeg(); return; }
    if (!da) { tlEnde(); return; }
    i = tlLauft(); if (!i) { if (tlMgr()) { tl.leer = tl.leer || Date.now(); if (Date.now() - tl.leer > 2500) { tlEnde(); } } return; } tl.leer = 0;
    if (!tl.lauf || i.Id !== tl.lauf.Id) { if (tl.lauf) { tlVor = tl.lauf; } tl.lauf = tlSender(i.Id) || tlKlein(i); tl.seit = Date.now(); tl.merk = false; if (!tl.ziel) { tl.k = tl.lauf; tlZeig(); } } /* von außen umgeschaltet (Handy, Alexa) */
    if (!tl.merk && Date.now() - tl.seit > 15000) { tl.merk = true; tlMerke(tl.lauf.Id); }
    if (tl.zeig) { tlMalen(); }
  }
  window.addEventListener('hashchange', function () { if (tl) { tlTakt(); } });
  window.addEventListener('popstate', function () { if (tl && !tlImPlayer()) { if (tl.start) { tl.start.fort = Date.now(); } else { setTimeout(tlTakt, 0); } } }, true);
  ['loadstart', 'playing', 'timeupdate', 'pause', 'play', 'volumechange'].forEach(function (n) {
    window.addEventListener(n, function (e) {
      var f = e.target, i, s; if ((!tl && !tlMuell && !(n === 'playing' && Date.now() - tlErwart < 9e4)) || !f || f.tagName !== 'VIDEO' || !f.classList.contains('htmlvideoplayer')) { return; }
      if (tlMuell) { if (n === 'playing' && (i = tlLauft()) && i.Id === tlMuell.id) { e.stopImmediatePropagation(); f.muted = true; tlMuell.da = tlMuell.da || Date.now(); } return; }
      if (!tl) { tlEil(); return; } s = tl.start;
      if (s) { if (n === 'loadstart') { s.neu = true; s.c0 = -1; } else if (TL_ALT && s.neu && !tlRollt(f, s)) { return; } else if (n === 'playing' || (n === 'timeupdate' && s.neu && f.currentTime > 0 && f.readyState > 2)) { i = tlLauft(); if (!tlMgr() || (i && i.Id === s.k.Id)) { s.ok = true; setTimeout(tlTakt, 0); } } return; }
      if (n === 'pause' || n === 'play') { setTimeout(function () { if (tl && !tl.start) { tlZeig(); } }, 0); } else if (n === 'volumechange' && !tv()) { tlTon(); }
    }, true);
  });
  /* Alter Samsung (Tizen 2): meldet „playing“ schon beim ersten Standbild und sammelt dann noch Sekunden Vorrat -> das Ladebild bleibt, bis die Zeit wirklich läuft */
  function tlRollt(f, s) { var c = f.currentTime; if (!(c > 0)) { return false; } if (s.c0 < 0 || c < s.c0) { s.c0 = c; } return c - s.c0 > 0.15; }
  function tlEil() { var n = 0, u = setInterval(function () { tlTakt(); if (tl || ++n > 40) { clearInterval(u); } }, 50); } /* erstes Bild: Anzeige sofort statt im nächsten Takt */

  /* ── Ebene ── */
  function tlKnopf(n) { return '<button type="button" class="tl-k tl-k-' + n + '" data-tl="' + n + '" tabindex="' + (tv() ? -1 : 0) + '" aria-label="' + TL_NAME[n] + '" title="' + (tv() ? '' : TL_NAME[n]) + '">' + icon(TL_SYM[n]) + '<i>' + TL_NAME[n] + '</i>' + (n === 'vor' ? '<b></b>' : '') + '</button>'; }
  function tlAn(i) {
    var k = tlSender(i.Id) || tlKlein(i), art = tv() ? 'fern' : mob() ? 'handy' : 'pc', kn = art === 'fern' ? ['liste', 'vor', 'pause', 'audio', 'ut', 'schlaf'] : art === 'handy' ? ['liste', 'ab', 'pause', 'auf', 'voll'] : ['pause', 'ab', 'auf', 'liste', 'vor'], w;
    w = el('<div id="bf-tl" class="tl-' + art + '"><div class="tl-dk"><div class="tl-gr"></div><div class="tl-mi"><div class="tl-lo"></div><div class="tl-wo"></div><div class="tl-st"><i></i></div><div class="tl-fe"><b></b><span>Der Sender sendet vielleicht gerade nicht. Schalte einfach weiter.</span></div></div></div>' +
      '<div class="tl-ob">' + (art === 'fern' ? '' : '<button type="button" class="tl-k tl-zu" data-tl="zu" aria-label="Zurück">' + icon('arrow_back') + '</button><span class="tl-re">' + (art === 'handy' ? ['audio', 'ut', 'cast', 'air', 'schlaf', 'zahn'].map(tlKnopf).join('') : '') + '</span>') + '</div>' +
      '<div class="tl-un"><div class="tl-an"><span class="tl-nr"></span><span class="tl-lg"></span><div class="tl-tx"><span class="tl-nm"></span><b class="tl-ti"></b><div class="tl-ze"><span></span><u><s></s></u><span></span><em></em></div><div class="tl-da"><i>Danach:</i> <b></b> <i></i></div></div><span class="tl-uh"></span></div>' +
      '<div class="tl-kn">' + kn.map(tlKnopf).join('') + (art === 'pc' ? '<span class="tl-re">' + tlKnopf('ton') + '<input type="range" min="0" max="100" aria-label="Lautstärke">' + ['audio', 'ut', 'zahn', 'schlaf', 'cast', 'bib', 'air', 'voll'].map(tlKnopf).join('') + '</span>' : '') + '</div></div>' +
      '<div class="tl-hi" data-tl="lzu"></div><div class="tl-li" role="dialog" aria-label="Sender"></div></div>');
    function q(s) { return w.querySelector(s); }
    tl = { w: w, art: art, k: k, lauf: k, ziel: null, start: null, pech: false, zeig: false, aktiv: -1, li: null, seit: Date.now(), bis: 0, takt: setInterval(tlTakt, 250),
      e: { nr: q('.tl-nr'), lg: q('.tl-lg'), nm: q('.tl-nm'), ti: q('.tl-ti'), ze: q('.tl-ze'), da: q('.tl-da'), uh: q('.tl-uh'), an: q('.tl-an'), re: q('.tl-un input') } };
    document.body.appendChild(w); H.classList.add('bf-tl');
    w.addEventListener('click', tlKlick);
    w.addEventListener('wheel', function (e) { if (tv() || (tl && tl.li)) { e.stopPropagation(); if (tv() && tl && tl.li && Date.now() - tlRep > 60) { tlRep = Date.now(); tlLiGeh(e.deltaY > 0 ? 1 : -1); } } }, { passive: true });
    w.addEventListener('keydown', function (e) { if (/^(Enter| |Spacebar|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Home|End)$/.test(e.key) && e.target.closest('button, input')) { e.stopPropagation(); } }); /* sonst pausiert Jellyfin beim Drücken eines Knopfs zusätzlich */
    if (tl.e.re) { tl.e.re.addEventListener('input', function () { var m = tlMgr(), p = tlSpieler(); if (!p) { return; } if (m.isMuted(p)) { m.toggleMute(p); } m.setVolume(+this.value, p); }); }
    tlZeig(); tlTon();
    tlHole().then(function (d) { if (!d || !tl) { return; } tl.k = tlSender(tl.k.Id) || tl.k; tl.lauf = tl.lauf && (tlSender(tl.lauf.Id) || tl.lauf); if (tl.zeig) { tlZeig(); } });
  }
  function tlEnde() {
    var x = tl; if (!x) { return; } tl = null; clearInterval(x.takt); clearTimeout(x.weg); clearTimeout(x.zielUhr); clearTimeout(x.okUhr); tlNrWeg(); H.classList.remove('bf-tl', 'bf-tlst');
    if (x.w.parentNode) { x.w.parentNode.removeChild(x.w); } tlErwart = 0; if (!tlMuell) { tlAlarmAus(); }
  }
  function tlJf(n) { var b = document.querySelector('#videoOsdPage:not(.hide) ' + TL_JF[n]); return b && !b.classList.contains('hide') ? b : null; }
  function tlKnoepfe() {
    var x = tl, l = x.w.querySelectorAll('.tl-k[data-tl]'), v = vid(), vor = tlLetzter(), n, b, a, zu, steht = !!(v && v.paused && !x.start);
    for (n = 0; n < l.length; n++) {
      b = l[n]; a = b.getAttribute('data-tl'); zu = TL_JF[a] ? !tlJf(a) || x.pech : a === 'vor' ? !vor : a === 'pause' || a === 'ton' ? x.pech : a === 'cast' ? typeof geOeffne !== 'function' : false;
      if (b.classList.contains('hide') !== zu) { b.classList.toggle('hide', zu); }
      if (a === 'vor' && vor) { tlText(b.querySelector('b'), vor.Name); }
      if (a === 'pause' && b.bfS !== steht) { b.bfS = steht; b.firstChild.className = 'material-icons ' + (steht ? 'play_arrow' : 'pause'); tlText(b.querySelector('i'), steht ? 'Weiter' : 'Pause'); b.setAttribute('aria-label', steht ? 'Weiter' : 'Pause'); if (!tv()) { b.title = steht ? 'Weiter' : 'Pause'; } }
    }
    if (tl.e.re) { a = !tl.pech; tl.e.re.classList.toggle('hide', !a); }
    slKnopfMal();
  }
  function tlTon() {
    var v = vid(), r = tl && tl.e.re, b, s; if (!r || !v) { return; } s = v.muted || !v.volume; if (document.activeElement !== r) { var m = tlMgr(), p = tlSpieler(); r.value = p ? m.getVolume(p) : Math.round(v.volume * 100); }
    b = tl.w.querySelector('.tl-k-ton'); b.firstChild.className = 'material-icons ' + (s ? 'volume_off' : 'volume_up'); b.title = s ? 'Ton an' : 'Ton aus'; b.setAttribute('aria-label', b.title);
  }

  /* ── Senderanzeige ── */
  function tlZeig(aktiv) {
    var x = tl; if (!x) { return; } x.bis = Date.now() + TL_ZEIG; if (!x.zeig) { x.zeig = true; x.w.classList.add('zeig'); }
    tlMalen(); tlKnoepfe(); if (aktiv !== undefined) { tlWahl(aktiv ? 0 : -1); } clearTimeout(x.weg); x.weg = setTimeout(tlWegPruef, TL_ZEIG + 20);
  }
  function tlWegPruef() {
    var x = tl, r, v, h; if (!x) { return; } r = x.bis - Date.now(); v = vid(); h = x.start || x.pech || x.li || (v && v.paused) || (x.art === 'pc' && x.w.querySelector('.tl-kn button:hover, .tl-kn input:hover, .tl-zu:hover')) || tsOffen();
    if (r > 0 || h) { x.weg = setTimeout(tlWegPruef, Math.max(r, 400)); return; } tlVerberg();
  }
  function tlVerberg() { var x = tl; if (!x || !x.zeig) { return; } clearTimeout(x.weg); x.zeig = false; x.w.classList.remove('zeig'); tlWahl(-1); if (x.w.contains(document.activeElement)) { document.activeElement.blur(); } }
  function tlWahl(n) { /* Knopfreihe am Fernseher: Auswahl nur als Klasse, der Fokus der Seite bleibt, wo er ist */
    var x = tl, l, i; if (x.art !== 'fern') { return; } l = x.w.querySelectorAll('.tl-kn .tl-k:not(.hide)'); x.aktiv = n < 0 ? -1 : Math.min(n, l.length - 1); x.w.classList.toggle('aktiv', n >= 0);
    for (i = 0; i < l.length; i++) { l[i].classList.toggle('an', i === x.aktiv); }
  }
  function tlMalen() {
    var x = tl, k = x.k, e = x.e, n = Date.now(), p = lvJetzt(k), d = k.prg.filter(function (q) { return q !== p && q.s >= (p ? p.e - 6e4 : n); })[0], z = e.ze.children, i = e.da.children;
    tlText(e.nr, tlNummer(k)); tlText(e.nm, k.Name); tlText(e.uh, lvZeit(n)); tlText(e.ti, p ? p.Name : k.Name); x.w.classList.toggle('ohne', !p);
    if (x.lgId !== k.Id) { x.lgId = k.Id; e.an.classList.remove('lweiss'); e.lg.innerHTML = lvLogo(k, 240) ? '<img alt="" src="' + esc(lvLogo(k, 240)) + '">' : ''; e.an.classList.toggle('ohnelogo', !e.lg.firstChild); lvFarbe(k, function (f) { if (tl === x && x.k === k) { e.an.classList.toggle('lweiss', !!f.weiss); } }); }
    if (p) { tlText(z[0], lvZeit(p.s)); z[1].firstChild.style.width = Math.max(1, Math.min(100, (n - p.s) / (p.e - p.s) * 100)).toFixed(1) + '%'; tlText(z[2], lvZeit(p.e)); tlText(z[3], lvRest(p.e)); }
    x.w.classList.toggle('danach', !!(p && d)); if (p && d) { tlText(i[1], d.Name); tlText(i[2], 'um ' + lvZeit(d.s)); }
  }
  /* dunkles Bild mit Senderlogo, solange der neue Sender noch nicht da ist */
  function tlDunkel(k) {
    var x = tl, w = x.w, lo = w.querySelector('.tl-lo'), g = w.querySelector('.tl-gr'), p; w.classList.add('dunkel'); w.classList.remove('pech');
    if (x.dkId === k.Id) { return; } x.dkId = k.Id; p = lvJetzt(k); lo.classList.remove('lweiss'); lo.innerHTML = lvLogo(k, 600) ? '<img alt="" src="' + esc(lvLogo(k, 600)) + '">' : '<b>' + esc(k.Name) + '</b>'; tlText(w.querySelector('.tl-wo'), [tlNummer(k), k.Name].filter(Boolean).join('  ') + (p ? ' · ' + p.Name : ''));
    g.style.opacity = 0; lvFarbe(k, function (f) { if (tl !== x || x.dkId !== k.Id) { return; } lo.classList.toggle('lweiss', !!f.weiss); g.style.background = 'radial-gradient(circle at 50% 45%, hsl(' + f.h + ', ' + f.s + '%, 24%) 0%, #0b0b0b 62%)'; g.style.opacity = 1; });
  }
  function tlHell() { tl.dkId = ''; tl.w.classList.remove('dunkel', 'pech'); }

  /* ── Umschalten ── */
  function tlSchritt(d) {
    var x = tl, l = tlKan(), n = -1, i; if (!x) { return; }
    if (!l.length) { tlHole().then(function (r) { if (r && r.kan.length && tl === x) { tlSchritt(d); } }); return; }
    for (i = 0; i < l.length; i++) { if (l[i].Id === x.k.Id) { n = i; } } if (l.length < 2 && n === 0) { return; }
    tlZiel(l[n < 0 ? (d > 0 ? 0 : l.length - 1) : (n + d + l.length) % l.length]);
  }
  function tlZiel(k, sofort) {
    var x = tl; if (!x || !k) { return; } clearTimeout(x.zielUhr); x.k = k; x.ziel = k; x.zielT = Date.now(); tlVorab(k); if (sofort) { x.zielT -= TL_WARTE; }
    if (x.pech) { x.pech = false; tlDunkel(k); } else if (x.start) { tlDunkel(k); }
    if (x.start ? x.start.k.Id === k.Id && !x.start.fort : x.lauf && x.lauf.Id === k.Id && !x.w.classList.contains('dunkel')) { x.ziel = null; } /* schon da oder schon unterwegs */
    tlZeig(false); if (x.ziel && !x.start) { x.zielUhr = setTimeout(tlStart, sofort ? 0 : TL_WARTE); }
  }
  function tlStart() {
    var x = tl, k = x && x.ziel, s, q; if (!k || x.start) { return; } clearTimeout(x.zielUhr); x.ziel = null; x.pech = false; s = x.start = { k: k, t: Date.now(), taste: x.zielT };
    tlDunkel(k); H.classList.add('bf-tlst'); tlAlarmAn(); tlZeig();
    try { q = tlRufe(k); } catch (e) { q = Promise.reject(e); } q.then(function () { s.fertig = Date.now(); }, function () { s.fertig = s.fehler = Date.now(); });
  }
  function tlPruef() { /* läuft der Start noch, hat er geklappt oder nicht? */
    var x = tl, s = x.start, d = Date.now() - s.t;
    if (s.ok) { tlDa(); return; }
    if (tlDialogWeg()) { s.fehler = s.fehler || Date.now(); }
    if (s.fehler && Date.now() - s.fehler > 150) { tlPech(); return; }
    if (s.fort && !tlImPlayer() && Date.now() - s.fort > 1200) { tlRaus(true); return; } /* Zurück-Geste des Browsers während des Startens */
    if ((s.fertig && Date.now() - s.fertig > 5000 && !tlLauft()) || d > (x.ziel ? 12000 : 25000)) { tlPech(true); }
  }
  function tlNach() { var x = tl; if (!x.ziel) { return false; } clearTimeout(x.zielUhr); x.zielUhr = setTimeout(tlStart, Math.max(0, TL_WARTE - (Date.now() - x.zielT))); return true; } /* inzwischen weitergeschaltet? */
  function tlDa() {
    var x = tl, k = x.start.k; x.start = null; H.classList.remove('bf-tlst'); if (x.lauf && x.lauf.Id !== k.Id) { tlVor = x.lauf; } x.lauf = k; x.seit = Date.now(); x.merk = false; x.leer = 0;
    if (x.ziel && x.ziel.Id === k.Id) { x.ziel = null; } if (tlNach()) { return; } x.k = k; tlHell(); tlZeig(); setTimeout(tlNachbarn, 2500);
  }
  function tlPech(halt) {
    var x = tl, k = x.start.k, m = tlMgr(), p = tlSpieler(); x.start = null; H.classList.remove('bf-tlst'); if (x.lauf) { tlVor = x.lauf; } x.lauf = null; if (halt && p) { try { m.stop(p); } catch (e) {} }
    if (tlNach()) { return; } x.pech = true; x.pechT = Date.now(); x.ort = location.hash; tlDunkel(k); x.w.classList.add('pech'); tlText(x.w.querySelector('.tl-fe b'), k.Name + ' ist gerade nicht erreichbar'); tlZeig();
  }
  /* Jellyfins Fehlermeldung wegdrücken (unsere steht schon da). Am Fernseher ist sie ein natives Meldefenster des Browsers -> abfangen */
  function tlDialogWeg() {
    var d = document.querySelector('.dialogContainer .dialog.opened, .dialog.opened'), b = d && !d.querySelector('.actionSheetContent') && d.querySelector('.formDialogFooterItem, .btnSubmit, button'); if (!b) { return false; }
    if (!d.tlSeit) { d.tlSeit = Date.now(); return true; } if (Date.now() - d.tlSeit > 350) { b.click(); } return false; /* nicht sofort: Jellyfin trägt das Fenster erst in den Verlauf ein, sonst bliebe dort ein Eintrag zu viel */
  }
  function tlAlarmAn() {
    if (tlAlarm) { return; } tlAlarm = window.alert;
    window.alert = function () { if (tlMuell) { return; } if (tl && tl.start) { tl.start.fehler = Date.now(); return; } if (tl && tl.pech && Date.now() - tl.pechT < 4000) { return; } return tlAlarm.apply(window, arguments); };
  }
  function tlAlarmAus() { if (tlAlarm) { window.alert = tlAlarm; tlAlarm = null; } }
  /* Player verlassen. Ist ein Start schon unterwegs, kommt das Bild noch: unsichtbar und stumm abfangen und beenden */
  function tlRaus(schonWeg) {
    var x = tl, s = x.start, da = tlImPlayer(), u; if (s) { tlWegwerfen(s.k.Id); } tlEnde(); tlSperre = Date.now() + 1500; if (da && !schonWeg) { u = history.state && history.state.usr; history.go(-1 - (u && u.dialogs ? u.dialogs.length : 0) - ((history.state || {}).bfG ? 1 : 0)); } /* offene Meldung und (am Handy) das Übertragen-Fenster haben je einen eigenen Eintrag im Verlauf */
  }
  function tlWegwerfen(id) {
    var x = tlMuell = { id: id, t: Date.now() }; H.classList.add('bf-tlaus'); tlAlarmAn();
    x.uhr = setInterval(function () {
      var m = tlMgr(), p = tlSpieler(), i = tlLauft(), v = vid(), n = Date.now(), dran = i && i.Id === id; if (tlMuell !== x) { clearInterval(x.uhr); return; } tlDialogWeg();
      if (v && dran) { v.muted = true; x.v = v; } if (dran && !x.halt) { x.seit = x.seit || n; if ((x.da && n - x.da > 300) || n - x.seit > 8000) { x.halt = n; try { m.stop(p); } catch (e) {} } }
      if ((x.halt && n - x.halt > 900) || (!x.seit && n - x.t > 20000)) { tlMuellWeg(); }
    }, 120);
  }
  function tlMuellWeg() { var x = tlMuell; if (!x) { return; } tlMuell = null; clearInterval(x.uhr); if (x.v) { x.v.muted = false; } H.classList.remove('bf-tlaus'); if (!tl) { tlAlarmAus(); } }
  document.addEventListener('click', function (e) { if (tlMuell && e.target.closest && e.target.closest('.itemAction[data-action="resume"], .itemAction[data-action="play"]')) { tlMuellWeg(); } }, true);

  /* ── Knöpfe ── */
  function tlTu(a) {
    var m = tlMgr(), p = tlSpieler(), b; if (!tl) { return; }
    if (a === 'liste') { tlListe(true); } else if (a === 'lzu') { tlListe(false); } else if (a === 'auf') { tlSchritt(1); } else if (a === 'ab') { tlSchritt(-1); } else if (a === 'vor') { b = tlLetzter(); if (b) { tlZiel(b, true); } }
    else if (a === 'zu') { tlRaus(); } else if (a === 'pause') { if (p && !tl.start) { m.playPause(p); } } else if (a === 'ton') { if (p) { m.toggleMute(p); } } else if (a === 'cast') { b = tl.k; geOeffne({ Id: b.Id, Name: b.Name, Type: 'TvChannel', ServerId: b.ServerId, ImageTags: b.ImageTags || {} }); }
    else if (a === 'schlaf') { slMenuAuf(); }
    else if (TL_JF[a]) { if (!tv()) { window.dispatchEvent(new CustomEvent('command', { detail: { command: 'info' } })); } b = tlJf(a); if (b) { b.click(); } } /* Jellyfins (unsichtbare) Leiste einblenden, damit sein Menü am richtigen Platz aufgeht */
  }
  function tlKlick(e) {
    var b = e.target.closest('[data-tl]'), z = e.target.closest('.tl-z'); if (!tl) { return; }
    if (z) { e.stopPropagation(); tlLiWahl(z.bfK); return; }
    if (b) { e.stopPropagation(); if (e.detail) { b.blur(); } tlTu(b.getAttribute('data-tl')); if (tl) { tlZeig(); } return; }
    if (tv() && !tl.li) { if (tl.zeig && tl.aktiv >= 0) { tlVerberg(); } else { tlZeig(true); } }
  }
  function tlBedien(t) { return !!(t && t.closest && t.closest('#bf-tl button, #bf-tl input, #bf-tl .tl-li, #bf-tl .tl-hi, #bf-g, #bf-gl, #bf-slw, #bf-slh, .dialogContainer, .dialogBackdrop')); }
  /* Handy: Tippen zeigt oder versteckt die Leiste, senkrecht Wischen schaltet um (nicht vom Rand aus: dort sitzen die Gesten des Handys) */
  window.addEventListener('touchstart', function (e) { if (!tl || tv()) { return; } tlFingerT = Date.now(); var t = e.touches[0]; tlFinger = e.touches.length === 1 && !tl.li && !tlBedien(e.target) ? { x: t.clientX, y: t.clientY, t: tlFingerT } : null; }, { capture: true, passive: true });
  window.addEventListener('touchend', function (e) {
    var f = tlFinger, t = e.changedTouches && e.changedTouches[0], h = window.innerHeight, x, y; tlFinger = null; if (!tl || tv()) { return; } tlFingerT = Date.now(); if (!f || !t) { return; } x = t.clientX - f.x; y = t.clientY - f.y;
    if (Math.abs(y) > 70 && Math.abs(y) > 2 * Math.abs(x) && Date.now() - f.t < 900) { if (f.y > h * .1 && f.y < h * .88) { tlSchritt(y < 0 ? 1 : -1); } } else if (Math.abs(x) + Math.abs(y) < 14 && Date.now() - f.t < 500) { if (tl.zeig && !tl.pech && !tl.start) { tlVerberg(); } else { tlZeig(); } }
  }, { capture: true, passive: true });
  window.addEventListener('mousemove', function (e) {
    if (!tl || Date.now() - tlFingerT < 900) { return; } var dx = Math.abs(e.clientX - tlMausX) + Math.abs(e.clientY - tlMausY), z, l, n; if (dx < 8) { return; } var erst = tlMausX < 0; tlMausX = e.clientX; tlMausY = e.clientY; if (erst) { return; }
    if (!tv()) { tlZeig(); return; }
    if (tl.li) { z = e.target.closest && e.target.closest('.tl-z'); if (z && z.bfN != null && z.bfN !== tl.li.n) { tl.li.n = z.bfN; tlLiStell(true); } return; } /* Magic Remote */
    tlZeig(); z = e.target.closest && e.target.closest('.tl-kn .tl-k'); if (z) { l = tl.w.querySelectorAll('.tl-kn .tl-k:not(.hide)'); for (n = 0; n < l.length; n++) { if (l[n] === z) { tlWahl(n); } } } else if (tl.aktiv < 0) { tlWahl(0); }
  }, true);

  /* ── Senderliste ── */
  function tlListe(auf) {
    var x = tl, l = tlKan(), li, vor, n = 0; if (!x || !!x.li === auf) { return; }
    if (!auf) { x.li = null; x.w.classList.remove('liste'); li = x.w.querySelector('.tl-li'); setTimeout(function () { if (!x.li) { li.innerHTML = ''; } }, 260); if (x.zeig) { tlZeig(); } return; }
    if (!l.length) { tlHole().then(function (d) { if (tl !== x) { return; } if (d && d.kan.length) { tlListe(true); } else { hinweis('Die Senderliste ist gerade nicht da'); } }); return; }
    vor = tlLetzter(); li = x.w.querySelector('.tl-li');
    li.innerHTML = '<div class="tl-lk"><h2>Sender</h2>' + (x.art === 'fern' ? '' : '<button type="button" class="tl-x" data-tl="lzu" aria-label="Schließen">' + icon('close') + '</button>') + '</div>' + (vor ? '<button type="button" class="tl-z tl-lv" tabindex="' + (tv() ? -1 : 0) + '">' + icon(x.art === 'fern' ? 'keyboard_arrow_left' : 'history') + '<span class="tl-zt"><i>Zurück zu</i> <b>' + esc(vor.Name) + '</b></span></button>' : '') + '<div class="tl-lb"><div class="tl-lz">' + l.map(tlZeile).join('') + '</div></div>';
    x.li = { l: l, vor: vor, w: li, b: li.querySelector('.tl-lb'), z: li.querySelector('.tl-lz'), n: 0 }; if (vor) { li.querySelector('.tl-lv').bfK = vor; }
    for (n = 0; n < l.length; n++) { x.li.z.children[n].bfK = l[n]; x.li.z.children[n].bfN = n; if (l[n].Id === x.k.Id) { x.li.n = n; x.li.z.children[n].classList.add('lauft'); } }
    x.w.classList.add('liste'); n = x.li.z.children[x.li.n]; x.li.h = n.offsetHeight || 60;
    if (x.art === 'fern') { tlLiStell(false, true); } else { x.li.b.scrollTop = Math.max(0, n.offsetTop - x.li.b.clientHeight / 2 + x.li.h / 2); x.li.b.onscroll = tlLiBilder; tlLiBilder(); if (x.art === 'pc') { n.focus({ preventScroll: true }); } }
  }
  function tlZeile(k) {
    var p = lvJetzt(k), g = lvLogo(k, 120); return '<button type="button" class="tl-z" tabindex="' + (tv() ? -1 : 0) + '"><em>' + esc(tlNummer(k)) + '</em><span class="tl-zl">' + (g ? '<img alt="" data-src="' + esc(g) + '">' : '') + '</span><span class="tl-zt"><b>' + esc(k.Name) + '</b><i>' + esc(p ? p.Name : '') + '</i>' + (p ? '<u><s style="width:' + Math.max(1, Math.min(100, (Date.now() - p.s) / (p.e - p.s) * 100)).toFixed(0) + '%"></s></u>' : '') + '</span></button>';
  }
  function tlLiBilder() { /* Logos nur in Sichtnähe holen */
    var i = tl && tl.li, a, b, n, z, g; if (!i) { return; } a = tl.art === 'fern' ? i.n - 9 : Math.floor(i.b.scrollTop / i.h) - 4; b = a + (tl.art === 'fern' ? 20 : Math.ceil(i.b.clientHeight / i.h) + 9);
    for (n = Math.max(0, a); n < i.l.length && n < b; n++) { z = i.z.children[n]; g = z.querySelector('img[data-src]'); if (g) { g.src = g.getAttribute('data-src'); g.removeAttribute('data-src'); tlLiWeiss(z); } }
  }
  function tlLiWeiss(z) { lvFarbe(z.bfK, function (f) { z.classList.toggle('lweiss', !!f.weiss); }); }
  function tlLiStell(bleib, hart) {
    var i = tl.li, z = i.z.children, n, y; for (n = 0; n < z.length; n++) { if (z[n].classList.contains('an') !== (n === i.n)) { z[n].classList.toggle('an', n === i.n); } }
    if (!bleib) { y = Math.max(0, Math.min(i.n * i.h - i.b.clientHeight / 2 + i.h / 2, z.length * i.h - i.b.clientHeight)); if (hart) { i.z.style.transition = 'none'; } i.z.style.transform = 'translateY(' + -Math.round(y) + 'px)'; if (hart) { i.z.offsetWidth; i.z.style.transition = ''; } } tlLiBilder();
  }
  function tlLiGeh(d) { var i = tl.li, n = i.n + d, m = i.l.length; i.n = Math.abs(d) > 1 ? Math.max(0, Math.min(m - 1, n)) : (n + m) % m; tlLiStell(false, Math.abs(i.n - (n - d)) > m / 2); }
  function tlLiWahl(k) { tlListe(false); if (k) { tlZiel(k, true); } }

  /* ── Zifferntasten: Nummer groß oben rechts, nach 1,5 s oder mit OK umschalten. Gilt auch auf der Live-TV-Seite am Fernseher ── */
  function tlNrWeg() { var x = tlNr; if (!x) { return; } tlNr = null; clearTimeout(x.uhr); if (x.w.parentNode) { x.w.parentNode.removeChild(x.w); } }
  function tlNrSuche(t) { return tlKan().filter(function (k) { return k.nr === parseInt(t, 10); })[0]; }
  function tlZiffer(z) {
    var x = tlNr, k; if (x && x.aus) { tlNrWeg(); x = null; } if (!x) { x = tlNr = { t: '', w: el('<div id="bf-tlnr" role="status"><b></b><span></span></div>') }; document.body.appendChild(x.w); if (!lvD) { tlHole(); } }
    x.t = (x.t.length > 2 ? '' : x.t) + z; k = tlNrSuche(x.t); tlText(x.w.firstChild, x.t); tlText(x.w.lastChild, k ? k.Name : ''); clearTimeout(x.uhr); x.uhr = setTimeout(tlZifferOk, x.t.length > 2 ? 500 : TL_ZIFFER);
  }
  function tlZifferOk() {
    var x = tlNr, k; if (!x || x.aus) { return; } clearTimeout(x.uhr); k = tlNrSuche(x.t);
    if (!k) { x.aus = true; tlText(x.w.lastChild, 'Diesen Sender gibt es nicht'); x.w.classList.add('nix'); x.uhr = setTimeout(tlNrWeg, 1800); return; }
    tlNrWeg(); if (tl) { tlListe(false); tlZiel(k, true); } else { tlOeffne(k); }
  }

  /* ── Tasten ── */
  function tlTasteT(e) {
    var c = e.keyCode || e.which, t = e.target, z = c >= 48 && c <= 57 ? c - 48 : c >= 96 && c <= 105 ? c - 96 : -1, r, x = tl, n = Date.now(), rep;
    if (e.ctrlKey || e.altKey || e.metaKey || (!x && !(tv() && ttS && ttS.key === 'livetv'))) { return; }
    if (tsOffen() || document.querySelector('#bf-g') || (t && t.tagName === 'INPUT' && t.type !== 'range')) { return; }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (z >= 0 && !e.shiftKey) { halt(); if (!e.repeat) { tlZiffer(z); } return; }
    r = tv() ? TL_TV[c] || { ChannelUp: 'auf', ChannelDown: 'ab', PreviousChannel: 'vor', ChannelList: 'liste', Info: 'info' }[e.key] || '' : { 33: 'auf', 34: 'ab', 427: 'auf', 428: 'ab', 10190: 'vor', 13: 'ok', 27: 'z' }[c] || { ChannelUp: 'auf', ChannelDown: 'ab' }[e.key] || '';
    if (tlNr && !tlNr.aus) { if (r === 'ok') { halt(); tlZifferOk(); return; } if (r === 'z') { halt(); tlNrWeg(); return; } }
    if (!x) { return; }
    if (tv()) { tlTasteTv(e, c, r, halt); return; }
    /* PC und Handy mit Tastatur: Pfeile hoch/runter bleiben Lautstärke */
    if (x.li) {
      if (r === 'z') { halt(); tlListe(false); return; }
      if (c === 38 || c === 40) { halt(); z = document.activeElement; z = z && z.closest && z.closest('.tl-lz .tl-z') ? (c === 40 ? z.nextSibling : z.previousSibling) : x.li.z.children[x.li.n]; if (z) { z.focus(); } } return;
    }
    if (r === 'auf' || r === 'ab') { halt(); rep = e.repeat; if (rep && n - tlRep < 110) { return; } tlRep = n; tlSchritt(r === 'auf' ? 1 : -1); return; }
    if (r === 'vor') { halt(); tlTu('vor'); return; }
    if (r === 'ok') { if (!t || !t.closest || !t.closest('button, input')) { halt(); if (x.zeig) { tlVerberg(); } else { tlZeig(); } } return; }
    if (r === 'z') { if (x.start || x.pech) { halt(); tlRaus(); } return; }
    if ((c === 37 || c === 39 || c === 35 || c === 36 || c === 412 || c === 417 || /^[jl]$/i.test(e.key || '')) && !(t && t.tagName === 'INPUT')) { halt(); tlZeig(); return; } /* Spulen gibt es bei Sendern nicht */
    if (c === 38 || c === 40) { tlZeig(); }
  }
  function tlTasteTv(e, c, r, halt) {
    var x = tl, n = Date.now(), rep; if (c === 412 || c === 417) { halt(); return; } if (!r) { return; } halt(); /* Wiedergabe, Pause, Stopp behandelt Jellyfin */
    if (r === 'ok') {
      rep = e.repeat || (x.okZeit && n - x.okZeit < 350); x.okZeit = n; if (rep) { return; }
      if (x.li) { tlLiWahl(x.li.l[x.li.n]); return; }
      x.okUhr = setTimeout(function () { x.okUhr = 0; if (tl === x) { tlListe(true); } }, 650); return; /* lange gedrückt = Senderliste, kurz: siehe keyup */
    }
    if (e.repeat && n - tlRep < 95) { return; } tlRep = n;
    if (x.li) {
      if (r === 'auf' || r === 'ab') { rep = c === 38 || c === 40; tlLiGeh(rep ? (c === 40 ? 1 : -1) : r === 'auf' ? -8 : 8); } else if (e.repeat) { return; } else if (r === 'l' || r === 'vor') { if (x.li.vor) { tlLiWahl(x.li.vor); } } else { tlListe(false); } return;
    }
    if (r === 'auf' || r === 'ab') { tlSchritt(r === 'auf' ? 1 : -1); return; }
    if (r === 'r') { if (x.aktiv < 0) { tlZeig(true); } else { rep = x.aktiv; tlZeig(); tlWahl(rep + 1); } return; }
    if (r === 'l') { if (x.aktiv > 0) { rep = x.aktiv; tlZeig(); tlWahl(rep - 1); } else if (!e.repeat) { tlListe(true); } return; }
    if (e.repeat) { return; }
    if (r === 'vor' || r === 'liste') { tlTu(r); } else if (r === 'info') { if (x.zeig) { tlVerberg(); } else { tlZeig(); } } else if (r === 'z') { if (x.aktiv >= 0 && !x.pech) { tlVerberg(); } else { tlRaus(); } }
  }
  function tlTasteHoch(e) {
    var x = tl, c = e.keyCode || e.which, b; if (!x || !tv() || c !== 13) { return; } x.okZeit = 0; if (!x.okUhr) { return; } clearTimeout(x.okUhr); x.okUhr = 0; e.preventDefault(); e.stopImmediatePropagation();
    if (x.aktiv >= 0) { b = x.w.querySelector('.tl-kn .tl-k.an'); if (b) { tlTu(b.getAttribute('data-tl')); if (tl && !tl.li) { rest(); } } } else { tlZeig(true); }
    function rest() { var a = tl.aktiv; tlZeig(); if (a >= 0) { tlWahl(a); } }
  }
  window.addEventListener('keydown', tlTasteT, true); window.addEventListener('keyup', tlTasteHoch, true);
  /* Samsung-App: Tasten, die nur in der Hülle ankommen, reicht sie weiter. Nur von unserem eigenen Rahmen und nur Tasten aus dieser Liste */
  window.addEventListener('message', function (e) {
    if (!tvHuelle() || e.source !== window.parent || typeof e.data !== 'string') { return; } var m = /^blokiflix:taste:(\d{2,5})$/.exec(e.data), c = m ? +m[1] : 0; if (!((c >= 48 && c <= 57) || c === 427 || c === 428 || c === 457 || c === 10073 || c === 10190)) { return; }
    tlTasteT({ keyCode: c, key: '', target: document.body, preventDefault: function () {}, stopImmediatePropagation: function () {} });
  });
  /* Ladebild beim ersten Start (vorspann.js): Senderlogo, Nummer und laufende Sendung */
  function tlVorhang(x, t) {
    var k = tlSender(t.Id) || tlKlein(t), p = lvJetzt(k) || t.CurrentProgram, lo = x.w.querySelector('.lo'), g = lvLogo(k, 600), im; tlErwart = Date.now(); x.w.classList.add('tl-start');
    x.w.querySelector('.fo').textContent = [tlNummer(k), k.Name].filter(Boolean).join('  ') + (p && p.Name ? ' · ' + p.Name : '');
    function da() { x.w.classList.add('da'); } if (!g) { lo.textContent = k.Name; da(); return; }
    im = new Image(); im.alt = k.Name; im.onload = function () { lo.appendChild(im); da(); }; im.onerror = function () { lo.textContent = k.Name; da(); }; lvFarbe(k, function (f) { lo.classList.toggle('lweiss', !!f.weiss); }); im.src = g;
  }
