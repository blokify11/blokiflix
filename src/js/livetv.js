  /* ═══ Live TV: Banner, Reihen aus dem Programm, Programmuebersicht (nicht im TV-Layout) ═══ */
  var lvW = null, lvD = null, lvLauf = null, lvPos = {}, lvZurueck = 0, lvNeu = 0, lvInfoAuf = null, lvUhr = 0, lvFarben = {}, lvKlassisch = false;
  var LV_FUELL = /teleshopping|sendeschluss|werbesendung|dauerwerbe|sendepause|programmende|nachtprogramm|camilla store|shop(ping)?\b|sexy|erotik|^bloomberg$|segnale orario|^programma non/i;
  var LV_TABS = [['', 'Für dich'], ['1', 'Programm'], ['2', 'Sender'], ['3', 'Aufnahmen'], ['4', 'Geplant'], ['5', 'Serienaufnahmen']];
  var LV_REIHEN = [
    ['Serien', function (p) { return p.min >= 15 && p.min <= 125 && !/doku|reality|show|magazin|report/i.test(p.info) && (p.bib && p.bib.Type === 'Series' || /(krimi|drama|comedy|animations?|ermittler|mystery|action|fantasy|arzt|[aä]rzte|anwalts|familien|jugend|abenteuer|fiction|thriller|fernseh|weihnachts)-?\s?serie\b|sitcom|telenovela|\bsoap\b|\bserie,/i.test(p.info)); }],
    ['Sport', function (p) { return p.IsSports || /^(sport1|eurosport)/i.test(p.k.Name) || /sport(schau|studio|clips)|fu(ß|ss)ball|bundesliga|\bdarts\b|\bbiathlon|wintersport|\bboxen\b|\bWWE\b/i.test(p.Name) || /(^|\n)sport, /i.test(p.info); }],
    ['Nachrichten', function (p) { return p.IsNews || /tagesschau|tagesthemen|heute.journal|^heute\b|nachrichten|\bnews\b|rtl aktuell|newstime|brennpunkt|\btg\d?\b/i.test(p.Name); }],
    ['Kinder', function (p) { return /kika|super rtl|^nick|toggo|disney/i.test(p.k.Name) && p.min < 130 && p.std >= 5 && p.std < 21 || p.IsKids && p.std >= 5 && p.std < 21; }],
    ['Dokumentationen', function (p) { return p.min >= 25 && /doku|terra x|reportage|naturfilm/i.test(p.Name + ' ' + p.info) && !/soap|reality/i.test(p.info); }]
  ];
  window.addEventListener('popstate', function () { lvInfoZu(); lvZurueck = Date.now() - lvNeu < 1200 ? 0 : Date.now(); }, true);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href*="#/livetv"]')) { lvNeu = Date.now(); lvZurueck = 0; } }, true);
  window.addEventListener('scroll', function () { if (lvW && lvW.offsetParent && /^#\/livetv/.test(location.hash) && lvW.bfH === location.hash) { lvPos[location.hash] = window.pageYOffset || 0; } }, { passive: true });

  function lvZeit(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function lvTag(t) { var a = new Date(), b = new Date(t), n; a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); n = Math.round((b - a) / 864e5); return n === 0 ? '' : n === 1 ? 'Morgen ' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][b.getDay()] + ' '; }
  function lvRest(e) { return 'noch ' + (dauer(Math.max(6e4, e - Date.now()) * 1e4) || '1 Min.'); }
  function lvNorm(s) { return String(s || '').toLowerCase().replace(/\s*\(\d+\)\s*$/, '').replace(/[^a-z0-9äöüßàèéìòù]+/g, ''); }
  function lvLogo(k, w) { return k.ImageTags && k.ImageTags.Primary ? bild(k.Id, 'Primary', k.ImageTags.Primary, w) : ''; }

  /* Sender + Programm der naechsten 30 Stunden, 10 Minuten im Speicher */
  function lvHole() {
    if (lvD && Date.now() - lvD.zeit < 6e5) { return Promise.resolve(lvD); }
    if (lvLauf) { return lvLauf; }
    var A = api(), u = A.getCurrentUserId(), n = Date.now(), bib = lvD ? Promise.resolve(null) : A.getItems(u, { IncludeItemTypes: 'Movie,Series', Recursive: true, CollapseBoxSetItems: false, ImageTypes: 'Backdrop', EnableImageTypes: 'Backdrop', ImageTypeLimit: 1, EnableUserData: false, EnableTotalRecordCount: false }).then(null, function () { return { Items: [] }; });
    /* haengt der TV-Server, nach 20 s Hinweis statt leerer Seite */
    lvLauf = Promise.race([new Promise(function (_, nein) { setTimeout(function () { nein(new Error('Live TV antwortet nicht')); }, 20000); }), Promise.all([A.getLiveTvChannels({ userId: u, EnableUserData: false }), A.getLiveTvPrograms({ userId: u, MinEndDate: new Date(n).toISOString(), MaxStartDate: new Date(n + (tv() ? 288e5 : 108e6)).toISOString(), EnableTotalRecordCount: false, EnableUserData: false, ImageTypeLimit: 1, SortBy: 'StartDate' }), bib])]).then(function (r) {
      /* Bild aus der eigenen Bibliothek nur bei passendem Jahr (Hercules 1997 ist nicht Hercules 2014) */
      var d = { zeit: Date.now(), kan: r[0].Items || [], nach: {}, alle: [], bib: lvD ? lvD.bib : {} };
      ((r[2] || {}).Items || []).forEach(function (b) { var s = lvNorm(b.Name); if (s.length > 3) { (d.bib[s] = d.bib[s] || []).push(b); } });
      d.kan.forEach(function (k) { k.nr = parseInt(k.ChannelNumber || k.Number, 10) || 9999; k.prg = []; d.nach[k.Id] = k; }); d.kan.sort(function (a, b) { return a.nr - b.nr; });
      (r[1].Items || []).forEach(function (p) {
        var k = d.nach[p.ChannelId]; if (!k || !p.StartDate || !p.EndDate) { return; }
        p.k = k; p.s = +new Date(p.StartDate); p.e = +new Date(p.EndDate); p.min = Math.round((p.e - p.s) / 6e4); p.std = new Date(p.s).getHours();
        p.info = String(p.EpisodeTitle || '').replace(/\s*\(WH vom[^)]*\)/g, '').replace(/\s*Altersfreigabe:.*$/m, '').trim(); p.leer = LV_FUELL.test(p.Name) || LV_FUELL.test(p.info);
        var j = (/\b(19[3-9]\d|20[0-3]\d)\b/.exec(p.info) || [])[1] || p.ProductionYear;
        p.bib = (d.bib[lvNorm(p.Name)] || []).filter(function (b) { return b.Type === 'Movie' ? p.min >= 70 && j && b.ProductionYear && Math.abs(j - b.ProductionYear) < 2 : p.min < 125 && (!j || !b.ProductionYear || j >= b.ProductionYear); })[0];
        var z = p.info.split('\n')[0].trim(); p.unter = z && lvNorm(z) !== lvNorm(p.Name) && z.length < 90 ? z : '';
        k.prg.push(p); d.alle.push(p);
      });
      d.kan.forEach(function (k) { k.prg.sort(function (a, b) { return a.s - b.s; }); }); lvD = d; lvLauf = null; return d;
    }, function (e) { lvLauf = null; throw e; });
    return lvLauf;
  }
  function lvJetzt(k) { var n = Date.now(); return k.prg.filter(function (p) { return p.s <= n && p.e > n; })[0]; }
  function lvBild(p, w) { return !p ? '' : p.ImageTags && p.ImageTags.Primary ? bild(p.Id, 'Primary', p.ImageTags.Primary, w) : p.bib ? quer(p.bib, w) : ''; }

  /* Farbe der Kachel aus dem Senderlogo; dunkle Logos werden weiss, sonst sieht man sie nicht */
  function lvFarbe(k, fn) {
    var f = lvFarben[k.Id]; if (f && f.ok) { fn(f); return; } if (f) { f.w.push(fn); return; }
    f = lvFarben[k.Id] = { w: [fn], h: k.nr * 47 % 360, s: 28 }; var u = lvLogo(k, 120), im = new Image();
    function ende() { f.ok = 1; f.w.forEach(function (x) { x(f); }); f.w = []; }
    if (!u) { ende(); return; }
    im.onerror = ende; im.onload = function () {
      try {
        var c = document.createElement('canvas'), x = c.getContext('2d'), n, d, hell = 0, voll = 0, r = 0, g = 0, b = 0, sw = 0; c.width = 40; c.height = 24; x.drawImage(im, 0, 0, 40, 24); d = x.getImageData(0, 0, 40, 24).data;
        for (n = 0; n < d.length; n += 4) { if (d[n + 3] < 100) { continue; } voll++; hell += .3 * d[n] + .59 * d[n + 1] + .11 * d[n + 2]; var hi = Math.max(d[n], d[n + 1], d[n + 2]), lo = Math.min(d[n], d[n + 1], d[n + 2]), w = hi ? (hi - lo) / hi * hi : 0; if (w > 40) { r += d[n] * w; g += d[n + 1] * w; b += d[n + 2] * w; sw += w; } }
        f.weiss = voll && voll < 820 && hell / voll < 78;
        if (sw > 400) { r /= sw; g /= sw; b /= sw; var ma = Math.max(r, g, b), mi = Math.min(r, g, b), q = ma - mi || 1; f.h = Math.round(60 * (ma === r ? (g - b) / q + (g < b ? 6 : 0) : ma === g ? (b - r) / q + 2 : (r - g) / q + 4)); f.s = Math.min(70, Math.round(q / ma * 75)); } else { f.s = 6; }
      } catch (e) {} ende();
    }; im.src = u;
  }
  function lvAnmalen(e, k) { lvFarbe(k, function (f) { e.style.setProperty('--lh', f.h); e.style.setProperty('--ls', f.s + '%'); e.classList.toggle('lweiss', !!f.weiss); }); }
  function lvSenderHtml(k, w) { var l = lvLogo(k, w); return l ? '<img class="sl" loading="lazy" alt="' + esc(k.Name) + '" src="' + esc(l) + '">' : '<b class="sl">' + esc(k.Name) + '</b>'; }
  function lvDaten(k) { return ' data-id="' + esc(k.Id) + '" data-serverid="' + esc(k.ServerId) + '" data-type="TvChannel" data-mediatype="Video" data-isfolder="false"'; }
  function lvDetail(p) { return '#/details?id=' + encodeURIComponent(p.Id) + '&serverId=' + encodeURIComponent(p.ServerId); }

  /* eine Kachel: laufende Sendung startet den Sender, spaetere oeffnet Jellyfins Sendungsseite (dort Aufnehmen) */
  function lvKachel(k, p, fest) {
    var n = Date.now(), an = !p || p.s <= n, b = lvBild(p, 480), t = p ? p.Name : k.Name;
    var x = el('<div class="lv-k' + (b ? ' mitbild' : '') + '"' + lvDaten(k) + '><button type="button" class="kb' + (an ? ' itemAction" data-action="resume"' : '"') + ' aria-label="' + esc(t + ', ' + k.Name) + '">' + (b ? '<img class="b" loading="lazy" alt="" src="' + esc(b) + '">' : '') + lvSenderHtml(k, 240) +
      (an ? '<i class="live">LIVE</i>' : '<i class="um">' + esc(lvTag(p.s) + lvZeit(p.s)) + '</i>') + (an && p ? '<span class="fort"><i></i></span>' : '') + '</button><div class="tx"><b>' + esc(t) + '</b><span></span></div></div>');
    x.lv = { k: k, p: p, fest: fest, an: an }; lvAnmalen(x, k); lvStand(x);
    var im = x.querySelector('img.b'); if (im) { im.onerror = function () { x.classList.remove('mitbild'); im.parentNode.removeChild(im); }; }
    if (!an) { x.querySelector('button').onclick = function (e) { e.preventDefault(); e.stopPropagation(); lvInfo(p); }; }
    return x;
  }
  /* Infofenster fuer spaetere Sendungen */
  function lvInfoZu() { var w = lvInfoAuf; if (!w) { return; } lvInfoAuf = null; document.removeEventListener('keydown', lvTaste, true); w.classList.remove('an'); setTimeout(function () { if (w.parentNode) { w.parentNode.removeChild(w); } }, 220); if (w.bfVor && w.bfVor.focus) { w.bfVor.focus({ preventScroll: true }); } }
  function lvTaste(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); lvInfoZu(); } }
  function lvInfo(p) {
    lvInfoZu(); var k = p.k, b = p.bib ? quer(p.bib, 1280) : lvBild(p, 1000), w = el('<div id="bf-lvi" role="dialog" aria-modal="true" aria-label="' + esc(p.Name) + '"><div class="feld"><div class="kopfb' + (b ? ' mitbild" style="' + css(b) : '') + '">' + (b ? '' : lvSenderHtml(k, 500)) + '<button type="button" class="zu" aria-label="Schließen">' + icon('close') + '</button></div><div class="txt"><h2>' + esc(p.Name) + '</h2><div class="m"><b>' + esc((lvTag(p.s) || 'Heute ') + lvZeit(p.s) + ' – ' + lvZeit(p.e)) + '</b><span>' + esc(k.Name) + '</span><span>' + esc(dauer((p.e - p.s) * 1e4)) + '</span></div>' + (p.unter ? '<div class="u">' + esc(p.unter) + '</div>' : '') + '<p></p><div is="emby-itemscontainer" class="itemsContainer kn"><span' + lvDaten(k) + '><button type="button" class="itemAction weiss" data-action="resume">' + icon('play_arrow') + 'Sender jetzt ansehen</button></span><a class="grau" href="' + esc(lvDetail(p)) + '">' + icon(lrDarf() ? 'fiber_manual_record' : 'info') + (lrDarf() ? 'Aufnehmen und Details' : 'Details') + '</a></div></div></div></div>');
    lvAnmalen(w, k); w.bfVor = document.activeElement; lvInfoAuf = w; document.body.appendChild(w); setTimeout(function () { w.classList.add('an'); w.querySelector('.zu').focus({ preventScroll: true }); }, 20); document.addEventListener('keydown', lvTaste, true);
    w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('.zu')) { lvInfoZu(); } else if (e.target.closest('a')) { e.preventDefault(); e.stopPropagation(); lvInfoZu(); location.hash = lvDetail(p); } else if (e.target.closest('.itemAction')) { setTimeout(lvInfoZu, 60); } });
    lvText(p, function (t) { w.querySelector('p').textContent = t; });
  }
  function lvText(p, fn) { api().getItem(api().getCurrentUserId(), p.Id).then(function (i) { fn(String(i.Overview || '').replace(/\s*(Darsteller|Regie|Buch\/Autor|HD-Produktion|Moderation)\s*:[\s\S]*$/, '').replace(/^\s*[^\n]{0,40}\d{4}\s*\n/, '').replace(/\s+/g, ' ').trim()); }, function () {}); }
  function lvStand(x) { /* Fortschritt und Restzeit ohne Neuaufbau */
    var l = x.lv, p = l.p, s = x.querySelector('.tx span'), f = x.querySelector('.fort i'), n = Date.now(), t = !p ? 'Kein Programm bekannt' : l.an ? l.k.Name + ' · ' + lvRest(p.e) : l.k.Name + (p.unter ? ' · ' + p.unter : '');
    if (s && s.textContent !== t) { s.textContent = t; } if (f && p) { f.style.width = Math.max(1, Math.min(100, (n - p.s) / (p.e - p.s) * 100)).toFixed(1) + '%'; }
  }
  function lvReihe(l) {
    var w = reihe([]), b = w.querySelector('.bf-band'); w.classList.add('lv-reihe'); l.forEach(function (x) { b.appendChild(x); }); return w;
  }
  function lvAbschnitt(z, titel, l) { if (l.length) { z.appendChild(abschnitt(titel, lvReihe(l), 'lv-ab')); } }
  function lvEinmal(l, n, je) { var da = {}, z = {}; return l.filter(function (p) { var s = lvNorm(p.Name), c = p.k.Id; if (da[s] || je && z[c] >= je) { return false; } da[s] = 1; z[c] = (z[c] || 0) + 1; return true; }).slice(0, n); }

  function lvBanner(d) {
    var n = Date.now(), l = d.kan.map(lvJetzt).filter(function (p) { return p && !p.leer && p.e - n > 48e4; }), g = function (p) { var film = p.min >= 70 && (p.IsMovie || p.bib && p.bib.Type === 'Movie'); return (p.bib ? 30 : 0) + (lvBild(p, 9) ? 12 : 0) + (film ? 16 : 0) + (p.k.nr < 13 ? 9 : 0) + (/film|kom[oö]die|drama/i.test(p.info) ? 8 : 0) - (p.IsNews ? 12 : 0) + (p.e - n) / (p.e - p.s) * 6; };
    l.sort(function (a, b) { return g(b) - g(a); }); var p = l[0]; if (!p) { return null; }
    var k = p.k, b = p.bib ? quer(p.bib, 1920) : lvBild(p, 1280);
    var h = el('<div is="emby-itemscontainer" class="itemsContainer bf-heldrahmen"><div class="bf-held lv-held' + (b ? ' mitbild' : '') + '"' + lvDaten(k) + (b ? ' style="' + css(b) + '"' : '') + '>' + (b ? '' : '<div class="gross">' + lvSenderHtml(k, 700) + '</div>') + '<div class="in"><div class="oz"><i class="live">LIVE</i>' + (b ? lvSenderHtml(k, 240) : '<span>' + esc(k.Name) + '</span>') + '</div><h1>' + esc(p.Name) + '</h1><div class="bf-meta">' + esc([lvZeit(p.s) + ' – ' + lvZeit(p.e), p.unter].filter(Boolean).join(' · ')) + '</div><div class="lauf"><span class="fort"><i></i></span><em></em></div><p></p><div class="kn"><button type="button" class="itemAction weiss" data-action="resume">' + icon('play_arrow') + 'Ansehen</button><a class="grau" href="#/livetv?collectionType=livetv&amp;tab=1">' + icon('view_list') + 'Programm</a></div></div></div></div>');
    var x = h.firstChild; x.lv = { p: p, k: k, banner: 1 }; lvAnmalen(x, k); lvBannerStand(x);
    lvText(p, function (t) { x.querySelector('p').textContent = t; });
    return { el: h, ton: b ? (p.bib ? quer(p.bib, 200) : lvBild(p, 200)) : lvLogo(k, 200) };
  }
  function lvBannerStand(x) { var p = x.lv.p, n = Date.now(); x.querySelector('.fort i').style.width = Math.min(100, (n - p.s) / (p.e - p.s) * 100).toFixed(1) + '%'; x.querySelector('em').textContent = lvRest(p.e); }

  function lvUebersicht(z, d) {
    var n = Date.now(), a = new Date(), b = lvBanner(d);
    function nutz(l) { return l.map(function (k) { return [k, lvJetzt(k)]; }).sort(function (x, y) { var p = x[1] && !x[1].leer ? 0 : 1, q = y[1] && !y[1].leer ? 0 : 1; return p - q || x[0].nr - y[0].nr; }).map(function (x) { return lvKachel(x[0], x[1], true); }); }
    z.innerHTML = ''; if (b) { z.appendChild(b.el); lvW.bfTon = b.ton; }
    lvAbschnitt(z, 'Jetzt live', nutz(d.kan));
    var deP = d.alle.filter(function (p) { return !p.leer && p.e > n + 3e5; }), film = function (p) { return p.min >= 70 && p.min < 260 && (p.IsMovie || p.bib && p.bib.Type === 'Movie') && !/doku|show|magazin|konzert/i.test(p.info); };
    a.setHours(20, 0, 0, 0); var ab = +a, bis = ab + 144e5;
    var abend = lvEinmal(deP.filter(function (p) { return film(p) && p.s >= ab && p.s < bis; }), 24); lvAbschnitt(z, 'Filme heute Abend', abend.map(function (p) { return lvKachel(p.k, p); }));
    LV_REIHEN.forEach(function (r) { var l = lvEinmal(deP.filter(function (p) { return p.s < n + 72e6 && r[1](p); }), 22, r[0] === 'Sport' ? 9 : 4); if (l.length > 2 || l.length && r[0] === 'Sport') { lvAbschnitt(z, r[0], l.map(function (p) { return lvKachel(p.k, p); })); } });
  }

  /* Programmuebersicht: PC als Zeitleiste, Handy als Liste Jetzt/Danach */
  function lvProgramm(z, d) {
    var ppm = 5, t0, t1, w, g, kopf, tage = [['Jetzt', 0], ['20:15', 1], ['Morgen früh', 2], ['Morgen 20:15', 3]]; z.innerHTML = '';
    if (mob()) {
      w = el('<div is="emby-itemscontainer" class="itemsContainer lv-liste"></div>');
      d.kan.forEach(function (k) { w.appendChild(lvZeile(k)); }); z.appendChild(w); return;
    }
    function ziel(n) { var a = new Date(); if (!n) { return Date.now() - 18e5; } if (n === 1) { a.setHours(20, 0, 0, 0); } else { a.setDate(a.getDate() + 1); a.setHours(n === 2 ? 6 : 20, 0, 0, 0); } return +a; }
    t0 = Math.floor((Date.now() - 6e5) / 18e5) * 18e5; t1 = d.zeit + 108e6;
    kopf = el('<div class="lv-sprung"></div>'); z.appendChild(kopf);
    w = el('<div class="lv-gitter"><div class="innen" style="width:' + (150 + (t1 - t0) / 6e4 * ppm) + 'px"><div class="achse"><i class="ecke"></i></div><div is="emby-itemscontainer" class="itemsContainer zeilen"></div><div class="jetzt"></div></div></div>'); g = w.querySelector('.zeilen');
    var ax = w.querySelector('.achse'), h = ''; for (var t = t0; t < t1; t += 18e5) { h += '<span style="left:' + (150 + (t - t0) / 6e4 * ppm) + 'px">' + esc((lvZeit(t) === '00:00' ? lvTag(t) : '') + lvZeit(t)) + '</span>'; } ax.insertAdjacentHTML('beforeend', h);
    d.kan.forEach(function (k) {
      var r = el('<div class="zeile"' + lvDaten(k) + '><button type="button" class="kanal itemAction" data-action="resume" title="' + esc(k.Name) + '"><small>' + (k.nr < 9999 ? k.nr : '') + '</small>' + lvSenderHtml(k, 120) + '</button></div>'), n = Date.now(); lvAnmalen(r, k);
      r.lvBau = function () {
        r.lvBau = null; var s = '';
        k.prg.forEach(function (p, i) { if (p.e <= t0 || p.s >= t1) { return; } var x = Math.max(p.s, t0), an = p.s <= n && p.e > n; s += '<button type="button" class="s' + (an ? ' an itemAction" data-action="resume"' : '"') + ' data-n="' + i + '" style="left:' + (150 + (x - t0) / 6e4 * ppm) + 'px;width:' + Math.max(6, (Math.min(p.e, t1) - x) / 6e4 * ppm - 4) + 'px" title="' + esc(p.Name + '\n' + lvZeit(p.s) + ' – ' + lvZeit(p.e) + (p.unter ? '\n' + p.unter : '')) + '"><b>' + esc(p.Name) + '</b><span>' + lvZeit(p.s) + ' – ' + lvZeit(p.e) + '</span></button>'; });
        r.insertAdjacentHTML('beforeend', s || '<em>Kein Programm bekannt</em>');
      };
      r.addEventListener('click', function (e) { var b = e.target.closest('.s'), p = b && k.prg[b.getAttribute('data-n')]; if (p && !b.classList.contains('an')) { e.preventDefault(); e.stopPropagation(); lvInfo(p); } }, true);
      g.appendChild(r);
    });
    z.appendChild(w);
    if (window.IntersectionObserver) { var o = new IntersectionObserver(function (l) { l.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); if (e.target.lvBau) { e.target.lvBau(); } } }); }, { root: w, rootMargin: '500px 99999px' }); [].forEach.call(g.children, function (r) { o.observe(r); }); } else { [].forEach.call(g.children, function (r) { r.lvBau(); }); }
    tage.forEach(function (x) { var y = ziel(x[1]); if (x[1] === 1 && y < Date.now() || y > t1 - 36e5) { return; } var b = el('<button type="button">' + x[0] + '</button>'); b.onclick = function () { w.scrollTo({ left: Math.max(0, (y - t0) / 6e4 * ppm), behavior: 'smooth' }); }; kopf.appendChild(b); });
    var kl = el('<button type="button" class="re">Klassische Ansicht</button>'); kl.onclick = function () { lvKlassisch = true; takt(); }; kopf.appendChild(kl);
    w.lvLinie = function () { w.querySelector('.jetzt').style.left = (150 + (Date.now() - t0) / 6e4 * ppm) + 'px'; }; w.lvLinie();
  }
  function lvZeile(k) {
    var p = lvJetzt(k), n = Date.now(), d = k.prg.filter(function (x) { return x.s >= (p ? p.e : n) - 6e4; })[0];
    var x = el('<div class="lv-z"' + lvDaten(k) + '><button type="button" class="itemAction" data-action="resume"><span class="lo">' + lvSenderHtml(k, 160) + '</span><span class="tt"><b>' + esc(p ? p.Name : k.Name) + '</b><span class="tx"><span></span></span>' + (p ? '<span class="fort"><i></i></span>' : '') + (d ? '<small>' + esc(lvTag(d.s) + lvZeit(d.s) + '  ' + d.Name) + '</small>' : '') + '</span>' + icon('play_arrow') + '</button></div>');
    x.lv = { k: k, p: p, an: true, zeile: 1 }; lvAnmalen(x, k); lvStand(x); return x;
  }

  /* alle 20 Sekunden: Balken nachziehen, beendete Sendungen einzeln austauschen (Reihen bleiben stehen) */
  function lvTick() {
    if (!lvW || Date.now() - lvUhr < 2e4) { return; } lvUhr = Date.now(); var n = Date.now();
    [].forEach.call(lvW.querySelectorAll('.lv-k, .lv-z, .lv-held'), function (x) {
      var l = x.lv; if (!l) { return; }
      if (l.lr) { if (l.p && l.p.e <= n || !l.p && lvJetzt(l.k)) { x.parentNode.replaceChild(lrKachel(l.k), x); } else { lvStand(x); } return; }
      if (l.banner) { if (l.p.e <= n) { var b = lvBanner(lvD), r = x.parentNode; if (b) { r.parentNode.replaceChild(b.el, r); lvW.bfTon = b.ton; ton(b.ton); } } else { lvBannerStand(x); } return; }
      if (l.zeile) { if (l.p && l.p.e <= n) { x.parentNode.replaceChild(lvZeile(l.k), x); } else { lvStand(x); } return; }
      if (l.p && l.p.e <= n || l.fest && !l.p && lvJetzt(l.k)) { if (l.fest) { x.parentNode.replaceChild(lvKachel(l.k, lvJetzt(l.k), true), x); } else { x.parentNode.removeChild(x); } } else if (l.p && !l.an && l.p.s <= n) { x.parentNode.replaceChild(lvKachel(l.k, l.p), x); } else { lvStand(x); }
    });
    var g = lvW.querySelector('.lv-gitter'); if (g && g.lvLinie) { g.lvLinie(); }
    if (lvD && n - lvD.zeit > 18e5) { lvHole().then(null, function () {}); }
  }
  function lvWeg() { if (H.classList.contains('bf-lv')) { H.classList.remove('bf-lv', 'bf-lv-eigen', 'bf-lv-prg', 'bf-lv-klass'); } }
  function livetv() {
    var h = adr(), A = api(); if (!/^#\/livetv/.test(h) || !A) { lvKlassisch = false; if (lvInfoAuf && !lsAktiv()) { lvInfoZu(); } lvWeg(); return; }
    var s = null; [].forEach.call(document.querySelectorAll('.page.libraryPage'), function (x) { if (x.offsetParent && !x.classList.contains('hide') && x.id === 'liveTvPage') { s = x; } }); if (!s) { return; }
    var tab = (/[?&]tab=(\d)/.exec(h) || [])[1] || ''; if (tab === '0') { tab = ''; } var eigen = !(tab === '1' && lvKlassisch);
    if (!lvW || lvW.bfUser !== A.getCurrentUserId()) {
      lvW = el('<div id="bf-live"><div class="lv-kopf"><h1>Live TV</h1><nav>' + LV_TABS.map(function (t) { return '<a data-t="' + t[0] + '" href="#/livetv?collectionType=livetv' + (t[0] ? '&amp;tab=' + t[0] : '') + '">' + t[1] + '</a>'; }).join('') + '</nav></div><div class="ueb"></div><div class="prg"></div><div class="rt"></div></div>'); lvW.bfUser = A.getCurrentUserId(); lvD = null;
      lvW.querySelector('nav').addEventListener('click', function (e) { if (e.target.closest('a')) { lvKlassisch = false; setTimeout(takt, 0); } });
    }
    H.classList.add('bf-lv'); H.classList.toggle('bf-lv-eigen', eigen); H.classList.toggle('bf-lv-prg', eigen && tab !== ''); H.classList.toggle('bf-lv-klass', !eigen && tab === '1');
    if (H.classList.contains('bf-m') && mKopf) { H.classList.add('bf-mkopf'); var t = mKopf.querySelector('h1'); if (t.textContent !== 'Live TV') { t.textContent = 'Live TV'; } }
    if (lvW.parentNode !== s) { s.appendChild(lvW); lvW.bfH = ''; }
    if (lvW.bfH !== h) {
      lvW.bfH = h; [].forEach.call(lvW.querySelectorAll('nav a'), function (a) { var an = a.getAttribute('data-t') === tab; a.classList.toggle('an', an); if (an && a.parentNode.scrollWidth > a.parentNode.clientWidth) { a.parentNode.scrollLeft = a.offsetLeft - 40; } });
      if (Date.now() - lvZurueck < 2500) { if (lvPos[h] > 60) { lvHin(h, lvPos[h]); } } else if (window.pageYOffset > 0) { window.scrollTo(0, 0); }
    }
    lvW.querySelector('.ueb').style.display = tab === '' ? '' : 'none'; lvW.querySelector('.prg').style.display = tab === '1' && eigen ? '' : 'none';
    lrZeige(lvW, tab); if (tab > '1') { lvTick(); return; }
    if (!eigen) { return; }
    var z = lvW.querySelector(tab === '1' ? '.prg' : '.ueb'), w = lvW;
    if (lvW.bfTon) { ton(lvW.bfTon); }
    if ((!z.bfZeit || Date.now() - z.bfZeit > 36e5) && !z.bfLaedt) {
      z.bfLaedt = true; if (!z.firstChild) { z.innerHTML = '<div class="lv-warte"><i></i><b></b><b></b><b></b><b></b></div>'; }
      lvHole().then(function (d) {
        z.bfLaedt = false; z.bfZeit = Date.now(); if (w !== lvW) { return; }
        if (!d.kan.length) { z.innerHTML = '<p class="lv-nix">Für dieses Profil ist Live TV nicht freigegeben.</p>'; return; }
        if (tab === '1') { lvProgramm(z, d); } else { lvUebersicht(z, d); if (lvW.bfTon) { ton(lvW.bfTon); } }
      }, function () { z.bfLaedt = false; z.bfZeit = Date.now() - 354e4; z.innerHTML = '<p class="lv-nix">Live TV ist gerade nicht erreichbar.</p>'; });
    }
    lvTick();
  }
  function lvHin(h, y) {
    var t = Date.now(); function stopp() { t = 0; } ['wheel', 'touchstart', 'keydown'].forEach(function (x) { window.addEventListener(x, stopp, { passive: true, once: true }); });
    (function ruck() { if (Date.now() - t > 2500 || location.hash !== h) { return; } if (document.documentElement.scrollHeight >= y + window.innerHeight * .7 && Math.abs(window.pageYOffset - y) > 4) { window.scrollTo(0, y); } setTimeout(ruck, 90); })();
  }
