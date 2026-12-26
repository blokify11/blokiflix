  /* ═══ Seite eines Senders und einer Sendung (#/details?id=…) statt Jellyfins grauer Seite (nicht im TV-Layout) ═══ */
  var ls = null, lsUhr = 0;
  function lsId() { return (/^#\/details\?(?:.*&)?id=([0-9a-f]{32})/.exec(location.hash) || [])[1] || ''; }
  function lsAktiv() { return !!ls && lsId() === ls.i.Id; }
  function lsWeg() { if (ls && ls.w.parentNode) { ls.w.parentNode.removeChild(ls.w); } ls = null; H.classList.remove('bf-ls'); }
  function lsTakt() {
    if (!ls) { return; } if (tv() || !api() || lsId() !== ls.i.Id || ls.u !== api().getCurrentUserId()) { lsWeg(); return; }
    var s = seite(); if (s && ls.w.parentNode !== s) { s.appendChild(ls.w); } H.classList.add('bf-ls');
    if (H.classList.contains('bf-m') && mKopf) { H.classList.remove('bf-mkopf'); }
    if (!ls.w.querySelector('.ls-zurueck')) { var b = el('<button type="button" class="ls-zurueck" aria-label="Zurück">' + icon('arrow_back') + '</button>'); b.onclick = function () { if (history.length > 1) { history.back(); } else { location.hash = '#/livetv?collectionType=livetv&tab=2'; } }; ls.w.insertBefore(b, ls.w.firstChild); }
    if (Date.now() - lsUhr > 2e4) { lsUhr = Date.now(); if (ls.tick) { ls.tick(); } }
  }
  /* aus detail(): der geoeffnete Eintrag ist ein Sender oder eine Sendung */
  function lsSeite(i) {
    lsWeg(); var w = el('<div id="bf-ls"></div>'); ls = { i: i, w: w, u: api().getCurrentUserId() }; lsUhr = Date.now(); H.classList.add('bf-ls'); window.scrollTo(0, 0);
    var mein = ls; w.innerHTML = '<div class="ls-warte"></div>'; lsTakt();
    lrRecht().then(function () { if (ls !== mein) { return; } if (i.Type === 'TvChannel') { lsSender(mein); } else { lsSendung(mein); } });
  }
  function lsSpiel(k, text) { return '<div is="emby-itemscontainer" class="itemsContainer ls-spiel"><span' + lvDaten(k) + '><button type="button" class="itemAction weiss" data-action="resume">' + icon('play_arrow') + text + '</button></span></div>'; }
  /* Angaben wie in lvHole, damit lvInfo() damit arbeiten kann */
  function lsPrg(p, k) {
    var z; p.k = k; p.s = +new Date(p.StartDate); p.e = +new Date(p.EndDate); p.min = Math.round((p.e - p.s) / 6e4);
    p.info = String(p.EpisodeTitle || '').replace(/\s*\(WH vom[^)]*\)/g, '').replace(/\s*Altersfreigabe:.*$/m, '').trim();
    p.bib = ((lvD && lvD.bib[lvNorm(p.Name)]) || []).filter(function (b) { return b.Type === 'Series' && p.min < 125; })[0];
    z = p.info.split('\n')[0].trim(); p.unter = z && lvNorm(z) !== lvNorm(p.Name) && z.length < 90 ? z : ''; return p;
  }
  /* aufnehmen bzw. abbrechen; fertig() laedt den Stand neu */
  function lsAufnehmen(p, serie, fertig) {
    var A = api();
    if (serie ? p.SeriesTimerId : p.TimerId) {
      lrFrage(serie ? 'Serienaufnahme abbrechen?' : 'Aufnahme abbrechen?', p.Name, 'Abbrechen', function () { lrTun(serie ? A.cancelLiveTvSeriesTimer(p.SeriesTimerId) : A.cancelLiveTvTimer(p.TimerId), 'Aufnahme abgebrochen', fertig); }); return;
    }
    lrTun(A.getNewLiveTvTimerDefaults({ programId: p.Id }).then(function (d) { return serie ? A.createLiveTvSeriesTimer(d) : A.createLiveTvTimer(d); }), serie ? 'Jede Folge wird aufgenommen' : 'Wird aufgenommen', fertig);
  }

  function lsSender(mein) {
    var i = mein.i, k = tlKlein(i), A = api(), w = mein.w, tag = '', liste = [], fav = !!(i.UserData && i.UserData.IsFavorite);
    w.innerHTML = '<div class="ls-kopf sender"><div class="gross">' + lvSenderHtml(k, 700) + '</div><div class="in"><div class="oz">' + (k.nr < 9999 ? '<span>Sender ' + k.nr + '</span>' : '') + '</div><h1></h1><div class="jetzt"></div><div class="lauf"><span class="fort"><i></i></span><em></em></div><p></p><div class="kn">' + lsSpiel(k, 'Ansehen') + '<button type="button" class="grau fav"></button></div></div></div><nav class="ls-tage"></nav><div class="ls-liste"><div class="ls-warte"></div></div>';
    lvAnmalen(w, k); w.querySelector('h1').textContent = k.Name; ton(lvLogo(k, 200));
    var f = w.querySelector('.fav'), nav = w.querySelector('.ls-tage'), box = w.querySelector('.ls-liste');
    function herz() { f.innerHTML = icon(fav ? 'favorite' : 'favorite_border') + 'Favorit'; f.classList.toggle('an', fav); f.setAttribute('aria-pressed', fav ? 'true' : 'false'); }
    herz(); f.onclick = function () { A.updateFavoriteStatus(mein.u, i.Id, !fav).then(function () { fav = !fav; herz(); }, function () { hinweis('Das hat nicht geklappt'); }); };
    function tagVon(p) { var d = new Date(Math.max(p.s, Date.now())); d.setHours(0, 0, 0, 0); return +d; }
    var gezeigt = null;
    function kopf() {
      var n = Date.now(), p = liste.filter(function (x) { return x.s <= n && x.e > n; })[0], j = w.querySelector('.jetzt'), l = w.querySelector('.lauf');
      j.style.display = l.style.display = p ? '' : 'none'; if (!p) { w.querySelector('.ls-kopf p').textContent = ''; return; }
      j.innerHTML = '<i class="live">LIVE</i><b></b><span></span>'; j.querySelector('b').textContent = p.Name; j.querySelector('span').textContent = lvZeit(p.s) + ' – ' + lvZeit(p.e) + (p.unter ? ' · ' + p.unter : '');
      l.querySelector('i').style.width = Math.min(100, (n - p.s) / (p.e - p.s) * 100).toFixed(1) + '%'; l.querySelector('em').textContent = lvRest(p.e);
      if (gezeigt !== p.Id) { gezeigt = p.Id; lvText(p, function (t) { if (gezeigt === p.Id) { w.querySelector('.ls-kopf p').textContent = t; } }); }
    }
    function zeile(p) {
      var n = Date.now(), an = p.s <= n && p.e > n, x = el('<div class="ls-z' + (an ? ' an' : '') + '"><button type="button" class="hin"><time>' + lvZeit(p.s) + '</time><span class="tt"><b></b><span></span>' + (an ? '<span class="fort"><i style="width:' + Math.min(100, (n - p.s) / (p.e - p.s) * 100).toFixed(1) + '%"></i></span>' : '') + '</span></button></div>'), r;
      x.querySelector('b').textContent = p.Name; x.querySelector('.tt > span').textContent = [p.unter, dauer((p.e - p.s) * 1e4)].filter(Boolean).join(' · ');
      x.querySelector('.hin').onclick = function () { lvInfo(p); };
      if (lrDarf()) {
        r = el('<button type="button" class="rec' + (p.TimerId ? ' an' : '') + '" title="' + (p.TimerId ? 'Aufnahme abbrechen' : 'Aufnehmen') + '" aria-label="' + esc(p.Name + ': ' + (p.TimerId ? 'Aufnahme abbrechen' : 'Aufnehmen')) + '">' + icon('fiber_manual_record') + '</button>');
        r.onclick = function () { r.disabled = true; setTimeout(function () { r.disabled = false; }, 2000); lsAufnehmen(p, false, lade); }; x.appendChild(r);
      } else if (p.TimerId) { x.appendChild(el('<span class="rec an" title="Wird aufgenommen">' + icon('fiber_manual_record') + '</span>')); }
      return x;
    }
    function zeig() {
      var n = Date.now(), tage = [], nach = {};
      liste.filter(function (p) { return p.e > n; }).forEach(function (p) { var t = tagVon(p); if (!nach[t]) { nach[t] = []; tage.push(t); } nach[t].push(p); });
      if (!tage.length) { nav.innerHTML = ''; box.innerHTML = '<p class="lv-nix">Kein Programm bekannt</p>'; return; }
      if (!nach[tag]) { tag = tage[0]; }
      var x = nav.scrollLeft; nav.innerHTML = ''; box.innerHTML = '';
      tage.forEach(function (t) { var d = new Date(Number(t)), h = new Date(), o, b; h.setHours(0, 0, 0, 0); o = Math.round((d - h) / 864e5); b = el('<button type="button"' + (t == tag ? ' class="an" aria-pressed="true"' : '') + '>' + (o === 0 ? 'Heute' : o === 1 ? 'Morgen' : lrDatum(+d)) + '</button>'); b.onclick = function () { tag = t; zeig(); }; nav.appendChild(b); });
      nav.scrollLeft = x; nach[tag].forEach(function (p) { box.appendChild(zeile(p)); });
    }
    function lade() {
      var n = Date.now();
      A.getLiveTvPrograms({ userId: mein.u, channelIds: i.Id, MinEndDate: new Date(n).toISOString(), MaxStartDate: new Date(n + 6048e5).toISOString(), SortBy: 'StartDate', EnableTotalRecordCount: false, EnableUserData: false, ImageTypeLimit: 1 }).then(function (r) {
        if (ls !== mein) { return; } liste = (r.Items || []).filter(function (p) { return p.StartDate && p.EndDate; }).map(function (p) { return lsPrg(p, k); }); kopf(); zeig();
      }, function () { if (ls === mein) { box.innerHTML = '<p class="lv-nix">Live TV ist gerade nicht erreichbar.</p>'; } });
    }
    var erste = null;
    mein.tick = function () { var n = Date.now(), p = liste.filter(function (x) { return x.e > n; })[0]; if (!liste.length) { return; } kopf(); if (erste !== (p && p.Id)) { erste = p && p.Id; zeig(); } else { var f = box.querySelector('.ls-z.an .fort i'); if (f && p) { f.style.width = Math.min(100, (n - p.s) / (p.e - p.s) * 100).toFixed(1) + '%'; } } };
    lade();
  }

  function lsSendung(mein) {
    var A = api(), w = mein.w, p = mein.i;
    var k = { Id: p.ChannelId, Name: p.ChannelName || '', ServerId: p.ServerId, ImageTags: p.ChannelPrimaryImageTag ? { Primary: p.ChannelPrimaryImageTag } : {}, nr: parseInt(p.ChannelNumber, 10) || 9999, prg: [] };
    function bau() {
      var n, b, an, vorbei, x, kn;
      lsPrg(p, k); n = Date.now(); an = p.s <= n && p.e > n; vorbei = p.e <= n; b = p.bib ? quer(p.bib, 1920) : lvBild(p, 1280);
      w.innerHTML = '<div class="ls-kopf sendung' + (b ? ' mitbild' : '') + '"' + (b ? ' style="' + css(b) + '"' : '') + '>' + (b ? '' : '<div class="gross">' + lvSenderHtml(k, 700) + '</div>') + '<div class="in"><div class="oz">' + (an ? '<i class="live">LIVE</i>' : '') + (b ? lvSenderHtml(k, 240) : '<span></span>') + '</div><h1></h1><div class="jetzt"><span></span></div>' + (an ? '<div class="lauf"><span class="fort"><i></i></span><em></em></div>' : '') + '<p></p><div class="kn"></div><button type="button" class="ls-zum">Programm von diesem Sender ' + icon('chevron_right') + '</button></div></div>';
      lvAnmalen(w, k); w.querySelector('h1').textContent = p.Name; x = w.querySelector('.oz > span'); if (x) { x.textContent = k.Name; }
      w.querySelector('.jetzt span').textContent = [(lvTag(p.s) || 'Heute ') + lvZeit(p.s) + ' – ' + lvZeit(p.e), k.Name, dauer((p.e - p.s) * 1e4), p.unter].filter(Boolean).join(' · ');
      lvText(p, function (t) { var q = w.querySelector('.ls-kopf p'); if (q) { q.textContent = t; } });
      w.querySelector('.ls-zum').onclick = function () { location.hash = lrSeiteZu(k.Id); };
      kn = w.querySelector('.kn'); kn.insertAdjacentHTML('beforeend', lsSpiel(k, an ? 'Ansehen' : 'Sender jetzt ansehen'));
      function knopf(serie) {
        var da = serie ? p.SeriesTimerId : p.TimerId, t = da ? (serie ? 'Serienaufnahme abbrechen' : 'Aufnahme abbrechen') : serie ? 'Serie aufnehmen' : 'Aufnehmen', y = el('<button type="button" class="grau rec' + (da ? ' an' : '') + '">' + icon(serie ? 'fiber_smart_record' : 'fiber_manual_record') + t + '</button>');
        y.onclick = function () { y.disabled = true; setTimeout(function () { y.disabled = false; }, 2000); lsAufnehmen(p, serie, lade); }; kn.appendChild(y);
      }
      if (lrDarf() && !vorbei) { knopf(false); if (p.IsSeries && !p.IsMovie) { knopf(true); } } else if (p.TimerId) { kn.appendChild(el('<span class="ls-merk">' + icon('fiber_manual_record') + 'Wird aufgenommen</span>')); }
      if (an) { mein.tick(); } ton(b ? (p.bib ? quer(p.bib, 200) : lvBild(p, 200)) : lvLogo(k, 200));
    }
    function lade() { A.getItem(mein.u, p.Id).then(function (i) { if (ls !== mein) { return; } p = i; bau(); }, function () {}); }
    mein.tick = function () { var x = w.querySelector('.lauf'), n = Date.now(); if (!x) { return; } if (p.e <= n) { bau(); return; } x.querySelector('i').style.width = Math.min(100, (n - p.s) / (p.e - p.s) * 100).toFixed(1) + '%'; x.querySelector('em').textContent = lvRest(p.e); };
    bau();
  }
