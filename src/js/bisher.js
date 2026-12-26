  /* ═══ Was bisher geschah ═══
     Klick auf Abspielen/Weiterschauen einer Folge, Serie seit über zwei Wochen nicht geschaut: erst eine Seite mit den Beschreibungen der letzten
     gesehenen Folgen, dann derselbe Klick noch einmal (Ladebild, Vorspann usw. wie immer). Alles andere (Filme, Live TV, nächste Folge von allein,
     Fernstart, Gruppe, „Von vorn“, Zufall) läuft ohne diesen Klick oder wird hier aussortiert. Geht etwas schief oder dauert es, wird sofort abgespielt. */
  var wbL = null, wbFrei = null, WB_ALT = 14 * 864e5, WB_MERK = 12 * 36e5, WB_FUELL = 20000, WB_FRIST = 700;
  function wbLies(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function wbSchreib(k, v) { try { if (v === null) { localStorage.removeItem(k); } else { localStorage.setItem(k, v); } } catch (e) {} }
  function wbAus() { return 'bf-wb-aus-' + api().getCurrentUserId(); }
  function wbNicht() { /* Gruppe oder Wiedergabe auf anderem Gerät: nichts dazwischenschieben */
    try { var G = gpManager(); if (G && G.isSyncPlayEnabled()) { return true; } } catch (e) {}
    try { var M = tlMgr(), i = M && M.getPlayerInfo && M.getPlayerInfo(); if (i && i.isLocalPlayer === false) { return true; } } catch (e) {}
    return false;
  }
  function wbKlick(e) {
    var t = e.target, b = t && t.closest && t.closest('.itemAction[data-action="resume"], .itemAction[data-action="play"]'), k, art, id;
    if (b && b === wbFrei) { return; }
    if (wbL) { if (b && !(wbL.w && wbL.w.contains(t))) { e.preventDefault(); e.stopImmediatePropagation(); } return; } /* kein zweiter Start, solange einer wartet */
    if (!b || b.disabled || e.button || !api() || !api().getCurrentUserId()) { return; }
    k = b.closest('[data-type]'); art = k && k.getAttribute('data-type'); id = b.getAttribute('data-id') || (k && k.getAttribute('data-id'));
    if ((art !== 'Episode' && art !== 'Series') || !id || wbLies(wbAus()) || /^#\/video/.test(location.hash) || document.querySelector('.videoPlayerContainer') || wbNicht()) { return; }
    e.preventDefault(); e.stopImmediatePropagation(); wbHole(b, id, b.getAttribute('data-action'));
  }
  function wbHole(b, id, aktion) {
    var x = wbL = { b: b, id: id, ziel: null, w: null };
    function weiter() { if (wbL !== x || x.w) { return; } clearTimeout(x.uhr); wbL = null; wbDruck(x); }
    x.uhr = setTimeout(weiter, WB_FRIST);
    try {
      wbFrage(x, aktion).then(function (d) {
        if (wbL !== x || x.w) { return; } if (!d) { weiter(); return; } clearTimeout(x.uhr);
        try { wbZeige(x, d); } catch (e) { if (window.console) { console.warn('blokiflix bisher', e); } if (x.w) { wbWeg(x); x.w = null; } weiter(); }
      }, weiter);
    } catch (e) { weiter(); }
  }
  function wbDatum(f) { var d = f && f.UserData && f.UserData.LastPlayedDate; return d ? new Date(d).getTime() || 0 : 0; }
  function wbNr(f) { return f.ParentIndexNumber * 10000 + f.IndexNumber; }
  /* Antwort: null = sofort abspielen, sonst { ziel, folgen (die gesehenen davor), serie } */
  function wbFrage(x, aktion) {
    var A = api(), uid = A.getCurrentUserId();
    return A.getItem(uid, x.id).then(function (i) {
      x.ziel = i; if (!i) { return null; }
      if (i.Type === 'Series') { return A.getNextUpEpisodes({ SeriesId: i.Id, UserId: uid, Limit: 1 }).then(function (r) { var n = (r.Items || [])[0]; return n ? wbPruefe(A, uid, n, '') : null; }); }
      return wbPruefe(A, uid, i, aktion);
    });
  }
  function wbPruefe(A, uid, z, aktion) {
    var u = z.UserData || {}, s = z.ParentIndexNumber, sid = z.SeriesId, angefangen = u.PlaybackPositionTicks > 0, merk = 'bf-wb-z-' + uid + '-' + sid;
    if (z.Type !== 'Episode' || !sid || !(s > 0) || z.IndexNumber == null) { return null; }
    if (aktion === 'play' && angefangen) { return null; } /* „Von vorn“ */
    if (u.Played && !angefangen) { return null; } /* schon gesehen: noch einmal ansehen */
    if (Date.now() - (+wbLies(merk) || 0) < WB_MERK) { return null; }
    function staffel(n) { return n > 0 ? A.getEpisodes(sid, { userId: uid, season: n, Fields: 'Overview' }).then(function (r) { return r.Items || []; }) : Promise.resolve([]); }
    var zuletzt = A.getItems(uid, { ParentId: sid, Recursive: true, IncludeItemTypes: 'Episode', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 1, EnableTotalRecordCount: false }).then(function (r) { return (r.Items || [])[0]; });
    return Promise.all([zuletzt, staffel(s - 1), staffel(s)]).then(function (r) {
      var neu1 = r[0], l = r[1].concat(r[2]).filter(function (f) { return f.ParentIndexNumber > 0 && f.IndexNumber != null && f.LocationType !== 'Virtual'; }), n = -1, k, vor, gesehen;
      l.sort(function (a, b) { return wbNr(a) - wbNr(b); }); for (k = 0; k < l.length; k++) { if (l[k].Id === z.Id) { n = k; break; } }
      if (n < 1 || !wbDatum(neu1) || Date.now() - wbDatum(neu1) < WB_ALT) { return null; }
      vor = l[n - 1];
      /* noch nicht angefangen: nur die Folge direkt nach der zuletzt gesehenen */
      if (!angefangen && (!(vor.UserData || {}).Played || (neu1.Id !== vor.Id && neu1.Id !== z.Id && wbDatum(neu1) - wbDatum(vor) > 864e5))) { return null; }
      gesehen = l.slice(0, n).filter(function (f) { return (f.UserData || {}).Played; }).slice(-3).filter(function (f) { return String(f.Overview || '').trim().length >= 40; });
      return gesehen.length ? { ziel: z, folgen: gesehen, merk: merk } : null;
    });
  }
  /* ── Die Seite ── */
  function wbZeige(x, d) {
    var z = d.ziel, lg = logo(z, 600), hb = (z.ParentBackdropImageTags || [])[0] ? bild(z.ParentBackdropItemId, 'Backdrop', z.ParentBackdropImageTags[0], 1280) : '', w;
    w = el('<div id="bf-wb" role="dialog" aria-modal="true" aria-label="Was bisher geschah"><div class="hg"></div><div class="sch"></div><div class="rol"><div class="in">' +
      '<button type="button" class="zu" aria-label="Zurück">' + icon('arrow_back') + '</button><h1>Was bisher geschah</h1><div class="se"></div><div class="li">' +
      d.folgen.map(function (f) { return '<div class="fo"><div class="b"></div><div class="tx"><b><span>S' + f.ParentIndexNumber + ':F' + f.IndexNumber + '</span> <span>' + esc(f.Name) + '</span></b><p>' + esc(f.Overview) + '</p></div></div>'; }).join('') +
      '</div><div class="kn"><button type="button" class="wg wahl"><span class="fu"><i></i></span><span class="wt">' + icon('play_arrow') + '<span>Weiter zur Folge</span></span></button><button type="button" class="nm">Nicht mehr zeigen</button></div></div></div></div>');
    var se = w.querySelector('.se'), img, k;
    function name() { se.innerHTML = '<h2>' + esc(z.SeriesName || '') + '</h2>'; }
    if (lg) { img = new Image(); img.alt = z.SeriesName || ''; img.onerror = name; img.src = lg; se.appendChild(img); } else { name(); }
    if (hb) { w.querySelector('.hg').style.backgroundImage = 'url("' + hb + '")'; }
    k = w.querySelectorAll('.fo .b');
    d.folgen.forEach(function (f, n) { var t = (f.ImageTags || {}).Primary, u = t ? bild(f.Id, 'Primary', t, 320) : hb; if (u) { k[n].style.backgroundImage = 'url("' + u + '")'; } });
    x.w = w; x.merk = d.merk; x.ab = Date.now(); x.nr = 0;
    w.querySelector('.wg').onclick = function () { wbEnde(x, true); };
    w.querySelector('.nm').onclick = function () { wbSchreib(wbAus(), '1'); wbEnde(x, true); };
    w.querySelector('.zu').onclick = function () { wbEnde(x, false); };
    w.addEventListener('click', function (e) { e.stopPropagation(); });
    ['touchstart', 'mousedown', 'wheel'].forEach(function (n) { w.addEventListener(n, function (e) { if (!(e.target.closest && e.target.closest('.wg'))) { wbHalt(x); } }, { passive: true }); });
    document.body.appendChild(w); H.classList.add('bf-wbo'); wbSchreib(x.merk, String(Date.now()));
    if (!tv()) { wbVerlauf(x); }
    try { if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); } w.querySelector('.wg').focus({ preventScroll: true }); } catch (e) {}
    x.fuell = w.querySelector('.fu i'); x.uhr = setInterval(function () { wbTick(x); }, 200); wbTick(x);
  }
  /* Eigener Verlaufseintrag, damit die Zurück-Taste nur diese Seite schließt (Titelfenster darunter bleibt) */
  function wbVerlauf(x) {
    var s = history.state || {}, n = {}, k; for (k in s) { n[k] = s[k]; } n.idx = (s.idx == null ? 0 : s.idx) + 1; n.bfWb = 1;
    feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); x.verlauf = true; } catch (e) {} finally { feEigen = false; }
  }
  function wbTick(x) {
    if (wbL !== x) { clearInterval(x.uhr); return; }
    if (document.querySelector('.videoPlayerContainer')) { wbEnde(x, false); return; } /* inzwischen läuft etwas anderes (Fernstart) */
    if (x.halt || x.geht) { return; } if (document.hidden) { wbHalt(x); return; }
    var p = (Date.now() - x.ab) / WB_FUELL; x.fuell.style.transform = 'scaleX(' + Math.min(1, p) + ')'; if (p >= 1) { wbEnde(x, true); }
  }
  function wbHalt(x) { if (!x.halt && !x.geht) { x.halt = true; x.w.classList.add('halt'); } }
  function wbWeg(x) {
    clearInterval(x.uhr); H.classList.remove('bf-wbo'); var w = x.w; if (!w) { return; } w.className = 'weg'; setTimeout(function () { if (w.parentNode) { w.parentNode.removeChild(w); } }, 300);
  }
  /* spielen: erst den eigenen Verlaufseintrag zurücknehmen, dann derselbe Klick noch einmal */
  function wbEnde(x, spielen) {
    if (wbL !== x || x.geht) { return; } x.geht = true;
    function los() { if (wbL !== x) { return; } clearTimeout(x.warte); wbL = null; if (spielen) { wbDruck(x); } wbWeg(x); if (!spielen && x.b.focus && document.documentElement.contains(x.b)) { try { x.b.focus({ preventScroll: true }); } catch (e) {} } }
    if (x.verlauf && (history.state || {}).bfWb) { x.verlauf = false; x.los = los; x.warte = setTimeout(los, 600); history.back(); } else { los(); }
  }
  function wbDruck(x) {
    var b = x.b, i = x.ziel, h;
    if (document.documentElement.contains(b) && (b.getAttribute('data-id') || x.id) === x.id) { wbFrei = b; try { b.click(); } finally { wbFrei = null; } return; }
    if (!i) { return; } /* Knopf inzwischen neu gebaut: gleichwertigen anlegen */
    h = el('<div is="emby-itemscontainer" class="itemsContainer" style="display:none"><button type="button" class="itemAction" ' + abspielAttr(i) + '></button></div>'); document.body.appendChild(h);
    setTimeout(function () { var k = h.querySelector('button'); wbFrei = k; try { k.click(); } finally { wbFrei = null; } }, 160); setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
  }
  window.addEventListener('click', wbKlick, true);
  window.addEventListener('popstate', function () {
    var x = wbL; if (!x) { return; }
    if (x.los) { setTimeout(x.los, 40); x.los = null; return; }
    if (x.geht) { return; }
    if (!x.w) { clearTimeout(x.uhr); wbL = null; return; } /* während der Abfrage zurück: nichts abspielen */
    x.verlauf = false; wbEnde(x, false);
  });
  window.addEventListener('hashchange', function () { var x = wbL; if (x && x.w && !x.geht) { x.verlauf = false; wbEnde(x, false); } });
  function wbTaste(e) {
    var x = wbL, c = e.keyCode || e.which, n = e.key || '', k; if (!x || !x.w || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(n) || c === 116) { return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (e.type !== 'keydown' || x.geht) { return; }
    k = x.w.querySelectorAll('.kn button');
    if (c === 13 || c === 32 || n === 'Enter' || n === ' ') { if (!e.repeat && Date.now() - x.ab > 350) { k[x.nr].click(); } return; }
    if (c === 415 || c === 10252 || c === 179 || n === 'MediaPlay' || n === 'MediaPlayPause') { if (!e.repeat) { wbEnde(x, true); } return; }
    wbHalt(x);
    if (c === 461 || c === 10009 || c === 27 || c === 8 || n === 'Escape' || n === 'GoBack' || n === 'BrowserBack') { if (!e.repeat) { wbEnde(x, false); } return; }
    if ((c >= 37 && c <= 40) || c === 9) { x.nr = c === 9 ? 1 - x.nr : c === 39 || c === 40 ? 1 : 0; [].forEach.call(k, function (q, i) { q.classList.toggle('wahl', i === x.nr); }); try { k[x.nr].focus(); } catch (y) {} }
  }
  window.addEventListener('keydown', wbTaste, true); window.addEventListener('keyup', wbTaste, true);
  /* Einstellungen → Wiedergabe: Schalter zum Wieder-Einschalten (gilt für dieses Konto in diesem Browser, wirkt sofort) */
  function wbTakt() {
    if (!H.classList.contains('bf-ein') || !api()) { return; }
    var f = document.querySelector('.bf-eig.bf-eif[data-ei="play"]:not(.hide) .fldEpisodeAutoPlay'), c, b;
    if (!f || f.parentNode.querySelector('.wb-ei')) { return; }
    b = el('<div class="checkboxContainer bf-ja wb-ei"><label class="emby-checkbox-label"><input type="checkbox" class="emby-checkbox"><span class="checkboxLabel">„Was bisher geschah“ zeigen</span><span class="checkboxOutline"></span></label></div>');
    c = b.querySelector('input'); c.checked = !wbLies(wbAus()); c.onchange = function () { wbSchreib(wbAus(), c.checked ? null : '1'); };
    f.parentNode.insertBefore(b, f.nextSibling);
  }
