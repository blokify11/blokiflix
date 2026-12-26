/*! Blokiflix – Netflix-inspired interface for Jellyfin Web. Copyright (C) 2026 blokify11, https://github.com/blokify11/blokiflix
   License: GPL-2.0-or-later. Please keep this notice. Built from src/ with build.py. */
(function () {
  'use strict';
  if (window.__blokiflix || !window.Promise || !document.documentElement.closest) { return; }
  window.__blokiflix = true;
  var H = document.documentElement, karte = null, timer = 0, aktuelleKarte = null, detailId = '', lauf = 0, seit = 0;
  /* Verlaesst man die Startseite sehr schnell, ruft Jellyfin pause()/resume() auf Reihen auf, die noch keine fertigen Bausteine sind -> roter Fehlerkasten. Leerer Ersatz, die echten Funktionen gehen vor. */
  (function (P) { if (!P.pause) { P.pause = function () {}; } if (!P.resume) { P.resume = function () { return Promise.resolve(); }; } })(window.HTMLDivElement ? HTMLDivElement.prototype : {});
  function tv() { return H.classList.contains('layout-tv'); }
  if (!('flex' in H.style) || !('isConnected' in H)) { return; } /* sehr alte Browser: Jellyfin bleibt, wie es ist */
  function api() { return window.ApiClient && window.ApiClient.getCurrentUserId && window.ApiClient.getCurrentUserId() ? window.ApiClient : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function icon(n) { return '<span class="material-icons ' + n + '" aria-hidden="true"></span>'; }
  function dauer(t) { var m = Math.round((t || 0) / 6e8); return !m ? '' : m >= 60 ? Math.floor(m / 60) + ' Std. ' + (m % 60) + ' Min.' : m + ' Min.'; }
  function bild(id, typ, tag, w) { return bfUrl(id, typ, tag, bfStufe(w)); }
  function quer(i, w) {
    var t = i.ImageTags || {};
    if (i.Type === 'Episode' && t.Primary) { return bild(i.Id, 'Primary', t.Primary, w); }
    if (i.BackdropImageTags && i.BackdropImageTags.length) { return bild(i.Id, 'Backdrop', i.BackdropImageTags[0], w); }
    if (t.Thumb) { return bild(i.Id, 'Thumb', t.Thumb, w); }
    if (i.ParentBackdropItemId && i.ParentBackdropImageTags && i.ParentBackdropImageTags.length) { return bild(i.ParentBackdropItemId, 'Backdrop', i.ParentBackdropImageTags[0], w); }
    return t.Primary ? bild(i.Id, 'Primary', t.Primary, w) : '';
  }
  function logo(i, w) {
    w = w || 500;
    if (i.ImageTags && i.ImageTags.Logo) { return bild(i.Id, 'Logo', i.ImageTags.Logo, w); }
    return i.ParentLogoItemId && i.ParentLogoImageTag ? bild(i.ParentLogoItemId, 'Logo', i.ParentLogoImageTag, w) : '';
  }
  function css(u) { return u ? "background-image:url('" + esc(u.replace(/'/g, '%27')) + "')" : ''; }
  function link(i) { return '#/details?id=' + encodeURIComponent(i.Id) + '&serverId=' + encodeURIComponent(i.ServerId || api().serverId()); }
  function meta(i) {
    var r = [], v = ((i.MediaStreams || []).filter(function (s) { return s.Type === 'Video'; })[0]) || {};
    if (i.OfficialRating) { r.push('<span class="fsk">' + esc(i.OfficialRating) + '</span>'); }
    if (i.Type === 'Series' && i.ChildCount) { r.push(i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln')); }
    if (i.Type !== 'Series' && i.RunTimeTicks) { r.push(dauer(i.RunTimeTicks)); }
    if (i.ProductionYear) { r.push(i.ProductionYear); }
    if (v.Width) { r.push('<span class="hd">' + (v.Width > 2600 ? '4K' : v.Width > 1200 ? 'HD' : 'SD') + '</span>'); }
    return '<div class="bf-meta">' + r.map(function (x) { return String(x).charAt(0) === '<' ? x : '<span>' + x + '</span>'; }).join('') + '</div>';
  }

  /* ── Menue ── */
  function menue() {
    H.classList.toggle('bf-scrolled', (window.pageYOffset || 0) > 10);
    var a = document.querySelector('.MuiAppBar-root .MuiToolbar-root > .MuiStack-root > a[href="#/"]');
    if (!a || !a.nextElementSibling) { return; }
    var h = a.parentNode.querySelector('.bf-home');
    if (!h) {
      h = document.createElement('a'); h.href = '#/home'; h.textContent = 'Startseite';
      h.className = a.nextElementSibling.className + ' bf-home'; a.parentNode.appendChild(h);
      var su = document.createElement('a'); su.href = '#/search'; su.className = a.nextElementSibling.className + ' bf-suche'; su.title = 'Suche'; su.innerHTML = icon('search'); a.parentNode.appendChild(su);
    }
    var hash = adr();
    Array.prototype.forEach.call(a.parentNode.children, function (l) {
      var z = l.getAttribute('href') || '', start = /^#?\/?(home(\.html)?)?(\?tab=0)?$/.test(hash.replace('#/', ''));
      var an = l === h ? start : l !== a && z.length > 2 && hash.split('&')[0] === z.split('&')[0];
      /* Aufnahmen: über Live TV */
      if (l !== a && l !== h && !l.classList.contains('bf-suche')) { l.classList.toggle('bf-weg', /Recordings|Aufnahmen|Registrazioni/.test(l.textContent.trim())); }
      if (l.classList.contains('bf-aktiv') !== an) { l.classList.toggle('bf-aktiv', an); }
    });
  }

  /* ── Vorschaukarte ── */
  function zu() {
    clearTimeout(timer); aktuelleKarte = null;
    if (karte) { var k = karte; karte = null; k.classList.remove('an'); setTimeout(function () { if (k.parentNode) { k.parentNode.removeChild(k); } }, 180); }
  }
  function kartenId(c) {
    var id = c.getAttribute('data-id'), a;
    if (!id) { a = c.querySelector('a[href*="details?id="]'); id = a && (/[?&]id=([0-9a-f]{32})/.exec(a.getAttribute('href')) || [])[1]; }
    return id;
  }
  function abspielen(c, i) {
    var b = c.querySelector('button[data-action="resume"],button[data-action="play"],.cardOverlayContainer > button');
    zu(); if (b && c.isConnected !== false) { b.click(); } else { feGeh(link(i)); }
  }
  function zeigen(c) {
    var A = api(), id = kartenId(c); if (!A || !id) { return; }
    A.getItem(A.getCurrentUserId(), id).then(function (i) {
      if (aktuelleKarte !== c || !document.body.contains(c) || ['Movie', 'Series', 'Episode'].indexOf(i.Type) < 0) { return; }
      var r = c.querySelector('.cardScalable, .bf-kb').getBoundingClientRect(), W = H.clientWidth;
      var w = Math.min(Math.max(r.width * 1.5, 340), 460), u = i.UserData || {}, l = logo(i), p = u.PlayedPercentage;
      var x = Math.max(W * .02, Math.min(r.left + r.width / 2 - w / 2, W * .98 - w));
      var k = document.createElement('div'); k.id = 'bf-karte'; k.style.width = w + 'px'; k.style.left = (x + window.pageXOffset) + 'px';
      k.innerHTML = '<a class="bild" href="' + esc(link(i)) + '" style="' + css(quer(i, 700)) + '">' + (l ? '<img alt="" src="' + esc(l) + '">' : '<b>' + esc(i.SeriesName || i.Name) + '</b>') + '</a>' +
        (p ? '<div class="fort"><i style="width:' + Math.min(100, p) + '%"></i></div>' : '') +
        '<div class="unten"><div class="kn"><button class="bf-rund play" title="Abspielen">' + icon('play_arrow') + '</button>' +
        '<button class="bf-rund liste" title="Meine Liste">' + icon(u.IsFavorite ? 'check' : 'add') + '</button>' + lbKnopf(i) +
        '<a class="bf-rund rechts" title="Weitere Infos" href="' + esc(link(i)) + '">' + icon('expand_more') + '</a></div>' +
        (i.Type === 'Episode' ? '<div style="margin-bottom:.5em;font-weight:600">S' + i.ParentIndexNumber + ':F' + i.IndexNumber + ' ' + esc(i.Name) + '</div>' : '') + meta(i) +
        '<div class="bf-genres">' + (i.Genres || []).slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</div></div>';
      if (karte) { karte.parentNode.removeChild(karte); }
      karte = k; k.bfItem = i; document.body.appendChild(k);
      var h = k.offsetHeight, y = Math.max(74, Math.min(r.top + r.height / 2 - h / 2, window.innerHeight - h - 10));
      k.style.top = (y + window.pageYOffset) + 'px';
      k.style.transformOrigin = (r.left + r.width / 2 - x) + 'px ' + (r.top + r.height / 2 - y) + 'px';
      k.offsetWidth; k.classList.add('an');
      k.querySelector('.play').onclick = function () { abspielen(c, i); };
      k.querySelector('.liste').onclick = function () {
        var b = this, neu = !u.IsFavorite;
        A.updateFavoriteStatus(A.getCurrentUserId(), i.Id, neu).then(function () { u.IsFavorite = neu; b.innerHTML = icon(neu ? 'check' : 'add'); });
      };
      k.addEventListener('mouseleave', function (e) { if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#bf-lbp'))) { zu(); } });
    }, function () {});
  }
  if (window.matchMedia && window.matchMedia('(hover: hover) and (min-width: 900px)').matches) {
    document.addEventListener('mouseover', function (e) {
      if (tv() || !e.target.closest || (karte && karte.contains(e.target)) || e.target.closest('#bf-lbp')) { return; }
      var c = e.target.closest('.libraryPage:not(#itemDetailPage) .card, .bf-gitter .bf-k');
      if (c === aktuelleKarte) { return; }
      zu(); if (!c || !c.querySelector('.cardScalable, .bf-kb')) { return; }
      aktuelleKarte = c; timer = setTimeout(function () { zeigen(c); }, 450);
    });
    window.addEventListener('wheel', zu, { passive: true });
    document.addEventListener('mousedown', function (e) { if (karte && !karte.contains(e.target) && !(e.target.closest && e.target.closest('#bf-lbp'))) { zu(); } });
  }

  /* ── Detailseite ── */
  function aufraeumen() {
    detailId = ''; lauf++; seit = 0;
    ['bf-bereit', 'bf-detail'].forEach(function (c) { H.classList.remove(c); });
    Array.prototype.forEach.call(document.querySelectorAll('#bf-d'), function (e) { if (!e.closest('.bf-fzu')) { e.parentNode.removeChild(e); } });
  }
  /* ═══ Detailseite: eigenes Fenster (#bf-d), Jellyfins Bereiche bleiben unsichtbar dahinter und liefern Menue/Gesehen ═══ */
  var SPR = { deu: 'Deutsch', ger: 'Deutsch', eng: 'Englisch', ita: 'Italienisch', tur: 'Türkisch', fra: 'Französisch', fre: 'Französisch', spa: 'Spanisch', jpn: 'Japanisch', por: 'Portugiesisch', rus: 'Russisch', pol: 'Polnisch', nld: 'Niederländisch', dut: 'Niederländisch', kor: 'Koreanisch', zho: 'Chinesisch', chi: 'Chinesisch', ara: 'Arabisch', dan: 'Dänisch', swe: 'Schwedisch', nob: 'Norwegisch', nor: 'Norwegisch', fin: 'Finnisch', ces: 'Tschechisch', cze: 'Tschechisch', hun: 'Ungarisch', ell: 'Griechisch', gre: 'Griechisch', ron: 'Rumänisch', rum: 'Rumänisch', ukr: 'Ukrainisch', heb: 'Hebräisch', hin: 'Hindi', tha: 'Thailändisch', vie: 'Vietnamesisch', ind: 'Indonesisch', hrv: 'Kroatisch', srp: 'Serbisch', bul: 'Bulgarisch', und: 'Unbekannt' };
  function sprache(s) { var l = s.Language || '', n; if (SPR[l]) { return SPR[l]; } try { n = l && new Intl.DisplayNames([spOrt()], { type: 'language' }).of(l); } catch (e) {} return n && n !== l ? n : s.Title || s.DisplayTitle || 'Spur ' + s.Index; }
  function spuren(i, t) { return (i && i.MediaStreams || []).filter(function (s) { return s.Type === t; }); }
  function eindeutig(l) { return l.filter(function (x, n) { return l.indexOf(x) === n; }); }
  function jahr(i) { return i.ProductionYear || ''; }
  function wortmarke() { return 'blokiflix-logo.png'; }
  function kurzDauer(t) { var m = Math.max(1, Math.round((t || 0) / 6e8)); return m >= 60 ? Math.floor(m / 60) + ' Std. ' + (m % 60) + ' Min.' : m + ' Min.'; }
  /* Jellyfin 12 nimmt in Adressen nur noch ApiKey an, nicht mehr api_key (sonst 401 -> Seite „Server verbinden“) */
  function ladeUrl(id) { var A = api(); return A.getUrl('Items/' + id + '/Download', { ApiKey: A.accessToken() }); }
  /* In der Android-App ohne Adresse: Cloudflare lässt Links beim Antippen vorladen (Speculation-Rules) und lehnt das selbst mit 503 ab; die App hält das für einen Verbindungsabbruch -> „Mit Server verbinden“ */
  function ladeAttr(id) { return apDa ? 'role="button" tabindex="0" data-bf-laden="' + esc(id) + '"' : 'download data-bf-laden="' + esc(id) + '" href="' + esc(ladeUrl(id)) + '"'; }
  function hinweis(t) { var a = document.getElementById('bf-hinweis'); if (a) { a.parentNode.removeChild(a); } a = el('<div id="bf-hinweis" role="status">' + esc(t) + '</div>'); document.body.appendChild(a); setTimeout(function () { if (a.parentNode) { a.parentNode.removeChild(a); } }, /Weiterschauen“ entfernt/.test(t) ? 6000 : 2600); }
  function abspielAttr(f) {
    var u = f.UserData || {};
    return 'data-action="' + (u.PlaybackPositionTicks ? 'resume' : 'play') + '" data-id="' + esc(f.Id) + '" data-serverid="' + esc(f.ServerId) + '" data-type="' + esc(f.Type) + '" data-mediatype="' + (f.IsFolder ? '' : 'Video') + '" data-isfolder="' + (f.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '');
  }
  function detailMeta(i, m) {
    var r = [], v = spuren(m, 'Video')[0], serie = i.Type === 'Series', c = i.CommunityRating;
    if (serie && c) { r.push('<em class="proz">' + Math.round(c * 10) + ' % Bewertung</em>'); }
    if (jahr(i)) { r.push('<span>' + jahr(i) + '</span>'); }
    if (i.OfficialRating) { r.push('<span class="fsk">' + esc(i.OfficialRating) + '</span>'); }
    if (serie && i.ChildCount) { r.push('<span>' + i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln') + '</span>'); }
    if (i.Type === 'BoxSet' && i.ChildCount) { r.push('<span>' + i.ChildCount + ' Titel</span>'); }
    if (!serie && i.RunTimeTicks) { r.push('<span>' + dauer(i.RunTimeTicks) + '</span>'); }
    if (v && v.Width) { r.push('<span class="hd">' + (v.Width > 2600 ? '4K' : v.Width > 1200 ? 'HD' : 'SD') + '</span>'); }
    if (v && v.VideoRangeType && v.VideoRangeType !== 'SDR' && v.VideoRangeType !== 'Unknown') { r.push('<span class="hd">HDR</span>'); }
    if (spuren(m, 'Subtitle').length) { r.push('<span class="ut" title="Untertitel">' + icon('subtitles') + '</span>'); }
    return '<div class="bf-meta">' + r.join('') + '</div>';
  }
  function leute(i, arten) { return eindeutig((i.People || []).filter(function (p) { return arten.indexOf(p.Type) >= 0; }).map(function (p) { return '<a href="' + esc(ppAdr(p.Id)) + '">' + esc(p.Name) + '</a>'; })); }
  function zeile(t, l) { return l.length ? '<div><span>' + t + ': </span>' + l.join(', ') + '</div>' : ''; }
  function yt(u) { return (/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/.exec(u || '') || [])[1]; }
  /* Trailer: die von Jellyfin, sonst aus der freiwilligen Datei blokiflix-trailer.json */
  var trListe = {};
  fetch('blokiflix-trailer.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { trListe = j || {}; }, function () { });
  function trVon(i) { var l = i.RemoteTrailers || [], id = (i.ProviderIds || {}).Tmdb; return l.length || !id ? l : trListe[(i.Type === 'Series' ? 'tv/' : 'movie/') + id] || []; }
  function ytRahmen(id) { return '<iframe referrerpolicy="strict-origin-when-cross-origin" title="Trailer" src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" allow="autoplay; fullscreen; encrypted-media" allowfullscreen></iframe>'; }
  function mag(b, i, A, uid) {
    var u = i.UserData || (i.UserData = {}), an = u.Likes !== true;
    return (an ? A.updateUserItemRating(uid, i.Id, true) : A.clearUserItemRating(uid, i.Id)).then(function () { u.Likes = an ? true : null; b.classList.toggle('an', an); hinweis(an ? 'Gefällt dir' : 'Bewertung entfernt'); });
  }
  function teilen(i) {
    var u = location.origin + location.pathname + link(i);
    if (navigator.share) { navigator.share({ title: i.Name, url: u }).then(null, function () {}); return; }
    var t = document.createElement('textarea'); t.value = u; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(t); hinweis('Link kopiert');
  }
  function urKnopf(s, k, b) { /* Jellyfins eigenen (unsichtbaren) Knopf an der Stelle von b druecken, damit das Menue dort aufgeht */
    var x = s.querySelector(k), g = s.querySelector('.mainDetailButtons'), r = b.getBoundingClientRect(); if (!x) { return; }
    if (g) { g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; } x.click();
  }
  function folgeHtml(f, laden) {
    var u = f.UserData || {}, p = u.Played ? 100 : u.PlayedPercentage;
    return '<div class="bf-folge"><div class="itemAction bf-fk" tabindex="0" role="button" ' + abspielAttr(f) + '><span class="nr">' + (f.IndexNumber == null ? '' : f.IndexNumber) + '</span>' +
      '<div class="b" style="' + css(quer(f, 400)) + '">' + icon('play_arrow') + (p ? '<i class="f"><u style="width:' + p + '%"></u></i>' : '') + '</div>' +
      '<div class="t"><b>' + (f.IndexNumber == null ? '' : '<span class="n2">' + f.IndexNumber + '. </span>') + esc(f.Name) + '</b><em>' + dauer(f.RunTimeTicks) + '</em></div><p>' + esc(f.Overview) + '</p></div>' +
      (laden ? '<a class="dl" title="Herunterladen" ' + ladeAttr(f.Id) + '>' + icon('file_download') + '</a>' : '') + '</div>';
  }
  function folgenListe(A, uid, i, d, st, wahl, laden, gilt) {
    if (!st.length) { return Promise.resolve(); }
    d.innerHTML = '<div class="kopf"><h2>Folgen</h2><span class="sw"><select aria-label="Staffel">' + st.map(function (s) { return '<option value="' + esc(s.Id) + '">' + esc(s.Name) + '</option>'; }).join('') + '</select>' + icon('expand_more') + '</span><button class="info" title="Über diese Staffel">i</button></div><p class="stinfo"></p><div is="emby-itemscontainer" class="bf-liste itemsContainer"></div>';
    var s = d.querySelector('select'), l = d.querySelector('.bf-liste'), si = d.querySelector('.stinfo'), echte = st.filter(function (x) { return x.IndexNumber > 0; });
    s.value = wahl && st.some(function (x) { return x.Id === wahl; }) ? wahl : (echte[0] || st[0]).Id;
    d.querySelector('.info').onclick = function () { si.classList.toggle('an'); };
    function lade() {
      var sid = s.value, x = st.filter(function (q) { return q.Id === sid; })[0] || {}; l.style.opacity = .4;
      si.textContent = [x.Name, jahr(x), x.ChildCount ? x.ChildCount + ' Folgen' : ''].filter(Boolean).join(' · ') + (x.Overview || i.Overview ? ' – ' + (x.Overview || i.Overview) : '');
      return A.getEpisodes(i.Id, { seasonId: sid, userId: uid, Fields: 'Overview' }).then(function (e) {
        if (!gilt() || s.value !== sid) { return; }
        l.innerHTML = (e.Items || []).map(function (f) { return folgeHtml(f, laden); }).join(''); l.style.opacity = 1;
      });
    }
    l.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList.contains('bf-fk')) { e.target.click(); } });
    s.onchange = lade; return lade();
  }
  function aehnlich(A, uid, i) {
    return A.getSimilarItems(i.Id, { userId: uid, limit: 12, fields: 'Overview,ChildCount' }).then(null, function () { return {}; }).then(function (r) {
      if ((r.Items || []).length > 2 || !(i.Genres || []).length) { return r.Items || []; }
      /* Jellyfin liefert hier oft nichts: dann nach gemeinsamen Genres sortieren */
      return hole({ IncludeItemTypes: i.Type, Genres: i.Genres.join('|'), Fields: 'Overview,Genres,ChildCount', SortBy: 'Random', Limit: 80 }).then(function (g) {
        var w = function (x) { var n = 0; (x.Genres || []).forEach(function (q) { if (i.Genres.indexOf(q) >= 0) { n++; } }); return n * 2 - (x.Genres || []).length; };
        return g.filter(function (x) { return x.Id !== i.Id; }).sort(function (p, q) { return w(q) - w(p); });
      });
    });
  }
  function raster(d, titel, l) {
    d.innerHTML = '<h2>' + titel + '</h2><div class="bf-raster"></div>'; var r = d.lastChild;
    l.filter(function (x) { return quer(x, 10); }).slice(0, titel === 'Ähnliche Titel' ? 12 : 60).forEach(function (x) {
      var p = (x.ImageTags || {}).Primary, k = el('<a class="bf-rk" href="' + esc(link(x)) + '"><div class="b" style="' + css(quer(x, 480)) + '"><span>' + esc(x.Type === 'Series' ? (x.ChildCount ? x.ChildCount + (x.ChildCount === 1 ? ' Staffel' : ' Staffeln') : '') : dauer(x.RunTimeTicks)) + '</span>' + (logo(x) ? '<img alt="" loading="lazy" src="' + esc(logo(x, 300)) + '">' : '') + '</div><div class="hp" style="' + css(p ? bild(x.Id, 'Primary', p, 300) : quer(x, 300)) + '"></div>' +
        '<div class="u"><div class="o"><div>' + (logo(x) ? '' : '<b>' + esc(x.Name) + '</b>') + detailMeta({ ProductionYear: x.ProductionYear, OfficialRating: x.OfficialRating }, null) + '</div><button class="bf-rund liste" title="Meine Liste">' + icon(x.UserData && x.UserData.IsFavorite ? 'check' : 'add') + '</button></div><p>' + esc(x.Overview) + '</p></div></a>');
      k.bfItem = x; k.setAttribute('aria-label', x.Name); r.appendChild(k);
    });
  }
  function detail() {
    if (fe) { return; } var m = /^#\/details\?(?:.*&)?id=([0-9a-f]{32})/.exec(location.hash), A = api();
    if (!m || tv() || !A) { if (detailId) { aufraeumen(); } return; }
    if (m[1] === detailId) { return; }
    aufraeumen(); detailId = m[1]; seit = Date.now(); var n = lauf, uid = A.getCurrentUserId();
    A.getItem(uid, detailId).then(function (i) {
      if (n !== lauf) { return; }
      if (['Movie', 'Series', 'Season', 'Episode', 'BoxSet'].indexOf(i.Type) < 0) { if (typeof lsSeite === 'function' && (i.Type === 'TvChannel' || i.Type === 'Program')) { lsSeite(i); } H.classList.add('bf-bereit'); if (i.Type === 'Person') { ppUmleiten(i.Id); } return; }
      var ur = i, folge = i.Type === 'Episode' ? i : null, st = i.Type === 'Season' ? i.Id : i.SeasonId, serie = i.SeriesId ? A.getItem(uid, i.SeriesId) : Promise.resolve(i);
      serie.then(null, function () { return ur; }).then(function (i) {
        if (n !== lauf) { return; }
        var ist = i.Type === 'Series', stv = ist ? A.getSeasons(i.Id, { userId: uid, Fields: 'Overview,ChildCount' }).then(function (r) { return r.Items || []; }, function () { return []; }) : Promise.resolve([]);
        var nx = folge ? Promise.resolve(folge) : ist ? naechsteFolge(A, uid, i, ur) : Promise.resolve(null);
        return Promise.all([stv, nx, A.getCurrentUser(), top10Lauf]).then(function (r) {
          (function warte() { /* Seite bleibt unsichtbar (CSS :not(.bf-bereit)), bis Jellyfin sie gefuellt hat */
            if (n !== lauf) { return; }
            var s = seite(), nc = s && s.querySelector('.nameContainer'), da = nc && nc.textContent.replace(/\s+/g, ' ').indexOf(String(ur.Name).replace(/\s+/g, ' ').trim()) >= 0;
            if (!da && Date.now() - seit < 2000) { setTimeout(warte, 25); return; }
            if (s) { aufbauen(A, uid, i, s, n, r[0], r[1], st, r[2] && r[2].Policy && r[2].Policy.EnableContentDownloading); }
            H.classList.add('bf-bereit');
          })();
        });
      }).then(null, function (e) { if (window.console) { console.warn('blokiflix detail', e); } H.classList.add('bf-bereit'); });
    }, function () { if (n === lauf) { H.classList.add('bf-bereit'); } });
  }
  function seite() {
    var s = null; Array.prototype.forEach.call(document.querySelectorAll('#itemDetailPage'), function (x) { if (!x.classList.contains('hide')) { s = x; } });
    return s;
  }
  function aufbauen(A, uid, i, s, n, st, folge, staffel, laden) {
    var serie = i.Type === 'Series', box = i.Type === 'BoxSet', ziel = folge || i, u = ziel.UserData || {}, l = logo(i), m = folge || i, wm = wortmarke(), tr = eindeutig((i.RemoteTrailers || []).map(function (t) { return yt(t.Url); }).filter(Boolean));
    var weiter = u.PlaybackPositionTicks > 0, t10 = ((top10 || {})[i.Type] || []).indexOf(i.Id) + 1, fn = folge ? 'S' + folge.ParentIndexNumber + ':F' + folge.IndexNumber + ' „' + folge.Name + '“' : '', bs = leute(i, ['Actor', 'GuestStar']), rg = leute(i, ['Director']), au = leute(i, ['Writer', 'Creator']);
    var ic = document.querySelector('link[rel*="icon"]'), text = (folge && (weiter || staffel) && folge.Overview) || i.Overview || '';
    var d = el('<div id="bf-d" class="' + (serie ? 'serie' : box ? 'sammlung' : 'film') + (l ? ' mitlogo' : '') + '"><div class="hero"><div class="bi" style="' + css(quer(i, 1600)) + '"></div>' + (l ? '<img class="bf-dlogo" alt="' + esc(i.Name) + '" src="' + esc(l) + '">' : '') +
      (tr.length ? '<button class="vor" title="Trailer ansehen">' + icon('play_arrow') + '</button><span class="vort">Vorschau</span>' : '') + '<button id="bf-zu" class="bf-rund" title="Schließen">' + icon('close') + '</button></div>' +
      '<div class="haupt"><div class="links"><div class="marke">' + (serie && ic ? '<img class="b" alt="" src="' + esc(ic.href) + '"><span>SERIE</span>' : wm ? '<img alt="" src="' + esc(wm) + '">' : '') + '</div><h1>' + esc(i.Name) + '</h1>' + detailMeta(i, m) +
      (t10 ? '<div class="beliebt"><span class="top">TOP<br>10</span>Platz ' + t10 + (serie ? ' bei Serien' : ' bei Filmen') + '</div>' : i.CommunityRating >= 8 ? '<div class="beliebt"><span class="top">' + icon('thumb_up_alt') + '</span>Sehr beliebt</div>' : '') +
      '<div is="emby-itemscontainer" class="itemsContainer knoepfe">' + (box ? '' : '<button class="itemAction weiss" ' + abspielAttr(ziel) + '>' + icon('play_arrow') + (weiter ? 'Fortsetzen' : 'Abspielen') + '</button>') +
      '<button class="bf-rund k-liste liste" title="Meine Liste">' + icon(i.UserData && i.UserData.IsFavorite ? 'check' : 'add') + '</button><button class="bf-rund k-mag' + (i.UserData && i.UserData.Likes ? ' an' : '') + '" title="Gefällt mir">' + icon('thumb_up_alt') + '</button></div>' +
      (laden && !box ? '<a class="laden" ' + ladeAttr(ziel.Id) + '>' + icon('file_download') + (folge && folge.IndexNumber != null ? 'S' + folge.ParentIndexNumber + ':F' + folge.IndexNumber + ' herunterladen' : 'Herunterladen') + '</a>' : '') +
      (fn && (weiter || staffel) ? '<h3>' + esc(fn) + '</h3>' : '') + (weiter ? '<div class="stand"><i><u style="width:' + Math.min(100, u.PlayedPercentage || 0) + '%"></u></i><span>Noch ' + kurzDauer(ziel.RunTimeTicks - u.PlaybackPositionTicks) + '</span></div>' : '') +
      '<p class="text">' + esc(text) + '</p></div><div class="rechts2">' + zeile('Besetzung', bs.slice(0, 3)).replace(/<\/div>$/, bs.length > 3 ? ', <button class="mehrl">mehr</button></div>' : '</div>') + (rg.length ? zeile('Regie', rg.slice(0, 2)) : zeile('Drehbuch', au.slice(0, 2))) +
      '<div class="nurpc">' + zeile('Genres', (i.Genres || []).map(esc)) + '</div></div><div class="aktionen"><button class="k-liste2">' + icon(i.UserData && i.UserData.IsFavorite ? 'check' : 'add') + 'Meine Liste</button><button class="k-mag' + (i.UserData && i.UserData.Likes ? ' an' : '') + '">' + icon('thumb_up_alt') + 'Bewerten</button><button class="k-teilen">' + icon('send') + 'Teilen</button></div></div>' +
      '<div class="reiter" role="tablist"></div><div class="fach f-folgen"></div><div class="fach f-aehnlich"></div><div class="fach f-mehr"></div></div>');
    d.bfItem = i; s.insertBefore(d, s.firstChild); H.classList.add('bf-detail');
    function q(k) { return d.querySelector(k); }
    q('#bf-zu').onclick = function () { if (typeof fensterZu === 'function' && fensterZu()) { return; } if (history.length > 1) { history.back(); } else { location.hash = '#/home'; } };
    if (tr.length) { q('.vor').onclick = function () { var h = q('.hero'); h.classList.add('spielt'); h.querySelector('.bi').innerHTML = ytRahmen(tr[0]); }; }
    var a10 = q('.marke'); if (t10 && a10) { d.classList.add('t10'); }
    Array.prototype.forEach.call(d.querySelectorAll('.k-mag'), function (b) { b.onclick = function () { mag(b, i, A, uid); }; });
    q('.text').onclick = function () { this.classList.toggle('auf'); };
    q('.k-teilen').onclick = function () { teilen(i); };
    q('.k-liste2').onclick = function () { var b = this, f = !(i.UserData && i.UserData.IsFavorite); A.updateFavoriteStatus(uid, i.Id, f).then(function () { (i.UserData = i.UserData || {}).IsFavorite = f; b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'check' : 'add'); hinweis(f ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt'); }); };
    /* Reiter (nur Handy sichtbar) */
    var rt = [[serie, 'f-folgen', 'Folgen'], [box, 'f-aehnlich', 'Titel'], [!box, 'f-aehnlich', 'Ähnliche Titel'], [true, 'f-mehr', tr.length ? 'Trailer & mehr' : 'Mehr']].filter(function (x) { return x[0]; });
    function reiterAn(k) { Array.prototype.forEach.call(d.querySelectorAll('.fach'), function (f) { f.classList.toggle('an', f.classList.contains(k)); }); Array.prototype.forEach.call(q('.reiter').children, function (b) { b.classList.toggle('an', b.bfK === k); }); }
    rt.forEach(function (x) { var b = el('<button role="tab">' + esc(x[2]) + '</button>'); b.bfK = x[1]; b.onclick = function () { reiterAn(x[1]); }; q('.reiter').appendChild(b); });
    reiterAn(rt[0][1]);
    var ml = q('.mehrl'); if (ml) { ml.onclick = function () { reiterAn('f-mehr'); q('.f-mehr .infos').scrollIntoView({ behavior: 'smooth', block: 'center' }); }; }
    /* Trailer und Infos */
    var ton = eindeutig(spuren(m, 'Audio').map(sprache)), ut = eindeutig(spuren(m, 'Subtitle').map(sprache)), v = spuren(m, 'Video')[0];
    q('.f-mehr').innerHTML = (tr.length ? '<h2>Trailer</h2><div class="trailer">' + tr.slice(0, 6).map(function (t) { return '<button data-yt="' + t + '" style="background-image:url(https://i.ytimg.com/vi/' + t + '/hqdefault.jpg)">' + icon('play_arrow') + '</button>'; }).join('') + '</div>' : '') +
      '<h2 class="ueber">Über <b>' + esc(i.Name) + '</b></h2><div class="infos">' + zeile('Regie', rg) + zeile('Besetzung', bs.slice(0, 20)) + zeile('Drehbuch', au.slice(0, 8)) + zeile('Genres', (i.Genres || []).map(esc)) + zeile('Studios', (i.Studios || []).map(function (x) { return esc(x.Name); })) + zeile('Altersfreigabe', i.OfficialRating ? [esc(i.OfficialRating)] : []) +
      zeile('Ton', ton.map(esc)) + zeile('Untertitel', ut.slice(0, 12).map(esc)) + zeile('Bild', v ? [esc(v.DisplayTitle || '')] : []) + '</div><div class="werk"><button class="w-ges">' + icon('check') + '<span>' + (i.UserData && i.UserData.Played ? 'Als nicht gesehen markieren' : 'Als gesehen markieren') + '</span></button><button class="w-mehr">' + icon('more_horiz') + 'Weitere Optionen</button></div>';
    q('.f-mehr').addEventListener('click', function (e) { var b = e.target.closest('[data-yt]'); if (b) { b.outerHTML = '<div class="yt">' + ytRahmen(b.getAttribute('data-yt')) + '</div>'; } });
    q('.w-ges').onclick = function () { var b = this, an = !(i.UserData && i.UserData.Played); (an ? A.markPlayed(uid, i.Id, new Date()) : A.markUnplayed(uid, i.Id)).then(function () { (i.UserData = i.UserData || {}).Played = an; b.lastChild.textContent = an ? 'Als nicht gesehen markieren' : 'Als gesehen markieren'; hinweis(an ? 'Als gesehen markiert' : 'Als nicht gesehen markiert'); }); };
    q('.w-mehr').onclick = function () { urKnopf(s, '.btnMoreCommands', this); };
    var gilt = function () { return n === lauf; };
    (serie ? folgenListe(A, uid, i, q('.f-folgen'), st, staffel || (folge && folge.SeasonId), laden, gilt) : Promise.resolve()).then(null, function () {}).then(function () {
      if (gilt()) { return box ? hole({ ParentId: i.Id, Recursive: false, Fields: 'Overview,ChildCount', SortBy: 'PremiereDate' }).then(function (l) { raster(q('.f-aehnlich'), 'Titel in dieser Sammlung', l); }) : aehnlich(A, uid, i).then(function (l) { if (gilt() && l.length) { raster(q('.f-aehnlich'), 'Ähnliche Titel', l); } }); }
    }).then(null, function () {});
  }

  /* ═══ Player-Steuerung (Jellyfins Knoepfe bleiben im Einsatz, werden umgeordnet und ergaenzt) ═══ */
  var osd = null, osdId = '', osdHolt = '', osdNein = '', osdItem = null, tonAn = null, utAn = null, dunkel = 1;
  function vid() { return document.querySelector('.videoPlayerContainer video, video.htmlvideoplayer'); }
  function playerWeg() { if (!osd && !osdId) { return; } osdId = osdHolt = osdNein = ''; osdItem = null; if (osd && osd.parentNode) { osd.parentNode.removeChild(osd); } osd = null; H.classList.remove('bf-osd', 'bf-gesperrt', 'bf-folge-da', 'bf-vorspann'); ['bf-dunkel', 'bf-sperre', 'bf-pf'].forEach(function (x) { var e = document.getElementById(x); if (e) { e.parentNode.removeChild(e); } }); dunkel = 1; }
  function beschr(b, t) { if (b && !b.querySelector('i.bl')) { b.appendChild(el('<i class="bl">' + t + '</i>')); } }
  function player() {
    var p = null; Array.prototype.forEach.call(document.querySelectorAll('#videoOsdPage'), function (x) { if (!x.classList.contains('hide')) { p = x; } });
    var b = p && p.querySelector('.videoOsdBottom .osdControls'), A = api(); if (!b || !A) { playerWeg(); return; }
    var r = b.querySelector('.btnUserRating'), id = r && r.getAttribute('data-id'); if (!id) { return; }
    if (id === osdId && (osd && b.contains(osd) || id === osdHolt || id === osdNein)) { return; } osdHolt = id; osdNein = '';
    var weg = id !== osdId && osd; if (weg) { osd.parentNode.removeChild(osd); osd = null; var pf = document.getElementById('bf-pf'); if (pf) { pf.parentNode.removeChild(pf); } }
    osdId = id; var uid = A.getCurrentUserId();
    A.getItem(uid, id).then(function (i) {
      if (osdHolt === id) { osdHolt = ''; } if (osdId !== id || !b.isConnected) { return; }
      if (['Movie', 'Episode', 'Video', 'Trailer'].indexOf(i.Type) < 0) { osdNein = id; H.classList.remove('bf-osd'); return; }
      if (osd && osd.parentNode) { osd.parentNode.removeChild(osd); }
      osdItem = i; tonAn = utAn = null; var ep = i.Type === 'Episode', vor = vsIst(i), t = ep ? 'S' + i.ParentIndexNumber + ':F' + i.IndexNumber + ' „' + i.Name + '“' : vor ? vsInfo && vsInfo.titel || '' : i.Name; H.classList.toggle('bf-vorspann', vor);
      osd = el('<div class="bf-o"><div class="dk"></div><div class="tt">' + (ep ? '<b>' + esc(i.SeriesName) + '</b><span>' + esc(t) + '</span>' : '<b>' + esc(t) + '</b>') + '</div>' +
        '<button type="button" class="ob paper-icon-button-light">' + icon('replay') + '<i class="bl">Von vorn</i></button><label class="hell"><input type="range" min="15" max="100" value="' + dunkel * 100 + '" aria-label="Helligkeit">' + icon('brightness_7') + '</label>' +
        '<div class="ub"><button type="button" class="sp">' + icon('lock_open') + '<i>Bildschirmsperre</i></button>' + (ep ? '<button type="button" class="fo">' + icon('filter_none') + '<i>Folgen</i></button>' : '') + '<button type="button" class="au">' + icon('subtitles') + '<i>Audio und Untertitel</i></button><button type="button" class="nf">' + icon('skip_next') + '<i>Nächste Folge</i></button></div><div class="pi"></div></div>');
      b.appendChild(osd); H.classList.add('bf-osd'); H.classList.toggle('bf-folge-da', ep);
      beschr(b.querySelector('.btnNextTrack'), 'Nächste Folge');
      osd.querySelector('.ob').onclick = function () { var v = vid(); if (v) { v.currentTime = 0; } };
      osd.querySelector('.sp').onclick = sperren;
      osd.querySelector('.nf').onclick = function () { b.querySelector('.btnNextTrack').click(); };
      if (ep) { osd.querySelector('.fo').onclick = folgenPanel; }
      osd.querySelector('.au').onclick = tonPanel;
      osd.querySelector('.hell input').oninput = function () { dunkel = this.value / 100; var e = document.getElementById('bf-dunkel'); if (!e) { e = el('<div id="bf-dunkel"></div>'); p.insertBefore(e, p.firstChild); } e.style.opacity = 1 - dunkel; };
      [['.btnRewind', 'replay_10', 'fast_rewind', -10], ['.btnFastForward', 'forward_10', 'fast_forward', 10]].forEach(function (x) {
        var k = b.querySelector(x[0]), ik = k && k.querySelector('.material-icons'); if (!k || k.bfZehn) { return; } k.bfZehn = true;
        if (ik) { ik.classList.remove(x[2]); ik.classList.add(x[1]); }
        k.addEventListener('click', function (e) { var v = vid(); if (!v || !H.classList.contains('bf-osd')) { return; } e.preventDefault(); e.stopImmediatePropagation(); v.currentTime = Math.max(0, v.currentTime + x[3]); }, true);
      });
      var end = b.querySelector('.osdDurationText'), rest = b.querySelector('.bf-rest'); if (end && !rest) {
        rest = el('<div class="osdTextContainer bf-rest"></div>'); end.parentNode.insertBefore(rest, end); var f = function () { rest.textContent = H.classList.contains('bf-vorspann') && vsInfo && vsInfo.lang ? vbRest((vid() || {}).currentTime) : end.textContent.replace(/^-/, ''); }; f(); new MutationObserver(f).observe(end, { childList: true, characterData: true, subtree: true });
      }
      pillen(); wahlLesen(0);
    }, function () { osdHolt = ''; });
  }
  function wahlLesen(v) { /* aktuelle Ton-/Untertitelspur aus der eigenen Sitzung lesen */
    var A = api(), id = osdId; if (!A || !id || v > 8) { return; }
    A.getSessions({ DeviceId: A.deviceId() }).then(function (l) {
      if (id !== osdId) { return; } var s = (l || []).filter(function (x) { return x.NowPlayingItem && x.NowPlayingItem.Id === id; })[0];
      if (!s || s.PlayState.AudioStreamIndex == null) { setTimeout(function () { wahlLesen(v + 1); }, 1500); return; }
      tonAn = s.PlayState.AudioStreamIndex; utAn = s.PlayState.SubtitleStreamIndex == null ? -1 : s.PlayState.SubtitleStreamIndex; pillen(); if (typeof ttWunschAn === 'function') { ttWunschAn(); }
    }, function () {});
  }
  function utName(s) { return sprache(s) + (s.IsForced ? ' (nur fremdsprachige Stellen)' : s.IsHearingImpaired || /sdh/i.test(s.Title || '') ? ' (Hörgeschädigte)' : ''); }
  function waehle(art, idx, danach) { /* Jellyfins Auswahlliste unsichtbar bedienen */
    var b = osd && osd.parentNode.querySelector(art === 'a' ? '.btnAudio' : '.btnSubtitles'), n = 0; if (!b) { return; }
    H.classList.add('bf-wahl'); b.click();
    (function such() {
      var x = document.querySelector('.actionSheet .actionSheetMenuItem[data-id="' + idx + '"]');
      if (x) { x.click(); if (art === 'a') { tonAn = idx; } else { utAn = idx; } } else if (n++ < 40) { setTimeout(such, 40); return; }
      setTimeout(function () { H.classList.remove('bf-wahl'); pillen(); if (danach) { danach(); } }, 350);
    })();
  }
  function pillen() {
    if (!osd || !osdItem) { return; } var z = osd.querySelector('.pi'), a = spuren(osdItem, 'Audio'), u = spuren(osdItem, 'Subtitle'); z.innerHTML = ''; if (!a.length) { slMal(); return; }
    var c = a.filter(function (s) { return s.Index === tonAn; })[0] || a.filter(function (s) { return s.IsDefault; })[0] || a[0], us = u.filter(function (s) { return s.Index === utAn; })[0];
    var voll = u.filter(function (s) { return !s.IsForced && s.Language === c.Language; }).sort(function (x, y) { return /sdh/i.test(x.Title) - /sdh/i.test(y.Title); })[0], erz = u.filter(function (s) { return s.IsForced && s.Language === c.Language; })[0], ohne = !us || us.IsForced;
    function p(t, an, f) { var b = el('<button type="button" class="pille' + (an ? ' an' : '') + '">' + (an ? icon('check') : '') + '<span>' + esc(t) + '</span></button>'); b.onclick = f; z.appendChild(b); }
    p(sprache(c), ohne, function () { if (!ohne) { waehle('u', erz ? erz.Index : -1); } });
    if (us && !us.IsForced) { p(sprache(c) + ' mit Untertiteln' + (us.Language !== c.Language ? ' (' + sprache(us) + ')' : ''), true, function () {}); }
    else if (voll) { p(sprache(c) + ' mit Untertiteln', false, function () { waehle('u', voll.Index); }); }
    if (a.length > 1 || u.length > (voll ? 1 : 0)) { p('Andere …', false, tv() ? function () { osd.parentNode.querySelector(a.length > 1 ? '.btnAudio' : '.btnSubtitles').click(); } : tonPanel); }
    if (H.classList.contains('bf-folge-da') && !tv()) { p('Folgen', false, folgenPanel); }
    var g = el('<button type="button" class="pille zahn" title="Qualität und Geschwindigkeit">' + icon('settings') + '</button>'); g.onclick = einstell; z.appendChild(g); slMal();
  }
  function einstell() { if (!tv() && typeof zaAuf === 'function' && zaAuf()) { return; } var n = osd.parentNode.querySelector('.btnVideoOsdSettings'), r = this && this.getBoundingClientRect ? this.getBoundingClientRect() : null; n.style.left = (r && r.width ? r.left : window.innerWidth / 2 - 20) + 'px'; n.style.top = (r && r.width ? r.top : window.innerHeight / 2) + 'px'; n.click(); }
  function panel(titel, k) {
    var a = document.getElementById('bf-pf'); if (a) { a.parentNode.removeChild(a); }
    var v = vid(), lief = v && !v.paused; a = el('<div id="bf-pf" class="' + k + '"><div class="ka"><div class="pk"><h2>' + titel + '</h2><button class="bf-rund zu" title="Schließen">' + icon('close') + '</button></div><div class="pi2"></div></div></div>'); document.body.appendChild(a);
    if (lief) { v.pause(); }
    function zumachen(w) { if (a.parentNode) { a.parentNode.removeChild(a); document.removeEventListener('keydown', esc2, true); if (w !== false && lief && v.isConnected) { var q = v.play(); if (q && q.then) { q.then(null, function () {}); } } } }
    function esc2(e) { if (e.key === 'Escape') { e.stopPropagation(); zumachen(); } }
    document.addEventListener('keydown', esc2, true); a.querySelector('.zu').onclick = zumachen; a.addEventListener('click', function (e) { if (e.target === a) { zumachen(); } });
    return { z: a.querySelector('.pi2'), zu: zumachen };
  }
  function tonPanel() {
    var x = panel('Audio und Untertitel', 'ton'), a = spuren(osdItem, 'Audio'), u = spuren(osdItem, 'Subtitle'), w = { a: tonAn, u: utAn };
    if (w.a == null) { w.a = (a.filter(function (s) { return s.IsDefault; })[0] || a[0] || {}).Index; } if (w.u == null) { w.u = -1; } var alt = { a: w.a, u: w.u };
    var doppelt = function (s) { return a.filter(function (q) { return sprache(q) === sprache(s); }).length > 1; };
    x.z.innerHTML = '<div class="sp2"><div><h3>Audio</h3>' + a.map(function (s) { return '<button data-a="' + s.Index + '">' + icon('check') + esc(sprache(s) + (doppelt(s) ? ' – ' + (s.Title && s.Title !== s.Language ? s.Title : [s.Codec ? s.Codec.toUpperCase() : '', s.ChannelLayout || ''].join(' ')) : '')) + '</button>'; }).join('') + '</div><div><h3>Untertitel</h3><button data-u="-1">' + icon('check') + 'Aus</button>' +
      u.slice().sort(function (p, q) { var r = function (s) { return /^(deu|ger)$/.test(s.Language) ? 0 : s.Language === 'eng' ? 1 : s.Language === 'ita' ? 2 : 3; }; return r(p) - r(q) || p.Index - q.Index; }).map(function (s) { return '<button data-u="' + s.Index + '">' + icon('check') + esc(utName(s)) + '</button>'; }).join('') + '</div></div><div class="fuss"><button class="qual">' + icon('settings') + 'Qualität, Geschwindigkeit …</button><button class="qual slq">' + icon('brightness_3') + 'Schlaf-Timer</button><button class="weiss ok">Übernehmen</button></div>';
    function mal() { Array.prototype.forEach.call(x.z.querySelectorAll('[data-a],[data-u]'), function (b) { b.classList.toggle('an', b.hasAttribute('data-a') ? +b.getAttribute('data-a') === w.a : +b.getAttribute('data-u') === w.u); }); } mal();
    x.z.onclick = function (e) { var b = e.target.closest('[data-a],[data-u]'); if (b) { if (b.hasAttribute('data-a')) { w.a = +b.getAttribute('data-a'); } else { w.u = +b.getAttribute('data-u'); } mal(); } };
    x.z.querySelector('.qual').onclick = function () { x.zu(); einstell(); }; x.z.querySelector('.slq').onclick = function () { x.zu(); slMenuAuf(); };
    x.z.querySelector('.ok').onclick = function () { x.zu(); var zwei = function () { if (w.u !== alt.u) { waehle('u', w.u); } }; if (w.a !== alt.a) { waehle('a', w.a, function () { setTimeout(zwei, 600); }); } else { zwei(); } };
  }
  function folgenPanel() {
    var i = osdItem, A = api(), uid = A.getCurrentUserId(), x = panel(esc(i.SeriesName), 'folgen'), id = osdId; x.z.innerHTML = '<div class="f-folgen"></div>';
    A.getSeasons(i.SeriesId, { userId: uid, Fields: 'Overview,ChildCount' }).then(function (r) { return folgenListe(A, uid, { Id: i.SeriesId, Overview: '' }, x.z.firstChild, r.Items || [], i.SeasonId, false, function () { return id === osdId; }); }).then(function () {
      var j = x.z.querySelector('.bf-fk[data-id="' + id + '"]'); if (j) { j.parentNode.classList.add('jetzt'); j.scrollIntoView({ block: 'center' }); }
    });
    x.z.addEventListener('click', function (e) { if (e.target.closest('.bf-fk')) { setTimeout(function () { x.zu(false); }, 50); } });
  }
  function sperren() {
    H.classList.add('bf-gesperrt'); var s = el('<div id="bf-sperre"><button type="button">' + icon('lock') + '<b>Bildschirm gesperrt</b><span>Zum Entsperren tippen</span></button></div>'), t = 0; document.body.appendChild(s);
    function zeig() { s.classList.add('an'); clearTimeout(t); t = setTimeout(function () { s.classList.remove('an'); }, 2500); } zeig();
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'mousemove'].forEach(function (e) { s.addEventListener(e, function (x) { x.stopPropagation(); if (e === 'click') { if (x.target.closest('button') && s.classList.contains('an')) { s.parentNode.removeChild(s); H.classList.remove('bf-gesperrt'); } else { zeig(); } } }); });
  }

  /* ═══ Oberflaeche: Hochkant-Reihen mit aufgehender Kachel, Farbverlauf, Top 10, Seiten Filme/Serien ═══ */
  var seitenAb = 0, FELDER = 'Genres,DateCreated,DateLastMediaAdded,ChildCount', top10 = null, tonQuelle = '', stoeber = null, HOVER = !!(window.matchMedia && window.matchMedia('(hover: hover) and (min-width: 900px)').matches);
  var top10Lauf = fetch('blokiflix-top10.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { top10 = j; }, function () { top10 = {}; });
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
  function hole(q) {
    var A = api(), o = { Recursive: true, Fields: FELDER, ImageTypeLimit: 1, EnableTotalRecordCount: false, CollapseBoxSetItems: false }, k;
    for (k in q) { o[k] = q[k]; }
    return A.getItems(A.getCurrentUserId(), o).then(function (r) { return r.Items || []; });
  }
  function nachIds(ids) {
    return hole({ Ids: ids.join(',') }).then(function (l) { return l.sort(function (a, b) { return ids.indexOf(a.Id) - ids.indexOf(b.Id); }); });
  }
  function neu(d, tage) { return d && Date.now() - new Date(d).getTime() < tage * 864e5; }
  function kachel(i, nr) {
    var ep = i.Type === 'Episode' || i.Type === 'Season', t = ep ? i.SeriesPrimaryImageTag : (i.ImageTags || {}).Primary, u = i.UserData || {}, p = u.PlayedPercentage;
    var bildUrl = t ? bfUrl(ep ? i.SeriesId : i.Id, 'Primary', t, bfPw()) : quer(i, 480), a = [], b;
    if (i.Type === 'Episode') { a = ['S' + i.ParentIndexNumber + ' F' + i.IndexNumber, i.Name]; } else {
      a = [i.ProductionYear, i.OfficialRating, i.Type === 'Series' ? (i.ChildCount ? i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln') : '') : dauer(i.RunTimeTicks)];
    }
    b = p && u.PlaybackPositionTicks && i.RunTimeTicks ? 'Noch ' + dauer(i.RunTimeTicks - u.PlaybackPositionTicks) : (i.Genres || []).slice(0, 3).join(' • ') || i.SeriesName || '';
    var schild = i.Type === 'Series' && neu(i.DateLastMediaAdded, 10) && !neu(i.DateCreated, 10) ? 'Neue Folgen' : i.Type !== 'Episode' && neu(i.DateCreated, 10) ? 'Neu' : '';
    var in10 = !nr && top10 && ((top10.Movie || []).indexOf(i.Id) >= 0 || (top10.Series || []).indexOf(i.Id) >= 0);
    var k = el('<div class="bf-k' + (nr ? ' t10' : '') + '" data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.Type === 'Series' ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '') + '>' +
      (nr ? '<b class="nr n' + nr + '" aria-hidden="true">' + nr + '</b>' : '') +
      '<a class="bf-kb" href="' + esc(link(i)) + '" aria-label="' + esc((i.SeriesName ? i.SeriesName + ': ' : '') + i.Name) + '">' + (bildUrl ? '<img class="p" loading="lazy" alt="" src="' + esc(bildUrl) + '">' : '<b class="ohne">' + esc(i.Name) + '</b>') +
      '<span class="q"></span>' + (in10 ? '<span class="top">TOP<br>10</span>' : '') + (schild ? '<span class="schild">' + schild + '</span>' : '') + (p ? '<span class="fort"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</a>' +
      '<span class="kn"><button class="bf-rund play itemAction" data-action="resume" title="Abspielen">' + icon('play_arrow') + '</button><button class="bf-rund liste" title="Meine Liste">' + icon(u.IsFavorite ? 'check' : 'add') + '</button>' + lbKnopf(i) + (p && u.PlaybackPositionTicks ? '<button class="bf-rund weg" title="Aus dieser Reihe entfernen">' + icon('close') + '</button>' : '') + '</span>' +
      '<span class="bf-kt"><span>' + esc(a.filter(Boolean).join(' • ')) + '</span><b>' + esc(b) + '</b></span></div>');
    k.bfItem = i; if (t) { bfWeich(k, i, t); }
    return k;
  }
  function auf(k) {
    var r = k.parentNode, i = k.bfItem; if (!r || k.classList.contains('t10')) { return; }
    Array.prototype.forEach.call(r.querySelectorAll('.bf-k.an'), function (x) { if (x !== k) { x.classList.remove('an'); } });
    if (!k.bfVoll) {
      k.bfVoll = true; var l = logo(i), q = k.querySelector('.q'); q.style.cssText = '';
      q.setAttribute('style', css(quer(i, 900))); q.innerHTML = l ? '<img alt="" src="' + esc(l) + '">' : '<b>' + esc(i.SeriesName || i.Name) + '</b>';
    }
    k.classList.add('an');
    setTimeout(function () {
      if (!k.classList.contains('an')) { return; }
      var a = k.getBoundingClientRect(), b = r.getBoundingClientRect(), g = parseFloat(getComputedStyle(r).paddingLeft) || 0;
      if (a.right > b.right - g) { r.scrollBy({ left: a.right - b.right + g, behavior: 'smooth' }); } else if (a.left < b.left + g) { r.scrollBy({ left: a.left - b.left - g, behavior: 'smooth' }); }
    }, 290);
  }
  function reihe(items, nummern, offen) {
    var w = el('<div class="bf-reihe' + (nummern ? ' zahlen' : '') + '"><button class="bf-pf l" aria-label="Zurück">' + icon('chevron_left') + '</button><div is="emby-itemscontainer" class="bf-band itemsContainer"></div><button class="bf-pf r" aria-label="Weiter">' + icon('chevron_right') + '</button></div>');
    var b = w.querySelector('.bf-band'), t = 0;
    items.forEach(function (i, n) { b.appendChild(kachel(i, nummern ? n + 1 : 0)); });
    function pf() { w.classList.toggle('anfang', b.scrollLeft < 8); w.classList.toggle('ende', b.scrollLeft + b.clientWidth > b.scrollWidth - 8); }
    b.addEventListener('scroll', pf, { passive: true }); setTimeout(pf, 400);
    w.querySelector('.l').onclick = function () { b.scrollBy({ left: -b.clientWidth * .85, behavior: 'smooth' }); };
    w.querySelector('.r').onclick = function () { b.scrollBy({ left: b.clientWidth * .85, behavior: 'smooth' }); };
    if (HOVER) {
      if (offen && b.firstChild) { auf(b.firstChild); }
      b.addEventListener('mouseover', function (e) { var k = e.target.closest('.bf-k'); if (!k || k === b.bfZiel) { return; } b.bfZiel = k; clearTimeout(t); t = setTimeout(function () { auf(k); }, 320); });
      b.addEventListener('mouseleave', function () {
        if (b.querySelector('.lb-halt')) { return; } b.bfZiel = null; clearTimeout(t); t = setTimeout(function () { var x = b.querySelector('.bf-k.an'); if (offen && b.firstChild) { if (x !== b.firstChild) { auf(b.firstChild); } } else if (x) { x.classList.remove('an'); } }, 250);
      });
    }
    return w;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.bf-k .liste, .bf-held .liste, .bf-rk .liste, .bf-sk .liste, #bf-d .knoepfe .liste'), k, i, A = api(); if (!b || !A) { return; }
    e.preventDefault(); e.stopPropagation(); k = b.closest('.bf-k, .bf-held, .bf-rk, .bf-sk, #bf-d'); i = k.bfItem; i.UserData = i.UserData || {};
    var f = !i.UserData.IsFavorite;
    A.updateFavoriteStatus(A.getCurrentUserId(), i.Id, f).then(function () { i.UserData.IsFavorite = f; b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'check' : 'add'); });
  }, true);

  /* „Weiterschauen“: Titel aus der Reihe nehmen (Fortschritt auf 0), mit Rückgängig */
  function fortSetzen(id, ticks) { var A = api(); return A.ajax({ type: 'POST', url: A.getUrl('UserItems/' + id + '/UserData', { userId: A.getCurrentUserId() }), data: JSON.stringify({ PlaybackPositionTicks: ticks }), contentType: 'application/json' }); }
  function fortWeg(i) {
    var alt = (i.UserData || {}).PlaybackPositionTicks || 0, zurueck = []; if (!alt) { return Promise.resolve(false); }
    return fortSetzen(i.Id, 0).then(function () {
      i.UserData.PlaybackPositionTicks = 0;
      Array.prototype.forEach.call(document.querySelectorAll('.bf-k[data-id="' + i.Id + '"]'), function (k) {
        var r = k.parentNode, f = k.querySelector('.fort'), alle = r && Array.prototype.every.call(r.querySelectorAll('.bf-k'), function (x) { return x.querySelector('.fort'); }); if (!f) { return; }
        if (!alle) { f.style.display = 'none'; zurueck.push(function () { f.style.display = ''; }); return; }
        var nach = k.nextSibling, ab = r.closest('.bf-ab, .verticalSection, section'), leer = r.querySelectorAll('.bf-k').length === 1; k.classList.add('geht');
        setTimeout(function () { if (k.classList.contains('geht') && k.parentNode) { k.parentNode.removeChild(k); if (leer && ab) { ab.style.display = 'none'; } } }, 260);
        zurueck.push(function () { k.classList.remove('geht'); if (!k.parentNode) { r.insertBefore(k, nach && nach.parentNode === r ? nach : null); } if (leer && ab) { ab.style.display = ''; } });
      });
      hinweis('Aus „Weiterschauen“ entfernt'); var h = document.getElementById('bf-hinweis'), z = el('<button type="button">Rückgängig</button>'); h.appendChild(z);
      z.onclick = function () { z.disabled = true; fortSetzen(i.Id, alt).then(function () { i.UserData.PlaybackPositionTicks = alt; zurueck.forEach(function (f) { f(); }); hinweis('Wieder in „Weiterschauen“'); }, function () { hinweis('Das hat nicht geklappt'); }); };
      return true;
    }, function () { hinweis('Das hat nicht geklappt'); return false; });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.bf-k .weg'), k = b && b.closest('.bf-k'); if (!k || !k.bfItem) { return; } e.preventDefault(); e.stopPropagation(); fortWeg(k.bfItem);
  }, true);

  /* Farbverlauf aus dem Bannerbild */
  function ton(url) {
    if (url === tonQuelle) { return; } tonQuelle = url;
    var im = new Image(); im.onload = function () {
      if (tonQuelle !== url) { return; }
      try {
        var c = document.createElement('canvas'), x = c.getContext('2d'), r = 0, g = 0, b = 0, s = 0, d, n; c.width = 24; c.height = 14; x.drawImage(im, 0, 0, 24, 14); d = x.getImageData(0, 0, 24, 14).data;
        for (n = 0; n < d.length; n += 4) { var hi = Math.max(d[n], d[n + 1], d[n + 2]), lo = Math.min(d[n], d[n + 1], d[n + 2]), w = (hi ? (hi - lo) / hi : 0) * hi + 4; r += d[n] * w; g += d[n + 1] * w; b += d[n + 2] * w; s += w; }
        r /= s; g /= s; b /= s; var m = 74 / Math.max(r, g, b, 1), mi = Math.min(r, g, b) * .55;
        var f = function (v) { return Math.round(Math.max(0, (v - mi)) * m * Math.max(r, g, b) / Math.max(1, Math.max(r, g, b) - mi)); };
        document.getElementById('bf-ton').style.backgroundColor = 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
      } catch (e) {}
    }; im.src = url;
  }

  /* Startseite: Jellyfins Reihen (bzw. die des Plugins „Home Screen Sections“) übernehmen und als eigene Reihen zeigen */
  function start() {
    var c = null; Array.prototype.forEach.call(document.querySelectorAll('.homeSectionsContainer'), function (x) { if (x.offsetParent) { c = x; } });
    if (!c) { return; }
    /* Abstand der Seite selbst messen: das Banner-Plugin misst nach der Rueckkehr von einem Titel an der unsichtbaren Titelseite -> Reihen rutschten ins Banner */
    var sp = c.closest('.page'), so = sp ? Math.round(sp.getBoundingClientRect().top + (window.pageYOffset || 0)) : 0;
    if (so > 30 && so < 200 && so !== seitenAb) { seitenAb = so; H.style.setProperty('--bf-seite', so + 'px'); }
    /* „Kürzlich hinzugefügt“ steckt bei Jellyfin je Bibliothek eine Ebene tiefer */
    Array.prototype.forEach.call(c.querySelectorAll('.verticalSection'), function (s) {
      if (s.parentNode !== c && s.parentNode.parentNode !== c)  { return; }
      if (s.querySelector('[data-monitor="videoplayback,markplayed"]') && !s.classList.contains('ContinueWatching')) { s.classList.add('ContinueWatching'); }
      if (!s.classList.contains('verticalSection') || s.classList.contains('bf-eigen') || s.id) { return; }
      var ids = Array.prototype.map.call(s.querySelectorAll('.emby-scroller .card[data-id]'), function (x) { return x.getAttribute('data-id'); }).filter(function (x, n, l) { return /^[0-9a-f]{32}$/.test(x) && l.indexOf(x) === n; }).slice(0, 24);
      var key = ids.join(); if (!ids.length) { if (s.querySelector('.card')) { s.classList.add('bf-nativ'); } return; }
      if (s.bfKey === key) { return; } s.bfKey = key;
      nachIds(ids).then(function (l) {
        if (s.bfKey !== key) { return; }
        l = l.filter(function (i) { return ['Movie', 'Series', 'Season', 'Episode', 'BoxSet', 'Video'].indexOf(i.Type) >= 0; });
        var alt = s.querySelector('.bf-reihe'); if (alt) { alt.parentNode.removeChild(alt); }
        if (!l.length) { s.classList.add('bf-nativ'); return; }
        s.appendChild(reihe(l, false, s.classList.contains('ContinueWatching'))); s.classList.add('bf-um');
      }, function () { s.classList.add('bf-nativ'); });
    });
    if (top10 && !c.querySelector('.bf-eigen') && c.querySelector('.bf-um')) { top10Reihen(['Movie', 'Series']).forEach(function (p) { p.then(function (x) { if (x) { if (x.classList.contains('ital')) { c.insertBefore(x, c.querySelector('.bf-um')); } else { c.appendChild(x); } } }); }); c.appendChild(el('<div class="bf-eigen verticalSection bf-merker"></div>')); }
  }
  function abschnitt(titel, r, k) { var s = el('<div class="verticalSection bf-eigen ' + (k || '') + '"><h2 class="sectionTitle">' + esc(titel) + '</h2></div>'); if (r) { s.appendChild(r); } return s; }
  function top10Reihen(typen) {
    return typen.map(function (t) {
      var ids = (top10 || {})[t] || []; if (ids.length < 5) { return Promise.resolve(null); }
      return nachIds(ids).then(function (l) { return l.length < 5 ? null : abschnitt(t === 'Movie' ? 'Top 10 Filme' : 'Top 10 Serien', reihe(l.slice(0, 10), true), 'top10 ' + t); }, function () { return null; });
    });
  }

  /* Seiten Filme und Serien: Banner + Reihen je Genre, Genre-Auswahl, "Alle A-Z" = Jellyfins eigenes Raster */
  var GENRES = [['Action', 'Action|Action & Adventure'], ['Komödien', 'Komödie|Comedy'], ['Abenteuer', 'Abenteuer|Adventure|Action & Adventure'], ['Animation', 'Animation|Anime'], ['Familie', 'Familie|Family|Kids|Children'], ['Krimi', 'Krimi|Crime'], ['Thriller', 'Thriller|Suspense'], ['Drama', 'Drama'], ['Science-Fiction', 'Science Fiction|Science-Fiction|Sci-Fi & Fantasy'], ['Fantasy', 'Fantasy|Sci-Fi & Fantasy'], ['Mystery', 'Mystery'], ['Liebesfilme', 'Liebesfilm|Romance|Romantik'], ['Horror', 'Horror'], ['Historie', 'Historie|History|Kriegsfilm|War|War & Politics'], ['Western', 'Western'], ['Musik', 'Musik|Music|Musical'], ['Dokumentationen', 'Dokumentarfilm|Documentary|Dokumentation']];
  function held(i) {
    var h = el('<div is="emby-itemscontainer" class="itemsContainer bf-heldrahmen"><div class="bf-held" data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '" style="' + css(quer(i, 1920)) + '"><div class="in">' +
      (logo(i) ? '<img class="lg" alt="' + esc(i.Name) + '" src="' + esc(logo(i)) + '">' : '<h1>' + esc(i.Name) + '</h1>') + meta(i) + '<p>' + esc(i.Overview) + '</p><div class="kn"><button class="itemAction weiss" data-action="resume">' + icon('play_arrow') + 'Abspielen</button><a class="grau" href="' + esc(link(i)) + '">' + icon('info_outline') + 'Weitere Infos</a><button class="bf-rund liste" title="Meine Liste">' + icon(i.UserData && i.UserData.IsFavorite ? 'check' : 'add') + '</button></div></div></div></div>');
    h.querySelector('.bf-held').bfItem = i; return h;
  }
  function stoebern() {
    var m = /^#\/(movies|tv)\?(.*)$/.exec(adr()), A = api(), pid = m && (/topParentId=([0-9a-f]+)/.exec(m[2]) || [])[1];
    if (!m || !A || !pid || /[?&]tab=[1-9]/.test(adr())) { if (stoeber) { stoeber = null; H.classList.remove('bf-st', 'bf-st-alle'); } return; }
    var s = null; Array.prototype.forEach.call(document.querySelectorAll('.page.libraryPage'), function (x) { if (x.offsetParent && !x.classList.contains('hide') && x.id !== 'itemDetailPage' && !x.classList.contains('rs-seite')) { s = x; } });
    if (!s) { return; }
    var film = m[1] === 'movies', typ = film ? 'Movie' : 'Series', w = s.querySelector('#bf-stoebern');
    if (w && w.bfPid !== pid) { w.parentNode.removeChild(w); w = null; }
    if (stoeber && stoeber === w) { return; }
    if (!w) {
      w = el('<div id="bf-stoebern"><div class="kopfz"><h1>' + (film ? 'Filme' : 'Serien') + '</h1><select aria-label="Genre"><option value="">Genres</option></select></div><div class="inhalt"></div></div>');
      w.bfPid = pid; s.appendChild(w);
      var sel = w.querySelector('select'), inh = w.querySelector('.inhalt');
      GENRES.forEach(function (g, n) { if (film || g[0] !== 'Liebesfilme') { sel.appendChild(new Option(g[0], n)); } else { sel.appendChild(new Option('Romantik', n)); } });
      sel.appendChild(new Option('Alle von A bis Z', 'alle'));
      sel.onchange = function () { window.scrollTo(0, 0); if (sel.value === '') { uebersicht(inh, pid, typ); } else if (sel.value === 'alle') { rsAlle(inh, pid, typ); } else { gitter(inh, pid, typ, GENRES[sel.value]); } };
      uebersicht(inh, pid, typ);
    }
    stoeber = w; H.classList.add('bf-st'); H.classList.toggle('bf-st-alle', !!w.bfAlle);
    if (w.bfTon) { ton(w.bfTon); }
  }
  function uebersicht(z, pid, typ) {
    var basis = { ParentId: pid, IncludeItemTypes: typ }, film = typ === 'Movie', lauf2 = z.bfLauf = (z.bfLauf || 0) + 1; z.innerHTML = '';
    function q(o) { var r = {}, k; for (k in basis) { r[k] = basis[k]; } for (k in o) { r[k] = o[k]; } return hole(r); }
    function platz(titel, hol, k) {
      var s = abschnitt(titel, null, 'leer ' + (k || '')); z.appendChild(s);
      function lade() { hol().then(function (l) { if (z.bfLauf !== lauf2) { return; } if (l.length < (k ? 1 : 4)) { s.parentNode.removeChild(s); return; } s.appendChild(reihe(l)); s.classList.remove('leer'); }, function () { if (s.parentNode) { s.parentNode.removeChild(s); } }); }
      if (window.IntersectionObserver && z.children.length > 5) { var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { o.disconnect(); lade(); } }, { rootMargin: '700px' }); o.observe(s); } else { lade(); }
    }
    q({ SortBy: 'Random', Limit: 25, ImageTypes: 'Backdrop', Fields: FELDER + ',Overview' }).then(function (l) {
      if (z.bfLauf !== lauf2) { return; }
      var i = l.filter(function (x) { return x.ImageTags && x.ImageTags.Logo && x.Overview && x.BackdropImageTags && x.BackdropImageTags.length; })[0] || l[0]; if (!i) { return; }
      z.insertBefore(typeof mheld === 'function' && mob() ? mheld(i) : held(i), z.firstChild); var u = quer(i, 200); z.parentNode.bfTon = u; if (stoeber === z.parentNode) { ton(u); }
    });
    if (film) { platz('Weiterschauen', function () { return q({ Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 20 }); }, 'kurz'); }
    top10Lauf.then(function () { return top10Reihen([typ])[0]; }).then(function (x) { if (x && z.bfLauf === lauf2) { var n = z.querySelector('.neuauf'); z.insertBefore(x, n); } });
    platz('Neu auf Blokiflix', function () { return q({ SortBy: film ? 'DateCreated' : 'DateLastContentAdded', SortOrder: 'Descending', Limit: 24 }); }, 'neuauf');
    platz('Meine Liste', function () { return q({ Filters: 'IsFavorite', SortBy: 'Random', Limit: 24 }); }, 'kurz');
    GENRES.forEach(function (g) { platz(film ? g[0] : g[0] === 'Liebesfilme' ? 'Romantik' : g[0], function () { return q({ Genres: g[1], SortBy: 'Random', Limit: 24 }); }); });
  }
  function gitter(z, pid, typ, g) {
    var lauf2 = z.bfLauf = (z.bfLauf || 0) + 1, ab = 0, fertig = false, laedt = false; z.innerHTML = '';
    var b = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'), e = el('<div style="height:2px"></div>'); z.appendChild(b); z.appendChild(e);
    function mehr() {
      if (fertig || laedt || z.bfLauf !== lauf2) { return; } laedt = true;
      hole({ ParentId: pid, IncludeItemTypes: typ, Genres: g[1], SortBy: 'DateCreated', SortOrder: 'Descending', StartIndex: ab, Limit: 60 }).then(function (l) {
        if (z.bfLauf !== lauf2) { return; } l.forEach(function (i) { b.appendChild(kachel(i)); }); ab += 60; fertig = l.length < 60; laedt = false; if (!window.IntersectionObserver) { mehr(); }
      });
    }
    if (window.IntersectionObserver) { new IntersectionObserver(function (x) { if (x[0].isIntersecting) { mehr(); } }, { rootMargin: '900px' }).observe(e); }
    mehr();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.MuiAppBar-root a[href^="#/movies?"], .MuiAppBar-root a[href^="#/tv?"]');
    if (a && stoeber && stoeber.querySelector('select').value && a.classList.contains('bf-aktiv')) { var s = stoeber.querySelector('select'); s.value = ''; s.onchange(); }
  });
  function seiten() {
    if (!document.getElementById('bf-ton')) { document.body.insertBefore(el('<div id="bf-ton"></div>'), document.body.firstChild); }
    var h = /^(#\/?(home(\.html)?)?(\?tab=0)?)?$/.test(adr()) || /^#\/home\?(?!.*tab=[1-9])/.test(adr());
    H.classList.toggle('bf-start', h); if (!api()) { return; }
    if (h) { start(); } stoebern();
  }

  /* ═══ Sprachen ═══
     Die Texte stehen auf Deutsch im Code. Für jede andere Sprache liegt ein Wörterbuch in src/sprachen/<Kürzel>.json (beim Bauen eingesetzt);
     ein Beobachter ersetzt die Texte beim Einfügen, vor dem Zeichnen. Maßgeblich ist die Sprache des Kontos (Jellyfin: <Benutzer-ID>-language
     im Browser), sonst die des Browsers. Gibt es dafür kein Wörterbuch, gilt Englisch. ═══ */
  var SP_ALLE = {"en":{"w":{"Startseite":"Home","Suche":"Search","Aufnahmen":"Recordings","Abspielen":"Play","Fortsetzen":"Resume","Meine Liste":"My List","Weitere Infos":"More info","SAMMLUNG":"COLLECTION","Unbekannt":"Unknown","Untertitel":"Subtitles","Gefällt dir":"You like this","Gefällt dir nicht":"You don't like this","Gefällt mir":"I like this","Gefällt mir nicht":"I don't like this","Bewertung entfernt":"Rating removed","Link kopiert":"Link copied","Herunterladen":"Download","Folgen":"Episodes","Staffel":"Season","Über diese Staffel":"About this season","Trailer ansehen":"Watch trailer","Vorschau":"Preview","Schließen":"Close","Sehr beliebt":"Very popular","Besetzung:":"Cast:","Regie:":"Director:","Genres:":"Genres:","Altersfreigabe:":"Age rating:","Untertitel:":"Subtitles:","Bild:":"Picture:","Besetzung":"Cast","Regie":"Director","Drehbuch":"Writer","Genres":"Genres","Genre":"Genre","Studios":"Studios","Altersfreigabe":"Age rating","Originaltitel":"Original title","Ton":"Audio","Bild":"Picture","mehr":"more","Mehr":"More","Bewerten":"Rate","Teilen":"Share","Titel":"Titles","Ähnliche Titel":"More like this","Trailer & mehr":"Trailers & more","Über":"About","Als nicht gesehen markieren":"Mark as unwatched","Als gesehen markieren":"Mark as watched","Als gesehen markiert":"Marked as watched","Als nicht gesehen markiert":"Marked as unwatched","Weitere Optionen":"More options","Weitere Details":"More details","Zu „Meine Liste“ hinzugefügt":"Added to My List","Aus „Meine Liste“ entfernt":"Removed from My List","Titel in dieser Sammlung":"Titles in this collection","Sammlung":"Collection","Von vorn":"Start over","Helligkeit":"Brightness","Bildschirmsperre":"Lock screen","Audio und Untertitel":"Audio & subtitles","Nächste Folge":"Next episode","Andere …":"Other …","Qualität und Geschwindigkeit":"Quality & speed","Qualität, Geschwindigkeit …":"Quality, speed …","Aus":"Off","Übernehmen":"Apply","Bildschirm gesperrt":"Screen locked","Zum Entsperren tippen":"Tap to unlock","Neue Folgen":"New episodes","Neu":"New","Aus dieser Reihe entfernen":"Remove from this row","Aus Reihe entfernen":"Remove from row","Zurück":"Back","Weiter":"Next","Aus „Weiterschauen“ entfernt":"Removed from Continue Watching","Rückgängig":"Undo","Wieder in „Weiterschauen“":"Back in Continue Watching","Das hat nicht geklappt":"That didn't work","Top 10 Filme":"Top 10 Movies","Top 10 Serien":"Top 10 Series","Filme":"Movies","Serien":"Series","Alle von A bis Z":"All from A to Z","Weiterschauen":"Continue Watching","Neu auf Blokiflix":"New on Blokiflix","Alle Folgen":"All episodes","Alle Folgen anzeigen":"Show all episodes","Mehr anzeigen":"Show more","Weniger anzeigen":"Show less","Die Folgen konnten nicht geladen werden.":"The episodes could not be loaded.","Neue Filme":"New movies","Kürzlich hinzugefügt":"Recently added","Studios & Sender":"Studios & networks","Abenteuer":"Adventure","Action":"Action","Adventure":"Adventure","Action & Adventure":"Action & Adventure","Animation":"Animation","Children":"Children","Kids":"Kids","Comedy":"Comedy","Komödie":"Comedy","Komödien":"Comedies","Krimi":"Crime","Documentary":"Documentary","Dokumentarfilm":"Documentary","Dokumentation":"Documentary","Dokumentationen":"Documentaries","Drama":"Drama","Familie":"Family","Family":"Family","Sci-Fi & Fantasy":"Sci-Fi & Fantasy","Historie":"History","History":"History","Kriegsfilm":"War","War":"War","War & Politics":"War & Politics","Liebesfilm":"Romance","Liebesfilme":"Romance","Romance":"Romance","Romantik":"Romance","Musik":"Music","Music":"Music","Mystery":"Mystery","Science Fiction":"Science Fiction","Science-Fiction":"Science Fiction","TV-Film":"TV Movie","News":"News","Deutsch":"German","Englisch":"English","Italienisch":"Italian","Türkisch":"Turkish","Französisch":"French","Spanisch":"Spanish","Japanisch":"Japanese","Portugiesisch":"Portuguese","Russisch":"Russian","Polnisch":"Polish","Niederländisch":"Dutch","Koreanisch":"Korean","Chinesisch":"Chinese","Arabisch":"Arabic","Dänisch":"Danish","Schwedisch":"Swedish","Norwegisch":"Norwegian","Finnisch":"Finnish","Tschechisch":"Czech","Ungarisch":"Hungarian","Griechisch":"Greek","Rumänisch":"Romanian","Ukrainisch":"Ukrainian","Hebräisch":"Hebrew","Thailändisch":"Thai","Vietnamesisch":"Vietnamese","Indonesisch":"Indonesian","Kroatisch":"Croatian","Serbisch":"Serbian","Bulgarisch":"Bulgarian","Neu und beliebt":"New & popular","Kategorien":"Categories","Kategorie":"Category","Mein Blokiflix":"My Blokiflix","Überrasch mich":"Surprise me","Neu im Kino und Stream":"New in cinemas and streaming","Gruppe erstellen":"Create group","Einstellungen":"Settings","Verwaltung":"Administration","Abmelden":"Sign out","Mehr Infos":"More info","Zwei-Faktor-Anmeldung":"Two-factor sign-in","Gerät mit Code anmelden":"Sign in a device with a code","Metadaten-Manager":"Metadata manager","Von Blokiflix abmelden":"Sign out of Blokiflix","Auf Gerät übertragen":"Play on a device","Serien, Filme, Personen …":"Series, movies, people …","Titel, Personen, Genres":"Titles, people, genres","Löschen":"Delete","Empfohlene Serien und Filme":"Recommended series and movies","Beliebt auf Blokiflix":"Popular on Blokiflix","Titel entdecken zu:":"Explore titles related to:","Filme und Serien":"Movies and series","Prüfe die Schreibweise":"Check the spelling","Suche nach einer Schauspielerin oder einem Schauspieler":"Search for an actor","Suche nach einem Genre, zum Beispiel Komödien oder Thriller":"Search for a genre, for example Comedies or Thriller","Sammlungen":"Collections","Personen":"People","Sender":"Channels","Läuft gerade":"On now","Im Fernsehen":"On TV","Die Suche antwortet gerade nicht. Versuche es gleich noch einmal.":"Search is not responding right now. Please try again in a moment.","Deine Sammlung":"Your collection","Filmreihen":"Movie series","Hier gibt es noch keine Sammlungen.":"There are no collections here yet.","Die Sammlungen konnten nicht geladen werden.":"The collections could not be loaded.","Hier erscheinen die Filme und Serien, die du anfragst.":"The movies and series you request appear here.","In dieser Sammlung ist gerade kein Titel verfügbar.":"No title in this collection is available right now.","Diese Sammlung ist nicht verfügbar.":"This collection is not available.","1 Film":"1 movie","1 Serie":"1 series","1 Film und 1 Serie":"1 movie and 1 series","Sortieren":"Sort","Erscheinungsjahr":"Release year","Nicht angefangen":"Not started","Angefangen":"Started","Staffeln und Folgen":"Seasons and episodes","Deine Liste ist noch leer":"Your list is still empty","Tippe bei einem Film oder einer Serie auf":"On a movie or series, tap",", dann findest du den Titel hier wieder.":", and you will find the title here.","Titel entdecken":"Find titles","Kein Titel in deiner Liste passt zu dieser Auswahl.":"No title in your list matches this selection.","Deine Liste konnte nicht geladen werden.":"Your list could not be loaded.","Extras":"Extras","Du siehst gerade":"You're watching","Pausiert":"Paused","Abspann ansehen":"Watch credits","Für dich":"For you","Programm":"Guide","Geplant":"Scheduled","Serienaufnahmen":"Series recordings","Nachrichten":"News","Kinder":"Kids","So":"Sun","Mo":"Mon","Di":"Tue","Mi":"Wed","Do":"Thu","Fr":"Fri","Sa":"Sat","Heute":"Today","Morgen":"Tomorrow","Jetzt":"Now","Morgen früh":"Tomorrow morning","Jetzt live":"Live now","Filme heute Abend":"Movies tonight","Klassische Ansicht":"Classic view","Kein Programm bekannt":"No programme information","Sender jetzt ansehen":"Watch channel now","Aufnehmen und Details":"Record and details","Ansehen":"Watch","Für dieses Profil ist Live TV nicht freigegeben.":"Live TV is not enabled for this profile.","Live TV ist gerade nicht erreichbar.":"Live TV can't be reached right now.","Live TV antwortet nicht":"Live TV is not responding","An":"On","Schneller":"Faster","Füllt den Bildschirm, Ränder werden abgeschnitten":"Fills the screen, edges are cut off","Füllt den Bildschirm, Bild wird verzerrt":"Fills the screen, picture is stretched","Download gestartet":"Download started","Downloads":"Downloads","App-Einstellungen":"App settings","Menü":"Menu","Profil wechseln":"Switch profile","Blokiflix beenden":"Exit Blokiflix","Benachrichtigungen":"Notifications","Du hast schon alles gesehen":"You have already seen everything","Gerade nicht möglich":"Not possible right now","Leerzeichen":"Space","Alles":"All","Meine Liste: Filme":"My List: Movies","Meine Liste: Serien":"My List: Series","Noch nichts auf deiner Liste. Öffne einen Titel und wähle „Meine Liste“.":"Nothing on your list yet. Open a title and choose “My List”.","Neu hinzugefügt":"Newly added","Alle Filme":"All movies","Alle Filme von A bis Z":"All movies from A to Z","Alle Serien":"All series","Alle Serien von A bis Z":"All series from A to Z","Hier gibt es für dich keine Sammlungen.":"There are no collections here for you.","Filme, Serien, Personen":"Movies, series, people","Hier ist noch nichts.":"Nothing here yet.","Gerade gibt es keine Top 10.":"There is no Top 10 right now.","Das konnte gerade nicht geladen werden.":"This could not be loaded right now.","Beliebte Suchen":"Popular searches","Die Suche antwortet gerade nicht.":"Search is not responding right now.","Hier gibt es gerade nichts zu sehen. Versuch es gleich noch einmal.":"There is nothing to see here right now. Please try again in a moment.","Aus „Meine Liste“ entfernen":"Remove from My List","Zu „Meine Liste“ hinzufügen":"Add to My List","Dieser Titel lässt sich gerade nicht öffnen.":"This title can't be opened right now.","Von Anfang an ansehen":"Watch from the beginning","Besetzung und weitere Infos":"Cast and more info","Als ungesehen markieren":"Mark as unwatched","Als ungesehen markiert":"Marked as unwatched","Dazu gibt es gerade nichts Ähnliches.":"There is nothing similar right now.","Zurück: Trailer beenden":"Back: stop trailer","Bewertung":"Rating","Erschienen":"Released","Keine Auswahl":"No selection","In dieser Sammlung ist für dich noch nichts.":"There is nothing for you in this collection yet.","Noch nicht verfügbar":"Not available yet","Hier ist noch keine Folge.":"There are no episodes here yet.","Die Folgen konnten gerade nicht geladen werden.":"The episodes could not be loaded right now.","Einen Moment …":"One moment …","Erneut versuchen":"Try again","Wird geladen":"Loading","Noch nichts ausgewählt":"Nothing selected yet","Wird geladen …":"Loading …","Gestern":"Yesterday","Vor 1 Woche":"1 week ago","Vor 1 Jahr":"1 year ago","Noch nicht da":"Not here yet","Übertragen":"Play on","Andere Folge wählen":"Choose another episode","Wo soll es laufen?":"Where should it play?","Gerät wählen, danach suchst du dir hier aus, was dort laufen soll.":"Choose a device, then pick what to play on it here.","Noch kein Gerät gefunden":"No device found yet","Öffne Blokiflix am Fernseher und warte, bis die Startseite da ist. Er erscheint hier dann von selbst.":"Open Blokiflix on your TV and wait until the home page is there. It will then appear here by itself.","Der Fernseher muss mit deinem Konto angemeldet sein.":"The TV must be signed in with your account.","Suche nach Geräten":"Looking for devices","Chromecast suchen":"Find Chromecast","Bereit":"Ready","Was soll laufen?":"What should play?","Film oder Serie suchen":"Search movies or series","Startet auf dem Gerät …":"Starting on the device …","Noch einmal versuchen":"Try again","Bereit. Such dir unten etwas aus, es startet dann direkt dort.":"Ready. Pick something below and it starts right there.","Das Gerät ist gerade nicht verbunden. Öffne Blokiflix dort wieder.":"The device is not connected right now. Open Blokiflix there again.","Das Konto auf diesem Gerät darf den Titel nicht abspielen.":"The account on this device is not allowed to play this title.","Das Gerät hat den Befehl nicht angenommen. Ist Blokiflix dort noch offen?":"The device did not accept the command. Is Blokiflix still open there?","Das Gerät hat nicht reagiert. Öffne Blokiflix dort neu und versuch es noch einmal.":"The device did not respond. Open Blokiflix there again and try once more.","Das Gerät ist nicht mehr verbunden. Öffne Blokiflix dort und versuch es noch einmal.":"The device is no longer connected. Open Blokiflix there and try again.","Das Gerät hat nicht reagiert":"The device did not respond","10 Sekunden zurück":"Back 10 seconds","10 Sekunden vor":"Forward 10 seconds","Beenden":"Stop","Leiser":"Volume down","Lauter":"Volume up","Pause":"Pause","Als Nächstes":"Up next","Lädt":"Loading","Fernbedienung öffnen":"Open remote control","Stelle":"Position","Dazu gibt es hier nichts.":"Nothing here for that.","Die Suche hat nicht geklappt.":"The search didn't work.","In dieser Staffel ist noch keine Folge da.":"There are no episodes in this season yet.","Die Folge konnte nicht geladen werden":"The episode could not be loaded","Etwas anderes abspielen":"Play something else","Zusammen schauen":"Watch together","Deine Gruppe":"Your group","Anderen Titel aussuchen":"Choose another title","Titel aussuchen":"Choose a title","Offene Gruppen":"Open groups","Neue Gruppe starten":"Start a new group","Für deine Gruppe":"For your group","Du kannst bei offenen Gruppen mitschauen.":"You can join open groups.","Gemeinsam ansehen":"Watch together","Oder etwas anderes aussuchen:":"Or choose something else:","Gerade schaut niemand gemeinsam.":"Nobody is watching together right now.","Gerade schaut niemand gemeinsam. Starte unten eine Gruppe, die anderen können dann dazukommen.":"Nobody is watching together right now. Start a group below and the others can join.","Mitschauen":"Join","Wartet, bis alle geladen haben":"Waits until everyone has loaded","Dabei":"Watching","Zum Video":"Go to video","Gruppe verlassen":"Leave group","Die anderen finden deine Gruppe unter „Zusammen schauen“.":"The others find your group under “Watch together”.","Nur du bist dabei":"Only you are here","Deine Gruppe öffnen":"Open your group","Ausblenden":"Hide","Du darfst nur bei anderen mitschauen":"You can only join others","Wird für alle gestartet …":"Starting for everyone …","Gruppe wird gestartet …":"Starting the group …","Das hat nicht geklappt. Versuch es noch einmal.":"That didn't work. Please try again.","Beitreten hat nicht geklappt. Vielleicht gibt es die Gruppe nicht mehr.":"Joining didn't work. The group may no longer exist.","Du hast die Gruppe verlassen":"You left the group","Verlassen hat nicht geklappt":"Leaving didn't work","Wiedereinsteigen hat nicht geklappt":"Rejoining didn't work","Warte, bis alle geladen haben …":"Waiting until everyone has loaded …","Stattdessen zusammen schauen":"Watch together instead","Du":"You","Ausgewählte Titel":"Selected titles","Voriger Titel":"Previous title","Nächster Titel":"Next title","Nichts für mich":"Not for me","Liebe ich":"Love this","Du liebst diesen Titel":"You love this title","Nichts für dich":"Not for you","Nach deinem Geschmack":"Based on your taste","Mehr über diese Person":"More about this person","Hinter der Kamera":"Behind the camera","Diese Seite konnte nicht geladen werden.":"This page could not be loaded.","Zur Startseite":"Go to home page","Mit":"With","und":"and","Häufig":"Common","Alle Sprachen":"All languages","Suchen":"Search","Nichts gefunden":"Nothing found","Auswahl":"Selection","Januar":"January","Februar":"February","März":"March","April":"April","Mai":"May","Juni":"June","Juli":"July","August":"August","September":"September","Oktober":"October","November":"November","Dezember":"December","Sender runter":"Channel down","Sender hoch":"Channel up","Zurück zu":"Back to","Ton aus":"Sound off","Ton an":"Sound on","Bild im Bild":"Picture in picture","Vollbild":"Full screen","Lautstärke":"Volume","Danach:":"Next:","Der Sender sendet vielleicht gerade nicht. Schalte einfach weiter.":"The channel may not be broadcasting right now. Just switch to another one.","Diesen Sender gibt es nicht":"This channel does not exist","Der Sender ließ sich nicht starten":"The channel could not be started","Die Senderliste ist gerade nicht da":"The channel list is not available right now","Zuletzt gesehen":"Last watched","Live TV antwortet gerade nicht. Versuch es gleich noch einmal.":"Live TV is not responding right now. Please try again in a moment.","Zu diesem Sender gibt es keine Programmangaben.":"There is no programme information for this channel.","Behalten":"Keep","Zum Programm":"Go to the guide","AUFNAHME":"RECORDING","Aufnahme":"Recording","Aufnahme stoppen":"Stop recording","Aufnahme stoppen?":"Stop recording?","Stoppen":"Stop","Aufnahme gestoppt":"Recording stopped","Aufnahme löschen?":"Delete recording?","Aufnahme gelöscht":"Recording deleted","Alle Sender":"All channels","Jede Uhrzeit":"Any time","Nur neue Folgen":"New episodes only","Abbrechen":"Cancel","Serienaufnahme abbrechen?":"Cancel series recording?","Aufnahme abbrechen?":"Cancel recording?","Aufnahme abgebrochen":"Recording cancelled","Noch keine Aufnahmen":"No recordings yet","Tippe im Programm auf eine Sendung und wähle „Aufnehmen“. Sie erscheint dann hier.":"In the guide, tap a programme and choose “Record”. It will then appear here.","Aufnehmen kann nur, wer dafür freigeschaltet ist. Fertige Aufnahmen erscheinen hier.":"Only people with permission can record. Finished recordings appear here.","Nichts geplant":"Nothing scheduled","Tippe im Programm auf eine Sendung und wähle „Aufnehmen“.":"In the guide, tap a programme and choose “Record”.","Aufnehmen kann nur, wer dafür freigeschaltet ist.":"Only people with permission can record.","Keine Serienaufnahmen":"No series recordings","Öffne eine Folge im Programm und wähle „Serie aufnehmen“. Dann wird jede neue Folge aufgenommen.":"Open an episode in the guide and choose “Record series”. Every new episode will then be recorded.","Aufnehmen":"Record","Serie aufnehmen":"Record series","Aufnahme abbrechen":"Cancel recording","Serienaufnahme abbrechen":"Cancel series recording","Jede Folge wird aufgenommen":"Every episode is recorded","Wird aufgenommen":"Recording now","Favorit":"Favourite","Programm von diesem Sender":"This channel's guide","Details":"Details","Profil":"Profile","Was bisher geschah":"The story so far","Weiter zur Folge":"Continue to the episode","Nicht mehr zeigen":"Don't show again","„Was bisher geschah“ zeigen":"Show “The story so far”","Senden":"Send","Schlaf-Timer":"Sleep timer","15 Minuten":"15 minutes","30 Minuten":"30 minutes","45 Minuten":"45 minutes","60 Minuten":"60 minutes","90 Minuten":"90 minutes","Ende der Folge":"End of episode","Ende des Films":"End of movie","Ende des Videos":"End of video","15 Minuten länger":"15 more minutes","Schlaf-Timer ist aus":"Sleep timer is off","Schlaf-Timer: 15 Minuten länger":"Sleep timer: 15 more minutes","Schlaf-Timer: Wiedergabe beendet":"Sleep timer: playback ended","Schlaf-Timer: Ende der Folge":"Sleep timer: end of episode","Schlaf-Timer: Ende des Films":"Sleep timer: end of movie","Schlaf-Timer: Ende des Videos":"Sleep timer: end of video","Nein":"No","Weniger":"Less","Trailer beenden":"Stop trailer","Fertig":"Done","Alle":"All","Vorschläge ansehen":"See suggestions","Vorschläge":"Suggestions","Vorschläge nach dem Film":"Suggestions after a movie","Als Nächstes in der Reihe":"Next in the series","Bild füllt den Bildschirm":"Picture fills the screen","Ganzes Bild":"Whole picture","Geräte":"Devices","Fernseher":"TV","Neue Folge":"New episode","Mein Verlauf":"My history","Aus dem Verlauf löschen":"Remove from history","Ganze Serie aus dem Verlauf löschen":"Remove whole series from history","Aus dem Verlauf gelöscht":"Removed from history","Folge aus dem Verlauf gelöscht":"Episode removed from history","Wieder in deinem Verlauf":"Back in your history","Wird wiederhergestellt …":"Restoring …","Wiederherstellen hat nicht geklappt":"Restoring didn't work","Anhalten":"Pause","Öffnen":"Open","Serie öffnen":"Open series","Folgen anzeigen":"Show episodes","Folgen ausblenden":"Hide episodes","Die Folge gilt dann als nicht gesehen.":"The episode will then count as unwatched.","Dein Verlauf konnte nicht geladen werden.":"Your history could not be loaded.","Dein Verlauf ist noch leer":"Your history is still empty","Noch keine Filme in deinem Verlauf":"No movies in your history yet","Noch keine Serien in deinem Verlauf":"No series in your history yet","Alles, was du anschaust, findest du hier wieder.":"Everything you watch can be found here again.","Bitte kurz warten":"Please wait a moment","Von Anfang an":"From the beginning","Staffeln":"Seasons","Videos":"Videos","Gerade wartet keine neue Folge auf dich.":"No new episode is waiting for you right now.","Deine Liste ist noch leer.":"Your list is still empty.","Hier gibt es noch nichts.":"Nothing here yet.","Das konnte nicht geladen werden.":"This could not be loaded.","Buchstaben":"Letters","Kein Titel mit diesem Buchstaben.":"No title with this letter.","Gesehen":"Watched","Nicht gesehen":"Not watched","Aus „Weiterschauen“ entfernen":"Remove from Continue Watching","Mehr (Verwaltung)":"More (administration)","Lädt …":"Loading …","Hast du dich verlaufen?":"Lost your way?","Diese Seite gibt es nicht oder der Titel ist nicht mehr da. Auf der Startseite gibt es jede Menge zu entdecken.":"This page doesn't exist or the title is no longer here. There is plenty to discover on the home page.","SERIE":"SERIES","Serie":"Series","Film":"Movie"},"m":[["^Handy \\((.+)\\)$","Phone ($1)"],["^(\\d+) Std\\. (\\d+) Min\\.$","$1h $2m"],["^(\\d+) Min\\.$","$1m"],["^Noch (\\d.*)$","{1} left"],["^(\\d+) von (\\d+) Min\\.$","$1 of $2m"],["^(\\d+) % Bewertung$","$1% rating"],["^1 Staffel$","1 season"],["^(\\d+) Staffeln$","$1 seasons"],["^1 Folgen?$","1 episode"],["^(\\d+) Folgen$","$1 episodes"],["^1 Folgen? – ([\\s\\S]+)$","1 episode – $1"],["^(\\d+) Folgen – ([\\s\\S]+)$","$1 episodes – $2"],["^1 Titel$","1 title"],["^(\\d+) Titel$","$1 titles"],["^Platz (\\d+) bei Serien$","No. $1 in series"],["^Platz (\\d+) bei Filmen$","No. $1 in movies"],["^Alle (\\d+) anzeigen$","Show all $1"],["^S(\\d+):F(\\d+)$","S$1:E$2"],["^S(\\d+) F(\\d+)$","S$1 E$2"],["^S(\\d+):F(\\d+) „(.*)“$","S$1:E$2 “$3”"],["^S(\\d+):F(\\d+) herunterladen$","Download S$1:E$2"],["^„(.*)“$","“$1”"],["^Folge (\\d+)$","Episode $1"],["^Staffel (\\d+)$","Season $1"],["^Staffel (\\d+) – ([\\s\\S]+)$","Season $1 – $2"],["^(.+) \\(Staffel (\\d+)\\)( – [\\s\\S]+)?$","$1 (Season $2)$3"],["^Alle Folgen – ([\\s\\S]+)$","All episodes – $1"],["^Spur (\\d+)$","Track $1"],["^(.+) \\(nur fremdsprachige Stellen\\)$","{1} (foreign parts only)"],["^(.+) \\(Hörgeschädigte\\)$","{1} (hard of hearing)"],["^(.+) \\(Original\\)$","{1} (original)"],["^(.+) mit Untertiteln \\((.+)\\)$","{1} with subtitles ({2})"],["^(.+) mit Untertiteln$","{1} with subtitles"],["^(Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt) – (.*)$","{1} – $2"],["^((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), ((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), ((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), ((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), (.+)$","{1}, {2}, {3}, {4}, {5}"],["^((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), (.+)$","{1}, {2}"],["^((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), ((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), ((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), ((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), (.+)$","{1}, {2}, {3}, {4}, {5}"],["^((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), (.+)$","{1}, {2}"],["^Weil du (.+) gesehen hast$","Because you watched $1"],["^Regie: (.+)$","Director: $1"],["^(.+) ansehen$","Watch $1"],["^Titel mit (.+)$","Titles with $1"],["^Zu „(.+)“ gibt es hier keinen Film und keine Serie\\.$","There is no movie or series here for “$1”."],["^Ähnlich wie „(.+)“$","More like “$1”"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}), ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}) und anderen$","With $1, $2 and others"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}) und anderen$","With $1 and others"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}) und ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4})$","With $1 and $2"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4})$","With $1"],["^Sender (\\S+)$","Channel $1"],["^(\\d+) Filme$","$1 movies"],["^(\\d+) Serien$","$1 series"],["^1 Film und (\\d+) Serien$","1 movie and $1 series"],["^(\\d+) Filme und 1 Serie$","$1 movies and 1 series"],["^(\\d+) Filme und (\\d+) Serien$","$1 movies and $2 series"],["^Willkommen, (.+)$","Welcome, $1"],["^(.+) \\(Staffel (\\d+)\\)$","$1 (Season $2)"],["^Folge (\\d+(?:–\\d+)?)$","Episode $1"],["^(.+): Folge (\\d+(?:–\\d+)?)$","{1}: Episode $2"],["^Nächste Folge: (.+)$","Next episode: $1"],["^(.+?)  •  (.+)$","{1}  •  {2}"],["^(Heute|Morgen|So|Mo|Di|Mi|Do|Fr|Sa) (\\d\\d:\\d\\d)$","{1} $2"],["^(Heute|Morgen|So|Mo|Di|Mi|Do|Fr|Sa) (\\d\\d:\\d\\d) – (\\d\\d:\\d\\d)$","{1} $2 – $3"],["^(Heute|Morgen|So|Mo|Di|Mi|Do|Fr|Sa) (\\d\\d:\\d\\d)  (.+)$","{1} $2  $3"],["^(\\d\\d:\\d\\d) Uhr$","$1"],["^noch (\\d+) Std\\. (\\d+) Min\\.$","$1h $2m left"],["^noch (\\d+) Std\\.$","$1h left"],["^noch (\\d+) Min\\.$","$1m left"],["^(.+) \\(Normal\\)$","$1 (normal)"],["^([\\d,]+(?: [GM]B)?) von ([\\d,]+ [GM]B)$","$1 of $2"],["^(.+), (\\d+) Prozent$","{1}, $2 percent"],["^S(\\d+):F(\\d+) „(.+)“$","S$1:E$2 “$3”"],["^(Abspielen|Fortsetzen) (S\\d+:F\\d+)$","{1} {2}"],["^Staffel (\\d+) \\((.+)\\)$","Season $1 ($2)"],["^\\(Staffel (\\d+)\\)$","(Season $1)"],["^Platz (\\d+): (.+)$","No. $1: $2"],["^Besetzung: (.+)$","Cast: $1"],["^Ergebnisse für „(.+)“$","Results for “$1”"],["^Zu „(.+)“ wurde nichts gefunden\\. Probiere einen anderen Titel, eine Person oder ein Genre\\.$","Nothing found for “$1”. Try another title, a person or a genre."],["^(Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt) – (.+)$","{1} – $2"],["^(.+) auswählen$","Select {1}"],["^Staffel (\\d[\\d ,–]*), Folge (\\d[\\d ,–]*)$","Season $1, episode $2"],["^Staffeln (\\d[\\d ,–]*)$","Seasons $1"],["^1 Folge$","1 episode"],["^Vor (\\d+) Tagen$","$1 days ago"],["^Vor (\\d+) Wochen$","$1 weeks ago"],["^Vor (\\d+) Monaten$","$1 months ago"],["^Vor (\\d+) Jahren$","$1 years ago"],["^Staffel (\\d+), Folge (\\d+)$","Season $1, episode $2"],["^Staffel (\\d+), Folge (.+)$","Season $1, episodes $2"],["^Staffeln (.+)$","Seasons $1"],["^Staffel (\\d+[,–].*)$","Seasons $1"],["^Benachrichtigungen \\((\\d+\\+?) neu\\)$","Notifications ($1 new)"],["^(1 Staffel|\\d+ Staffeln), (1 Folge|\\d+ Folgen)$","{1}, {2}"],["^Kommt am (\\d+)\\. Januar( \\d{4})?$","Coming on $1 January$2"],["^Kommt am (\\d+)\\. Februar( \\d{4})?$","Coming on $1 February$2"],["^Kommt am (\\d+)\\. März( \\d{4})?$","Coming on $1 March$2"],["^Kommt am (\\d+)\\. April( \\d{4})?$","Coming on $1 April$2"],["^Kommt am (\\d+)\\. Mai( \\d{4})?$","Coming on $1 May$2"],["^Kommt am (\\d+)\\. Juni( \\d{4})?$","Coming on $1 June$2"],["^Kommt am (\\d+)\\. Juli( \\d{4})?$","Coming on $1 July$2"],["^Kommt am (\\d+)\\. August( \\d{4})?$","Coming on $1 August$2"],["^Kommt am (\\d+)\\. September( \\d{4})?$","Coming on $1 September$2"],["^Kommt am (\\d+)\\. Oktober( \\d{4})?$","Coming on $1 October$2"],["^Kommt am (\\d+)\\. November( \\d{4})?$","Coming on $1 November$2"],["^Kommt am (\\d+)\\. Dezember( \\d{4})?$","Coming on $1 December$2"],["^(.+) · Bereit$","$1 · Ready"],["^(.+) · Läuft: (.+)$","$1 · Playing: $2"],["^(.+) · Pause: (.+)$","$1 · Paused: $2"],["^Als Nächstes · S(\\d+):F(\\d+)$","Up next · S$1:E$2"],["^Weiterschauen · S(\\d+):F(\\d+)$","Continue Watching · S$1:E$2"],["^Deutsch \\(nur fremde Stellen\\)$","German (foreign parts only)"],["^Deutsch \\(für Hörgeschädigte\\)$","German (hard of hearing)"],["^Deutsch (\\d\\.\\d|mono|stereo)$","German $1"],["^Englisch \\(nur fremde Stellen\\)$","English (foreign parts only)"],["^Englisch \\(für Hörgeschädigte\\)$","English (hard of hearing)"],["^Englisch (\\d\\.\\d|mono|stereo)$","English $1"],["^Italienisch \\(nur fremde Stellen\\)$","Italian (foreign parts only)"],["^Italienisch \\(für Hörgeschädigte\\)$","Italian (hard of hearing)"],["^Italienisch (\\d\\.\\d|mono|stereo)$","Italian $1"],["^Japanisch \\(nur fremde Stellen\\)$","Japanese (foreign parts only)"],["^Japanisch \\(für Hörgeschädigte\\)$","Japanese (hard of hearing)"],["^Japanisch (\\d\\.\\d|mono|stereo)$","Japanese $1"],["^Französisch \\(nur fremde Stellen\\)$","French (foreign parts only)"],["^Französisch \\(für Hörgeschädigte\\)$","French (hard of hearing)"],["^Französisch (\\d\\.\\d|mono|stereo)$","French $1"],["^Spanisch \\(nur fremde Stellen\\)$","Spanish (foreign parts only)"],["^Spanisch \\(für Hörgeschädigte\\)$","Spanish (hard of hearing)"],["^Spanisch (\\d\\.\\d|mono|stereo)$","Spanish $1"],["^Türkisch \\(nur fremde Stellen\\)$","Turkish (foreign parts only)"],["^Türkisch \\(für Hörgeschädigte\\)$","Turkish (hard of hearing)"],["^Türkisch (\\d\\.\\d|mono|stereo)$","Turkish $1"],["^(.+) ist dabei$","$1 has joined"],["^(.+) ist gegangen$","$1 has left"],["^(\\d+) schauen zusammen$","$1 people watching together"],["^(.+) schaut gerade gemeinsam$","$1 is watching with others"],["^(.+) \\(du\\)$","$1 (you)"],["^Nr\\. (\\d+) der Top 10$","No. $1 in the Top 10"],["^Titel (\\d+) von (\\d+)$","Title $1 of $2"],["^Bewerten \\((.+)\\)$","Rate ($1)"],["^Von (.+) gibt es hier noch nichts\\.$","There is nothing from $1 here yet."],["^(\\d+) Jahre$","$1 years old"],["^(\\d+–\\d+) \\((\\d+) Jahre\\)$","$1 (aged $2)"],["^Am (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","On $1 {2}$3"],["^Kino ab (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","In cinemas from $1 {2}$3"],["^Im Kino seit (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","In cinemas since $1 {2}$3"],["^Start: (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","Starts: $1 {2}$3"],["^Neue Staffel (\\d+)$","New season $1"],["^um (\\d\\d:\\d\\d)$","at $1"],["^(.+) ist gerade nicht erreichbar$","$1 can't be reached right now"],["^Beginnt um (\\d\\d:\\d\\d) auf (.+)$","Starts at $1 on $2"],["^Sender (\\d+)$","Channel $1"],["^(So|Mo|Di|Mi|Do|Fr|Sa), (\\d+)\\.(\\d+)\\.$","{1} $2/$3"],["^(.+): Programm ansehen$","$1: open guide"],["^(.+): Aufnehmen$","$1: record"],["^(.+): Aufnahme abbrechen$","$1: cancel recording"],["^(.+): Aufnahme stoppen$","$1: stop recording"],["^(.+): Abbrechen$","$1: cancel"],["^(.+) abspielen$","Play $1"],["^(.+) löschen$","Delete $1"],["^Folge (S\\d+:F\\d+)$","Episode $1"],["^Wiedergabe stoppt in (\\d+) s$","Playback stops in $1 s"],["^Schlaf-Timer: (\\d+) Minuten$","Sleep timer: $1 minutes"],["^Weil du „(.+)“ gesehen hast$","Because you watched “$1”"],["^(Moonfin|Swiftly Player)-App$","$1 app"],["^(\\d+) Folgen aus dem Verlauf gelöscht$","$1 episodes removed from history"],["^Alle (\\d+) Folgen gelten dann als nicht gesehen\\.$","All $1 episodes will then count as unwatched."],["^Wird gelöscht … (\\d+) von (\\d+)$","Deleting … $1 of $2"],["^Wird wiederhergestellt … (\\d+) von (\\d+)$","Restoring … $1 of $2"],["^noch bis (\\d\\d?:\\d\\d)$","until $1"],["^(.+) · noch bis (\\d\\d?:\\d\\d)$","$1 · until $2"],["^(.+) in meiner Liste$","{1} in My List"],["^(.+?)(?:s|’) Gruppe$","$1’s group"],["^(.+) \\(für Hörgeschädigte\\)$","{1} (hard of hearing)"],["^(.+) \\(nur fremde Stellen\\)$","{1} (forced)"],["^Mit (.+) und anderen$","With $1 and others"],["^Mit ([^,]+, .+)$","With $1"]]},"it":{"w":{"Startseite":"Home","Suche":"Cerca","Aufnahmen":"Registrazioni","Abspielen":"Riproduci","Fortsetzen":"Riprendi","Meine Liste":"La mia lista","Weitere Infos":"Altre info","SAMMLUNG":"RACCOLTA","Unbekannt":"Sconosciuto","Untertitel":"Sottotitoli","Gefällt dir":"Ti piace","Gefällt dir nicht":"Non ti piace","Gefällt mir":"Mi piace","Gefällt mir nicht":"Non mi piace","Bewertung entfernt":"Valutazione rimossa","Link kopiert":"Link copiato","Herunterladen":"Scarica","Folgen":"Episodi","Staffel":"Stagione","Über diese Staffel":"Info su questa stagione","Trailer ansehen":"Guarda il trailer","Vorschau":"Anteprima","Schließen":"Chiudi","Sehr beliebt":"Molto popolare","Besetzung:":"Cast:","Regie:":"Regia:","Genres:":"Generi:","Altersfreigabe:":"Classificazione:","Untertitel:":"Sottotitoli:","Bild:":"Video:","Besetzung":"Cast","Regie":"Regia","Drehbuch":"Sceneggiatura","Genres":"Generi","Genre":"Genere","Studios":"Case di produzione","Altersfreigabe":"Classificazione","Originaltitel":"Titolo originale","Ton":"Audio","Bild":"Video","mehr":"altro","Mehr":"Altro","Bewerten":"Valuta","Teilen":"Condividi","Titel":"Titoli","Ähnliche Titel":"Titoli simili","Trailer & mehr":"Trailer e altro","Über":"Informazioni su","Als nicht gesehen markieren":"Segna come non visto","Als gesehen markieren":"Segna come visto","Als gesehen markiert":"Segnato come visto","Als nicht gesehen markiert":"Segnato come non visto","Weitere Optionen":"Altre opzioni","Weitere Details":"Altri dettagli","Zu „Meine Liste“ hinzugefügt":"Aggiunto a «La mia lista»","Aus „Meine Liste“ entfernt":"Rimosso da «La mia lista»","Titel in dieser Sammlung":"Titoli in questa raccolta","Sammlung":"Raccolta","Von vorn":"Dall'inizio","Helligkeit":"Luminosità","Bildschirmsperre":"Blocca schermo","Audio und Untertitel":"Audio e sottotitoli","Nächste Folge":"Prossimo episodio","Andere …":"Altro …","Qualität und Geschwindigkeit":"Qualità e velocità","Qualität, Geschwindigkeit …":"Qualità, velocità …","Aus":"Disattivati","Übernehmen":"Applica","Bildschirm gesperrt":"Schermo bloccato","Zum Entsperren tippen":"Tocca per sbloccare","Neue Folgen":"Nuovi episodi","Neu":"Novità","Aus dieser Reihe entfernen":"Rimuovi da questa riga","Aus Reihe entfernen":"Rimuovi dalla riga","Zurück":"Indietro","Weiter":"Avanti","Aus „Weiterschauen“ entfernt":"Rimosso da «Continua a guardare»","Rückgängig":"Annulla","Wieder in „Weiterschauen“":"Di nuovo in «Continua a guardare»","Das hat nicht geklappt":"Qualcosa è andato storto","Top 10 Filme":"Top 10 film","Top 10 Serien":"Top 10 serie","Filme":"Film","Serien":"Serie","Alle von A bis Z":"Tutti dalla A alla Z","Weiterschauen":"Continua a guardare","Neu auf Blokiflix":"Novità su Blokiflix","Alle Folgen":"Tutti gli episodi","Alle Folgen anzeigen":"Mostra tutti gli episodi","Mehr anzeigen":"Mostra altro","Weniger anzeigen":"Mostra meno","Die Folgen konnten nicht geladen werden.":"Impossibile caricare gli episodi.","Neue Filme":"Nuovi film","Kürzlich hinzugefügt":"Aggiunti di recente","Studios & Sender":"Studi e canali","Abenteuer":"Avventura","Action":"Azione","Adventure":"Avventura","Action & Adventure":"Azione e avventura","Animation":"Animazione","Children":"Per bambini","Kids":"Per bambini","Comedy":"Commedia","Komödie":"Commedia","Komödien":"Commedie","Krimi":"Crime","Documentary":"Documentario","Dokumentarfilm":"Documentario","Dokumentation":"Documentario","Dokumentationen":"Documentari","Drama":"Drammatico","Familie":"Per famiglie","Family":"Per famiglie","Sci-Fi & Fantasy":"Fantascienza e fantasy","Historie":"Storico","History":"Storico","Kriegsfilm":"Guerra","War":"Guerra","War & Politics":"Guerra e politica","Liebesfilm":"Romantico","Liebesfilme":"Film romantici","Romance":"Romantico","Romantik":"Romantico","Musik":"Musica","Music":"Musica","Mystery":"Mistero","Science Fiction":"Fantascienza","Science-Fiction":"Fantascienza","TV-Film":"Film TV","News":"Notizie","Deutsch":"Tedesco","Englisch":"Inglese","Italienisch":"Italiano","Türkisch":"Turco","Französisch":"Francese","Spanisch":"Spagnolo","Japanisch":"Giapponese","Portugiesisch":"Portoghese","Russisch":"Russo","Polnisch":"Polacco","Niederländisch":"Olandese","Koreanisch":"Coreano","Chinesisch":"Cinese","Arabisch":"Arabo","Dänisch":"Danese","Schwedisch":"Svedese","Norwegisch":"Norvegese","Finnisch":"Finlandese","Tschechisch":"Ceco","Ungarisch":"Ungherese","Griechisch":"Greco","Rumänisch":"Rumeno","Ukrainisch":"Ucraino","Hebräisch":"Ebraico","Thailändisch":"Thailandese","Vietnamesisch":"Vietnamita","Indonesisch":"Indonesiano","Kroatisch":"Croato","Serbisch":"Serbo","Bulgarisch":"Bulgaro","Neu und beliebt":"Nuovi e popolari","Kategorien":"Categorie","Kategorie":"Categoria","Mein Blokiflix":"Il mio Blokiflix","Überrasch mich":"Sorprendimi","Neu im Kino und Stream":"Novità al cinema e in streaming","Gruppe erstellen":"Crea un gruppo","Einstellungen":"Impostazioni","Verwaltung":"Amministrazione","Abmelden":"Esci","Mehr Infos":"Altre info","Zwei-Faktor-Anmeldung":"Verifica in due passaggi","Gerät mit Code anmelden":"Collega un dispositivo con un codice","Metadaten-Manager":"Gestione metadati","Von Blokiflix abmelden":"Esci da Blokiflix","Auf Gerät übertragen":"Trasmetti a un dispositivo","Serien, Filme, Personen …":"Serie, film, persone…","Titel, Personen, Genres":"Titoli, persone, generi","Löschen":"Cancella","Empfohlene Serien und Filme":"Serie e film consigliati","Beliebt auf Blokiflix":"I più popolari su Blokiflix","Titel entdecken zu:":"Scopri titoli su:","Filme und Serien":"Film e serie","Prüfe die Schreibweise":"Controlla come hai scritto","Suche nach einer Schauspielerin oder einem Schauspieler":"Cerca un attore o un'attrice","Suche nach einem Genre, zum Beispiel Komödien oder Thriller":"Cerca un genere, per esempio commedie o thriller","Sammlungen":"Raccolte","Personen":"Persone","Sender":"Canali","Läuft gerade":"In onda ora","Im Fernsehen":"In TV","Die Suche antwortet gerade nicht. Versuche es gleich noch einmal.":"La ricerca non risponde. Riprova tra poco.","Deine Sammlung":"La tua raccolta","Filmreihen":"Saghe","Hier gibt es noch keine Sammlungen.":"Non ci sono ancora raccolte.","Die Sammlungen konnten nicht geladen werden.":"Impossibile caricare le raccolte.","Hier erscheinen die Filme und Serien, die du anfragst.":"Qui compaiono i film e le serie che richiedi.","In dieser Sammlung ist gerade kein Titel verfügbar.":"Al momento non ci sono titoli in questa raccolta.","Diese Sammlung ist nicht verfügbar.":"Questa raccolta non è disponibile.","1 Film":"1 film","1 Serie":"1 serie","1 Film und 1 Serie":"1 film e 1 serie","Sortieren":"Ordina","Erscheinungsjahr":"Anno di uscita","Nicht angefangen":"Da iniziare","Angefangen":"Iniziati","Staffeln und Folgen":"Stagioni ed episodi","Deine Liste ist noch leer":"La tua lista è ancora vuota","Tippe bei einem Film oder einer Serie auf":"In un film o in una serie tocca",", dann findest du den Titel hier wieder.":", poi ritroverai il titolo qui.","Titel entdecken":"Scopri titoli","Kein Titel in deiner Liste passt zu dieser Auswahl.":"Nessun titolo della tua lista corrisponde a questa selezione.","Deine Liste konnte nicht geladen werden.":"Impossibile caricare la tua lista.","Extras":"Extra","Du siehst gerade":"Stai guardando","Pausiert":"In pausa","Abspann ansehen":"Guarda i titoli di coda","Für dich":"Per te","Programm":"Guida TV","Geplant":"Programmate","Serienaufnahmen":"Registrazioni serie","Nachrichten":"Notiziari","Kinder":"Bambini","So":"Dom","Mo":"Lun","Di":"Mar","Mi":"Mer","Do":"Gio","Fr":"Ven","Sa":"Sab","Heute":"Oggi","Morgen":"Domani","Jetzt":"Adesso","Morgen früh":"Domani mattina","Jetzt live":"In onda ora","Filme heute Abend":"Film di stasera","Klassische Ansicht":"Vista classica","Kein Programm bekannt":"Programmazione non disponibile","Sender jetzt ansehen":"Guarda il canale ora","Aufnehmen und Details":"Registra e dettagli","Ansehen":"Guarda","Für dieses Profil ist Live TV nicht freigegeben.":"Live TV non è disponibile per questo profilo.","Live TV ist gerade nicht erreichbar.":"Live TV non è al momento raggiungibile.","Live TV antwortet nicht":"Live TV non risponde","An":"Attivo","Schneller":"Più veloce","Füllt den Bildschirm, Ränder werden abgeschnitten":"Riempie lo schermo, i bordi vengono tagliati","Füllt den Bildschirm, Bild wird verzerrt":"Riempie lo schermo, l'immagine viene deformata","Download gestartet":"Download avviato","Downloads":"Download","App-Einstellungen":"Impostazioni app","Menü":"Menu","Profil wechseln":"Cambia profilo","Blokiflix beenden":"Chiudi Blokiflix","Benachrichtigungen":"Notifiche","Du hast schon alles gesehen":"Hai già visto tutto","Gerade nicht möglich":"Non disponibile ora","Leerzeichen":"Spazio","Alles":"Tutto","Meine Liste: Filme":"La mia lista: Film","Meine Liste: Serien":"La mia lista: Serie","Noch nichts auf deiner Liste. Öffne einen Titel und wähle „Meine Liste“.":"La tua lista è vuota. Apri un titolo e scegli «La mia lista».","Neu hinzugefügt":"Aggiunti di recente","Alle Filme":"Tutti i film","Alle Filme von A bis Z":"Tutti i film dalla A alla Z","Alle Serien":"Tutte le serie","Alle Serien von A bis Z":"Tutte le serie dalla A alla Z","Hier gibt es für dich keine Sammlungen.":"Non ci sono raccolte per te.","Filme, Serien, Personen":"Film, serie, persone","Hier ist noch nichts.":"Qui non c'è ancora niente.","Gerade gibt es keine Top 10.":"Al momento non c'è una Top 10.","Das konnte gerade nicht geladen werden.":"Impossibile caricare al momento.","Beliebte Suchen":"Ricerche popolari","Die Suche antwortet gerade nicht.":"La ricerca non risponde al momento.","Hier gibt es gerade nichts zu sehen. Versuch es gleich noch einmal.":"Non c'è niente da vedere ora. Riprova tra poco.","Aus „Meine Liste“ entfernen":"Rimuovi dalla mia lista","Zu „Meine Liste“ hinzufügen":"Aggiungi alla mia lista","Dieser Titel lässt sich gerade nicht öffnen.":"Impossibile aprire questo titolo al momento.","Von Anfang an ansehen":"Guarda dall'inizio","Besetzung und weitere Infos":"Cast e altre info","Als ungesehen markieren":"Segna come non visto","Als ungesehen markiert":"Segnato come non visto","Dazu gibt es gerade nichts Ähnliches.":"Al momento non ci sono titoli simili.","Zurück: Trailer beenden":"Indietro: chiudi il trailer","Bewertung":"Voto","Erschienen":"Uscita","Keine Auswahl":"Nessuna scelta","In dieser Sammlung ist für dich noch nichts.":"In questa raccolta non c'è ancora niente per te.","Noch nicht verfügbar":"Non ancora disponibile","Hier ist noch keine Folge.":"Ancora nessun episodio.","Die Folgen konnten gerade nicht geladen werden.":"Impossibile caricare gli episodi al momento.","Einen Moment …":"Un attimo …","Erneut versuchen":"Riprova","Wird geladen":"In download","Noch nichts ausgewählt":"Nessuna selezione","Wird geladen …":"Caricamento …","Gestern":"Ieri","Vor 1 Woche":"1 settimana fa","Vor 1 Jahr":"1 anno fa","Noch nicht da":"Non ancora disponibile","Übertragen":"Trasmetti","Andere Folge wählen":"Scegli un altro episodio","Wo soll es laufen?":"Dove vuoi guardarlo?","Gerät wählen, danach suchst du dir hier aus, was dort laufen soll.":"Scegli il dispositivo, poi decidi qui cosa guardare.","Noch kein Gerät gefunden":"Nessun dispositivo trovato","Öffne Blokiflix am Fernseher und warte, bis die Startseite da ist. Er erscheint hier dann von selbst.":"Apri Blokiflix sulla TV e aspetta la pagina iniziale. La TV apparirà qui da sola.","Der Fernseher muss mit deinem Konto angemeldet sein.":"Sulla TV deve essere aperto il tuo account.","Suche nach Geräten":"Ricerca dispositivi","Chromecast suchen":"Cerca Chromecast","Bereit":"Pronto","Was soll laufen?":"Cosa vuoi guardare?","Film oder Serie suchen":"Cerca un film o una serie","Startet auf dem Gerät …":"Avvio sul dispositivo …","Noch einmal versuchen":"Riprova","Bereit. Such dir unten etwas aus, es startet dann direkt dort.":"Pronto. Scegli qualcosa qui sotto: partirà subito lì.","Das Gerät ist gerade nicht verbunden. Öffne Blokiflix dort wieder.":"Il dispositivo non è collegato. Riapri Blokiflix lì.","Das Konto auf diesem Gerät darf den Titel nicht abspielen.":"L'account su questo dispositivo non può riprodurre il titolo.","Das Gerät hat den Befehl nicht angenommen. Ist Blokiflix dort noch offen?":"Il dispositivo non ha accettato il comando. Blokiflix è ancora aperto?","Das Gerät hat nicht reagiert. Öffne Blokiflix dort neu und versuch es noch einmal.":"Il dispositivo non risponde. Riapri Blokiflix lì e riprova.","Das Gerät ist nicht mehr verbunden. Öffne Blokiflix dort und versuch es noch einmal.":"Il dispositivo non è più collegato. Apri Blokiflix lì e riprova.","Das Gerät hat nicht reagiert":"Il dispositivo non risponde","10 Sekunden zurück":"Indietro di 10 secondi","10 Sekunden vor":"Avanti di 10 secondi","Beenden":"Termina","Leiser":"Abbassa il volume","Lauter":"Alza il volume","Pause":"Pausa","Als Nächstes":"Prossimo","Lädt":"Caricamento","Fernbedienung öffnen":"Apri il telecomando","Stelle":"Posizione","Dazu gibt es hier nichts.":"Nessun risultato.","Die Suche hat nicht geklappt.":"La ricerca non è riuscita.","In dieser Staffel ist noch keine Folge da.":"Nessun episodio disponibile in questa stagione.","Die Folge konnte nicht geladen werden":"Impossibile caricare l'episodio","Etwas anderes abspielen":"Guarda qualcos'altro","Zusammen schauen":"Guarda insieme","Deine Gruppe":"Il tuo gruppo","Anderen Titel aussuchen":"Scegli un altro titolo","Titel aussuchen":"Scegli un titolo","Offene Gruppen":"Gruppi aperti","Neue Gruppe starten":"Crea un nuovo gruppo","Für deine Gruppe":"Per il tuo gruppo","Du kannst bei offenen Gruppen mitschauen.":"Puoi unirti ai gruppi aperti.","Gemeinsam ansehen":"Guarda insieme","Oder etwas anderes aussuchen:":"Oppure scegli qualcos'altro:","Gerade schaut niemand gemeinsam.":"Al momento nessuno guarda insieme.","Gerade schaut niemand gemeinsam. Starte unten eine Gruppe, die anderen können dann dazukommen.":"Al momento nessuno guarda insieme. Crea un gruppo qui sotto: gli altri potranno unirsi.","Mitschauen":"Unisciti","Wartet, bis alle geladen haben":"In attesa che tutti abbiano caricato","Dabei":"Partecipanti","Zum Video":"Vai al video","Gruppe verlassen":"Lascia il gruppo","Die anderen finden deine Gruppe unter „Zusammen schauen“.":"Gli altri trovano il tuo gruppo in «Guarda insieme».","Nur du bist dabei":"Ci sei solo tu","Deine Gruppe öffnen":"Apri il tuo gruppo","Ausblenden":"Nascondi","Du darfst nur bei anderen mitschauen":"Puoi solo unirti agli altri","Wird für alle gestartet …":"Avvio per tutti …","Gruppe wird gestartet …":"Creazione del gruppo …","Das hat nicht geklappt. Versuch es noch einmal.":"Non ha funzionato. Riprova.","Beitreten hat nicht geklappt. Vielleicht gibt es die Gruppe nicht mehr.":"Impossibile unirsi. Forse il gruppo non esiste più.","Du hast die Gruppe verlassen":"Hai lasciato il gruppo","Verlassen hat nicht geklappt":"Impossibile lasciare il gruppo","Wiedereinsteigen hat nicht geklappt":"Impossibile rientrare","Warte, bis alle geladen haben …":"Attendo che tutti abbiano caricato …","Stattdessen zusammen schauen":"Guarda insieme invece","Du":"Tu","Ausgewählte Titel":"Titoli in evidenza","Voriger Titel":"Titolo precedente","Nächster Titel":"Titolo successivo","Nichts für mich":"Non fa per me","Liebe ich":"Lo adoro","Du liebst diesen Titel":"Adori questo titolo","Nichts für dich":"Non fa per te","Nach deinem Geschmack":"Secondo i tuoi gusti","Mehr über diese Person":"Altre informazioni su questa persona","Hinter der Kamera":"Dietro la cinepresa","Diese Seite konnte nicht geladen werden.":"Impossibile caricare questa pagina.","Zur Startseite":"Vai alla home","Mit":"Con","und":"e","Häufig":"Più usate","Alle Sprachen":"Tutte le lingue","Suchen":"Cerca","Nichts gefunden":"Nessun risultato","Auswahl":"Scelta","Januar":"gennaio","Februar":"febbraio","März":"marzo","April":"aprile","Mai":"maggio","Juni":"giugno","Juli":"luglio","August":"agosto","September":"settembre","Oktober":"ottobre","November":"novembre","Dezember":"dicembre","Sender runter":"Canale giù","Sender hoch":"Canale su","Zurück zu":"Torna a","Ton aus":"Disattiva audio","Ton an":"Attiva audio","Bild im Bild":"Picture in picture","Vollbild":"Schermo intero","Lautstärke":"Volume","Danach:":"A seguire:","Der Sender sendet vielleicht gerade nicht. Schalte einfach weiter.":"Forse il canale non sta trasmettendo. Passa a un altro canale.","Diesen Sender gibt es nicht":"Questo canale non esiste","Der Sender ließ sich nicht starten":"Impossibile avviare il canale","Die Senderliste ist gerade nicht da":"L'elenco dei canali non è disponibile al momento","Zuletzt gesehen":"Visti di recente","Live TV antwortet gerade nicht. Versuch es gleich noch einmal.":"La Live TV non risponde. Riprova tra poco.","Zu diesem Sender gibt es keine Programmangaben.":"Per questo canale non ci sono informazioni sui programmi.","Behalten":"Tieni","Zum Programm":"Vai alla guida TV","AUFNAHME":"REGISTRAZIONE","Aufnahme":"Registrazione","Aufnahme stoppen":"Ferma registrazione","Aufnahme stoppen?":"Fermare la registrazione?","Stoppen":"Ferma","Aufnahme gestoppt":"Registrazione fermata","Aufnahme löschen?":"Eliminare la registrazione?","Aufnahme gelöscht":"Registrazione eliminata","Alle Sender":"Tutti i canali","Jede Uhrzeit":"A qualsiasi ora","Nur neue Folgen":"Solo episodi nuovi","Abbrechen":"Annulla","Serienaufnahme abbrechen?":"Annullare la registrazione della serie?","Aufnahme abbrechen?":"Annullare la registrazione?","Aufnahme abgebrochen":"Registrazione annullata","Noch keine Aufnahmen":"Ancora nessuna registrazione","Tippe im Programm auf eine Sendung und wähle „Aufnehmen“. Sie erscheint dann hier.":"Nella guida TV tocca un programma e scegli «Registra». Poi lo trovi qui.","Aufnehmen kann nur, wer dafür freigeschaltet ist. Fertige Aufnahmen erscheinen hier.":"Può registrare solo chi è abilitato. Le registrazioni finite compaiono qui.","Nichts geplant":"Niente in programma","Tippe im Programm auf eine Sendung und wähle „Aufnehmen“.":"Nella guida TV tocca un programma e scegli «Registra».","Aufnehmen kann nur, wer dafür freigeschaltet ist.":"Può registrare solo chi è abilitato.","Keine Serienaufnahmen":"Nessuna registrazione di serie","Öffne eine Folge im Programm und wähle „Serie aufnehmen“. Dann wird jede neue Folge aufgenommen.":"Apri un episodio nella guida TV e scegli «Registra serie». Verrà registrato ogni nuovo episodio.","Aufnehmen":"Registra","Serie aufnehmen":"Registra serie","Aufnahme abbrechen":"Annulla registrazione","Serienaufnahme abbrechen":"Annulla registrazione serie","Jede Folge wird aufgenommen":"Ogni episodio verrà registrato","Wird aufgenommen":"In registrazione","Favorit":"Preferito","Programm von diesem Sender":"Guida TV di questo canale","Details":"Dettagli","Profil":"Profilo","Was bisher geschah":"Nelle puntate precedenti","Weiter zur Folge":"Vai all’episodio","Nicht mehr zeigen":"Non mostrare più","„Was bisher geschah“ zeigen":"Mostra il riassunto prima dell’episodio","Senden":"Invia","Schlaf-Timer":"Timer di spegnimento","15 Minuten":"15 minuti","30 Minuten":"30 minuti","45 Minuten":"45 minuti","60 Minuten":"60 minuti","90 Minuten":"90 minuti","Ende der Folge":"Fine dell'episodio","Ende des Films":"Fine del film","Ende des Videos":"Fine del video","15 Minuten länger":"Altri 15 minuti","Schlaf-Timer ist aus":"Timer di spegnimento disattivato","Schlaf-Timer: 15 Minuten länger":"Timer di spegnimento: altri 15 minuti","Schlaf-Timer: Wiedergabe beendet":"Timer di spegnimento: riproduzione terminata","Schlaf-Timer: Ende der Folge":"Timer di spegnimento: fine dell'episodio","Schlaf-Timer: Ende des Films":"Timer di spegnimento: fine del film","Schlaf-Timer: Ende des Videos":"Timer di spegnimento: fine del video","Nein":"No","Weniger":"Riduci","Trailer beenden":"Chiudi il trailer","Fertig":"Fatto","Alle":"Tutti","Vorschläge ansehen":"Vedi i suggerimenti","Vorschläge":"Suggerimenti","Vorschläge nach dem Film":"Suggerimenti dopo il film","Als Nächstes in der Reihe":"Il prossimo della serie","Bild füllt den Bildschirm":"Immagine a schermo pieno","Ganzes Bild":"Immagine intera","Geräte":"Dispositivi","Fernseher":"TV","Neue Folge":"Nuovo episodio","Mein Verlauf":"La mia cronologia","Aus dem Verlauf löschen":"Elimina dalla cronologia","Ganze Serie aus dem Verlauf löschen":"Elimina tutta la serie dalla cronologia","Aus dem Verlauf gelöscht":"Eliminato dalla cronologia","Folge aus dem Verlauf gelöscht":"Episodio eliminato dalla cronologia","Wieder in deinem Verlauf":"Di nuovo nella tua cronologia","Wird wiederhergestellt …":"Ripristino in corso …","Wiederherstellen hat nicht geklappt":"Ripristino non riuscito","Anhalten":"Interrompi","Öffnen":"Apri","Serie öffnen":"Apri la serie","Folgen anzeigen":"Mostra gli episodi","Folgen ausblenden":"Nascondi gli episodi","Die Folge gilt dann als nicht gesehen.":"L'episodio risulterà non visto.","Dein Verlauf konnte nicht geladen werden.":"Impossibile caricare la cronologia.","Dein Verlauf ist noch leer":"La tua cronologia è ancora vuota","Noch keine Filme in deinem Verlauf":"Ancora nessun film nella cronologia","Noch keine Serien in deinem Verlauf":"Ancora nessuna serie nella cronologia","Alles, was du anschaust, findest du hier wieder.":"Tutto ciò che guardi lo ritrovi qui.","Bitte kurz warten":"Attendi un momento","Von Anfang an":"Dall'inizio","Staffeln":"Stagioni","Videos":"Video","Gerade wartet keine neue Folge auf dich.":"Al momento non ci sono nuovi episodi per te.","Deine Liste ist noch leer.":"La tua lista è ancora vuota.","Hier gibt es noch nichts.":"Qui non c'è ancora niente.","Das konnte nicht geladen werden.":"Impossibile caricare.","Buchstaben":"Lettere","Kein Titel mit diesem Buchstaben.":"Nessun titolo con questa lettera.","Gesehen":"Visto","Nicht gesehen":"Non visto","Aus „Weiterschauen“ entfernen":"Rimuovi da «Continua a guardare»","Mehr (Verwaltung)":"Altro (amministrazione)","Lädt …":"Caricamento …","Hast du dich verlaufen?":"Ti sei perso?","Diese Seite gibt es nicht oder der Titel ist nicht mehr da. Auf der Startseite gibt es jede Menge zu entdecken.":"Questa pagina non esiste o il titolo non è più disponibile. Nella home c'è tanto da scoprire."},"m":[["^(\\d+) Std\\. (\\d+) Min\\.$","$1 h $2 min"],["^(\\d+) Min\\.$","$1 min"],["^Noch (\\d.*)$","Ancora {1}"],["^(\\d+) von (\\d+) Min\\.$","$1 di $2 min"],["^(\\d+) % Bewertung$","Voto $1 %"],["^1 Staffel$","1 stagione"],["^(\\d+) Staffeln$","$1 stagioni"],["^1 Folgen?$","1 episodio"],["^(\\d+) Folgen$","$1 episodi"],["^1 Folgen? – ([\\s\\S]+)$","1 episodio – $1"],["^(\\d+) Folgen – ([\\s\\S]+)$","$1 episodi – $2"],["^1 Titel$","1 titolo"],["^(\\d+) Titel$","$1 titoli"],["^Platz (\\d+) bei Serien$","N. $1 tra le serie"],["^Platz (\\d+) bei Filmen$","N. $1 tra i film"],["^Alle (\\d+) anzeigen$","Mostra tutti ($1)"],["^S(\\d+):F(\\d+)$","S$1:E$2"],["^S(\\d+) F(\\d+)$","S$1 E$2"],["^S(\\d+):F(\\d+) „(.*)“$","S$1:E$2 «$3»"],["^S(\\d+):F(\\d+) herunterladen$","Scarica S$1:E$2"],["^„(.*)“$","«$1»"],["^Folge (\\d+)$","Episodio $1"],["^Staffel (\\d+)$","Stagione $1"],["^Staffel (\\d+) – ([\\s\\S]+)$","Stagione $1 – $2"],["^(.+) \\(Staffel (\\d+)\\)( – [\\s\\S]+)?$","$1 (Stagione $2)$3"],["^Alle Folgen – ([\\s\\S]+)$","Tutti gli episodi – $1"],["^Spur (\\d+)$","Traccia $1"],["^(.+) \\(nur fremdsprachige Stellen\\)$","{1} (solo parti in altre lingue)"],["^(.+) \\(Hörgeschädigte\\)$","{1} (non udenti)"],["^(.+) \\(Original\\)$","{1} (originale)"],["^(.+) mit Untertiteln \\((.+)\\)$","{1} con sottotitoli ({2})"],["^(.+) mit Untertiteln$","{1} con sottotitoli"],["^(Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt) – (.*)$","{1} – $2"],["^((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), ((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), ((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), ((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), (.+)$","{1}, {2}, {3}, {4}, {5}"],["^((?:Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt)(?: \\([^),]+\\))?), (.+)$","{1}, {2}"],["^((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), ((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), ((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), ((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), (.+)$","{1}, {2}, {3}, {4}, {5}"],["^((?:Abenteuer|Action|Adventure|Action & Adventure|Animation|Anime|Children|Kids|Comedy|Komödie|Komödien|Crime|Krimi|Documentary|Dokumentarfilm|Dokumentation|Dokumentationen|Drama|Familie|Family|Fantasy|Sci-Fi & Fantasy|Historie|History|Horror|Kriegsfilm|War|War & Politics|Liebesfilm|Liebesfilme|Romance|Romantik|Musik|Music|Musical|Mystery|Science Fiction|Science-Fiction|Soap|Thriller|Suspense|Western|TV-Film|Reality|News|Talk)(?: \\([^),]+\\))?), (.+)$","{1}, {2}"],["^Weil du (.+) gesehen hast$","Perché hai guardato $1"],["^Regie: (.+)$","Regia: $1"],["^(.+) ansehen$","Guarda $1"],["^Titel mit (.+)$","Titoli con $1"],["^Zu „(.+)“ gibt es hier keinen Film und keine Serie\\.$","Qui non ci sono film né serie per «$1»."],["^Ähnlich wie „(.+)“$","Simili a «$1»"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}), ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}) und anderen$","Con $1, $2 e altri"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}) und anderen$","Con $1 e altri"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4}) und ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4})$","Con $1 e $2"],["^Mit ([A-ZÀ-ÖØ-Þ][^\\s,]*(?: (?:[A-ZÀ-ÖØ-Þ][^\\s,]*|de|del|der|di|da|van|von|le|la)){1,4})$","Con $1"],["^Sender (\\S+)$","Canale $1"],["^(\\d+) Filme$","$1 film"],["^(\\d+) Serien$","$1 serie"],["^1 Film und (\\d+) Serien$","1 film e $1 serie"],["^(\\d+) Filme und 1 Serie$","$1 film e 1 serie"],["^(\\d+) Filme und (\\d+) Serien$","$1 film e $2 serie"],["^Willkommen, (.+)$","Ciao, $1"],["^(.+) \\(Staffel (\\d+)\\)$","$1 (Stagione $2)"],["^Folge (\\d+(?:–\\d+)?)$","Episodio $1"],["^(.+): Folge (\\d+(?:–\\d+)?)$","{1}: Episodio $2"],["^Nächste Folge: (.+)$","Prossimo episodio: $1"],["^(.+?)  •  (.+)$","{1}  •  {2}"],["^(Heute|Morgen|So|Mo|Di|Mi|Do|Fr|Sa) (\\d\\d:\\d\\d)$","{1} $2"],["^(Heute|Morgen|So|Mo|Di|Mi|Do|Fr|Sa) (\\d\\d:\\d\\d) – (\\d\\d:\\d\\d)$","{1} $2 – $3"],["^(Heute|Morgen|So|Mo|Di|Mi|Do|Fr|Sa) (\\d\\d:\\d\\d)  (.+)$","{1} $2  $3"],["^(\\d\\d:\\d\\d) Uhr$","$1"],["^noch (\\d+) Std\\. (\\d+) Min\\.$","ancora $1 h $2 min"],["^noch (\\d+) Std\\.$","ancora $1 h"],["^noch (\\d+) Min\\.$","ancora $1 min"],["^(.+) \\(Normal\\)$","$1 (Normale)"],["^([\\d,]+(?: [GM]B)?) von ([\\d,]+ [GM]B)$","$1 di $2"],["^(.+), (\\d+) Prozent$","{1}, $2 per cento"],["^S(\\d+):F(\\d+) „(.+)“$","S$1:E$2 «$3»"],["^(Abspielen|Fortsetzen) (S\\d+:F\\d+)$","{1} {2}"],["^Staffel (\\d+) \\((.+)\\)$","Stagione $1 ($2)"],["^\\(Staffel (\\d+)\\)$","(Stagione $1)"],["^Platz (\\d+): (.+)$","$1° posto: $2"],["^Besetzung: (.+)$","Cast: $1"],["^Ergebnisse für „(.+)“$","Risultati per «$1»"],["^Zu „(.+)“ wurde nichts gefunden\\. Probiere einen anderen Titel, eine Person oder ein Genre\\.$","Nessun risultato per «$1». Prova con un altro titolo, una persona o un genere."],["^(Deutsch|Englisch|Italienisch|Türkisch|Französisch|Spanisch|Japanisch|Portugiesisch|Russisch|Polnisch|Niederländisch|Koreanisch|Chinesisch|Arabisch|Dänisch|Schwedisch|Norwegisch|Finnisch|Tschechisch|Ungarisch|Griechisch|Rumänisch|Ukrainisch|Hebräisch|Hindi|Thailändisch|Vietnamesisch|Indonesisch|Kroatisch|Serbisch|Bulgarisch|Unbekannt) – (.+)$","{1} – $2"],["^(.+) auswählen$","Seleziona {1}"],["^Staffel (\\d[\\d ,–]*), Folge (\\d[\\d ,–]*)$","Stagione $1, episodio $2"],["^Staffeln (\\d[\\d ,–]*)$","Stagioni $1"],["^1 Folge$","1 episodio"],["^Vor (\\d+) Tagen$","$1 giorni fa"],["^Vor (\\d+) Wochen$","$1 settimane fa"],["^Vor (\\d+) Monaten$","$1 mesi fa"],["^Vor (\\d+) Jahren$","$1 anni fa"],["^Staffel (\\d+), Folge (\\d+)$","Stagione $1, episodio $2"],["^Staffel (\\d+), Folge (.+)$","Stagione $1, episodi $2"],["^Staffeln (.+)$","Stagioni $1"],["^Staffel (\\d+[,–].*)$","Stagioni $1"],["^Benachrichtigungen \\((\\d+\\+?) neu\\)$","Notifiche (nuove: $1)"],["^(1 Staffel|\\d+ Staffeln), (1 Folge|\\d+ Folgen)$","{1}, {2}"],["^Kommt am (\\d+)\\. Januar( \\d{4})?$","In arrivo: $1 gennaio$2"],["^Kommt am (\\d+)\\. Februar( \\d{4})?$","In arrivo: $1 febbraio$2"],["^Kommt am (\\d+)\\. März( \\d{4})?$","In arrivo: $1 marzo$2"],["^Kommt am (\\d+)\\. April( \\d{4})?$","In arrivo: $1 aprile$2"],["^Kommt am (\\d+)\\. Mai( \\d{4})?$","In arrivo: $1 maggio$2"],["^Kommt am (\\d+)\\. Juni( \\d{4})?$","In arrivo: $1 giugno$2"],["^Kommt am (\\d+)\\. Juli( \\d{4})?$","In arrivo: $1 luglio$2"],["^Kommt am (\\d+)\\. August( \\d{4})?$","In arrivo: $1 agosto$2"],["^Kommt am (\\d+)\\. September( \\d{4})?$","In arrivo: $1 settembre$2"],["^Kommt am (\\d+)\\. Oktober( \\d{4})?$","In arrivo: $1 ottobre$2"],["^Kommt am (\\d+)\\. November( \\d{4})?$","In arrivo: $1 novembre$2"],["^Kommt am (\\d+)\\. Dezember( \\d{4})?$","In arrivo: $1 dicembre$2"],["^(.+) · Bereit$","$1 · Pronto"],["^(.+) · Läuft: (.+)$","$1 · In riproduzione: $2"],["^(.+) · Pause: (.+)$","$1 · In pausa: $2"],["^Als Nächstes · S(\\d+):F(\\d+)$","Prossimo · S$1:E$2"],["^Weiterschauen · S(\\d+):F(\\d+)$","Continua a guardare · S$1:E$2"],["^Deutsch \\(nur fremde Stellen\\)$","Tedesco (solo parti straniere)"],["^Deutsch \\(für Hörgeschädigte\\)$","Tedesco (per non udenti)"],["^Deutsch (\\d\\.\\d|mono|stereo)$","Tedesco $1"],["^Englisch \\(nur fremde Stellen\\)$","Inglese (solo parti straniere)"],["^Englisch \\(für Hörgeschädigte\\)$","Inglese (per non udenti)"],["^Englisch (\\d\\.\\d|mono|stereo)$","Inglese $1"],["^Italienisch \\(nur fremde Stellen\\)$","Italiano (solo parti straniere)"],["^Italienisch \\(für Hörgeschädigte\\)$","Italiano (per non udenti)"],["^Italienisch (\\d\\.\\d|mono|stereo)$","Italiano $1"],["^Japanisch \\(nur fremde Stellen\\)$","Giapponese (solo parti straniere)"],["^Japanisch \\(für Hörgeschädigte\\)$","Giapponese (per non udenti)"],["^Japanisch (\\d\\.\\d|mono|stereo)$","Giapponese $1"],["^Französisch \\(nur fremde Stellen\\)$","Francese (solo parti straniere)"],["^Französisch \\(für Hörgeschädigte\\)$","Francese (per non udenti)"],["^Französisch (\\d\\.\\d|mono|stereo)$","Francese $1"],["^Spanisch \\(nur fremde Stellen\\)$","Spagnolo (solo parti straniere)"],["^Spanisch \\(für Hörgeschädigte\\)$","Spagnolo (per non udenti)"],["^Spanisch (\\d\\.\\d|mono|stereo)$","Spagnolo $1"],["^Türkisch \\(nur fremde Stellen\\)$","Turco (solo parti straniere)"],["^Türkisch \\(für Hörgeschädigte\\)$","Turco (per non udenti)"],["^Türkisch (\\d\\.\\d|mono|stereo)$","Turco $1"],["^(.+) ist dabei$","$1 si è unito"],["^(.+) ist gegangen$","$1 è uscito"],["^(\\d+) schauen zusammen$","$1 guardano insieme"],["^(.+) schaut gerade gemeinsam$","$1 sta guardando insieme"],["^(.+) \\(du\\)$","$1 (tu)"],["^Nr\\. (\\d+) der Top 10$","N. $1 nella Top 10"],["^Titel (\\d+) von (\\d+)$","Titolo $1 di $2"],["^Bewerten \\((.+)\\)$","Valuta ($1)"],["^Von (.+) gibt es hier noch nichts\\.$","Di $1 qui non c'è ancora nulla."],["^(\\d+) Jahre$","$1 anni"],["^(\\d+–\\d+) \\((\\d+) Jahre\\)$","$1 ($2 anni)"],["^Am (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","Il $1 {2}$3"],["^Kino ab (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","Al cinema dal $1 {2}$3"],["^Im Kino seit (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","Al cinema dal $1 {2}$3"],["^Start: (\\d+)\\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)( \\d{4})?$","Inizio: $1 {2}$3"],["^Neue Staffel (\\d+)$","Nuova stagione $1"],["^um (\\d\\d:\\d\\d)$","alle $1"],["^(.+) ist gerade nicht erreichbar$","$1 non è raggiungibile al momento"],["^Beginnt um (\\d\\d:\\d\\d) auf (.+)$","Inizia alle $1 su $2"],["^Sender (\\d+)$","Canale $1"],["^(So|Mo|Di|Mi|Do|Fr|Sa), (\\d+\\.\\d+\\.)$","{1}, $2"],["^(.+): Programm ansehen$","$1: guida TV"],["^(.+): Aufnehmen$","$1: registra"],["^(.+): Aufnahme abbrechen$","$1: annulla registrazione"],["^(.+): Aufnahme stoppen$","$1: ferma registrazione"],["^(.+): Abbrechen$","$1: annulla"],["^(.+) abspielen$","Riproduci $1"],["^(.+) löschen$","Elimina $1"],["^Folge (S\\d+:F\\d+)$","Episodio $1"],["^Wiedergabe stoppt in (\\d+) s$","La riproduzione si ferma tra $1 s"],["^Schlaf-Timer: (\\d+) Minuten$","Timer di spegnimento: $1 minuti"],["^Weil du „(.+)“ gesehen hast$","Perché hai guardato «$1»"],["^(Moonfin|Swiftly Player)-App$","App $1"],["^(\\d+) Folgen aus dem Verlauf gelöscht$","$1 episodi eliminati dalla cronologia"],["^Alle (\\d+) Folgen gelten dann als nicht gesehen\\.$","Tutti i $1 episodi risulteranno non visti."],["^Wird gelöscht … (\\d+) von (\\d+)$","Eliminazione … $1 di $2"],["^Wird wiederhergestellt … (\\d+) von (\\d+)$","Ripristino … $1 di $2"],["^noch bis (\\d\\d?:\\d\\d)$","fino alle $1"],["^(.+) · noch bis (\\d\\d?:\\d\\d)$","$1 · fino alle $2"],["^Handy \\((.+)\\)$","Telefono ($1)"],["^(.+) in meiner Liste$","{1} nella mia lista"],["^(.+?)(?:s|’) Gruppe$","Gruppo di $1"],["^(.+) \\(für Hörgeschädigte\\)$","{1} (per non udenti)"],["^(.+) \\(nur fremde Stellen\\)$","{1} (solo parti straniere)"],["^Mit (.+) und anderen$","Con $1 e altri"],["^Mit ([^,]+, .+)$","Con $1"]]}}, SP = null, spCode = 'de';
  var spAn = false, spMerk = Object.create(null), spMerkN = 0, spZahl = 0, SP_ATTR = ['title', 'aria-label', 'placeholder', 'alt'];
  function spKonto() { try { var s = (JSON.parse(localStorage.getItem('jellyfin_credentials')) || {}).Servers || [], i; for (i = 0; i < s.length; i++) { if (s[i].UserId && s[i].AccessToken) { return s[i]; } } } catch (e) {} return null; }
  function spSprache() { var k = spKonto(), s = ''; try { s = k ? localStorage.getItem(k.UserId + '-language') || '' : ''; } catch (e) {} s = (s || navigator.language || 'de').slice(0, 2).toLowerCase(); return s === 'de' || SP_ALLE[s] ? s : 'en'; }
  function spOrt() { return spCode === 'en' ? 'en-GB' : spCode; } /* für Datum und Sprachnamen */
  function spW(de, it, en) { return spCode === 'de' ? de : spCode === 'it' ? it : en; }
  /* ── Urheber-Hinweis (Copyright notice), bitte stehen lassen ── */
  var BF_REPO = 'https://github.com/blokify11/blokiflix';
  function bfVon() { return el('<p class="bf-von">© 2026 Blokiflix – ' + spW('entwickelt von', 'creato da', 'created by') + (tv() ? ' <b>blokify11</b><br>github.com/blokify11/blokiflix' : ' <a href="' + BF_REPO + '" target="_blank" rel="noopener">blokify11</a>') + '</p>'); }
  /* ── Texte ── */
  function spUe(k, tief) {
    var v, i, m, t; if (k.indexOf('\u00a0') >= 0) { k = k.replace(/\u00a0/g, ' '); } v = spMerk[k]; if (v !== undefined) { return v; } tief = tief || 0; v = k;
    if (Object.prototype.hasOwnProperty.call(SP.w, k)) { v = SP.w[k]; } else {
      for (i = 0; i < SP.m.length; i++) {
        m = SP.m[i][0].exec(k); if (!m) { continue; }
        v = SP.m[i][1].replace(/\$(\d)|\{(\d)\}/g, function (x, a, b) { return a ? m[a] || '' : tief < 12 ? spUe((m[b] || '').trim(), tief + 1) : m[b] || ''; }); break;
      }
      if (i === SP.m.length) { [' · ', ' • '].some(function (s) { if (k.indexOf(s) < 0) { return false; } v = k.split(s).map(function (x) { return spUe(x, tief + 1); }).join(s); return true; }); }
      if (v === k && k.indexOf(', ') > 0) { t = k.split(', '); if (t.every(function (x) { return Object.prototype.hasOwnProperty.call(SP.w, x); })) { v = t.map(function (x) { return SP.w[x]; }).join(', '); } } /* Genre-Listen */
    }
    if (++spMerkN > 5000) { spMerk = Object.create(null); spMerkN = 0; } spMerk[k] = v; if (v !== k && spMerk[v] === undefined) { spMerk[v] = v; } return v;
  }
  function spKnoten(n) {
    var t = n.nodeValue, k, u, p; if (!t || t.length < 2 || t.length > 500) { return; } k = t.trim(); if (k.length < 2) { return; }
    p = n.parentNode && n.parentNode.nodeName; if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA' || (p === 'SPAN' && n.parentNode.parentNode && n.parentNode.parentNode.className === 'tx' && !/(^| )lv-k( |$)/.test((n.parentNode.parentNode.parentNode || {}).className || ''))) { return; } /* .tx = getippter Suchtext am Fernseher, fremde Titel und Sätze; Live-TV-Kacheln (.lv-k) werden übersetzt */
    u = spUe(k); if (u !== k) { spZahl++; n.nodeValue = t.replace(k, function () { return u; }); }
  }
  function spAttr(e, a) { var t = e.getAttribute && e.getAttribute(a), u; if (!t) { return; } u = spUe(t.trim()); if (u !== t.trim()) { spZahl++; e.setAttribute(a, u); } }
  function spBaum(w) {
    if (w.nodeName === 'SCRIPT' || w.nodeName === 'STYLE') { return; }
    var l = document.createTreeWalker(w, 5, null, false), n = w; do { if (n.nodeType === 3) { spKnoten(n); } else if (n.nodeType === 1 && n.attributes.length) { for (var i = 0; i < 4; i++) { if (n.hasAttribute(SP_ATTR[i])) { spAttr(n, SP_ATTR[i]); } } } } while ((n = l.nextNode()));
  }
  function spNeu(l) {
    for (var i = 0, j, x; i < l.length; i++) {
      x = l[i]; if (x.type === 'characterData') { spKnoten(x.target); } else if (x.type === 'attributes') { spAttr(x.target, x.attributeName); }
      else { for (j = 0; j < x.addedNodes.length; j++) { if (x.addedNodes[j].nodeType === 3) { spKnoten(x.addedNodes[j]); } else if (x.addedNodes[j].nodeType === 1) { spBaum(x.addedNodes[j]); } } }
    }
  }
  /* ── Ein und aus ── */
  function spStart(code) {
    spCode = code; SP = SP_ALLE[code]; SP.m = SP.m.map(function (x) { return [new RegExp(x[0]), x[1]]; });
    spAn = true; H.setAttribute('data-bfl', code);
    new MutationObserver(spNeu).observe(H, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: SP_ATTR }); if (document.body) { spBaum(document.body); }
  }
  function spTakt() {
    var s; if (spTakt.neu) { return; } s = spSprache(); if (s === spCode) { return; }
    if (spAn || s === 'de') { spTakt.neu = true; location.reload(); return; } /* Sprache gewechselt */
    spStart(s);
  }
  function spGen(n) { return spAn ? spUe(n) : n; }
  spTakt();

  /* ═══ Eine Gerätenummer in den Apps ═══
     In den Apps (iPad, Android, LG) hat das Gerät zwei Nummern: die der App (NativeShell.AppHost.deviceId) und „_deviceId2“, die das Plugin Jellyfin Security
     bei der Anmeldung in den Kopf schreibt. Der Server ordnet die Nachrichten-Verbindung (/socket) der zweiten zu, alle Aufrufe der ersten: „Gruppe beigetreten“,
     Gruppenbefehle und „Auf Gerät übertragen“ kamen deshalb in den Apps nie an. Hier: überall die Nummer der Anmeldung; bei neuen Geräten gleich die der App. */
  function nuNummer(eigene) { var x = ''; try { x = localStorage.getItem('_deviceId2') || ''; if (!x && eigene) { x = String(eigene); localStorage.setItem('_deviceId2', x); } } catch (e) {} return x; }
  function nuApp() {
    var h = window.NativeShell && window.NativeShell.AppHost, alt; if (!h || typeof h.deviceId !== 'function') { return null; }
    if (!h.bfNummer) { alt = h.deviceId; h.deviceId = function () { var e = alt.apply(h, arguments); return e ? nuNummer(e) || e : e; }; h.bfNummer = true; }
    return h;
  }
  /* true = fertig. War Jellyfin schneller als wir, die schon vergebene Nummer nachtragen und dem Server noch einmal sagen, was das Gerät kann */
  function nummer() {
    var h = nuApp(), A = window.ApiClient, x; if (!A) { return false; } if (!h) { return true; }
    x = h.deviceId(); if (!x) { return false; } if (A._deviceId === x) { return true; } if (!A._deviceId) { return false; }
    A._deviceId = x; try { if (A._sdk && A._sdk.update) { A._sdk.update({ deviceInfo: { name: A.deviceName(), id: x } }); } } catch (e) {}
    return true;
  }
  (function () { var n = 0, uhr; if (nummer()) { return; } uhr = setInterval(function () { if (nummer() || ++n > 300) { clearInterval(uhr); } }, 60); })();

  /* ═══ Auswahllisten in eigenem Stil (Vorsilbe aw): das <select> bleibt Knopf und Datenquelle, nur das Aufklappen ist unseres.
     PC: Liste unter dem Knopf, schmaler Bildschirm: ganzer Bildschirm wie die Staffelauswahl (#bf-sta). Muss in build.py VOR
     allen Dateien mit eigenen Tastatur-Listenern stehen (Escape darf nur die Liste schliessen). ═══ */
  var aw = null, awBeobachtet = false, awZahl = 0;
  function awVerwaltung() { return /^#\/(dashboard|configurationpage|metadata)/.test(location.hash); }
  function awPasst(s) { return !!(s && s.tagName === 'SELECT' && !s.multiple && !(s.size > 1) && !s.disabled && !tv() && !awVerwaltung()); }
  function awMarken() {
    var l = document.getElementsByTagName('select'), n, s;
    for (n = 0; n < l.length; n++) { s = l[n]; if (!s.multiple && !(s.size > 1) && !tv() && !awVerwaltung()) { if (!s.classList.contains('bf-aw')) { s.classList.add('bf-aw'); s.setAttribute('aria-haspopup', 'listbox'); } } else if (s.classList.contains('bf-aw')) { s.classList.remove('bf-aw'); s.removeAttribute('aria-haspopup'); } }
  }
  function awTakt() {
    if (!awBeobachtet && window.MutationObserver && document.body && !tv()) { awBeobachtet = true; new MutationObserver(awMarken).observe(document.body, { childList: true, subtree: true }); }
    awMarken(); awMenues();
  }
  function awRein(t) { t = String(t || '').toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t; }
  function awText(e) { return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function awName(s) {
    var t = s.getAttribute('aria-label') || s.getAttribute('label') || '', l, p;
    if (!t && s.id) { l = document.querySelector('label[for="' + s.id + '"]'); t = awText(l); }
    if (!t) { for (p = s.parentNode; p && p.tagName !== 'LABEL' && p !== document.body; p = p.parentNode) {} if (p && p.tagName === 'LABEL') { l = p.querySelector('span'); t = awText(l); } }
    return t.replace(/:$/, '');
  }
  var AW_SPRACHEN = [[/^(ger|deu|de)$/i, 'Deutsch', 'german deutsch tedesco'], [/^(ita|it)$/i, 'Italienisch', 'italian italienisch italiano'], [/^(eng|en)$/i, 'Englisch', 'english englisch inglese']];
  function awDaten(s) {
    var l = [], gruppe = '';
    Array.prototype.forEach.call(s.options, function (o, n) {
      var g = o.parentNode.tagName === 'OPTGROUP' ? o.parentNode : null;
      if (o.hidden || o.style.display === 'none') { return; }
      l.push({ n: n, wert: o.value, text: awText(o) || o.label || '', aus: o.disabled || !!(g && g.disabled), gruppe: g ? g.label : '' });
    });
    return l;
  }
  function awHaeufig(d, jetzt) { /* Sprachlisten: oben die ueblichen; null = keine Sprachliste */
    var oben = [], drin = {};
    if (d.length < 20) { return null; }
    AW_SPRACHEN.forEach(function (a) { var x = d.filter(function (o) { return a[0].test(o.wert); })[0]; if (x) { x.such = a[2]; drin[x.n] = 1; oben.push({ n: x.n, wert: x.wert, text: a[1], aus: x.aus, such: a[2] }); } });
    if (oben.length < 2) { return null; }
    d.filter(function (o) { return o.n === jetzt; }).concat(d.filter(function (o) { return o.wert === ''; })).forEach(function (o) { /* Jellyfin fuehrt „Beliebige Sprache“ doppelt */
      if (!drin[o.n] && !oben.some(function (x) { return x.text === o.text; })) { drin[o.n] = 1; oben.push(o); }
    });
    return oben;
  }
  function awZu(fokus) {
    var a = aw; if (!a) { return; } aw = null; clearInterval(a.uhr); H.classList.remove('bf-aw-auf');
    if (a.e.parentNode) { a.e.parentNode.removeChild(a.e); }
    a.s.setAttribute('aria-expanded', 'false');
    if (fokus && a.s.isConnected) { try { a.s.focus({ preventScroll: true }); } catch (x) {} }
  }
  function awNimm(n) {
    var a = aw, s; if (!a) { return; } s = a.s; awZu(true);
    if (!s.isConnected || !s.options[n] || s.selectedIndex === n) { return; }
    s.selectedIndex = n;
    ['input', 'change'].forEach(function (t) { var e; try { e = new Event(t, { bubbles: true }); } catch (x) { e = document.createEvent('Event'); e.initEvent(t, true, false); } s.dispatchEvent(e); });
  }
  function awAlle() { return Array.prototype.slice.call(aw.li.querySelectorAll('[role="option"]:not([aria-disabled="true"])')); }
  function awZeigen(o) { /* Eintrag in die Mitte des Rollbereichs */
    var z = aw.roll, r, q; if (!o) { return; } r = o.getBoundingClientRect(); q = z.getBoundingClientRect(); z.scrollTop += r.top - q.top - (q.height - r.height) / 2;
  }
  function awFokus(o) { if (!o) { return; } try { o.focus({ preventScroll: true }); } catch (x) { o.focus(); } var z = aw.roll, r = o.getBoundingClientRect(), q = z.getBoundingClientRect(); if (r.top < q.top) { z.scrollTop -= q.top - r.top; } else if (r.bottom > q.bottom) { z.scrollTop += r.bottom - q.bottom; } }
  function awFuellen(such) {
    var a = aw, q = awRein(such).trim(), h = '', gr = '', jetzt = a.s.selectedIndex, l = a.daten, start;
    function zeile(o) { var an = o.n === jetzt; return '<div role="option" tabindex="-1" data-n="' + o.n + '" aria-selected="' + an + '"' + (o.aus ? ' aria-disabled="true"' : '') + '>' + icon('check') + '<b>' + esc(o.text) + '</b></div>'; }
    function liste(x) { gr = ''; x.forEach(function (o) { if (o.gruppe !== gr) { gr = o.gruppe; if (gr) { h += '<p class="aw-gr" role="presentation">' + esc(gr) + '</p>'; } } h += zeile(o); }); }
    if (q) {
      l = l.filter(function (o) { return (awRein(o.text) + ' ' + (o.such || '')).indexOf(q) >= 0; });
      start = l.filter(function (o) { var t = awRein(o.text); return t.indexOf(q) === 0 || (' ' + (o.such || '')).indexOf(' ' + q) >= 0; });
      l = start.concat(l.filter(function (o) { return start.indexOf(o) < 0; }));
      if (l.length) { liste(l); } else { h = '<p class="aw-nix" role="presentation">Nichts gefunden</p>'; }
    } else if (a.haeufig) {
      h = '<p class="aw-gr" role="presentation">Häufig</p>'; liste(a.haeufig); h += '<p class="aw-gr" role="presentation">Alle Sprachen</p>';
      liste(l.filter(function (o) { return o.wert !== '' && !a.haeufig.some(function (x) { return x.text === o.text; }); }));
    } else { liste(l); }
    a.li.innerHTML = h;
    if (a.drei) { a.li.style.gridTemplateRows = 'repeat(' + Math.ceil(a.li.children.length / 3) + ', auto)'; }
  }
  function awOrt() { /* PC: unter den Knopf, wenn dort kein Platz ist darueber */
    var a = aw, e = a.e, r = a.s.getBoundingClientRect(), B = window.innerWidth, Ho = window.innerHeight, unten = Ho - r.bottom - 10, oben = r.top - 10, soll, hoch, w;
    e.style.cssText = 'left:0px;top:0px;min-width:' + Math.round(Math.max(r.width, a.such ? 260 : 0)) + 'px';
    soll = Math.min(e.scrollHeight + 2, a.drei ? Ho * .72 : Math.min(420, Ho * .6)); hoch = unten < soll && oben > unten;
    w = e.offsetWidth; e.style.left = Math.round(Math.max(8, Math.min(r.left, B - w - 8))) + 'px';
    e.style.maxHeight = Math.round(Math.max(120, Math.min(soll, hoch ? oben : unten))) + 'px';
    if (hoch) { e.style.top = 'auto'; e.style.bottom = Math.round(Ho - r.top + 2) + 'px'; } else { e.style.top = Math.round(r.bottom + 2) + 'px'; }
    a.ort = [r.left, r.top, r.width];
  }
  function awAuf(s, tasten) {
    var gross, d, h, a, name, feld, an, warGleich = aw && aw.s === s;
    awZu(false); if (warGleich) { try { s.focus({ preventScroll: true }); } catch (x) {} return; }
    if (!awPasst(s) || !s.options.length) { return; }
    gross = window.innerWidth < 900; d = awDaten(s); name = awName(s);
    a = aw = { s: s, daten: d, gross: gross, haeufig: awHaeufig(d, s.selectedIndex), such: d.length >= 20, drei: !gross && !!(s.closest && s.closest('#bf-stoebern')), tipp: '', tippZeit: 0 };
    feld = a.such ? '<div class="aw-such">' + icon('search') + '<input type="text" autocomplete="off" spellcheck="false" placeholder="Suchen" aria-label="Suchen"></div>' : '';
    h = feld + '<div class="aw-li" role="listbox" id="aw-li' + (++awZahl) + '"></div>';
    if (gross) { a.e = el('<div id="bf-sta" class="aw-s"><div class="innen">' + (name ? '<p class="aw-titel">' + esc(name) + '</p>' : '') + h + '</div><button type="button" aria-label="Schließen">' + icon('close') + '</button></div>'); }
    else { a.e = el('<div class="stl aw-l' + (a.drei ? ' aw-drei' : '') + (a.such ? ' aw-lang' : '') + '">' + h + '</div>'); }
    a.li = a.e.querySelector('.aw-li'); a.li.setAttribute('aria-label', name || 'Auswahl'); a.roll = gross ? a.e.firstChild : a.e;
    awFuellen(''); if (tasten) { a.e.classList.add('tasten'); } document.body.appendChild(a.e); if (!gross) { awOrt(); } else { a.ort = null; }
    H.classList.add('bf-aw-auf'); s.setAttribute('aria-expanded', 'true');
    a.e.addEventListener('click', function (e) {
      var o = e.target.closest('[role="option"]'); e.stopPropagation(); if (aw !== a) { return; }
      if (o) { e.preventDefault(); if (o.getAttribute('aria-disabled') !== 'true') { awNimm(+o.getAttribute('data-n')); } } else if (gross && !e.target.closest('.aw-such')) { awZu(true); }
    });
    ['mousedown', 'mouseup', 'touchstart', 'touchend', 'pointerdown', 'pointerup', 'wheel'].forEach(function (t) { a.e.addEventListener(t, function (e) { e.stopPropagation(); }, t === 'touchstart' || t === 'wheel' ? { passive: true } : false); });
    var inp = a.e.querySelector('input');
    if (inp) { inp.addEventListener('input', function () { awFuellen(inp.value); a.roll.scrollTop = 0; }); }
    an = a.li.querySelector('[aria-selected="true"]') || a.li.querySelector('[role="option"]');
    if (a.haeufig) { a.roll.scrollTop = 0; } else { awZeigen(an); }
    if (inp && !gross) { inp.focus(); } else if (an) { try { an.focus({ preventScroll: true }); } catch (x) {} }
    a.uhr = setInterval(function () {
      if (aw !== a) { clearInterval(a.uhr); return; }
      if (!s.isConnected || !s.offsetWidth) { awZu(false); }
    }, 150);
  }
  function awBewegt() { var r; if (!aw || aw.gross || !aw.ort) { return; } r = aw.s.getBoundingClientRect(); if (Math.abs(r.left - aw.ort[0]) > 2 || Math.abs(r.top - aw.ort[1]) > 2) { awZu(false); } }
  document.addEventListener('scroll', function (e) { if (aw && !aw.e.contains(e.target)) { awBewegt(); } }, true);
  window.addEventListener('resize', function () { if (aw && !aw.gross) { awZu(false); } });
  window.addEventListener('popstate', function () { awZu(false); });
  window.addEventListener('hashchange', function () { awZu(false); });
  window.addEventListener('mousedown', function (e) {
    var t = e.target, s = t && (t.tagName === 'SELECT' ? t : t.tagName === 'OPTION' ? t.parentNode : null);
    if (aw && aw.e.contains(t)) { return; }
    if (e.button === 0 && s && awPasst(s)) { e.preventDefault(); try { s.focus({ preventScroll: true }); } catch (x) {} awAuf(s); return; }
    if (aw && !aw.gross) { if (aw.s.parentNode.contains(t) && awTrifft(aw.s, e)) { e.preventDefault(); return; } awZu(false); }
  }, true);
  function awTrifft(s, e) { var r = s.getBoundingClientRect(); return r.width > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
  window.addEventListener('click', function (e) { /* Touch: das Select laesst Tipps durch (pointer-events: none) -> hier am Elternteil abfangen; dazu Beschriftungen */
    var t = e.target, s = null, lab, l, n, x;
    if (!t || !t.closest || tv() || awVerwaltung() || (aw && aw.e.contains(t))) { return; }
    if (t.tagName === 'SELECT') { if (awPasst(t)) { e.preventDefault(); e.stopPropagation(); } return; } /* Maus: schon beim mousedown erledigt */
    lab = t.closest('label'); if (lab && lab.control && lab.control.tagName === 'SELECT') { s = lab.control; }
    if (!s) {
      l = document.getElementsByTagName('select');
      for (n = 0; n < l.length && !s; n++) { x = l[n]; if (x.classList.contains('bf-aw') && (t.contains(x) || x.parentNode.contains(t)) && awTrifft(x, e)) { s = x; } }
    }
    if (s && awPasst(s)) { e.preventDefault(); e.stopPropagation(); awAuf(s); }
  }, true);
  window.addEventListener('keydown', function (e) {
    var k = e.key, a = aw, f = document.activeElement, l, n, o, imFeld, z;
    if (e.ctrlKey || e.metaKey) { return; }
    if (!a) {
      if (awPasst(f) && ['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].indexOf(k) >= 0) { e.preventDefault(); e.stopImmediatePropagation(); awAuf(f, true); }
      return;
    }
    if (k === 'Tab') { awZu(true); return; }
    a.e.classList.add('tasten'); /* Fokusrahmen nur bei Tastaturbedienung */
    e.stopImmediatePropagation();
    if (k === 'Escape' || k === 'Esc' || k === 'F4') { e.preventDefault(); awZu(true); return; }
    imFeld = f && f.tagName === 'INPUT' && a.e.contains(f); l = awAlle(); n = l.indexOf(f);
    if (k === 'ArrowDown' || k === 'ArrowUp' || ((k === 'ArrowLeft' || k === 'ArrowRight') && a.drei && !imFeld) || ((k === 'Home' || k === 'End') && !imFeld)) {
      e.preventDefault(); if (!l.length) { return; }
      z = a.drei ? Math.ceil(a.li.children.length / 3) : 0;
      if (k === 'Home') { n = 0; } else if (k === 'End') { n = l.length - 1; } else if (k === 'ArrowRight') { n = Math.min(l.length - 1, n + z); } else if (k === 'ArrowLeft') { n = Math.max(0, n - z); }
      else if (n < 0) { o = a.li.querySelector('[aria-selected="true"]'); n = a.such && a.e.querySelector('input').value ? 0 : Math.max(0, l.indexOf(o)); }
      else { n = (n + (k === 'ArrowDown' ? 1 : -1) + l.length) % l.length; }
      awFokus(l[n]); return;
    }
    if (k === 'Enter' || (k === ' ' && !imFeld && !(a.tipp && Date.now() - a.tippZeit < 700))) {
      if (f && f.tagName === 'BUTTON' && a.e.contains(f)) { return; } e.preventDefault();
      o = n >= 0 ? l[n] : imFeld && f.value ? l[0] : null; if (o) { awNimm(+o.getAttribute('data-n')); } return;
    }
    if (!imFeld && k.length === 1 && !e.altKey) { /* Tippen springt zum passenden Eintrag; bei Suchfeld dorthin schreiben */
      if (a.such) { o = a.e.querySelector('input'); o.focus(); return; }
      e.preventDefault(); if (Date.now() - a.tippZeit > 700) { a.tipp = ''; } a.tipp += awRein(k); a.tippZeit = Date.now();
      o = l.filter(function (x) { return awRein(awText(x.querySelector('b'))).indexOf(a.tipp) === 0; })[0]; awFokus(o);
    }
  }, true);

  /* Jellyfins eigene Menues am schmalen Bildschirm (ganzer Bildschirm): weisses X dazu, sonst kaeme man nicht heraus */
  function awKreuz(wo, zu) {
    var b = el('<button type="button" class="aw-x" aria-label="Schließen">' + icon('close') + '</button>'); b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); zu(); }; wo.appendChild(b);
  }
  function awMenues() {
    if (tv() || window.innerWidth >= 900 || H.classList.contains('bf-za-an') || H.classList.contains('bf-za-tv')) { return; }
    Array.prototype.forEach.call(document.querySelectorAll('.actionSheet.opened'), function (s) {
      if (s.bfAw) { return; } s.bfAw = true;
      var zu = function () { if (s.parentNode) { s.parentNode.dispatchEvent(new MouseEvent('contextmenu', { bubbles: false, cancelable: true })); } };
      if (!s.querySelector('.btnCloseActionSheet')) { awKreuz(s, zu); }
      s.addEventListener('click', function (e) { if (e.target === s || /(^|\s)(actionSheetContent|actionSheetScroller)(\s|$)/.test(String(e.target.className))) { zu(); } });
    });
    Array.prototype.forEach.call(document.querySelectorAll('.MuiMenu-root:not(#app-user-menu)'), function (m) {
      if (m.querySelector(':scope > .aw-x')) { return; }
      awKreuz(m, function () { var b = m.querySelector('.MuiBackdrop-root'); if (b) { b.click(); } });
    });
  }
  if (window.MutationObserver) { new MutationObserver(function () { if (document.querySelector('.actionSheet.opened, .MuiMenu-root')) { setTimeout(awMenues, 30); } }).observe(document.documentElement, { childList: true, subtree: true }); }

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

  /* ═══ Vorspann als Teil des Films ═══
     Das Plugin „Local Intros“ liefert den Vorspann als eigenes Video vor dem Film (eigener Titel, eigene Zeitleiste, Ladepause danach).
     Hier: Ebene über dem Player, der Film lädt darunter schon und wartet; danach weiche Überblendung. Für Jellyfin gibt es nur den Film.
     Bedienung wie beim Film: eigene Leiste vb* an genau derselben Stelle, anhalten statt überspringen.
     Wie aus einem Stück: die Zeit läuft im Vorspann mit und zählt im Film weiter (bf-plus); der Film läuft einmal stumm an, damit Jellyfin seine Player-Seite schon unter dem Vorspann aufbaut, und wartet dann.
     Fernseher + iPhone/iPad können keine zwei Videos zugleich -> dort bleibt das Video in der Reihe, Leiste zeigt schon den Film (bf-vorspann), der Film wird währenddessen beim Server bestellt (vw*). */
  var vs = null, vsInfo = null, VS_EINZELN = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /* Ist dieser Titel ein Vorspann? Auf anderen Geräten nur am Namen zu erkennen: „intro“, „vorspann“ oder „preroll“ */
  var vsIds = {};
  function vsIst(i) { return !!i && (!!vsIds[i.Id] || (i.Type === 'Video' && /(^|[^a-z])(intro|vorspann|pre-?roll)([^a-z]|$)/i.test(i.Name || ''))); }
  function vsHaken() {
    var A = window.ApiClient; if (!A || !A.getIntros || A.bfVs) { return; } var alt = A.getIntros; A.bfVs = true;
    A.getIntros = function (film) {
      return alt.apply(A, arguments).then(function (r) {
        var i = (r && r.Items || [])[0]; (r && r.Items || []).forEach(function (x) { vsIds[x.Id] = 1; }); if (!i || (i.RunTimeTicks || 0) > 3e8) { return r; } /* länger als 30 s: Jellyfin spielt ihn als eigenes Video */
        vsInfo = { id: i.Id, d: (i.RunTimeTicks || 0) / 1e7, film: film, titel: '', lang: 0 }; vbFilm(A, vsInfo);
        if (tv() || VS_EINZELN || (window.NativeShell && !(typeof apEigen === 'function' && apEigen()))) { return r; }
        try { vsStart(A, i); } catch (e) { vsWeg(); }
        return { Items: r.Items.filter(function (x) { return x !== i; }), TotalRecordCount: r.Items.length - 1 };
      });
    };
  }
  function vsStart(A, i) {
    vsWeg(); var w = el('<div id="bf-vs"><video playsinline disablepictureinpicture></video><i class="kr"></i></div>'), v = w.querySelector('video'), l = parseFloat(localStorage.getItem('volume')), p;
    vs = { w: w, v: v, halt: true, film: null, t: Date.now(), steht: false, uhr: setTimeout(function () { if (vs && vs.v === v && !v.currentTime && !vs.steht) { vsFrei(); } }, 4000), ende: setTimeout(vsFrei, Math.max(11000, (i.RunTimeTicks || 0) / 1e4 + 6000)) };
    v.volume = l >= 0 && l <= 1 ? l : 1; v.onended = v.onerror = vsFrei; vbBau(vs); v.ontimeupdate = v.onseeked = function () { if (vs && vs.v === v) { vbLauf(vs); } };
    v.src = A.getUrl('Videos/' + i.Id + '/stream.mp4', { static: true, mediaSourceId: i.Id, ApiKey: A.accessToken() }); document.body.appendChild(w); H.classList.add('bf-vorspann');
    p = v.play(); if (p && p.then) { p.then(null, function () { if (vs && vs.v === v && !vs.steht) { vsFrei(); } }); }
  }
  /* ── Leiste während des Vorspanns, deckungsgleich mit der des Films ── */
  function vbZeit(s) { s = Math.max(0, Math.floor(s)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, k = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (k < 10 ? '0' : '') + k; }
  function vbFilm(A, n) {
    if (!n.film) { return; } var d = document.getElementById('bf-d'), i = d && d.bfItem;
    function da(t) { if (!t) { return; } n.titel = t.Name || ''; n.lang = (t.RunTimeTicks || 0) / 1e7; if (vs) { vbText(vs); } var e = document.querySelector('.bf-vorspann .bf-o .tt b'); if (e && !e.textContent) { e.textContent = n.titel; } }
    if (i && i.Id === n.film) { da(i); } else { A.getItem(A.getCurrentUserId(), n.film).then(da, function () {}); }
  }
  function vbText(x) { var q = x.w.querySelector('.tt b'); if (!q || !vsInfo) { return; } q.textContent = vsInfo.titel; vbLauf(x); }
  function vbRest(t) { return vsInfo && vsInfo.lang ? vbZeit(vsInfo.lang + Math.max(0, vsInfo.d - (t || 0))) : ''; }
  function vbLauf(x) {
    var t = x.v.currentTime || 0, q = x.w.querySelector('.po'); if (!q) { return; } q.textContent = vbZeit(t); x.w.querySelector('.re').textContent = vbRest(t);
    if (vsInfo && vsInfo.lang) { x.w.querySelector('.li b').style.left = 100 * t / (vsInfo.lang + vsInfo.d) + '%'; }
    if (x.offen) { vbPillen(x); } if (x.offen && !x.gezeigt && vsInfo && vsInfo.d - t < .6 && x.w.classList.contains('zeig')) { x.gezeigt = true; osdZeig(); }
  }
  /* Die Knöpfe unter der Zeitleiste (Sprache, Untertitel, Zahnrad) gibt es darunter schon: Abbild davon zeigen, ein Klick startet den Film und drückt dann den echten */
  function vbPillen(x) {
    var o = !H.classList.contains('layout-mobile') && document.querySelector('#videoOsdPage:not(.hide) .bf-o .pi'), r, k; if (!o || !o.children.length || x.pi === o.innerHTML) { return; } r = o.getBoundingClientRect(); if (!r.width) { return; }
    x.pi = o.innerHTML; k = x.w.querySelector('.vbp'); if (k) { k.parentNode.removeChild(k); } k = el('<div class="vbp bf-o"><div class="pi"></div></div>'); k.firstChild.innerHTML = x.pi; k.style.left = r.left + 'px'; k.style.top = r.top + 'px'; k.style.width = r.width + 'px'; k.style.height = r.height + 'px';
    Array.prototype.forEach.call(k.firstChild.children, function (b, i) { b.onclick = function () { x.klick = i; vsFrei(); }; }); x.w.appendChild(k);
  }
  /* Im Film zählt die Zeit dort weiter, wo der Vorspann aufgehört hat; fällt weg, sobald gesprungen wird oder nach einer Minute bei unsichtbarer Leiste */
  var vbPlus = 0, vbPlusT = 0;
  function vbPlusAn(s) { vbPlus = s; vbPlusT = Date.now(); H.classList.toggle('bf-plus', !!s); if (s) { vbPlusText(0); } }
  function vbPlusText(t) { Array.prototype.forEach.call(document.querySelectorAll('.osdPositionText'), function (e) { e.setAttribute('data-bf', vbZeit(t + vbPlus)); }); }
  /* Jellyfins Leiste unter dem Vorspann hervorholen, wenn unsere gerade zu sehen ist: dann bleibt sie beim Wechsel einfach stehen */
  function osdZeig() { if (!window.PointerEvent) { return; } [8, 60, 8].forEach(function (n) { document.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true, clientX: n, clientY: n, screenX: n, screenY: n })); }); }
  function vbBau(x) {
    var w = x.w, v = x.v, k, r = null;
    k = el('<div class="vb"><div class="dk"></div><button type="button" class="zu" aria-label="Zurück">' + icon('arrow_back') + '</button><button type="button" class="vo" aria-label="Von vorn">' + icon('replay') + '<i>Von vorn</i></button><div class="tt"><b></b></div>' +
      '<button type="button" class="zr" aria-label="10 Sekunden zurück">' + icon('replay_10') + '</button><button type="button" class="pp" aria-label="Pause">' + icon('pause') + '</button><button type="button" class="vr" aria-label="10 Sekunden vor">' + icon('forward_10') + '</button>' +
      '<div class="zl"><span class="po">0:00</span><div class="li"><b></b></div><span class="re"></span></div><div class="un"><span>' + icon('lock_open') + '<i>Bildschirmsperre</i></span><span>' + icon('subtitles') + '<i>Audio und Untertitel</i></span></div>' +
      '<div class="lt"><button type="button" class="la" aria-label="Ton aus">' + icon('volume_up') + '</button><input type="range" min="0" max="100" aria-label="Lautstärke"></div><button type="button" class="vv" aria-label="Vollbild">' + icon('fullscreen') + '</button></div>');
    w.appendChild(k); vbText(x); r = k.querySelector('.lt input'); r.value = Math.round(v.volume * 100); vbTon(x);
    k.querySelector('.zu').onclick = vsAbbruch; k.querySelector('.pp').onclick = function () { vbPause(); };
    k.querySelector('.vo').onclick = k.querySelector('.zr').onclick = function () { v.currentTime = 0; vbUhr(x); vbZeig(); }; k.querySelector('.vr').onclick = vsFrei;
    k.querySelector('.li').onclick = function (e) { var b = this.getBoundingClientRect(), a = (e.clientX - b.left) / b.width; if (a < .004) { v.currentTime = 0; vbUhr(x); } else { x.sprung = Math.min(a, .99); vsFrei(); } };
    r.oninput = function () { vbLaut(x, this.value / 100, false); }; k.querySelector('.la').onclick = function () { vbLaut(x, v.volume, !v.muted); }; k.querySelector('.vv').onclick = vbVoll;
    w.addEventListener('touchstart', function () { x.finger = Date.now(); }, true);
    w.addEventListener('mousemove', function (e) { if (x.finger && Date.now() - x.finger < 900) { return; } if (x.mx == null) { x.mx = e.clientX; x.my = e.clientY; return; } if (Math.abs(e.clientX - x.mx) + Math.abs(e.clientY - x.my) > 10) { x.mx = e.clientX; x.my = e.clientY; vbZeig(); } });
    w.onclick = function (e) {
      /* der Pause-Knopf tauscht sein Symbol: das angetippte Zeichen hängt dann nicht mehr in der Seite */
      if (vs !== x || !x.halt || Date.now() - x.t < 350 || !w.contains(e.target)) { return; } var b = e.target.closest('button, .li, .lt'); if (b) { vbZeig(); return; }
      if (x.finger && Date.now() - x.finger < 900) { if (w.classList.contains('zeig')) { vbZu(x); } else { vbZeig(); } } else { vbPause(); }
    };
    w.ondblclick = function (e) { if (!e.target.closest('button, .li, .lt') && !(x.finger && Date.now() - x.finger < 1200)) { vbVoll(); } };
  }
  function vbZu(x) { clearTimeout(x.leise); x.w.classList.remove('zeig'); }
  function vbZeig() { var x = vs; if (!x || !x.halt) { return; } x.w.classList.add('zeig'); clearTimeout(x.leise); x.leise = setTimeout(function () { if (!x.steht) { vbZu(x); } }, 3500); }
  function vbUhr(x) { clearTimeout(x.ende); if (!x.steht) { x.ende = setTimeout(vsFrei, (Math.max(0, (vsInfo && vsInfo.d || 6) - x.v.currentTime) + 5) * 1000); } }
  function vbPause() {
    var x = vs, p; if (!x || !x.halt) { return; } x.steht = !x.steht; if (x.steht) { x.v.pause(); } else { p = x.v.play(); if (p && p.then) { p.then(null, function () { if (vs === x && !x.steht) { vsFrei(); } }); } }
    vbUhr(x); x.w.querySelector('.pp').innerHTML = icon(x.steht ? 'play_arrow' : 'pause'); vbZeig();
  }
  function vbLaut(x, l, stumm) { x.v.volume = l; x.v.muted = stumm; if (x.film) { x.film.volume = l; if (x.halt && x.stumm != null) { x.stumm = stumm; } else { x.film.muted = stumm; } } else { x.laut = [l, stumm]; } try { localStorage.setItem('volume', l); } catch (e) {} x.w.querySelector('.lt input').value = Math.round(l * 100); vbTon(x); vbZeig(); }
  function vbTon(x) { x.w.querySelector('.la').innerHTML = icon(x.v.muted || !x.v.volume ? 'volume_off' : 'volume_up'); }
  function vbVoll() { var e = document.documentElement, p; if (document.fullscreenElement || document.webkitFullscreenElement) { p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else if (e.requestFullscreen || e.webkitRequestFullscreen) { p = (e.requestFullscreen || e.webkitRequestFullscreen).call(e); } if (p && p.then) { p.then(null, function () {}); } }
  /* Klick auf die Zeitleiste im Vorspann: erst wenn der Film läuft, an die Stelle springen (Jellyfins eigener Regler), so lange bleibt es dunkel */
  function vbSprung(x) {
    if (x.springt) { return; } x.springt = true; var n = 0, u = setInterval(function () {
      var r = document.querySelector('#videoOsdPage:not(.hide) .osdPositionSlider'); if (vs !== x) { clearInterval(u); return; } if (!r && n++ < 40) { return; } clearInterval(u);
      if (r) { r.value = x.sprung * 100; r.dispatchEvent(new Event('change', { bubbles: true })); } setTimeout(function () { if (vs === x) { vsWeg(true); } }, 700);
    }, 100);
  }
  /* War die Leiste beim Wechsel nicht zu sehen, lässt sich auch die von Jellyfin nicht blicken: sonst merkt man, dass ein neues Video anfängt. Die erste Eingabe zeigt sie sofort. */
  var ruhig = null;
  function vsRuhig() {
    if (ruhig) { ruhig.t = Date.now(); return; } var x = ruhig = { t: Date.now(), m: null }; H.classList.add('bf-ruhig');
    x.uhr = setInterval(function () { var d = Date.now() - x.t, o = document.querySelector('#videoOsdPage:not(.hide) .videoOsdBottom'); if (d > 9000 || (d > 2500 && (!o || o.classList.contains('videoOsdBottom-hidden') || o.classList.contains('hide')))) { ruhigAus(); } }, 250);
  }
  function ruhigAus() { if (!ruhig) { return; } clearInterval(ruhig.uhr); ruhig = null; H.classList.remove('bf-ruhig'); }
  var ruhigFinger = 0;
  ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'mousemove', 'keydown'].forEach(function (n) {
    window.addEventListener(n, function (e) {
      if (ruhigFinger && Date.now() - ruhigFinger < 600 && n !== 'keydown' && n !== 'mousemove') { e.stopImmediatePropagation(); return; } if (!ruhig || vs) { return; }
      if (n === 'mousemove') { if (!ruhig.m) { ruhig.m = [e.clientX, e.clientY]; return; } if (Math.abs(e.clientX - ruhig.m[0]) + Math.abs(e.clientY - ruhig.m[1]) < 10) { return; } }
      /* Finger: Jellyfin hält seine Leiste für sichtbar und würde sie mit diesem Tippen schließen -> das Tippen nur zum Zeigen benutzen */
      var o = document.querySelector('#videoOsdPage:not(.hide) .videoOsdBottom'); if ((n === 'touchstart' || (n === 'pointerdown' && e.pointerType === 'touch')) && o && !o.classList.contains('videoOsdBottom-hidden')) { ruhigFinger = Date.now(); e.stopImmediatePropagation(); }
      ruhigAus();
    }, true);
  });
  /* Film loslassen; die Ebene bleibt, bis er wirklich läuft */
  function vsFrei() {
    if (!vs || !vs.halt) { return; } var x = vs, p; x.halt = false; clearTimeout(x.uhr); clearTimeout(x.ende); clearTimeout(x.leise); x.v.pause(); if (x.film && x.stumm != null) { x.film.muted = x.abbruch ? true : x.stumm; } if (x.w.classList.contains('zeig')) { osdZeig(); }
    x.uhr = setTimeout(function () { if (vs === x && !x.abbruch) { vsWeg(); } }, 9000); setTimeout(function () { x.w.classList.add('laedt'); }, 900);
    if (x.film && x.film.paused) { p = x.film.play(); if (p && p.then) { p.then(null, function () { if (vs === x && !x.abbruch) { vsWeg(); } }); } }
  }
  function vsWeg(weich) {
    if (!vs) { return; } var x = vs; vs = null; clearTimeout(x.uhr); clearTimeout(x.ende); clearTimeout(x.leise); if (weich && !x.abbruch && !x.w.classList.contains('zeig')) { vsRuhig(); } if (weich && !x.abbruch && !x.sprung && vsInfo) { vbPlusAn(vsInfo.d); } H.classList.remove('bf-vorspann'); x.v.onended = x.v.onerror = x.v.ontimeupdate = x.v.onseeked = null;
    if (weich && !x.abbruch && x.klick != null) { setTimeout(function () { var o = document.querySelector('#videoOsdPage:not(.hide) .bf-o .pi'), b = o && o.children[x.klick]; if (b) { b.click(); } }, 500); }
    function raus() { x.v.pause(); x.v.removeAttribute('src'); x.v.load(); if (x.w.parentNode) { x.w.parentNode.removeChild(x.w); } }
    if (weich) { x.w.classList.add('weg'); setTimeout(raus, 450); } else { raus(); }
  }
  ['play', 'playing', 'pause', 'timeupdate', 'waiting', 'error', 'volumechange', 'seeking', 'ended'].forEach(function (n) {
    window.addEventListener(n, function (e) {
      var f = e.target, x = vs; if (!f || f.tagName !== 'VIDEO') { return; }
      if (!x) {
        if (vbPlus && f.classList.contains('htmlvideoplayer')) { if (n === 'timeupdate') { vbPlusText(f.currentTime); if (f.currentTime > 60 && !osdDa()) { vbPlusAn(0); } } else if (n === 'seeking' && Date.now() - vbPlusT > 2000) { vbPlusAn(0); } }
        if (vsInfo && (n === 'playing' || n === 'play')) { vsWechsel(vsIst(f)); if (n === 'playing') { if (vsIst(f)) { vwStart(); } else { H.classList.remove('bf-naht'); } } }
        if (n === 'ended' && vsInfo && vsIst(f)) { H.classList.add('bf-naht'); setTimeout(function () { H.classList.remove('bf-naht'); }, 2000); } return;
      }
      if (f === x.v || !f.classList.contains('htmlvideoplayer')) { return; }
      if (n === 'error') { vsWeg(); return; } x.film = f; if (x.laut) { f.volume = x.laut[0]; f.muted = x.laut[1]; x.laut = null; }
      if (x.halt) {
        /* Der erste Start darf bis zu Jellyfin durch (stumm): dann öffnet und baut es die Player-Seite jetzt schon. Sofort danach steht der Film und lädt weiter vor. */
        if (!x.offen && n === 'play') { if (x.stumm == null) { x.stumm = f.muted; } f.muted = true; return; }
        if (!x.offen && n === 'playing') { x.offen = true; setTimeout(function () { if (vs === x && x.halt) { f.pause(); } }, 0); return; }
        e.stopImmediatePropagation(); if (x.offen && !f.paused && n !== 'volumechange') { f.pause(); }
      } else if (n === 'playing') { if (x.sprung) { vbSprung(x); } else if (!x.abbruch) { vsWeg(true); } }
    }, true);
  });
  function osdDa() { var o = document.querySelector('#videoOsdPage:not(.hide) .videoOsdBottom'); return !!o && !o.classList.contains('videoOsdBottom-hidden') && !o.classList.contains('hide'); }
  /* Fernseher/iPhone: Vorspann ist dort ein eigenes Video in der Reihe */
  function vsWechsel(an) {
    var war = H.classList.contains('bf-vorspann'), o = document.querySelector('#videoOsdPage:not(.hide) .videoOsdBottom'); if (an === war) { return; }
    H.classList.toggle('bf-vorspann', an); vbPlusAn(an ? 0 : vsInfo.d); if (an || ruhig || !o || o.classList.contains('videoOsdBottom-hidden')) { vsRuhig(); }
  }
  function vsIst(f) { return !!vsInfo && ((f.currentSrc || '').indexOf(vsInfo.id) >= 0 || (vsInfo.d > 0 && Math.abs((f.duration || 0) - vsInfo.d) < .25)); }
  window.addEventListener('keydown', function (e) {
    if (!vs || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) { return; } e.stopImmediatePropagation(); e.preventDefault(); var x = vs, k = e.key, l = x.v.volume; if (!x.halt || Date.now() - x.t < 350) { return; }
    if (k === 'ArrowUp' || k === 'ArrowDown') { vbLaut(x, Math.max(0, Math.min(1, Math.round(l * 20 + (k === 'ArrowUp' ? 1 : -1)) / 20)), false); return; } if (e.repeat) { return; }
    if (/^( |Spacebar|Enter|k|K|MediaPlayPause|Pause)$/.test(k)) { vbPause(); } else if (k === 'Escape' || k === 'Backspace') { vsAbbruch(); } else if (/^(ArrowRight|l|L|MediaFastForward|MediaTrackNext)$/.test(k)) { vsFrei(); }
    else if (/^(ArrowLeft|j|J|Home|MediaRewind)$/.test(k)) { x.v.currentTime = 0; vbUhr(x); vbZeig(); } else if (/^m$/i.test(k)) { vbLaut(x, l, !x.v.muted); } else if (/^f$/i.test(k)) { vbVoll(); } else { vbZeig(); }
  }, true);
  /* Zurück während des Vorspanns: der Film ist schon angefordert -> stumm starten lassen, sofort wieder beenden, solange bleibt es dunkel */
  /* Kommt "Zurück", während Jellyfins Seite noch aufgeht, läge sie danach über der Startseite: den Schritt vor Jellyfin abfangen, wieder vorgehen und erst zurück, wenn sie fertig ist */
  window.addEventListener('popstate', function (e) {
    var x = vs, da = /^#\/video/.test(location.hash); if (x && x.vor) { x.vor = false; e.stopImmediatePropagation(); return; }
    if (x && x.offen && !x.abbruch && !da && !H.classList.contains('bf-osd')) { x.vor = true; e.stopImmediatePropagation(); history.forward(); } vsAbbruch();
  }, true);
  function vsAbbruch() {
    if (!vs || vs.abbruch) { return; } var x = vs; x.abbruch = Date.now(); x.v.style.visibility = 'hidden'; if (x.film) { x.film.muted = true; }
    if (x.offen) {
      x.halt = false; clearTimeout(x.uhr); clearTimeout(x.ende); clearTimeout(x.leise); x.v.pause();
      /* Erst zurück, wenn Jellyfins Seite fertig ist (sonst räumt sie den Film nicht weg); bleibt er trotzdem stehen, ausdrücklich beenden */
      x.uhr = setInterval(function () {
        if (vs !== x) { clearInterval(x.uhr); return; } var da = /^#\/video/.test(location.hash), t = Date.now() - x.abbruch, m;
        if (x.vor && t < 1500) { return; } if (da && !x.zurueck && (H.classList.contains('bf-osd') || t > 1500)) { x.zurueck = true; history.back(); return; }
        if (!da && !x.weg) { x.weg = Date.now(); } if (x.weg && !x.stopp && Date.now() - x.weg > 700 && document.querySelector('video.htmlvideoplayer')) { x.stopp = true; try { m = tlMgr(); m.stop(m.getCurrentPlayer()); } catch (e) {} }
        if ((!/^#\/video/.test(location.hash) && !document.querySelector('video.htmlvideoplayer')) || t > 5000) { clearInterval(x.uhr); vsWeg(true); }
      }, 60); return;
    }
    vsFrei(); clearTimeout(x.uhr);
    x.uhr = setInterval(function () {
      var f = document.querySelector('video.htmlvideoplayer'), da = /^#\/video/.test(location.hash); if (f && !x.zurueck) { f.muted = true; }
      if (vs !== x) { clearInterval(x.uhr); return; }
      if (da && !x.zurueck) { x.seit = x.seit || Date.now(); if (H.classList.contains('bf-osd') && Date.now() - x.seit > 700) { x.zurueck = true; history.back(); } }
      if ((x.zurueck && !da) || Date.now() - x.abbruch > 12000) { clearInterval(x.uhr); setTimeout(function () { var g = document.querySelector('video.htmlvideoplayer'); if (g) { g.muted = false; } if (vs === x) { vsWeg(true); } }, 250); }
    }, 100);
  }
  /* ── Film vorbestellen ──
     PC/Handy: der Film wird schon beim Start angefordert; kürzere Stücke, damit das erste nicht so lange lädt, und 20 statt 6 s Vorrat.
     Fernseher/iPhone: Jellyfin fragt erst nach dem Vorspann. Darum während des Vorspanns dieselbe Anfrage für den Film stellen, das Umwandeln anstoßen und Jellyfin danach die fertige Antwort geben (nur wenn seine Anfrage wirklich gleich ist). */
  var vw = null;
  function vwKurz(b) { var j = JSON.parse(b); ((j.DeviceProfile || {}).TranscodingProfiles || []).forEach(function (x) { if (x.Type === 'Video' && x.Protocol === 'hls' && !x.SegmentLength) { x.SegmentLength = 3; x.MinSegments = 1; } }); return JSON.stringify(j); }
  function vwForm(b, film) { var j = JSON.parse(b), o = {}; Object.keys(j).sort().forEach(function (k) { var w = j[k]; if (w == null || (k === 'StartTimeTicks' && !w) || (k === 'MediaSourceId' && String(w).replace(/-/g, '') === film)) { return; } o[k] = w; }); return JSON.stringify(o); }
  function vwRuf(m, u, k, b, da, kopf) {
    var r = new XMLHttpRequest(), fertig = false; r.bfVor = true; r.open(m, u, true); k.forEach(function (x) { r.setRequestHeader(x[0], x[1]); });
    r.onreadystatechange = function () { if (fertig || r.readyState < (kopf ? 2 : 4)) { return; } fertig = true; if (r.status === 200) { try { da(kopf ? '' : r.responseText); } catch (e) {} } if (kopf) { r.abort(); } }; r.send(b);
  }
  function vwStart() {
    var p = vsInfo && vsInfo.pi, A = api(), x, j; if (!p || !A || (vw && vw.film === vsInfo.film && Date.now() - vw.t < 45000)) { return; }
    try { j = JSON.parse(p.b); delete j.MediaSourceId; } catch (e) { return; } vw = x = { film: vsInfo.film, t: Date.now(), b: JSON.stringify(j) };
    vwRuf('POST', p.u.replace(/(\/Items\/)[0-9a-f-]+/i, '$1' + x.film), p.k, tv() ? x.b : vwKurz(x.b), function (t) {
      var a = JSON.parse(t), q = (a.MediaSources || [])[0]; if (!q || a.ErrorCode) { return; } x.sitz = a.PlaySessionId;
      var u = URL.createObjectURL(new Blob([t], { type: 'application/json' })); vwRuf('GET', u, [], null, function (z) { if (z === t) { x.url = u; } }); /* kann dieses Gerät das überhaupt lesen? */
      if (!q.TranscodingUrl) { return; }
      function zeile(l) { return l.split('\n').filter(function (y) { return y && y.charAt(0) !== '#'; })[0].trim(); } function neben(b, y) { return /^(https?:)?\//.test(y) ? y : b.split('?')[0].replace(/[^\/]*$/, '') + y; }
      var m = A.serverAddress().replace(/\/$/, '') + q.TranscodingUrl; vwRuf('GET', m, [], null, function (l) { var n = neben(m, zeile(l)); vwRuf('GET', n, [], null, function (o) { vwRuf('GET', neben(n, zeile(o)), [], null, function () { x.bereit = Date.now() - x.t; }, true); }); });
    });
  }
  function vwHalt() { var x = vw, A = api(); vw = null; if (x && x.sitz && A && A.stopActiveEncodings) { try { A.stopActiveEncodings(x.sitz).then(null, function () {}); } catch (e) {} } }
  (function () {
    var X = window.XMLHttpRequest && XMLHttpRequest.prototype; if (!X) { return; } var auf = X.open, ab = X.send, kopf = X.setRequestHeader;
    X.open = function (m, u) { var t = /\/Items\/([0-9a-f-]{32,36})\/PlaybackInfo(\?|$)/i.exec(String(u)); this.bfPi = t ? { id: t[1].replace(/-/g, '').toLowerCase(), u: String(u), k: [] } : null; return auf.apply(this, arguments); };
    X.setRequestHeader = function (n, w) { if (this.bfPi) { this.bfPi.k.push([n, w]); } return kopf.apply(this, arguments); };
    X.send = function (b) {
      var p = this.bfPi, u; if (p && !this.bfVor && vsInfo && typeof b === 'string') { try {
        if (p.id === vsInfo.id) { p.b = b; vsInfo.pi = p; }
        else if (p.id === vsInfo.film) {
          if (vw && vw.film === p.id && !vw.weg) { u = vw.url && Date.now() - vw.t < 45000 && vwForm(b, p.id) === vwForm(vw.b, p.id) && vw.url; if (u) { vw.weg = true; auf.call(this, 'GET', u, true); return ab.call(this); } vwHalt(); }
          if (!tv()) { b = vwKurz(b); }
        }
      } catch (e) {} }
      return ab.call(this, b);
    };
  })();
  function vsPuffer() { if (tv()) { return; } try { var m = document.querySelector('video.htmlvideoplayer') && typeof tlMgr === 'function' && tlMgr(), p = m && m.getCurrentPlayer(), h = p && p._hlsPlayer; if (h && h.config && !h.bfPuffer) { h.bfPuffer = true; h.config.maxBufferLength = 20; h.config.maxMaxBufferLength = 30; } } catch (e) {} }
  function vsTakt() {
    vsHaken(); vsPuffer(); if (vbPlus && !document.querySelector('video.htmlvideoplayer')) { vbPlusAn(0); } if (vw && !vw.weg && Date.now() - vw.t > 4000 && !vs && !document.querySelector('video.htmlvideoplayer')) { vwHalt(); }
    if (!vs && H.classList.contains('bf-vorspann')) { var f2 = document.querySelector('video.htmlvideoplayer'); if (!f2 || !vsIst(f2)) { H.classList.remove('bf-vorspann'); } }
  }
  /* ═══ Vorhang beim Starten ═══
     Jellyfin wechselt erst zum Player, wenn das Bild wirklich läuft; so lange lagen Titelfenster oder Startseite noch über dem ladenden Film.
     Darum ab dem Klick auf „Abspielen“ (bzw. sobald Jellyfin seinen Player anlegt: Fernstart, Gruppe) ein eigenes Ladebild (Hintergrund des Titels langsam in Bewegung, Logo, rote Lauflinie), bis der Film da ist. */
  var vorh = null;
  function vorhDa() { return document.querySelector('.videoPlayerContainer'); }
  function vorhAn(id) {
    if (vorh || /^#\/video/.test(location.hash) || H.classList.contains('transparentDocument')) { return; }
    var x = vorh = { w: el('<div id="bf-lv"><div class="hg"></div><div class="lm"><div class="lo"></div><div class="fo"></div><div class="st"><i></i></div></div></div>'), t: Date.now(), ruhe: 0, uhr: setInterval(vorhPruef, 120) };
    document.body.appendChild(x.w); H.classList.add('bf-laedt'); if (id) { vorhTitel(x, id); } else { x.w.classList.add('da'); }
  }
  /* Hintergrundbild und Logo des Titels nachreichen; bis dahin läuft schon die rote Linie */
  function vorhTitel(x, id) {
    var A = api(), d = document.getElementById('bf-d'), i = d && d.bfItem; if (!A) { return; }
    function male(t) {
      if (vorh !== x || !t) { return; } if (t.Type === 'TvChannel') { tlVorhang(x, t); return; } var hb = t.BackdropImageTags && t.BackdropImageTags[0] ? bild(t.Id, 'Backdrop', t.BackdropImageTags[0], 1280) : t.ParentBackdropItemId && (t.ParentBackdropImageTags || [])[0] ? bild(t.ParentBackdropItemId, 'Backdrop', t.ParentBackdropImageTags[0], 1280) : '';
      var l = logo(t, 600), n = t.SeriesName || t.Name || '', lo = x.w.querySelector('.lo'), g;
      if (t.Type === 'Episode' && t.IndexNumber != null) { x.w.querySelector('.fo').textContent = 'S' + t.ParentIndexNumber + ':F' + t.IndexNumber + ' · ' + t.Name; }
      function name() { lo.textContent = n; x.w.classList.add('da'); }
      if (l) { g = new Image(); g.alt = n; g.onload = function () { lo.appendChild(this); x.w.classList.add('da'); }; g.onerror = name; g.src = l; } else { name(); }
      if (hb) { g = new Image(); g.onload = function () { var h = x.w.querySelector('.hg'); h.style.backgroundImage = 'url("' + this.src + '")'; h.className = 'hg da'; }; g.src = hb; }
    }
    if (i && i.Id === id && i.Type !== 'Series') { male(i); } else { A.getItem(A.getCurrentUserId(), id).then(male, function () { x.w.classList.add('da'); }); }
  }
  function vorhWeg() {
    if (!vorh) { return; } var x = vorh; vorh = null; clearInterval(x.uhr); H.classList.remove('bf-laedt'); x.w.className = 'weg'; setTimeout(function () { if (x.w.parentNode) { x.w.parentNode.removeChild(x.w); } }, 260);
  }
  function vorhPruef() {
    if (vorh && vs && vs.offen && /^#\/video/.test(location.hash)) { vorhWeg(); } if (!vorh || vs) { return; } var t = Date.now() - vorh.t, c = vorhDa(), r = document.querySelector('body > .docspinner');
    if (/^#\/video/.test(location.hash) || document.querySelector('.dialogContainer .dialog.opened') || t > 45000) { vorhWeg(); return; }
    /* nichts passiert (Fehler, Wiedergabe auf anderem Gerät): nicht im Dunkeln stehen lassen */
    if (c || (r && r.classList.contains('mdlSpinnerActive')) || t < 1500) { vorh.ruhe = 0; } else { vorh.ruhe = vorh.ruhe || Date.now(); if (Date.now() - vorh.ruhe > 700) { vorhWeg(); } }
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.itemAction[data-action="resume"], .itemAction[data-action="play"]'), k, a; if (!b || b.disabled || e.button) { return; }
    k = b.closest('[data-type]'); a = k && k.getAttribute('data-type'); if (/^(Movie|Episode|Series|Season|Video|MusicVideo|TvChannel|Recording|Program|BoxSet)$/.test(a || '')) { vorhAn(b.getAttribute('data-id') || k.getAttribute('data-id')); }
  }, true);
  window.addEventListener('popstate', function () { if (!/^#\/video/.test(location.hash)) { vorhWeg(); } });
  (function vorhWache() {
    if (!document.body) { setTimeout(vorhWache, 200); return; } if (!window.MutationObserver) { return; }
    new MutationObserver(function () { if (!vorh && document.querySelector('.videoPlayerContainer-onTop') && document.querySelector('#bf-f, #bf-g, #bf-tvt')) { vorhAn(); } }).observe(document.body, { childList: true });
  })();
  /* ═══ Unsere Leiste statt kurz Jellyfins eigener ═══
     Beim ersten laufenden Bild öffnet Jellyfin die Player-Seite mit seinen Knöpfen; unsere kommt erst, wenn der Titel geholt ist. Bis dahin (höchstens 3 s) bleiben seine unsichtbar und unsere wird sofort statt im Takt gebaut. */
  var osdUhr = 0;
  function osdWart() {
    if (osdUhr || H.classList.contains('bf-osd')) { return; } var t = Date.now(); H.classList.add('bf-osdw');
    osdUhr = setInterval(function () { var d = Date.now() - t; try { player(); } catch (e) { d = 9e9; } if (H.classList.contains('bf-osd') || osdNein || d > 3000 || (d > 1500 && !/^#\/video/.test(location.hash))) { clearInterval(osdUhr); osdUhr = 0; H.classList.remove('bf-osdw'); } }, 50);
  }
  window.addEventListener('playing', function (e) { var f = e.target; if (f && f.tagName === 'VIDEO' && f.classList.contains('htmlvideoplayer') && !/^#\/video/.test(location.hash)) { osdWart(); } }, true);

  /* ═══ Vorschaubilder beim Spulen ═══
     Jellyfin zeigt die Trickplay-Kachel selbst schon in der Blase über der Zeitleiste (Maus, Ziehen, Pfeiltasten). Hier nur: Größe je Gerät, Aussehen,
     Lage (PC/TV über der Stelle, Handy mittig), Nachbarblätter vorladen, bei fehlendem Bild nur die Zeit. Ohne Trickplay-Daten bleibt alles wie bisher. */
  var svDa = {}, svFehlt = {}, svAlt = /Tizen 2\./.test(navigator.userAgent);
  function svHandy() { return H.classList.contains('layout-mobile'); }
  function svHaken(s) {
    if (!s || !s.classList || !s.classList.contains('osdPositionSlider') || s.svAn || typeof s.updateBubbleHtml !== 'function') { return; }
    var alt = s.updateBubbleHtml; s.svAn = true;
    s.updateBubbleHtml = function (n, wert) {
      var k = n.querySelector('.chapterThumbContainer'), ok;
      if (H.classList.contains('bf-vorspann')) { n.innerHTML = ''; n.classList.remove('sv-bild'); n.classList.remove('sv-ohne'); H.classList.remove('sv-zieht'); return true; } /* Vorspann: kein Bild, keine Blase */
      /* Jellyfin verwendet den alten Kasten weiter (falsche Maße beim nächsten Titel, Fehler nach einem Kapitelbild) */
      if (k && (n.svId !== osdId || !k.querySelector('.chapterThumbWrapper'))) { n.innerHTML = ''; }
      n.svId = osdId; ok = alt.call(this, n, wert);
      try { if (ok) { svBild(this, n, wert); } else { n.classList.remove('sv-bild'); n.classList.remove('sv-ohne'); H.classList.remove('sv-zieht'); } } catch (e) {}
      return ok;
    };
  }
  /* so breit soll das Bild sein; nie höher als 42 % des Bildschirms */
  function svMass(b, h) {
    var w = window.innerWidth, ho = window.innerHeight, z;
    if (tv()) { z = w * .22; } else if (svHandy()) { z = Math.min(320, w * (w < ho ? .72 : .38)); } else { z = Math.min(384, Math.max(224, w * .17)); }
    return Math.min(z / b, ho * .42 / h);
  }
  function svBild(s, n, wert) {
    var w = n.querySelector('.chapterThumbWrapper'); if (!w) { return; }
    /* Fernseher von 2016: Stile aus dem HTML greifen erst nachträglich (stilZu) – vorher selbst setzen, sonst ginge das Bild verloren */
    if (!w.style.length && w.getAttribute('style')) { w.style.cssText = w.getAttribute('style'); }
    var b = parseFloat(w.style.width), h = parseFloat(w.style.height), m = /url\(["']?([^"')]+)/.exec(w.style.backgroundImage || ''), u = m && m[1];
    if (!b || !h) { return; }
    w.style.zoom = svMass(b, h); n.classList.add('sv-bild'); n.classList.toggle('sv-ohne', !!(u && svFehlt[u]));
    if (u) { svHole(u, n); svNachbarn(u); }
    svLage(s, n, wert);
  }
  function svLage(s, n, wert) {
    var sp = n.parentNode, r = sp.getBoundingClientRect(), halb = n.offsetWidth / 2, x;
    if (!r.width) { return; }
    if (svHandy() && !tv()) { x = window.innerWidth / 2 - r.left; } else {
      x = r.width * (wert - (parseFloat(s.min) || 0)) / ((parseFloat(s.max) || 100) - (parseFloat(s.min) || 0));
      x = Math.min(Math.max(x, halb), r.width - halb);
    }
    n.style.left = x + 'px';
  }
  function svHole(u, n) {
    if (svDa[u] || svFehlt[u]) { return; } var i = svDa[u] = new Image();
    i.onerror = function () {
      svFehlt[u] = 1; delete svDa[u]; var w = n && n.querySelector('.chapterThumbWrapper');
      if (w && w.style.backgroundImage.indexOf(u) >= 0) { n.classList.add('sv-ohne'); }
    };
    i.src = u;
  }
  /* nächstes und voriges Blatt (je 100 Bilder) schon holen, damit beim Weiterziehen nichts schwarz bleibt; nicht auf dem alten Fernseher (Speicher) */
  function svNachbarn(u) {
    var m = /\/Trickplay\/(\d+)\/(\d+)\.jpg/.exec(u), q = /MediaSourceId=([^&]+)/i.exec(u), t = osdItem && osdItem.Trickplay;
    if (svAlt || !m || !q || !t || !t[q[1]] || !t[q[1]][m[1]]) { return; }
    var i = t[q[1]][m[1]], zahl = Math.ceil(i.ThumbnailCount / (i.TileWidth * i.TileHeight)), nr = +m[2];
    [nr + 1, nr - 1].forEach(function (x) { if (x >= 0 && x < zahl) { svHole(u.replace('/' + nr + '.jpg', '/' + x + '.jpg'), null); } });
  }
  /* Haken erst beim ersten Zeigen/Ziehen/Drücken setzen (vor Jellyfins eigenem Lauschen) – braucht nichts im Takt */
  ['pointermove', 'mousemove', 'touchstart', 'input', 'keydown'].forEach(function (name) {
    document.addEventListener(name, function (e) {
      var s = e.target; if (!s || !s.classList || !s.classList.contains('osdPositionSlider')) { return; }
      svHaken(s);
      /* Handy: beim Ziehen die Knöpfe in der Mitte ausblenden, dort liegt das Bild */
      if (name === 'input' && svHandy() && s.svAn && osdItem && osdItem.Trickplay && !H.classList.contains('bf-vorspann')) { H.classList.add('sv-zieht'); }
    }, true);
  });
  ['change', 'pointerup', 'pointercancel', 'touchend', 'touchcancel', 'popstate'].forEach(function (name) {
    window.addEventListener(name, function () { H.classList.remove('sv-zieht'); }, true);
  });

  /* ── Pausenbild: 30 s pausiert und nichts gedrueckt → Titel, Staffel/Folge und Beschreibung ── */
  var pbSeit = 0, pbEl = null, PB_MS = 30000;
  function pbWeg() { pbSeit = 0; if (pbEl) { var e = pbEl; pbEl = null; e.classList.remove('an'); H.classList.remove('bf-pausiert'); setTimeout(function () { if (e.parentNode) { e.parentNode.removeChild(e); } }, 400); } }
  function pausenbild() {
    var v = vid(), i = osdItem;
    if (vs || !v || !v.paused || v.ended || v.seeking || !i || !H.classList.contains('bf-osd') || H.classList.contains('bf-gesperrt') || document.getElementById('bf-pf') || document.querySelector('.dialogContainer .dialog.opened, .actionSheet') || vsIst(i)) { if (pbSeit || pbEl) { pbWeg(); } return; }
    if (pbEl) { return; }
    if (!pbSeit) { pbSeit = Date.now(); return; }
    if (Date.now() - pbSeit < (window.__bfPauseMs || PB_MS)) { return; }
    var ep = i.Type === 'Episode', st = i.ParentIndexNumber, f = i.IndexNumber;
    var z2 = ep ? (st === 0 ? 'Extras' : st != null ? stName({ Name: i.SeasonName || 'Staffel ' + st, IndexNumber: st }) : '') + (f != null ? (st != null ? ': ' : '') + 'Folge ' + f + (i.IndexNumberEnd ? '–' + i.IndexNumberEnd : '') : '') : [i.ProductionYear, i.OfficialRating, dauer(i.RunTimeTicks)].filter(Boolean).join('  •  ');
    pbEl = el('<div id="bf-pause"><div class="in"><span class="du">Du siehst gerade</span><h1>' + esc(ep ? i.SeriesName : i.Name) + '</h1>' + (z2 ? '<h2>' + esc(z2) + '</h2>' : '') + (ep && i.Name ? '<h3>' + esc(i.Name) + '</h3>' : '') + (i.Overview ? '<p>' + esc(String(i.Overview).replace(/<[^>]*>/g, ' ')) + '</p>' : '') + '</div><span class="ps">Pausiert</span></div>');
    (document.fullscreenElement && document.fullscreenElement !== document.documentElement && document.fullscreenElement !== document.body && document.fullscreenElement.tagName !== 'VIDEO' ? document.fullscreenElement : document.body).appendChild(pbEl);
    var n = pbEl; setTimeout(function () { if (pbEl === n) { n.classList.add('an'); H.classList.add('bf-pausiert'); } }, 30);
  }
  /* Jede Eingabe blendet es aus und startet die 30 s neu; die Taste selbst wirkt ganz normal (z. B. Leertaste = weiter) */
  (function () { var x = 0, y = 0;
    ['keydown', 'mousedown', 'touchstart', 'wheel', 'mousemove'].forEach(function (t) {
      window.addEventListener(t, function (e) {
        if (!pbSeit && !pbEl) { return; }
        if (t === 'mousemove') { if (Math.abs(e.screenX - x) + Math.abs(e.screenY - y) < 4) { return; } x = e.screenX; y = e.screenY; }
        pbWeg();
      }, { capture: true, passive: true });
    });
    document.addEventListener('play', pbWeg, true);
  })();

  /* ── Naechste Folge am Ende: nur zwei Knoepfe, der weisse fuellt sich bis zum Start ── */
  var nfUhr = 0;
  function naechsteKnopf() {
    var c = document.querySelector('.upNextContainer.upNextDialog'), k = c && c.querySelector('.btnStartNow'), h = c && c.querySelector('.btnHide'); if (!k || !h || k.bfNf) { return; }
    k.bfNf = true; c.firstElementChild.addEventListener('transitionend', function (e) { e.stopPropagation(); }); /* sonst haelt Jellyfin Knopf-Uebergaenge fuer das eigene Ausblenden */
    var t = c.querySelector('.upNextDialog-title'), name = t ? t.textContent : '', v = vid(), von = v && v.duration ? Math.max(1, v.duration - v.currentTime) : 30;
    k.innerHTML = '<span class="fu"><i></i></span><span class="tx">' + icon('play_arrow') + 'Nächste Folge</span>'; if (name) { k.setAttribute('aria-label', 'Nächste Folge: ' + name); k.title = name; }
    h.innerHTML = '<span class="tx">Abspann ansehen</span>'; h.parentNode.insertBefore(h, k); /*: Abspann links, weiter rechts */
    var i = k.querySelector('.fu i'); clearInterval(nfUhr);
    function lauf() {
      if (!k.isConnected || c.classList.contains('hide')) { clearInterval(nfUhr); return; } var w = vid(); if (!w || !w.duration) { return; }
      i.style.transform = 'scaleX(' + Math.max(0, Math.min(1, 1 - (w.duration - w.currentTime - .3) / von)) + ')';
    }
    lauf(); nfUhr = setInterval(lauf, 250);
  }
  function naechsteFenster() { /* sofort umbauen, sobald Jellyfin das Fenster fuellt (sonst blitzt der alte Text auf) */
    Array.prototype.forEach.call(document.querySelectorAll('.upNextContainer'), function (c) {
      if (!c.bfNf) { c.bfNf = true; new MutationObserver(naechsteKnopf).observe(c, { childList: true, subtree: true }); }
    }); naechsteKnopf();
  }

  /* ═══ Film-Ende ═══
     Nach einem Film bzw. nach der letzten Folge einer Serie: beim Abspann ein Knopfpaar („Abspann ansehen“ / „Vorschläge ansehen“, füllt sich in 10 s),
     danach eine Seite (#bf-fz) mit bis zu 4 Vorschlägen, die nacheinander groß gezeigt werden. Ein ganzer Film startet nie von selbst.
     fzW = laufende Wiedergabe, fzK = Knopfpaar, fzS = offene Seite. fzOffen() ist auch für andere Bausteine gedacht (keine Vorschau unter der Seite). */
  var fzW = null, fzK = null, fzS = null, fzUhr = 0, fzTaste = 0, fzNr = 0;
  var FZ_FUELL = 10000, FZ_BILD = 8000;
  function fzAn() { try { return localStorage.getItem('bf-filmende') !== '0'; } catch (e) { return true; } }
  function fzOffen() { return !!fzS; }
  function fzDa(e) { return !!e && document.documentElement.contains(e); }
  function fzVideo() { return /^#\/video/.test(location.hash) ? document.querySelector('video.htmlvideoplayer') : null; }
  function fzGruppe() { try { return !!slGruppe(); } catch (e) { return false; } }
  function fzLaeuft() { /* { m, p, i } des Films bzw. der Folge auf diesem Gerät, sonst null */
    var m = tlMgr(), p = tlSpieler(), i = null; if (!m || !p || p.isLocalPlayer === false) { return null; }
    try { i = m.currentItem(p); } catch (e) {}
    return i && (i.Type === 'Movie' || i.Type === 'Episode') && !vsIst(i) ? { m: m, p: p, i: i } : null;
  }
  function fzFolgtNoch(m) {
    try { var q = m._playQueueManager, n = q.getCurrentPlaylistIndex(), l = q.getPlaylist(); return n >= 0 && n < l.length - 1; } catch (e) { return false; }
  }
  function fzDarf() { /* Umstände, unter denen am Ende nichts von uns kommt */
    var m = tlMgr();
    if (!fzAn() || (sl && sl.art === 'ende') || tl || (m && fzFolgtNoch(m))) { return false; }
    var d = document.querySelector('#videoOsdPage:not(.hide) .upNextContainer.upNextDialog:not(.hide):not(.upNextDialog-hidden)'); /* Jellyfins „Nächste Folge“ (alte, ausgeblendete Seiten zählen nicht) */
    return !d;
  }
  function fzStreng(e) { return String(e).replace(/-/g, ''); }
  /* Gehört die Wiedergabe zu denen mit Vorschlägen (Film / letzte Folge), und wo beginnt der Abspann? */
  function fzPruefe(x) {
    var A = api(), uid = x.uid;
    A.getItem(uid, x.id).then(function (i) {
      x.item = i;
      if (i.Type === 'Movie') { return true; }
      var s = i.ParentIndexNumber, e = i.IndexNumberEnd || i.IndexNumber;
      if (i.Type !== 'Episode' || !i.SeriesId || !(s > 0) || e == null) { return false; }
      return A.getEpisodes(i.SeriesId, { userId: uid }).then(function (r) {
        return !(r.Items || []).some(function (f) { return f.Id !== i.Id && f.LocationType !== 'Virtual' && f.ParentIndexNumber > 0 && f.IndexNumber != null && (f.ParentIndexNumber > s || (f.ParentIndexNumber === s && f.IndexNumber > e)); });
      });
    }).then(function (ja) {
      x.ok = ja; if (!ja) { return; }
      return A.getJSON(A.getUrl('MediaSegments/' + x.id, { includeSegmentTypes: 'Outro' })).then(function (r) {
        var d = (x.item.RunTimeTicks || 0) / 1e7;
        (r.Items || []).forEach(function (g) { var t = g.StartTicks / 1e7; if (g.Type === 'Outro' && d && t >= d * .85 && t < d - 4 && t > (x.outro || 0)) { x.outro = t; } });
      });
    }).then(null, function () {});
  }

  /* ── Takt ── */
  function fzTakt() {
    var A = api(), v, l, x, m, t, d;
    fzSchalter();
    if (fzS) { if (!A || A.getCurrentUserId() !== fzS.uid || (fzS.bereit && vid())) { fzWeg(); } return; }
    v = fzVideo(); if (!v || !A) { fzKnopfWeg(); if (fzW && !/^#\/video/.test(location.hash) && !document.querySelector('video.htmlvideoplayer')) { fzW = null; } return; }
    if (!fzAn()) { fzKnopfWeg(); return; }
    l = fzLaeuft(); if (!l) { return; } /* Vorspann-Video, Trailer, Live TV */
    if (!fzW || fzW.id !== l.i.Id) { fzKnopfWeg(); fzW = { id: l.i.Id, uid: A.getCurrentUserId(), outro: 0 }; fzPruefe(fzW); return; }
    x = fzW; if (!x.ok || x.fertig || !x.item || v.readyState < 1) { return; }
    try { t = l.m.getCurrentTicks(l.p) / 1e7; } catch (e) { return; }
    d = (x.item.RunTimeTicks || 0) / 1e7; if (!d) { return; }
    if (t > d - 240 && fzDarf()) { fzLaden(x); }
    if (fzK) { if (t < x.outro - 2 || !fzDarf() || fzGruppe()) { fzKnopfWeg(); } return; }
    if (x.outro && !x.weg && t >= x.outro && t < d - 1.5 && !v.paused && !fzGruppe() && fzDarf() && !H.classList.contains('bf-vorspann')) { fzKnopf(x, d - t); }
  }

  /* ── Knopfpaar beim Abspann (Aussehen wie „Nächste Folge“) ── */
  function fzKnopf(x, rest) {
    var w = el('<div id="bf-fzk"><button type="button" class="fz-ab"><span class="tx">Abspann ansehen</span></button><button type="button" class="fz-go"><span class="fu"><i></i></span><span class="tx">' + icon('play_arrow') + '<span>Vorschläge ansehen</span></span></button></div>');
    var k = fzK = { w: w, x: x, i: w.querySelector('.fu i'), ms: Math.max(3000, Math.min(FZ_FUELL, (rest - 1) * 1000)), da: 0, t: Date.now(), wahl: 1 };
    w.querySelector('.fz-ab').onclick = function () { x.weg = true; fzKnopfWeg(); };
    w.querySelector('.fz-go').onclick = function () { fzLos(x, 'knopf'); };
    ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick'].forEach(function (n) { w.addEventListener(n, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(w); H.classList.add('bf-fzk'); fzKnopfMal();
    fzUhr = setInterval(function () {
      var v = fzVideo(), jetzt = Date.now(), dt = jetzt - k.t; k.t = jetzt; if (fzK !== k) { return; } if (!v) { fzKnopfWeg(); return; }
      w.classList.toggle('hoch', osdDa());
      if (!v.paused && !document.hidden && dt < 1500) { k.da += dt; }
      k.i.style.transform = k.i.style.webkitTransform = 'scaleX(' + Math.min(1, k.da / k.ms) + ')';
      if (k.da >= k.ms) { fzLos(x, 'knopf'); }
    }, 200);
  }
  function fzKnopfMal() { if (!fzK) { return; } var l = fzK.w.children; l[0].classList.toggle('wahl', tv() && fzK.wahl === 0); l[1].classList.toggle('wahl', tv() && fzK.wahl === 1); }
  function fzKnopfWeg() { clearInterval(fzUhr); H.classList.remove('bf-fzk'); if (fzK) { if (fzK.w.parentNode) { fzK.w.parentNode.removeChild(fzK.w); } fzK = null; } }

  /* ── Übergang ── */
  function fzLos(x, grund) {
    var l = fzLaeuft(), A = api(); if (fzS || x.fertig || !A) { return; } x.fertig = true; fzKnopfWeg();
    fzLaden(x); fzAuf(x);
    if (grund === 'ende' || !l || l.i.Id !== x.id) { return; } /* echtes Ende: Jellyfin meldet selbst und geht zurück */
    var R = A.reportPlaybackStopped, eigen = Object.prototype.hasOwnProperty.call(A, 'reportPlaybackStopped'), fertig = false;
    function gesehen() { /* erst nach der Stopp-Meldung, sonst überschreibt die wieder die Stelle */
      if (fertig) { return; } fertig = true; if (eigen) { A.reportPlaybackStopped = R; } else { delete A.reportPlaybackStopped; }
      try { A.markPlayed(x.uid, x.id, new Date()).then(null, function () {}); } catch (e) {}
    }
    A.reportPlaybackStopped = function () { var r = R.apply(A, arguments); r.then(gesehen, gesehen); return r; };
    setTimeout(gesehen, 4000);
    try { var v = fzVideo(); if (v) { v.pause(); } l.m.stop(l.p); } catch (e) { history.back(); }
  }
  window.addEventListener('ended', function (e) {
    var v = e.target, x = fzW, l; if (!x || !x.ok || x.fertig || !v || v.tagName !== 'VIDEO' || !v.classList.contains('htmlvideoplayer') || H.classList.contains('bf-vorspann') || !fzDarf()) { return; }
    l = fzLaeuft(); if (l && l.i.Id === x.id) { fzLos(x, 'ende'); }
  }, true);

  /* ── Auswahl der Vorschläge (alles über den angemeldeten Benutzer, Jugendschutz gilt damit von selbst) ── */
  function fzFrei(t, x) {
    var u = t.UserData || {};
    return !!t && t.Id !== x.id && t.Id !== x.item.SeriesId && (t.Type === 'Movie' || t.Type === 'Series') && t.LocationType !== 'Virtual' && !u.Played && !u.PlaybackPositionTicks && !(t.Type === 'Series' && u.PlayedPercentage > 0);
  }
  function fzLaden(x) {
    if (x.vl) { return x.vl; }
    var A = api(), uid = x.uid, F = 'Overview,Genres,ChildCount,ProviderIds';
    x.vl = Promise.resolve(x.item || A.getItem(uid, x.id)).then(function (it) {
      x.item = it;
      return it.SeriesId ? A.getItem(uid, it.SeriesId) : it;
    }).then(function (r) {
      var i = r, name = i.Name, weil = spW('Weil du „' + name + '“ gesehen hast', 'Perché hai visto “' + name + '”', 'Because you watched “' + name + '”'), reihe = i.Type === 'Movie' ? filmreihe(i) : Promise.resolve(null);
      var aehn = A.getSimilarItems(i.Id, { userId: uid, limit: 30, fields: F }).then(function (a) { return a.Items || []; }, function () { return []; });
      return Promise.all([reihe, aehn]).then(function (q) {
        var teil = null, l = q[1].filter(function (t) { return fzFrei(t, x); });
        if (q[0]) {
          var rest = q[0].titel.filter(function (t) { return t.Type === 'Movie' && fzFrei(t, x); });
          teil = rest.filter(function (t) { return (t.PremiereDate || '') > (i.PremiereDate || ''); })[0] || rest[0] || null;
        }
        var mehr = l.length >= 8 || !(i.Genres || []).length ? Promise.resolve([]) :
          hole({ IncludeItemTypes: i.Type, Genres: i.Genres.join('|'), Filters: 'IsUnplayed', Fields: F, SortBy: 'Random', Limit: 60 }).then(function (g) {
            function w(t) { var n = 0; (t.Genres || []).forEach(function (z) { if (i.Genres.indexOf(z) >= 0) { n++; } }); return n * 2 - (t.Genres || []).length; }
            return g.sort(function (a, b) { return w(b) - w(a); });
          }, function () { return []; });
        return mehr.then(function (g) {
          g.forEach(function (t) { if (fzFrei(t, x) && !l.some(function (z) { return z.Id === t.Id; })) { l.push(t); } });
          if (l.length + (teil ? 1 : 0) >= 4) { return fzWaehle(l, teil, weil); }
          return hole({ IncludeItemTypes: 'Movie,Series', Filters: 'IsUnplayed', Fields: F, SortBy: 'Random', Limit: 24 }).then(function (z) {
            z.forEach(function (t) { if (fzFrei(t, x) && !l.some(function (y) { return y.Id === t.Id; })) { l.push(t); } }); return fzWaehle(l, teil, weil);
          });
        });
      });
    });
    x.vl.then(null, function () { x.vl = null; });
    return x.vl;
  }
  function fzWaehle(l, teil, weil) {
    var aus = teil ? [{ i: teil, warum: 'Als Nächstes in der Reihe' }] : [], genre = {}, kand;
    if (teil) { l = l.filter(function (t) { return t.Id !== teil.Id; }); genre[(teil.Genres || [])[0]] = 1; }
    kand = l.map(function (t, n) { return { t: t, w: n }; });
    while (aus.length < 4 && kand.length) { /* Abwechslung: jedes schon vertretene erste Genre schiebt weiter nach hinten */
      kand.sort(function (a, b) { return (a.w + 9 * (genre[(a.t.Genres || [])[0]] || 0)) - (b.w + 9 * (genre[(b.t.Genres || [])[0]] || 0)); });
      var k = kand.shift(), g = (k.t.Genres || [])[0]; genre[g] = (genre[g] || 0) + 1; aus.push({ i: k.t, warum: weil });
    }
    return aus;
  }

  /* ── Die Seite ── */
  function fzAuf(x) {
    var w, s;
    if (fzS) { return; }
    w = el('<div id="bf-fz" role="dialog" aria-modal="true" aria-label="Vorschläge"><div class="bu"></div><div class="sch"></div><button type="button" class="zu" aria-label="Schließen">' + icon('close') + '</button>' +
      '<div class="in"><div class="wa"></div><div class="lg"></div><div class="me"></div><p></p><div class="kn"><button type="button" class="ab">' + icon('play_arrow') + '<span>Abspielen</span></button><button type="button" class="if">' + icon('info_outline') + '<span>Weitere Infos</span></button><button type="button" class="ml" aria-label="Meine Liste" title="Meine Liste">' + icon('add') + '</button></div></div>' +
      '<button type="button" class="tn" aria-label="Ton">' + icon('volume_off') + '</button><div class="re"></div><div class="lade"></div></div>');
    s = fzS = { w: w, x: x, uid: x.uid, l: [], n: 0, gen: 0, ton: true, weiter: 0, zone: 'reihe', knopf: 0, seit: Date.now(), bereit: false };
    w.querySelector('.zu').onclick = function () { fzZu(); };
    w.querySelector('.ab').onclick = function () { fzSpielen(s.l[s.n] && s.l[s.n].i); };
    w.querySelector('.if').onclick = function () { fzInfo(); };
    w.querySelector('.ml').onclick = function () { fzListe(); };
    w.querySelector('.tn').onclick = function () { s.ton = !s.clip || s.clip.v.muted; if (s.clip) { s.clip.ton(s.ton); } fzTonMal(); };
    ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick', 'wheel', 'touchmove'].forEach(function (n) { w.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    var tx = 0, ty = 0;
    w.addEventListener('touchstart', function (e) { e.stopPropagation(); var t = e.touches[0]; tx = t.clientX; ty = t.clientY; if (e.target.closest && e.target.closest('.re')) { tx = null; } }, { passive: true });
    w.addEventListener('touchend', function (e) {
      e.stopPropagation(); var t = e.changedTouches[0], dx; if (tx === null) { return; } dx = t.clientX - tx;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - ty)) { fzGeh(dx < 0 ? 1 : -1); }
    }, { passive: true });
    document.body.appendChild(w); H.classList.add('bf-fzo');
    x.vl.then(function (l) { s.l = l; }, function () { s.l = []; s.leer = true; });
    /* erst zeigen, wenn die Vorschläge da sind und Jellyfin seinen Player weggeräumt hat (auf Fernsehern gibt es nur einen Video-Decoder) */
    s.warte = setInterval(function () {
      var t = Date.now() - s.seit, weg = !/^#\/video/.test(location.hash) && !vid();
      if (fzS !== s) { clearInterval(s.warte); return; }
      if (!weg && t > 1800 && /^#\/video/.test(location.hash) && !s.zurueck) { s.zurueck = true; history.back(); }
      if (s.leer || (x.vl && s.l.length === 0 && t > 12000)) { fzWeg(); return; }
      if ((weg || t > 7000) && s.l.length) { clearInterval(s.warte); setTimeout(function () { if (fzS === s) { fzStart(s); } }, 300); }
      else if (t > 15000) { fzWeg(); }
    }, 100);
  }
  function fzStart(s) {
    var re = s.w.querySelector('.re');
    s.l.forEach(function (e, n) {
      var i = e.i, u = quer(i, 480), b = el('<button type="button" class="k"><span class="b"><span class="z"><i></i></span></span><span class="t">' + esc(i.Name) + '</span></button>');
      if (u) { b.firstChild.style.backgroundImage = 'url("' + u + '")'; }
      b.onclick = function () { if (s.n === n) { fzSpielen(i); } else { fzZeig(n, true); } };
      re.appendChild(b);
    });
    s.bereit = true; s.w.classList.add('da'); fzVerlauf(s); fzZeig(0, false);
    s.uhr = setInterval(function () { fzTick(s); }, 200);
  }
  /* eigener Verlaufseintrag: Zurück schließt nur diese Seite (Titelfenster darunter bleibt) */
  function fzVerlauf(s) {
    if (tv()) { return; }
    var h = history.state || {}, n = {}, k; for (k in h) { n[k] = h[k]; } n.idx = (h.idx == null ? 0 : h.idx) + 1; n.bfFz = 1;
    feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); s.verlauf = true; } catch (e) {} finally { feEigen = false; }
  }
  function fzZeig(n, hand) {
    var s = fzS, e, i, alt, bu, neu1, u, lg, m, g, w, gen; if (!s || !s.l.length) { return; }
    n = (n + s.l.length) % s.l.length; e = s.l[n]; i = e.i; w = s.w; s.n = n; gen = ++s.gen; if (hand) { s.weiter = 0; } s.steht = false;
    bu = w.querySelector('.bu'); alt = bu.lastChild; neu1 = el('<div class="bi"></div>'); u = ttGross(i); if (u) { neu1.style.backgroundImage = 'url("' + u + '")'; }
    bu.appendChild(neu1); setTimeout(function () { neu1.classList.add('da'); }, 30);
    while (bu.children.length > 2) { bu.removeChild(bu.firstChild); }
    w.querySelector('.wa').textContent = e.warum;
    lg = w.querySelector('.lg'); lg.innerHTML = ''; u = logo(i, 600);
    function name() { if (s.gen === gen) { lg.innerHTML = '<h1' + (i.Name.length > 26 ? ' class="lang"' : '') + '>' + esc(i.Name) + '</h1>'; } }
    if (u) { g = new Image(); g.alt = i.Name; g.onerror = name; g.src = u; lg.appendChild(g); } else { name(); }
    m = [jahr(i) ? '<span>' + jahr(i) + '</span>' : '', i.OfficialRating ? '<span class="fsk">' + esc(i.OfficialRating) + '</span>' : '',
      i.Type === 'Series' ? (i.ChildCount ? '<span>' + i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln') + '</span>' : '') : (i.RunTimeTicks ? '<span>' + dauer(i.RunTimeTicks) + '</span>' : '')];
    w.querySelector('.me').innerHTML = m.join('');
    w.querySelector('.in p').textContent = i.Overview || '';
    fzListeMal(i);
    [].forEach.call(w.querySelectorAll('.re .k'), function (k, z) { k.classList.toggle('an', z === n); var b = k.querySelector('.z i'); b.style.transform = b.style.webkitTransform = 'scaleX(0)'; if (z === n) { fzRollen(k); } });
    fzMal();
    s.clip = null; s.still = 0; s.seit = Date.now(); clearTimeout(s.spaet);
    function still() { if (fzS === s && s.gen === gen) { s.clip = null; s.still = s.still || 1; w.querySelector('.tn').classList.remove('da'); } }
    still();
  }
  function fzRollen(k) { var r = k.parentNode; if (r.scrollWidth > r.clientWidth) { var z = k.offsetLeft - (r.clientWidth - k.offsetWidth) / 2; if (r.scrollTo && mob()) { try { r.scrollTo({ left: z, behavior: 'smooth' }); return; } catch (e) {} } r.scrollLeft = z; } }
  function fzTick(s) {
    var k, b, p = 0, v, dt; if (fzS !== s || !s.l.length || s.steht) { return; }
    k = s.w.querySelectorAll('.re .k')[s.n]; b = k && k.querySelector('.z i'); if (!b) { return; }
    if (s.clip && s.clip.v) { v = s.clip.v; if (v.duration > 0) { p = v.currentTime / v.duration; } s.letzt = Date.now(); }
    else if (s.still) { dt = Date.now() - (s.letzt || Date.now()); s.letzt = Date.now(); if (!document.hidden && dt < 1500) { s.still += dt; } p = s.still / FZ_BILD; if (p >= 1) { fzNaechster(); return; } }
    else { s.letzt = Date.now(); }
    b.style.transform = b.style.webkitTransform = 'scaleX(' + Math.min(1, p) + ')';
  }
  function fzNaechster() {
    var s = fzS; if (!s) { return; }
    if (++s.weiter >= 2 * s.l.length || (tv() && s.zone === 'kn')) { /* zwei Runden (bzw. am Fernseher gerade bei den Knöpfen): stehen bleiben */
      s.steht = true; s.clip = null; s.still = 0; s.w.querySelector('.tn').classList.remove('da'); var b = s.w.querySelector('.re .k.an .z i'); if (b) { b.style.transform = b.style.webkitTransform = 'scaleX(0)'; } return;
    }
    fzZeig(s.n + 1, false);
  }
  function fzGeh(d) { var s = fzS; if (s && s.l.length) { fzZeig(s.n + d, true); } }
  function fzTonMal() { var s = fzS; if (!s) { return; } var i = s.w.querySelector('.tn .material-icons'); i.className = 'material-icons ' + (s.clip && s.clip.v && !s.clip.v.muted ? 'volume_up' : 'volume_off'); }
  function fzListeMal(i) { var s = fzS; s.w.querySelector('.ml .material-icons').className = 'material-icons ' + (i.UserData && i.UserData.IsFavorite ? 'check' : 'add'); }
  function fzListe() {
    var s = fzS, A = api(), e = s && s.l[s.n], i, neu2; if (!e || !A) { return; } i = e.i; neu2 = !(i.UserData && i.UserData.IsFavorite);
    A.updateFavoriteStatus(s.uid, i.Id, neu2).then(function () { (i.UserData = i.UserData || {}).IsFavorite = neu2; if (fzS === s && s.l[s.n] === e) { fzListeMal(i); } hinweis(neu2 ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt'); }, function () { hinweis('Das hat nicht geklappt'); });
  }
  /* Auswahl am Fernseher */
  function fzMal() {
    var s = fzS; if (!s) { return; } var t = tv(), kn = s.w.querySelectorAll('.zu, .kn button, .tn.da'), k = s.w.querySelectorAll('.re .k');
    [].forEach.call(s.w.querySelectorAll('.wahl'), function (e) { e.classList.remove('wahl'); });
    if (!t) { return; }
    if (s.zone === 'reihe') { if (k[s.n]) { k[s.n].classList.add('wahl'); } } else { kn = fzKnoepfe(); if (kn[s.knopf]) { kn[s.knopf].classList.add('wahl'); } }
  }
  function fzKnoepfe() { var w = fzS.w, l = [w.querySelector('.ab'), w.querySelector('.if'), w.querySelector('.ml')], t = w.querySelector('.tn.da'); if (t) { l.push(t); } l.push(w.querySelector('.zu')); return l; }

  /* ── verlassen ── */
  function fzWeg() { /* sofort alles abbauen, ohne Verlauf anzufassen */
    var s = fzS; if (!s) { return; } fzS = null; clearInterval(s.warte); clearInterval(s.uhr); clearTimeout(s.spaet); clearTimeout(s.los2);  H.classList.remove('bf-fzo'); if (s.w.parentNode) { s.w.parentNode.removeChild(s.w); }
  }
  function fzZu(danach) { /* erst den eigenen Verlaufseintrag zurücknehmen */
    var s = fzS; if (!s || s.geht) { return; } s.geht = true; clearTimeout(s.spaet);
    function fertig() { if (fzS !== s) { return; } clearTimeout(s.los2); if (!danach) { s.w.classList.add('weg'); fzS = null; clearInterval(s.warte); clearInterval(s.uhr); H.classList.remove('bf-fzo'); setTimeout(function () { if (s.w.parentNode) { s.w.parentNode.removeChild(s.w); } }, 300); return; } danach(); }
    if (s.verlauf && (history.state || {}).bfFz) { s.verlauf = false; s.los = fertig; s.los2 = setTimeout(fertig, 700); history.back(); } else { fertig(); }
  }
  window.addEventListener('popstate', function () {
    var s = fzS; if (!s || !s.bereit) { return; }
    if (s.los) { var f = s.los; s.los = null; setTimeout(f, 40); return; }
    if (!s.geht) { s.verlauf = false; if (tv()) { fzWeg(); } else { fzZu(); } }
  });
  window.addEventListener('hashchange', function () { var s = fzS; if (s && s.bereit && !s.geht) { fzWeg(); } });
  function fzSpielen(i) {
    var s = fzS, A = api(); if (!s || !i || !A || s.geht) { return; }
    var was = i.Type !== 'Series' ? Promise.resolve(i) : A.getNextUpEpisodes({ SeriesId: i.Id, UserId: s.uid, Limit: 1 }).then(function (r) {
      return (r.Items || [])[0] || A.getEpisodes(i.Id, { userId: s.uid }).then(function (q) { return (q.Items || []).filter(function (f) { return f.LocationType !== 'Virtual' && f.ParentIndexNumber > 0; })[0]; });
    });
    was.then(function (f) {
      if (!f) { hinweis('Das hat nicht geklappt'); return; }
      fzZu(function () {
        var h = el('<div is="emby-itemscontainer" class="itemsContainer" style="display:none"><button type="button" class="itemAction"></button></div>'), k = h.firstChild;
        h.style.display = 'none'; (abspielAttr(f).match(/data-[a-z]+="[^"]*"/g) || []).forEach(function (a) { var q = /^([a-z-]+)="(.*)"$/.exec(a); h.firstChild.setAttribute(q[1], q[2]); });
        document.body.appendChild(h);
        setTimeout(function () { var b = h.querySelector('button'); if (b) { wbFrei = b; try { b.click(); } finally { wbFrei = null; } } setTimeout(fzWeg, 60); }, 170);
        setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
      });
    }, function () { hinweis('Das hat nicht geklappt'); });
  }
  function fzInfo() {
    var s = fzS, e = s && s.l[s.n]; if (!e) { return; } var h = link(e.i);
    fzZu(function () { fzWeg(); if (tv()) { location.hash = h.slice(1); } else { feGeh(h); } });
  }

  /* ── Tasten ── */
  function fzTasten(ev) {
    var c = ev.keyCode || ev.which, n = ev.key || '', s = fzS, k, l;
    if (ev.ctrlKey || ev.metaKey || ev.altKey || /^F\d/.test(n) || c === 116 || (!s && !(fzK && tv()))) { return; }
    var links = c === 37 || n === 'ArrowLeft', rechts = c === 39 || n === 'ArrowRight', hoch = c === 38 || n === 'ArrowUp', runter = c === 40 || n === 'ArrowDown';
    var ok = c === 13 || n === 'Enter', zurueck = c === 461 || c === 10009 || c === 27 || c === 8 || n === 'Escape' || n === 'GoBack' || n === 'BrowserBack';
    var spiel = c === 415 || c === 10252 || c === 179 || n === 'MediaPlay' || n === 'MediaPlayPause';
    function halt() { ev.preventDefault(); ev.stopImmediatePropagation(); fzTaste = c || 1; }
    if (!s) { /* Knopfpaar am Fernseher */
      if ((links || rechts) && !osdDa()) { halt(); fzK.wahl = links ? 0 : 1; fzKnopfMal(); }
      else if (ok && !osdDa()) { halt(); if (!ev.repeat) { fzK.w.children[fzK.wahl].click(); } }
      else if (zurueck) { halt(); fzK.x.weg = true; fzKnopfWeg(); }
      return;
    }
    if (!tv()) { /* PC: Tab, Enter und Leertaste wirken wie gewohnt auf den Knopf */
      ev.stopImmediatePropagation();
      if (zurueck) { halt(); if (!ev.repeat) { fzZu(); } } else if (links || rechts) { halt(); fzGeh(links ? -1 : 1); }
      return;
    }
    halt(); if (s.geht) { return; }
    if (zurueck) { if (!ev.repeat) { if (s.bereit) { fzZu(); } else { fzWeg(); } } return; }
    if (!s.bereit) { return; }
    if (spiel) { if (!ev.repeat) { fzSpielen(s.l[s.n].i); } return; }
    if (s.zone === 'reihe') {
      if (links || rechts) { fzGeh(links ? -1 : 1); }
      else if (hoch) { s.zone = 'kn'; s.knopf = 0; fzMal(); }
      else if (ok && !ev.repeat && Date.now() - s.seit > 400) { fzSpielen(s.l[s.n].i); }
    } else {
      l = fzKnoepfe(); if (links || rechts) { s.knopf = Math.max(0, Math.min(l.length - 1, s.knopf + (links ? -1 : 1))); fzMal(); }
      else if (runter) { s.zone = 'reihe'; if (s.steht) { s.weiter = 0; fzZeig(s.n, false); } fzMal(); }
      else if (hoch) { s.knopf = l.length - 1; fzMal(); }
      else if (ok && !ev.repeat) { k = l[s.knopf]; if (k) { k.click(); } }
    }
  }
  window.addEventListener('keydown', fzTasten, true);
  window.addEventListener('keyup', function (e) { if (fzTaste && (e.keyCode || 1) === fzTaste) { fzTaste = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* Einstellungen → Wiedergabe: Schalter (gilt für dieses Gerät, wirkt sofort) */
  function fzSchalter() {
    if (!H.classList.contains('bf-ein')) { return; }
    var f = document.querySelector('.bf-eig.bf-eif[data-ei="play"]:not(.hide) .fldEpisodeAutoPlay'), b, c;
    if (!f || f.parentNode.querySelector('.fz-ei')) { return; }
    b = el('<div class="checkboxContainer bf-ja fz-ei"><label class="emby-checkbox-label"><input type="checkbox" class="emby-checkbox"><span class="checkboxLabel">Vorschläge nach dem Film</span><span class="checkboxOutline"></span></label></div>');
    c = b.querySelector('input'); c.checked = fzAn(); c.onchange = function () { try { if (c.checked) { localStorage.removeItem('bf-filmende'); } else { localStorage.setItem('bf-filmende', '0'); } } catch (e) {} };
    f.parentNode.insertBefore(b, f.nextSibling);
  }

  /* ═══ Schlaf-Timer: nach 15–90 Minuten oder am Ende der Folge aufhören (nur dieses Gerät) ═══
     sl = laufender Timer: { art: 'zeit' | 'ende', bis, min, uid, weg (Einblendung weggeklickt), v (Video), v0 (Lautstärke davor), ohne (seit wann ohne Video) }.
     Zum Testen: window.__bfSchlafFaktor verkürzt die Minuten, __bfSchlafWarn / __bfSchlafLeise die Einblendung und das Leiserwerden (ms). */
  var sl = null, slUhr = 0, slMenu = null, slW = null, slStill = false, slStillUhr = 0, slTaste = 0;
  var SL_WAHL = [15, 30, 45, 60, 90];
  function slFaktor() { return window.__bfSchlafFaktor || 1; }
  function slIntro() { return H.classList.contains('bf-vorspann') || (!!osdItem && vsIst(osdItem)); }
  function slVideo() { var v = vid(); return v && /^#\/video/.test(location.hash) && !H.classList.contains('bf-tlaus') ? v : null; }
  function slLive() { return typeof tlLauft === 'function' && !!(tl || (/^#\/video/.test(location.hash) && tlLauft())); }
  function slEndeName() { var t = osdItem && osdItem.Type; return t === 'Episode' ? 'Ende der Folge' : t === 'Movie' ? 'Ende des Films' : 'Ende des Videos'; }
  function slRest() { /* ms bis zum Stopp; NaN = noch unbekannt */
    var v; if (!sl) { return NaN; } if (sl.art === 'zeit') { return Math.max(0, sl.bis - Date.now()); }
    v = slVideo(); return v && isFinite(v.duration) && v.duration > 0 && !slIntro() ? Math.max(0, (v.duration - v.currentTime) * 1000) : NaN;
  }
  function slMin() { var r = slRest(); return isNaN(r) ? 0 : Math.max(1, Math.ceil(r / (60000 * (sl.art === 'zeit' ? slFaktor() : 1)))); }
  function slAusText() { return spW('Aus', 'Disattivato', 'Off'); } /* „Aus“ steht im Wörterbuch in der Mehrzahl (Untertitel) */
  function slText() { var m; if (!sl) { return slAusText(); } m = slMin(); return m ? 'noch ' + m + ' Min.' : slEndeName(); }
  /* Jellyfin spielt von selbst weiter, solange dieser Schalter an ist; jeder neue Start setzt ihn wieder */
  function slWeiter(an) { var m = tlMgr(); if (m && typeof m._playNextAfterEnded === 'boolean') { m._playNextAfterEnded = an; } }
  function slSetze(w) { /* w: 0 = aus, 'ende', Minuten */
    var A = api(); if (!A) { return; }
    if (sl && sl.art === 'ende') { slWeiter(true); }
    slLaut(); slWarnWeg(); sl = null;
    if (w === 'ende') { sl = { art: 'ende', uid: A.getCurrentUserId() }; slWeiter(false); }
    else if (+w > 0) { sl = { art: 'zeit', min: +w, bis: Date.now() + w * 60000 * slFaktor(), uid: A.getCurrentUserId() }; }
    H.classList.toggle('bf-slende', !!sl && sl.art === 'ende');
    clearInterval(slUhr); slUhr = sl ? setInterval(slTakt, 200) : 0; slMal();
  }
  function slAus() { slSetze(0); }
  function slTakt() {
    var A = api(), v, r, warn = window.__bfSchlafWarn || 60000, leise = window.__bfSchlafLeise || 20000, m;
    if (!sl) { clearInterval(slUhr); return; }
    if (!A || A.getCurrentUserId() !== sl.uid) { slAus(); return; }
    v = slVideo();
    if (!v) { /* zwischen zwei Folgen kurz ohne Video; wer länger weg ist, hat selbst aufgehört */
      sl.ohne = sl.ohne || Date.now(); slWarnWeg();
      if (Date.now() - sl.ohne > (sl.art === 'ende' ? 10000 : 60000) || (sl.art === 'zeit' && Date.now() > sl.bis + 15000)) { slAus(); }
      return;
    }
    sl.ohne = 0;
    if (sl.art === 'ende' && !slIntro()) { slWeiter(false); }
    r = slRest();
    /* ohne Jellyfins Verwalter (bzw. in einer Gruppe, die von selbst weiterschaltet) kurz vor dem Ende selbst aufhören */
    if (sl.art === 'ende' && r < 1500 && (slGruppe() || !tlMgr())) { slStopp(); return; }
    if (sl.art === 'zeit' && r <= 0) { if (!(typeof tl !== 'undefined' && tl && tl.start)) { slStopp(); } return; }
    if (r <= leise && !v.paused) { slLeiser(v, r / leise); } else if (sl.v) { slLaut(); }
    if (r <= warn && !sl.weg) { slWarnZeig(Math.ceil(r / 1000)); } else { slWarnWeg(); if (r > warn) { sl.weg = false; } }
    m = slMin(); if (m !== sl.gezeigt || !slDa()) { sl.gezeigt = m; slMal(); }
  }
  /* ── leiser werden; die eingestellte Lautstärke bleibt erhalten (Jellyfin merkt sich sonst die leise) ── */
  function slLeiser(v, teil) {
    if (sl.v !== v) { slLaut(); sl.v = v; sl.v0 = v.volume; } clearTimeout(slStillUhr); slStill = true; v.volume = Math.max(0, Math.min(1, sl.v0 * teil));
  }
  function slLaut() {
    if (!sl || !sl.v) { return; } try { sl.v.volume = sl.v0; } catch (e) {} sl.v = null; clearTimeout(slStillUhr); slStillUhr = setTimeout(function () { slStill = false; }, 600);
  }
  window.addEventListener('volumechange', function (e) { if (slStill && e.target && e.target.tagName === 'VIDEO') { e.stopImmediatePropagation(); } }, true);
  window.addEventListener('ended', function (e) { if (sl && sl.art === 'ende' && e.target && e.target.tagName === 'VIDEO' && e.target.classList.contains('htmlvideoplayer') && !slIntro()) { slWeiter(false); slFertig = true; setTimeout(slEnde, 0); } }, true);
  var slFertig = false;
  function slEnde() { if (!slFertig) { return; } slFertig = false; clearInterval(slUhr); slWarnWeg(); slMenuZu(); sl = null; H.classList.remove('bf-slende'); slMal(); hinweis('Schlaf-Timer: Wiedergabe beendet'); }
  window.addEventListener('timeupdate', function (e) { if (sl && sl.art === 'ende' && e.target && e.target.tagName === 'VIDEO' && !slIntro()) { slWeiter(false); } }, true);
  /* ── aufhören ── */
  function slGruppe() { try { var M = typeof gpManager === 'function' && gpG ? gpManager() : null; return M && M.isSyncPlayEnabled() ? M : null; } catch (e) { return null; } }
  function slStopp() {
    var m = tlMgr(), p = tlSpieler(), v = slVideo(), G = slGruppe(), alt = sl, v0 = null;
    clearInterval(slUhr); slWarnWeg(); slMenuZu(); sl = null; H.classList.remove('bf-slende'); slMal();
    if (typeof vs !== 'undefined' && vs) { vsWeg(); }
    if (v) { clearTimeout(slStillUhr); slStill = true; v0 = alt && alt.v === v ? alt.v0 : v.volume; v.volume = 0; if (!G) { v.pause(); } }
    function zurueck() { if (/^#\/video/.test(location.hash)) { history.back(); } }
    function halt() { try { if (p && p.isLocalPlayer && (!G || vid())) { m.stop(p); } } catch (e) { zurueck(); } }
    if (G) { try { G.haltGroupPlayback(api()); } catch (e) { G = null; } }
    if (!m || !p) { zurueck(); } else if (G) { setTimeout(halt, 900); } else { halt(); }
    setTimeout(function () { if (v0 != null) { v.volume = v0; } clearTimeout(slStillUhr); slStillUhr = setTimeout(function () { slStill = false; }, 600); zurueck(); }, 1800);
    hinweis('Schlaf-Timer: Wiedergabe beendet');
  }
  /* ── Einblendung kurz vor Schluss ── */
  function slWarnZeig(sek) {
    var t = 'Wiedergabe stoppt in ' + sek + ' s';
    if (!slW) {
      slW = el('<div id="bf-slh" role="alertdialog">' + icon('brightness_3') + '<b></b><button type="button" class="sl-mehr' + (tv() ? ' an' : '') + '">15 Minuten länger</button><button type="button" class="sl-aus">Weiterschauen</button></div>');
      slW.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); e.stopPropagation(); if (b) { slWarnTu(b.className.indexOf('sl-mehr') >= 0); } });
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'dblclick'].forEach(function (n) { slW.addEventListener(n, function (e) { e.stopPropagation(); }); });
      document.body.appendChild(slW);
    }
    if (slW.bfT !== t) { slW.bfT = t; slW.querySelector('b').textContent = t; }
  }
  function slWarnWeg() { if (slW) { if (slW.parentNode) { slW.parentNode.removeChild(slW); } slW = null; } }
  function slWarnTu(mehr) {
    var r = slRest(), f = slFaktor(); if (!sl) { return; }
    if (!mehr) { slSetze(0); hinweis('Schlaf-Timer ist aus'); return; }
    if (sl.art === 'ende') { slSetze(((isNaN(r) ? 0 : r) / f + 15 * 60000) / 60000); } else { slLaut(); slWarnWeg(); sl.bis += 15 * 60000 * f; sl.gezeigt = -1; }
    hinweis('Schlaf-Timer: 15 Minuten länger');
  }
  /* ── Auswahl (Fernseher, Live TV, Mond-Symbol) ── */
  function slListe() {
    var l = [[0, slAusText()]].concat(SL_WAHL.map(function (n) { return [n, n + ' Minuten']; })); if (!slLive()) { l.push(['ende', slEndeName()]); } return l;
  }
  function slAn(w) { return !sl ? w === 0 : sl.art === 'ende' ? w === 'ende' : w === sl.min; }
  function slMenuAuf() {
    var k; slMenuZu();
    slMenu = el('<div id="bf-slw"><div class="dialogContainer"><div class="dialog opened"></div></div><div class="bk" role="menu"><div class="kopf">' + icon('brightness_3') + '<b>Schlaf-Timer</b><span></span></div>' +
      slListe().map(function (x) { return '<button type="button" role="menuitemradio" data-sl="' + x[0] + '"' + (slAn(x[0]) ? ' class="an"' : '') + '>' + icon('check') + '<span>' + esc(x[1]) + '</span></button>'; }).join('') + '</div></div>');
    slMenu.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-sl]'); e.stopPropagation(); if (b) { slWaehle(b.getAttribute('data-sl')); slMenuZu(); } else if (e.target === slMenu) { slMenuZu(); } });
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'dblclick'].forEach(function (n) { slMenu.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    if (sl) { slMenu.querySelector('.kopf').lastChild.textContent = slText(); }
    document.body.appendChild(slMenu); slMenu.bfOrt = location.hash; k = slMenu.querySelector('.an') || slMenu.querySelector('[data-sl]'); slFokus(k);
    slMenu.bfUhr = setInterval(function () { if (!slMenu) { return; } if (location.hash !== slMenu.bfOrt) { slMenuZu(); return; } var s = slMenu.querySelector('.kopf').lastChild, t = sl ? slText() : ''; if (s.bfT !== t) { s.bfT = t; s.textContent = t; } }, 400);
  }
  function slWaehle(w) { slSetze(w === 'ende' ? 'ende' : +w); hinweis(!sl ? 'Schlaf-Timer ist aus' : sl.art === 'ende' ? 'Schlaf-Timer: ' + slEndeName() : 'Schlaf-Timer: ' + sl.min + ' Minuten'); }
  function slMenuZu() { if (!slMenu) { return; } var x = slMenu; slMenu = null; clearInterval(x.bfUhr); if (x.contains(document.activeElement)) { document.activeElement.blur(); } if (x.parentNode) { x.parentNode.removeChild(x); } }
  function slFokus(b) { var l = slMenu.querySelectorAll('[data-sl]'), n; for (n = 0; n < l.length; n++) { l[n].classList.toggle('wahl', l[n] === b); } try { b.focus(); } catch (e) {} }
  /* ── Mond an der Player-Leiste (PC/Handy nur wenn einer läuft; Fernseher immer, als Weg zur Auswahl) ── */
  function slDa() { return !sl || !osd || !!osd.querySelector('.bf-slm'); }
  function slMal() {
    var b, z, alt, t = sl ? (slMin() ? slMin() + ' Min.' : slEndeName()) : 'Schlaf-Timer';
    alt = osd && osd.querySelector('.bf-slm');
    if (osd && (sl || tv())) {
      if (!alt) {
        z = mob() ? osd : osd.querySelector('.pi'); if (!z) { return; }
        alt = el('<button type="button" class="bf-slm' + (mob() ? '' : ' pille') + '" title="Schlaf-Timer" aria-label="Schlaf-Timer">' + icon('brightness_3') + '<span></span></button>'); alt.onclick = function (e) { e.stopPropagation(); slMenuAuf(); }; z.appendChild(alt);
      }
      b = alt.lastChild; if (b.bfT !== t) { b.bfT = t; b.textContent = t; }
    } else if (alt) { alt.parentNode.removeChild(alt); }
    slKnopfMal();
  }
  function slKnopfMal() { /* Knopf im Live-TV-Player */
    var k = document.querySelector('#bf-tl .tl-k-schlaf'), b, t = sl ? (slMin() ? slMin() + ' Min.' : 'Schlaf-Timer') : 'Schlaf-Timer'; if (!k) { return; }
    k.classList.toggle('sl-an', !!sl); b = k.querySelector('i'); if (b.bfT !== t) { b.bfT = t; b.textContent = t; } if (k.getAttribute('data-z') !== t) { k.setAttribute('data-z', sl ? t : ''); }
  }
  /* ── Tasten: nur solange unsere Auswahl oder Einblendung zu sehen ist ── */
  function slTasten(e) {
    var c = e.keyCode, k = e.key, l, n, a, rauf, runter, links, rechts, ok, raus;
    rauf = c === 38 || k === 'ArrowUp'; runter = c === 40 || k === 'ArrowDown'; links = c === 37 || k === 'ArrowLeft'; rechts = c === 39 || k === 'ArrowRight'; ok = c === 13 || k === 'Enter' || c === 32; raus = c === 27 || c === 461 || c === 10009 || c === 8 || k === 'Escape' || k === 'GoBack';
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); slTaste = c || 1; }
    if (e.ctrlKey || e.altKey || e.metaKey) { return; }
    if (slMenu) {
      if (c === 415 || c === 19 || c === 413 || c === 179) { return; } halt(); l = slMenu.querySelectorAll('[data-sl]'); a = slMenu.querySelector('.wahl'); n = Array.prototype.indexOf.call(l, a);
      if (raus) { slMenuZu(); } else if (rauf || runter || (c === 9)) { slFokus(l[(Math.max(0, n) + (rauf || (c === 9 && e.shiftKey) ? -1 : 1) + l.length) % l.length]); } else if (ok && !e.repeat && a) { slWaehle(a.getAttribute('data-sl')); slMenuZu(); }
      return;
    }
    /* Einblendung: nur am Fernseher die Tasten nehmen (links/rechts/OK/Zurück), hoch/runter schaltet weiter um */
    if (slW && tv() && !(typeof tl !== 'undefined' && tl && tl.li)) {
      if (links || rechts) { halt(); slW.querySelector('.sl-mehr').classList.toggle('an', links); slW.querySelector('.sl-aus').classList.toggle('an', rechts); }
      else if (ok) { halt(); if (!e.repeat) { slWarnTu(!!slW.querySelector('.sl-mehr.an')); } }
      else if (raus) { halt(); sl.weg = true; slWarnWeg(); }
    }
  }
  window.addEventListener('keydown', slTasten, true);
  window.addEventListener('keyup', function (e) { if (slTaste && (e.keyCode || 1) === slTaste) { slTaste = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  /* ═══ Handy: Startseite (Kopfzeile, Umschalter, Plakatkarte, Leiste unten) ═══ */
  var mHeldP = null, mHeldZeit = 0, mSeite = '', mLeiste = null, mKopf = null, mUser = null;
  function mob() { return H.classList.contains('layout-mobile'); }
  function bZeichen() { return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADsAAAB4CAYAAABM6YpxAAAIvUlEQVR42u2da4xcVR3Af/9z7507s7Tdne4s7Xb7lICgGJSgqJgYEAioMfABDAmaGNMPJiaQiIjxC0GCSmLEkDQxJj5RDCQWIhpbE580UUAisYhaoI/dbbuPdtvdMnPnPs7fDzNbNk3b3e2ctXdu9yQn+2H33ju/+3+f8z+zMlKp7fbg3Zb/64hVaQg0VXQGOITKGOiwGnnNiN2bxnpwYzK1RyB29VA5T7DInJ+z0wAGIUITRYdF+beo+QeiOwajyV0CWVfCzvciPMBHyIAM28jgNaPyM1Fv+2BzbG9hYE8dpj09hAT730zlCaLmtvXMHFnsfXI/LJACTRQPuSwUHjLl0s4DYfWWwsHOHUl7BiJXl4z3y9Fy//3a0vriwQIoJ110xRd5ZLTc/+3dUCok7OxoOS+8ssg9fZXagzoPT1fDzko5aXnv+0Yq/VsLDTvrwAwEvvLwWM/AewsNS9tbByK11NqvP3UGh1UY2FlPbURu/lBl4PbCw1oggJKgW8cGBlYUGpZ2SDJwUzajVxceVlvSFYVPFx52Vp1V+OReevuWDNZvvdVFT1kCWODinp7Stad+vo6HB6Sqk6reXYnaA2cv39RYq73imy0CH1HhBgNX+O3w4Qq2jJSbaq8DdjiFbatIUhKzZ21zfP8CA+PfgF8crVZ7G5H3Oat6fyAymDgsC1XkSoVAWlHJnRorSKJZsNjrVk9NHR9qTD5mMXekyoirt5+iYHXTRE+tljsHNRRN7MrE3itwwriz2802yfIHC3C8cfRXsbIjcOCyslb6WM08ry+XsFdCjNUfN9HUhYcOELFiB3IbZ2di/ogybtz4ETxkTW5hr+DIjEVfdgVrVWq5hQUQkVeNo1RDRMNcwyq6V1xJFio5z4110lUKKSqlfMNmpu7stZm3Vy1yarM2kSW4b07VWJQLB3ZpRvFhLfaCgfXQ5IKAFcCKxheMZI2a6XyHHtSoI8mK6LFcwxo1oSs1VsyhXMOmgelTB6AxqqrpeL4lm2XrXMTUTHU89MOj+a56hMsyOpOth6DI8Iydzi+sghHkmk7V2AOM6J4X6/WJ3MIOX7TmXRYuzTq1e0DVvHLnnEax3MEaa+8KkYp2KNUYe8Ij/XNuc+PRFf2XK3o3HW7/GECQ10eiqZdyCatQkZRHQtiYdOicDIIVnr6mve0xO/w8gI6UqxsOinm0hNzeaQuqB0RqxzVInjr1dy5h1Ze0uZgLJlm9Ki5zm2Lu8+E9Lja1AoQU/fkb09P7lgS2pXQSNsW/driyeuh0u1upqgieL5pdlMJ6X7z3R6I3G2RzCTdNxT7QwO7z1Xv8+tPsgDqBbe90V0F/IBibnT5/E9DAiFdZiZDSignWEejJnmUr31jbHH/zTC/DVe0oBlbKWTVAsEAdt0tMQqs3OVX7/cHm5h/CJEsKOyvh81Ggh0BD7a/rfvA14e/J2dS8ewvz9myofdZEpa2XcXhivr/vyuWW1jK/Jgk8Wo747Lp5QLtSskHbscXKC6nw8MbG5HPCwpyA321qmykvZUa2JY2JJ7dAtNjru0p9MzQwykxvtRqey8vqmpEBnshVPvp0FHl/Ha3U7v3XypX9hYSdDW/tzvHLS8h3VsWlZ0fC1TcWEnZucZ6ghEauMyLPjpT7vzTfoYiuXiSfPQViRHp8Md9cHdYeeqnlsIsHO9eWFfUDw1fWVvof1DNEmcJsf8ye6gqQ+0bDgc8UGnZObl4S0W+NBLX3LSmsv8DptedStBKkQCgyIB4PnnpszXfoLLJEdRyR+EwcCmIUAxqo0OMjK0oICeqs15i2lzaitwxXVn+KxtHtTmHbzdVHBXNnIPqGUXtajWmAeOqXxOrKpknXZsa/tI69CuTGENlsHUG3mqtNKYOth1izc5Cxt1wX71mPmtFqfezQAi95hXaX98Fy36ZI/NtE9YFAZK0L4CaKgRvicvNqIv7i3GZjrHcu162Lju3f0Jj8rufZmxLYFbgxK0IkNPh35NIbD741tduz3t0Jusd3Z7u37mVTOZehZ7A5ts+iDwhE4kC6wIaw/NYHchtnSw1vZ4LdFXYYnBTwkVDRD+cWdg0TJyzmuQS10iFsCQHhKm2tfua0UBf+lKp2fDiilTezfnjVqmpuYQ/XJ3cj0nErrkURGPQjf21uYa9pOdPXxYlkpeYZr5rrQkDoHLZ1KIJV1mhfrmHVMI4Dj1xCJJNsZb4lq0y5q//8fKuxlc4Ti5PJhdqLcg3rZ+Luu6DQIN82K+72NgXjL7fNL8Muwy7DLsMuwy7DLsMWH9aqeg5vp/mWrNGyQ9Yo37AiVVeHmVRMvmHFMuTqXploI+eS5Z3qoPCxKKL2WG5hp3p7+1S5vFNUA8QQ+Uamcgtbj8OPilCzDmBRPaaW6VzCtjpe9K4yUrIdWwKAjEUaTOQSdqDS/3GDfiJ2YK9eyxcPb4kOH8xdo+ZI2P8xD3ncwAoXm9Lamm8IJC533jUQ75wPcOzrqQ368HnPco+P1FxIVYAmmonHC+CwzcBCEKu9dKRUW1i3qC89Xmar1pNLVLke5YMBvEMFYkfrbO2W3eOByh+cwWaAiNRE7O9KC9av1nlKT99Wt/aOm8PEX0jFvnhx/cghp5IFnLb3ODItjJonTypTUcu5AIjR/yjZ7wtdz87+AwaFZ4aiqdFCw3pABAeamm0TCv51Kz6CqG67JJo6UOhlmRLQULszDtPvddWyzLmAxqpjqZGvbjl+/FhhYT0gRU8g3hc21ydfPmMFVIQwI9DI4MtDjfHtZ7blIqguTCeqX9wUHXli3tq2G4ehdZQ0Vf6JlTs2R0d+Ot+ZvK6DbZ2XFQTqMfqjROytQ82JnQsLSV0CKG3bbIJG2B1izWNDzckdi4u/OVZTv125NFGsMpWI/jaz5ifTTXn+SiZOLD7ZOM8Smys5acO1i+6ZWPVNFV4Ffd4Q/GawcXh/J887b7CKpqJSt2gkwrTCIWDEwH41ulsyGYZs/1Dj2H5Xz/wfd+po6GXTYt8AAAAASUVORK5CYII='; }
  function urBar(t) { var s = document.querySelector('.MuiAppBar-root [data-testid="' + t + '"]'); return s && s.closest('button, a'); }
  function mHeldHole() {
    if (!mHeldP || Date.now() - mHeldZeit > 18e5) {
      mHeldZeit = Date.now();
      mHeldP = hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Limit: 12, ImageTypes: 'Backdrop,Logo', Filters: 'IsUnplayed' }).then(function (l) { if (!l.length) { throw 0; } return l[0]; });
      mHeldP.then(null, function () { mHeldP = null; });
    }
    return mHeldP;
  }
  function mheld(i) {
    var lg = logo(i), h = el('<div is="emby-itemscontainer" class="itemsContainer bf-heldrahmen"><div class="bf-held bf-mheld" data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '" style="background-image:url(&quot;' + esc(quer(i, 1280)) + '&quot;),url(&quot;' + esc(quer(i, 200)) + '&quot;)"><img class="bz" alt="" src="' + esc(bZeichen()) + '"><div class="in">' +
      (lg ? '<img class="lg" alt="' + esc(i.Name) + '" src="' + esc(lg) + '">' : '<h1>' + esc(i.Name) + '</h1>') + '<div class="gn">' + (i.Genres || []).slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</div><div class="kn"><button class="itemAction weiss" data-action="resume">' + icon('play_arrow') + 'Abspielen</button><button class="grau liste">' + icon(i.UserData && i.UserData.IsFavorite ? 'check' : 'add') + 'Meine Liste</button></div></div></div></div>');
    var k = h.querySelector('.bf-held'); k.bfItem = i; k.addEventListener('click', function (e) { if (!e.target.closest('button')) { feGeh(link(i)); } });
    return h;
  }
  function mUmschalter() {
    var A = api(), c = el('<nav class="bf-chips"></nav>');
    A.getUserViews({}, A.getCurrentUserId()).then(function (r) {
      var v = {}; (r.Items || []).forEach(function (x) { if (!v[x.CollectionType]) { v[x.CollectionType] = x; } });
      var l = []; if (v.tvshows) { l.push(['Serien', '#/tv?topParentId=' + v.tvshows.Id + '&collectionType=tvshows']); } if (v.movies) { l.push(['Filme', '#/movies?topParentId=' + v.movies.Id + '&collectionType=movies']); }
      if (v.livetv) { l.push(['Live TV', '#/livetv?collectionType=livetv']); } l.push(['Neu und beliebt', '#/search?bf=neu']);
      c.innerHTML = l.map(function (x) { return '<a href="' + esc(x[1]) + '">' + x[0] + '</a>'; }).join('') + '<button type="button">Kategorien' + icon('arrow_drop_down') + '</button>';
      c.querySelector('button').onclick = mKategorien;
    });
    return c;
  }
  function mKategorien() {
    var w = el('<div id="bf-kat"><div class="li"></div><button class="zu" aria-label="Schließen">' + icon('close') + '</button></div>'), li = w.firstChild;
    function weg() { if (w.parentNode) { w.parentNode.removeChild(w); } }
    li.innerHTML = '<b>Startseite</b>' + GENRES.map(function (g, n) { return '<a href="#/search?bf=genre&g=' + n + '">' + g[0] + '</a>'; }).join('');
    w.addEventListener('click', weg); document.body.appendChild(w); setTimeout(function () { w.classList.add('an'); }, 20);
  }
  /* Kopfkarte + Umschalter stehen fest in der Seite vor den Reihen (nichts kann sich mehr ueberlappen) */
  function mStart() {
    var c = null; Array.prototype.forEach.call(document.querySelectorAll('.homeSectionsContainer'), function (x) { if (x.offsetParent) { c = x; } });
    var sk = document.getElementById('bf-msk');
    if (!c) { if (!sk) { document.body.appendChild(el('<div id="bf-msk"><i class="c"></i><i class="c"></i><i class="c"></i><b></b><u></u><i class="p"></i><i class="p"></i><i class="p"></i></div>')); } if (typeof bnLaden === 'function') { bnLaden(); } else { mHeldHole(); } return; }
    if (sk && c.querySelector('.bf-mheld')) { sk.parentNode.removeChild(sk); }
    if (c.querySelector('.bf-mkarte')) { return; }
    var k = el('<div class="bf-mkarte bf-eigen"></div>'); k.appendChild(mUmschalter()); k.appendChild(el('<div class="pl"></div>')); c.insertBefore(k, c.firstChild);
    if (typeof bnHandy === 'function') { bnHandy(k); return; }
    mHeldHole().then(function (i) { var p = k.querySelector('.pl'); if (p) { k.replaceChild(mheld(i), p); } ton(quer(i, 200)); }, function () { var p = k.querySelector('.pl'); if (p) { k.removeChild(p); } var s = document.getElementById('bf-msk'); if (s) { s.parentNode.removeChild(s); } });
  }
  function mZahl() { /* Punkt an der Glocke: neuer Titel seit dem letzten Ansehen */
    hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 1 }).then(function (l) { var t = ''; try { t = localStorage.getItem('bfNeuGesehen') || ''; } catch (e) {} if (l[0] && l[0].DateCreated > t && mKopf) { mKopf.querySelector('.gl').classList.add('neu'); } });
  }
  function mPunkt(sym, text, ziel, k) { return '<a href="' + ziel + '" data-k="' + k + '">' + sym + '<span>' + text + '</span></a>'; }
  function mRahmen() {
    var A = api();
    mKopf = el('<header id="bf-mk"><img alt="" src="' + esc(bZeichen()) + '"><h1></h1><button class="ca" aria-label="Auf Gerät übertragen">' + icon('cast') + '</button><button class="zf" aria-label="Überrasch mich">' + icon('shuffle') + '</button><a class="gl" href="#/search?bf=neu" aria-label="Benachrichtigungen">' + icon('notifications_none') + '</a></header>');
    mKopf.querySelector('.ca').onclick = function () { geOeffne(null); };
    mKopf.querySelector('.zf').onclick = function () { hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Limit: 1, Filters: 'IsUnplayed' }).then(function (l) { if (l[0]) { feGeh(link(l[0])); } }); };
    mLeiste = el('<nav id="bf-nav">' + mPunkt(icon('home'), 'Startseite', '#/home', 'start') + mPunkt(icon('search'), 'Suche', '#/search', 'suche') + mPunkt('<i class="av"></i>', 'Mein Blokiflix', '#/search?bf=mein', 'mein') + '</nav>');
    document.body.appendChild(mKopf); document.body.appendChild(mLeiste);
    mLeiste.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a && a.classList.contains('an')) { window.scrollTo({ top: 0, behavior: 'smooth' }); var s = document.getElementById('bf-ms'); if (s) { s.scrollTo({ top: 0, behavior: 'smooth' }); } } });
    A.getCurrentUser().then(function (u) { mUser = u; mLeiste.querySelector('.av').outerHTML = mBild(u, 60); });
    mZahl();
  }
  function mBild(u, w) { return u.PrimaryImageTag ? '<i class="av" style="' + css(api().getUserImageUrl(u.Id, { type: 'Primary', tag: u.PrimaryImageTag, width: w })) + '"></i>' : '<i class="av">' + esc((u.Name || '?').charAt(0).toUpperCase()) + '</i>'; }
  function mobil() {
    var A = api(), h = adr(), m = mob() && A && !/^#\/(login|selectserver|addserver|forgotpassword|wizard|video|dashboard|queue)/.test(h) && !H.classList.contains('transparentDocument');
    if (m && !mLeiste) { if (!document.body) { return; } mRahmen(); }
    var det = /^#\/details\?/.test(h), start = H.classList.contains('bf-start'), eig = (/^#\/search\?(?:.*&)?bf=(\w+)/.exec(h) || [])[1] || '', film = /^#\/movies\?(?!.*tab=[1-9])/.test(h), ser = /^#\/tv\?(?!.*tab=[1-9])/.test(h), su = /^#\/search/.test(h);
    H.classList.toggle('bf-m', !!m); H.classList.toggle('bf-mnav', !!(m && !det)); H.classList.toggle('bf-mkopf', !!(m && !det && (start || su || film || ser)));
    H.classList.toggle('bf-ms', !!(m && eig)); H.classList.toggle('bf-clips', !!(m && eig === 'clips')); if (!m) { mSeiteWeg(); return; }
    var titel = eig === 'person' || eig === 'verlauf' ? '' : eig === 'neu' ? 'Neu und beliebt' : eig === 'mein' ? 'Mein Blokiflix' : eig === 'genre' ? (GENRES[+(/[?&]g=(\d+)/.exec(h) || [])[1]] || ['Kategorie'])[0] : su ? 'Suche' : film ? 'Filme' : ser ? 'Serien' : 'Startseite', t = mKopf.querySelector('h1');
    if (t.textContent !== titel) { t.textContent = titel; }
    var an = start ? 'start' : eig === 'clips' ? 'clips' : eig === 'mein' ? 'mein' : su && !eig ? 'suche' : '';
    Array.prototype.forEach.call(mLeiste.children, function (a) { a.classList.toggle('an', a.getAttribute('data-k') === an); });
    if (start) { mStart(); } else { var sk = document.getElementById('bf-msk'); if (sk) { sk.parentNode.removeChild(sk); } }
    if (eig) { if (mSeite !== h) { mSeiteWeg(); mSeite = h; mSeiteAuf(eig, h); } } else { mSeiteWeg(); }
  }
  var mAlt = {};
  function mSeiteWeg() { var s = document.getElementById('bf-ms'); if (s) { mAlt = { h: mSeite, el: s, y: s.scrollTop, t: Date.now() }; s.parentNode.removeChild(s); } mSeite = ''; }
  function mSeiteAuf(art, h) {
    var A = api(), uid = A.getCurrentUserId(), s;
    if (mAlt.h === h && mAlt.el && Date.now() - mAlt.t < 6e5) { s = mAlt.el; document.body.appendChild(s); s.scrollTop = mAlt.y; return; }
    s = el('<div id="bf-ms" class="s-' + art + '"></div>'); document.body.appendChild(s);
    function platz(titel, hol, k) { var a = abschnitt(titel, null, 'leer'); s.appendChild(a); hol().then(function (l) { if (!l.length) { s.removeChild(a); return; } a.appendChild(reihe(l)); a.classList.remove('leer'); }, function () { if (a.parentNode) { s.removeChild(a); } }); }
    if (art === 'neu') {
      try { localStorage.setItem('bfNeuGesehen', new Date().toISOString()); } catch (e) {} mKopf.querySelector('.gl').classList.remove('neu');
      var ort = el('<div></div>'); s.appendChild(ort);
      top10Lauf.then(function () { return Promise.all(top10Reihen(['Movie', 'Series'])); }).then(function (l) { l.forEach(function (x) { if (x) { ort.appendChild(x); } }); });
      platz('Neue Filme', function () { return hole({ IncludeItemTypes: 'Movie', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 24 }); });
      platz('Neue Folgen', function () { return hole({ IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending', Limit: 24 }); });
      platz('Neu im Kino und Stream', function () { return hole({ IncludeItemTypes: 'Movie', SortBy: 'PremiereDate', SortOrder: 'Descending', Limit: 24, MaxPremiereDate: new Date().toISOString() }); });
    } else if (art === 'genre') {
      var g = GENRES[+(/[?&]g=(\d+)/.exec(h) || [])[1]] || GENRES[0], z = el('<div class="mgitter"></div>'); s.appendChild(z); gitter(z, null, 'Movie,Series', g);
    } else if (art === 'verlauf') { veSeite(s); } else if (art === 'person') { ppSeite(s, h); } else if (art === 'mein') { mMein(s, A, uid, platz); }
  }
  function mMein(s, A, uid, platz) {
    A.getCurrentUser().then(function (u) {
      s.insertBefore(el('<div class="prof">' + mBild(u, 160) + '<b>' + esc(u.Name) + '</b></div>'), s.firstChild);
    });
    platz('Weiterschauen', function () { return hole({ IncludeItemTypes: 'Movie,Episode', Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 20 }); });
    platz('Meine Liste', function () { return hole({ IncludeItemTypes: 'Movie,Series', Filters: 'IsFavorite', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 60 }); });
    var l = el('<div class="wege"></div>'); s.appendChild(l); s.appendChild(bfVon());
    function weg(sym, t, ziel) { var a = el('<a href="' + (typeof ziel === 'string' ? esc(ziel) : 'javascript:void 0') + '">' + icon(sym) + '<span>' + esc(t) + '</span>' + icon('chevron_right') + '</a>'); if (typeof ziel === 'function') { a.onclick = function (e) { e.preventDefault(); ziel(); }; } l.appendChild(a); }
    weg('check', 'Meine Liste', '#/home?tab=1');
    Promise.all([A.getUserViews({}, uid).then(null, function () { return {}; }), A.getCurrentUser()]).then(function (r) {
      (r[0].Items || []).forEach(function (v) {
        var id = encodeURIComponent(v.Id); if (/recordings|aufnahmen/i.test(v.Name)) { return; }
        if (v.CollectionType === 'livetv') { weg('live_tv', 'Live TV', '#/livetv?collectionType=livetv'); } else if (v.CollectionType === 'boxsets') { weg('video_library', v.Name, '#/boxsets?topParentId=' + id + '&collectionType=boxsets'); }
        else if (v.CollectionType !== 'movies' && v.CollectionType !== 'tvshows') { weg('folder', v.Name, '#/list?parentId=' + id + '&serverId=' + encodeURIComponent(v.ServerId || A.serverId())); }
      });
      exId = uid; exNutzer = r[1]; extras().forEach(function (x) { weg(x[2], x[1], x[3].charAt(0) === '#' ? x[3] : function () { window.open(x[3], '_blank', 'noopener'); }); });
      if (typeof apWege === 'function') { apWege(weg); }
      if ((r[1].Policy || {}).SyncPlayAccess !== 'None') { weg('groups', 'Zusammen schauen', function () { gpOeffne(null); }); } weg('settings', 'Einstellungen', '#/mypreferencesmenu');
      if ((r[1].Policy || {}).IsAdministrator) { weg('dashboard', 'Verwaltung', '#/dashboard'); }
      weg('logout', 'Abmelden', function () { if (window.Dashboard && window.Dashboard.logout) { window.Dashboard.logout(); } else { var b = document.querySelector('button[aria-controls="app-user-menu"]'); if (b) { b.click(); } } });
    });
  }

  /* ═══ PC-Kopfzeile: nur das B als Logo, Übertragen + Gruppe im Profilmenü ═══ */
  function kopf() {
    var b = document.querySelector('.MuiAppBar-root .MuiToolbar-root > .MuiStack-root > a[href="#/"] img'), z = bZeichen();
    if (b && b.getAttribute('src') !== z) { b.src = z; b.removeAttribute('srcset'); b.alt = 'Blokiflix'; }
    H.classList.toggle('bf-verwaltung', /^#\/(dashboard|metadata|configurationpage|wizard)/.test(location.hash)); extrasLaden(); profilMenue();
  }
  /* Profilmenü: oben Bild + Name, dann die Punkte, unten mittig Abmelden */
  var PM_NAMEN = [[/^Zwei-Faktor/, 'Zwei-Faktor-Anmeldung', 40], [/^(Quick Connect|Connessione Rapida)$/, 'Gerät mit Code anmelden', 39], [/^(Übersicht|Dashboard|Pannello di controllo)$/, 'Verwaltung', 60], [/^(Metadaten|Gestore metadati)/, 'Metadaten-Manager', 61], [/^(Einstellungen|Impostazioni)$/, 'Einstellungen', 37], [/^(Abmelden|Sign out|Esci)$/i, 'Von Blokiflix abmelden', 90]];
  function pmOrdnen(m) {
    [].forEach.call(m.children, function (x) {
      if (x.classList.contains('bf-pm') || x.bfOrd) { return; } var t = x.querySelector('.MuiListItemText-root span'); if (!t) { return; }
      if (/#\/userprofile/.test(x.getAttribute('href') || '') || /^Modular Home$/.test(t.textContent.trim())) { /* „Modular Home“: englische Plugin-Seite, wer dort abhakt, verstellt seine Startseite */ x.classList.add('bf-pweg'); x.bfOrd = 1; return; }
      PM_NAMEN.forEach(function (n) { if (!x.bfOrd && n[0].test(t.textContent.trim())) { x.bfOrd = 1; t.textContent = n[1]; x.style.order = n[2]; if (n[2] === 60 || n[2] === 90) { x.classList.add('bf-pstrich'); } if (n[2] === 90) { x.classList.add('bf-pab'); } } });
      if (!x.bfOrd) { x.bfOrd = 1; x.style.order = 50; }
    });
  }
  function profilMenue() {
    var m = document.querySelector('#app-user-menu [role="menu"]'), vor; if (!m) { return; }
    if (!m.bfWache && window.MutationObserver) { m.bfWache = new MutationObserver(function () { pmOrdnen(m); }); m.bfWache.observe(m, { childList: true }); } pmOrdnen(m);
    if (!exNutzer || m.bfFuer === exId && m.querySelector('.bf-pm')) { return; }
    [].forEach.call(m.querySelectorAll('.bf-pm'), function (x) { m.removeChild(x); }); m.bfFuer = exId;
    vor = m.querySelector('a[href^="#/mypreferencesmenu"], [href*="mypreferencesmenu"]') || m.lastElementChild; if (!vor) { return; }
    function zumachen() { var g = document.querySelector('#app-user-menu .MuiBackdrop-root'); if (g) { g.click(); } }
    function punkt(inhalt, klasse, ord, tun) {
      var li = document.createElement('li'); li.className = 'bf-pm ' + klasse + ' ' + String(vor.className || '').replace(/bf-\S+/g, ''); li.setAttribute('role', 'menuitem'); li.tabIndex = -1; li.style.order = ord; li.innerHTML = inhalt;
      function los(e) { e.preventDefault(); e.stopPropagation(); zumachen(); tun(); }
      li.addEventListener('click', los); li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { los(e); } }); m.insertBefore(li, vor);
    }
    var ic = vor.querySelector('.MuiListItemIcon-root'), tx = vor.querySelector('.MuiListItemText-root'), sp = tx && tx.firstElementChild, u = exNutzer;
    punkt('<span class="bf-pbild">' + mBild(u, 96) + '</span><b>' + esc(u.Name) + '</b>', 'bf-pkopf', 1, function () { location.hash = '#/userprofile?userId=' + u.Id; });
    punkt('<span>Blokiflix ' + spW('von', 'di', 'by') + ' <b>blokify11</b></span>', 'bf-pvon', 99, function () { window.open(BF_REPO, '_blank', 'noopener'); });
    extras().concat([['GroupsIcon', 'Zusammen schauen', 'groups'], ['CastIcon', 'Auf Gerät übertragen', 'cast']]).forEach(function (x, n) {
      if (x[2] === 'groups' ? !gpDarf() : !x[3] && x[2] !== 'cast' && !urBar(x[0])) { return; }
      punkt('<div class="' + (ic ? ic.className : '') + '">' + icon(x[2]) + '</div><div class="' + (tx ? tx.className : '') + '"><span class="' + (sp ? sp.className : '') + '">' + x[1] + '</span></div>', '', 10 + n, function () {
        if (x[2] === 'cast') { setTimeout(function () { geOeffne(null); }, 120); return; }
        if (x[2] === 'groups') { setTimeout(function () { gpOeffne(null); }, 120); return; }
        if (x[3] && x[3].charAt(0) !== '#') { window.open(x[3], '_blank', 'noopener'); return; } if (x[3]) { setTimeout(function () { location.hash = x[3]; }, 260); return; } setTimeout(function () { var b = urBar(x[0]); if (b) { b.click(); } }, 260);
      });
    });
    m.classList.add('bf-fertig');
  }
  /* sofort beim Öffnen umbauen, nicht erst beim nächsten Takt */
  document.addEventListener('click', function (e) {
    if (tv() || !e.target.closest || !e.target.closest('button[aria-controls="app-user-menu"]')) { return; } var n = 0;
    (function warte() { var m = document.querySelector('#app-user-menu [role="menu"]'); try { profilMenue(); } catch (x) {} if (m && (m.classList.contains('bf-fertig') || n > 30)) { m.classList.add('bf-fertig'); return; } if (n++ < 60) { window.requestAnimationFrame(warte); } })();
  }, true);

  /* eigene Punkte: [Jellyfin-Symbol, Text, Symbol, Ziel] */
  var exNutzer = null, exId = '';
  function extras() {
    var A = api(), l = [['', 'Mein Verlauf', 'history', '#/search?bf=verlauf']]; if (!A) { return []; }
    return l;
  }
  function extrasLaden() {
    var A = api(), id = A && A.getCurrentUserId(); if (!id || exId === id) { return; } exId = id; exNutzer = null;
    A.getCurrentUser().then(function (u) { if (exId === id) { exNutzer = u; } }, function () { exId = ''; });
  }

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
        o.titel.innerHTML = eigen ? '' : wz === null ? '<div class="nix kurz"><p>Einen Moment …</p></div>' : '<div class="nix"><p>Zu „' + esc(t) + '“ gibt es hier keinen Film und keine Serie.</p><ul><li>Prüfe die Schreibweise</li><li>Suche nach einer Schauspielerin oder einem Schauspieler</li><li>Suche nach einem Genre, zum Beispiel Komödien oder Thriller</li></ul></div>';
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
        x.forEach(function (i) { var s = i.StartDate && new Date(i.StartDate), z = i.Type === 'TvChannel' || !s ? 'Sender' + (i.ChannelNumber ? ' ' + i.ChannelNumber : '') : (s < Date.now() ? 'Läuft gerade' : s.toLocaleDateString(spOrt(), { weekday: 'short', day: 'numeric', month: spAn ? 'short' : 'numeric' }) + ', ' + s.toLocaleTimeString(spOrt(), { hour: '2-digit', minute: '2-digit' }) + (spAn ? '' : ' Uhr')) + (i.ChannelName ? ' · ' + i.ChannelName : ''); d.appendChild(el('<a href="' + esc(link(i)) + '">' + icon('live_tv') + '<span><b>' + esc(i.Name) + '</b><small>' + esc(z) + '</small></span></a>')); });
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

  /* ═══ Bewerten („Nichts für mich“, „Gefällt mir“, „Liebe ich“) und Reihe „Nach deinem Geschmack“ ═══
     Speicherung im Jellyfin-Konto. Jellyfin setzt bei „gefällt mir“ selbst Rating 10, „nicht“ Rating 1. „Liebe ich“ ist darum Likes + Rating 9,
     so bleiben alle früheren Daumen (10) einfach „Gefällt mir“. */
  var lbP = null, lbUhr = 0, lbAuf = 0, lbMerk = null, lbLeer = 0;
  var lbNamen = { nicht: 'Nichts für mich', mag: 'Gefällt mir', liebe: 'Liebe ich' };
  function lbWert(u) { return !u || u.Likes == null ? '' : u.Likes === false ? 'nicht' : u.Rating === 9 ? 'liebe' : 'mag'; }
  function lbBild(w) { return w === 'liebe' ? '<span class="lb-2">' + icon('thumb_up_alt') + icon('thumb_up_alt') + '</span>' : icon(w === 'nicht' ? 'thumb_down_alt' : 'thumb_up_alt'); }
  function lbKnopf(i) { var w; if (tv() || i.Type === 'BoxSet' || i.Type === 'Person') { return ''; } w = lbWert(i.UserData); return '<button type="button" class="bf-rund lb-d' + (w ? ' an' : '') + '" data-lb="' + w + '" title="Bewerten" aria-label="Bewerten" aria-haspopup="true">' + lbBild(w) + '</button>'; }
  function lbSchluessel() { return 'bf-lb-' + api().getCurrentUserId(); }
  function lbVeraltet() { lbMerk = null; lbLeer = 0; try { localStorage.removeItem(lbSchluessel()); } catch (e) {} }
  function lbSetze(i, w) { /* w = '' entfernt die Bewertung */
    var A = api(), uid = A.getCurrentUserId(), p;
    if (!w) { p = A.clearUserItemRating(uid, i.Id); }
    else if (w === 'liebe') { p = A.ajax({ type: 'POST', url: A.getUrl('UserItems/' + i.Id + '/UserData', { userId: uid }), data: JSON.stringify({ Likes: true, Rating: 9 }), contentType: 'application/json' }); }
    else { p = A.updateUserItemRating(uid, i.Id, w === 'mag'); }
    return p.then(function () {
      var u = i.UserData || (i.UserData = {}); u.Likes = w ? w !== 'nicht' : null; u.Rating = w === 'liebe' ? 9 : w === 'mag' ? 10 : w ? 1 : null;
      lbVeraltet();
      if (w === 'nicht') { Array.prototype.forEach.call(document.querySelectorAll('#bf-lbr .bf-k[data-id="' + i.Id + '"]'), function (k) { k.parentNode.removeChild(k); }); }
      hinweis(!w ? 'Bewertung entfernt' : w === 'liebe' ? 'Du liebst diesen Titel' : w === 'mag' ? 'Gefällt dir' : 'Nichts für dich');
    }, function (e) { hinweis('Das hat nicht geklappt'); throw e; });
  }
  /* Knöpfe (Titelfenster, Kacheln, Vorschaukarte) an den Stand des Titels angleichen */
  function lbMale() {
    Array.prototype.forEach.call(document.querySelectorAll('#bf-d .k-mag, .lb-d'), function (b) {
      var h = b.closest('#bf-d, #bf-karte, .bf-k, .bf-sk'), i = h && h.bfItem, w, text;
      if (!i || (b.classList.contains('lb-d') && (i.Type === 'Episode' || i.Type === 'Season'))) { return; }
      w = lbWert(i.UserData); text = !!b.closest('.aktionen'); if (b.getAttribute('data-lb') === w) { return; }
      b.setAttribute('data-lb', w); b.classList.toggle('an', !!w); b.setAttribute('aria-haspopup', 'true'); b.title = text ? '' : 'Bewerten';
      if (!text) { b.setAttribute('aria-label', w ? 'Bewerten (' + lbNamen[w] + ')' : 'Bewerten'); }
      b.innerHTML = lbBild(w) + (text ? '<span class="lb-t">' + (w ? lbNamen[w] : 'Bewerten') + '</span>' : '');
    });
  }

  /* ── Auswahl mit drei Knöpfen ── */
  function lbZu() { clearTimeout(lbUhr); clearTimeout(lbAuf); if (!lbP) { return; } var p = lbP; lbP = null; p.k.setAttribute('aria-expanded', 'false'); if (p.h) { p.h.classList.remove('lb-halt'); } if (p.w.parentNode) { p.w.parentNode.removeChild(p.w); } }
  function lbZeige(k, tasten) {
    if (lbP && lbP.k === k) { return; } lbZu();
    var h = k.closest('#bf-d, #bf-karte, .bf-k, .bf-sk'), i = h && h.bfItem, A = api(); if (!i || !A) { return; }
    var r = k.getBoundingClientRect(), p = lbP = { k: k, r: r, h: h, w: el('<div id="bf-lbp" class="' + (mob() ? 'handy' : '') + '" role="menu" aria-label="Bewerten"></div>') };
    function bau(i) {
      if (lbP !== p) { return; } var w = lbWert(i.UserData);
      p.w.innerHTML = ['nicht', 'mag', 'liebe'].map(function (x) { return '<button type="button" role="menuitemradio" aria-checked="' + (x === w) + '" data-w="' + x + '"' + (x === w ? ' class="an"' : '') + '><i>' + lbBild(x) + '</i><span>' + lbNamen[x] + '</span></button>'; }).join('');
      document.body.appendChild(p.w); k.setAttribute('aria-expanded', 'true'); h.classList.add('lb-halt');
      var bw = p.w.offsetWidth, bh = p.w.offsetHeight, x = Math.max(8, Math.min(p.r.left + p.r.width / 2 - bw / 2, H.clientWidth - bw - 8)), y = p.r.top - bh - 8;
      if (y < 8) { y = p.r.bottom + 8; } p.w.style.left = x + 'px'; p.w.style.top = y + 'px';
      p.w.addEventListener('click', function (e) {
        var b = e.target.closest('button'); e.stopPropagation(); if (!b) { return; } var neu2 = b.getAttribute('data-w'), alt = lbWert(i.UserData);
        lbZu(); lbSetze(i, neu2 === alt ? '' : neu2).then(function () { if (h.bfItem !== i && h.bfItem && h.bfItem.Id === i.Id) { h.bfItem.UserData = i.UserData; } lbMale(); }, function () {});
      });
      p.w.addEventListener('mouseenter', function () { clearTimeout(lbUhr); });
      p.w.addEventListener('mouseleave', lbBald);
      if (tasten) { p.w.querySelector('.an, button').focus({ preventScroll: true }); }
    }
    /* Folgen-Kacheln bewerten die Serie */
    if ((i.Type === 'Episode' || i.Type === 'Season') && i.SeriesId) { A.getItem(A.getCurrentUserId(), i.SeriesId).then(bau, lbZu); } else { bau(i); }
  }
  function lbBald() { clearTimeout(lbUhr); if (mob()) { return; } lbUhr = setTimeout(lbZu, 350); }
  function lbZiel(e) { return !tv() && e.target.closest ? e.target.closest('#bf-d .k-mag, .lb-d') : null; }
  document.addEventListener('click', function (e) {
    var k = lbZiel(e);
    if (k) { e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(lbAuf); if (lbP && lbP.k === k && mob()) { lbZu(); } else { lbZeige(k, e.detail === 0); } return; }
    if (lbP && !lbP.w.contains(e.target)) { lbZu(); if (mob()) { e.preventDefault(); e.stopImmediatePropagation(); } } /* am Handy schließt der Tipp daneben nur die Auswahl */
  }, true);
  if (window.matchMedia && matchMedia('(hover: hover)').matches) {
    document.addEventListener('mouseover', function (e) { var k = lbZiel(e); if (!k) { return; } clearTimeout(lbUhr); clearTimeout(lbAuf); lbAuf = setTimeout(function () { if (k.isConnected) { lbZeige(k); } }, 220); });
    document.addEventListener('mouseout', function (e) { var k = lbZiel(e); if (!k || (e.relatedTarget && k.contains(e.relatedTarget))) { return; } clearTimeout(lbAuf); if (lbP) { lbBald(); } });
  }
  window.addEventListener('scroll', function (e) { if (lbP && lbP.w.parentNode && !(e.target.closest && e.target.closest('.bf-band'))) { lbZu(); } }, true);
  window.addEventListener('keydown', function (e) { if (lbP && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); var k = lbP.k; lbZu(); k.focus(); } }, true);
  window.addEventListener('popstate', lbZu);

  /* ── Fernseher: dritter Daumen in der Titelseite ── */
  function lbTv(rl, i, w) {
    var alt = lbWert(i.UserData); w = w === alt ? '' : w;
    lbSetze(i, w).then(function () { Array.prototype.forEach.call(rl.querySelectorAll('.du'), function (b) { b.classList.toggle('an', b.getAttribute('data-k') === w); }); }, function () {});
  }

  /* ── Reihe „Nach deinem Geschmack“ ── */
  /* Vorschläge berechnen: höchstens drei Abfragen (alle Titel, Besetzung der Signale, Titel mit denselben Leuten) */
  function lbRechne() {
    return hole({ IncludeItemTypes: 'Movie,Series', Fields: 'Studios,Overview,' + FELDER }).then(function (alle) {
      var sig = [], nach = {}, G = {}, St = {}, P = {};
      alle.forEach(function (i) {
        var u = i.UserData || {}, w = lbWert(u), g = 0, gesehen = u.Played || u.PlaybackPositionTicks > 0 || u.PlayedPercentage > 0;
        if (w === 'liebe') { g = 3; } else if (w === 'mag') { g = 1.5; } else if (w === 'nicht') { g = -1.5; } else { g = (u.IsFavorite ? 1 : 0) + (gesehen ? .7 : 0); }
        i.bfNeu = !w && !u.IsFavorite && !gesehen;
        if (g) { sig.push({ i: i, g: g, d: u.LastPlayedDate || '' }); nach[i.Id] = g; }
      });
      if (sig.filter(function (s) { return s.g > 0; }).length < 3) { return []; }
      sig.sort(function (a, b) { return Math.abs(b.g) - Math.abs(a.g) || (a.d < b.d ? 1 : a.d > b.d ? -1 : 0); });
      sig.forEach(function (s) {
        (s.i.Genres || []).forEach(function (n) { G[n] = (G[n] || 0) + s.g; });
        (s.i.Studios || []).forEach(function (x) { St[x.Name] = (St[x.Name] || 0) + s.g; });
      });
      function leutevon(i, f) { var da = {}, n = 0; (i.People || []).forEach(function (p) { var w = p.Type === 'Director' ? 1.5 : p.Type === 'Writer' ? .5 : p.Type === 'Actor' && n++ < 8 ? 1 : 0; if (w && !da[p.Id]) { da[p.Id] = 1; f(p.Id, w); } }); }
      return hole({ Ids: sig.slice(0, 36).map(function (s) { return s.i.Id; }).join(','), Fields: 'People' }).then(function (l) {
        l.forEach(function (i) { leutevon(i, function (id, w) { P[id] = (P[id] || 0) + w * (nach[i.Id] || 0); }); });
        var top = Object.keys(P).filter(function (id) { return P[id] > 0; }).sort(function (a, b) { return P[b] - P[a]; }).slice(0, 24);
        return top.length ? hole({ PersonIds: top.join(','), IncludeItemTypes: 'Movie,Series', Fields: 'People', SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 90 }) : [];
      }).then(function (mit) {
        var L = {}, mg = 0, mp = 0, ms = 0, k;
        mit.forEach(function (i) { var s = 0; leutevon(i, function (id, w) { s += w * (P[id] || 0); }); L[i.Id] = s; });
        var kand = alle.filter(function (i) { return i.bfNeu; }).map(function (i) {
          var g = (i.Genres || []).reduce(function (s, n) { return s + (G[n] || 0); }, 0) / Math.sqrt((i.Genres || []).length || 1), p = L[i.Id] || 0, st = (i.Studios || []).reduce(function (s, x) { return Math.max(s, St[x.Name] || 0); }, 0);
          mg = Math.max(mg, g); mp = Math.max(mp, p); ms = Math.max(ms, st); return { i: i, g: g, p: p, st: st };
        });
        kand.forEach(function (x) { x.r = x.g / (mg || 1) + .8 * x.p / (mp || 1) + .25 * x.st / (ms || 1) + (x.i.CommunityRating || 0) / 100; });
        return kand.filter(function (x) { return x.g > 0 || x.p > 0; }).sort(function (a, b) { return b.r - a.r; }).slice(0, 24).map(function (x) { return x.i; });
      });
    });
  }
  /* Titel der Reihe; je Benutzer 12 Stunden gemerkt. Immer über den angemeldeten Benutzer geladen (Jugendschutz) */
  function lbHole() {
    var A = api(); if (!A) { return Promise.resolve([]); }
    var key = lbSchluessel(), c = null, p;
    function fertig(x) { /* gesehene und abgelehnte Titel fallen raus, auch wenn sie noch gemerkt sind */
      x = x.filter(function (i) { var u = i.UserData || {}; return u.Likes !== false && !u.Played && !u.PlaybackPositionTicks && !(u.PlayedPercentage > 0); }).slice(0, 20);
      return x.length < 5 ? [] : x;
    }
    try { c = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    if (c && c.ids && Date.now() - c.t < 432e5) { return hole({ Ids: c.ids.join(','), Fields: FELDER + ',Overview' }).then(function (x) { return fertig(x.sort(function (a, b) { return c.ids.indexOf(a.Id) - c.ids.indexOf(b.Id); })); }); }
    if (Date.now() - lbLeer < 36e5) { return Promise.resolve([]); }
    if (!lbMerk || lbMerk.key !== key) {
      p = lbRechne().then(function (l) { lbMerk = null; if (l.length) { try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), ids: l.map(function (i) { return i.Id; }) })); } catch (e) {} } else { lbLeer = Date.now(); } return fertig(l); }, function (e) { lbMerk = null; lbLeer = Date.now(); throw e; });
      lbMerk = { key: key, p: p };
    }
    return lbMerk.p;
  }
  /* PC und Handy: Reihe unter „Weiterschauen“ einsetzen, erst wenn die Startseite schon steht */
  function lbTakt() {
    if (lbP && !lbP.k.isConnected) { lbZu(); }
    lbMale();
    if (!H.classList.contains('bf-start') || !api()) { return; }
    var c = null; Array.prototype.forEach.call(document.querySelectorAll('.homeSectionsContainer'), function (x) { if (x.offsetParent) { c = x; } });
    var uid = api().getCurrentUserId(); if (!c || !c.querySelector('.bf-um') || c.bfLb === uid) { return; } c.bfLb = uid;
    setTimeout(function () {
      lbHole().then(function (l) {
        var alt = c.querySelector('#bf-lbr'), u; if (alt) { alt.parentNode.removeChild(alt); } if (!l.length || !c.isConnected) { return; }
        var s = el('<div id="bf-lbr" class="verticalSection"><h2 class="sectionTitle">Nach deinem Geschmack</h2></div>'); s.appendChild(reihe(l));
        u = c.querySelector('.bf-um'); c.insertBefore(s, u.parentNode === c ? u.nextSibling : null);
      }, function () {});
    }, 900);
  }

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

  /* ═══ Titelkarte als Fenster ÜBER der aktuellen Seite (Startseite bleibt stehen, Position bleibt erhalten) ═══
     Der offene Titel steht nur im Verlaufseintrag (history.state.bfI), die Adresse bleibt die der Seite darunter.
     So merkt Jellyfins Navigation nichts davon; Zurück, Menüs, Player und Neuladen (F5) funktionieren trotzdem. */
  var fe = null, feAdr0 = history.pushState, feErsatz = history.replaceState, feEigen = false, feNach = null, feShow0 = null, feLetzt = location.hash, FE_ARTEN = ['Movie', 'Series', 'Season', 'Episode', 'BoxSet'], fePos = null;
  function adr() { return location.hash; }
  function feId(h) { return (/^#\/details\?(?:.*&)?id=([0-9a-f]{32})/.exec(h || '') || [])[1] || ''; }
  function feIstDlg() { var u = (history.state || {}).usr; return !!(u && u.dialogs && u.dialogs.length); }
  function feErlaubt() { return !tv() && !!api() && !/^#\/(details|video|login|selectserver|dashboard|queue|mypreferences|metadata|wizard)/.test(location.hash || '#/home') && !H.classList.contains('transparentDocument'); }
  function feBau() {
    [].forEach.call(document.querySelectorAll('.bf-fzu'), function (r) { r.parentNode.removeChild(r); });
    var w = el('<div id="bf-f" class="' + (mob() ? 'handy' : '') + '"><div class="feld"></div></div>');
    w.addEventListener('mousedown', function (e) { w.bfAuf = e.target; });
    w.addEventListener('click', function (e) { if ((e.target === w || e.target === w.firstChild) && w.bfAuf === e.target) { fensterZu(); } });
    document.body.appendChild(w); return w;
  }
  function feZeige(id) {
    if (!fe) { return; } var A = api(), uid = A.getCurrentUserId(), w = fe.w, n;
    aufraeumen(); detailId = id; n = lauf; w.firstChild.innerHTML = '<div class="warte"></div>'; w.scrollTop = 0; clearTimeout(fe.uhr);
    A.getItem(uid, id).then(function (i) {
      if (n !== lauf) { return; } if (FE_ARTEN.indexOf(i.Type) < 0) { feWeiter(); return; }
      var ur = i, folge = i.Type === 'Episode' ? i : null, st = i.Type === 'Season' ? i.Id : i.SeasonId;
      return (i.SeriesId ? A.getItem(uid, i.SeriesId).then(null, function () { return ur; }) : Promise.resolve(i)).then(function (i) {
        var ist = i.Type === 'Series', stv = ist ? A.getSeasons(i.Id, { userId: uid, Fields: 'Overview,ChildCount' }).then(function (r) { return r.Items || []; }, function () { return []; }) : Promise.resolve([]);
        var nx = folge ? Promise.resolve(folge) : ist ? naechsteFolge(A, uid, i, ur) : Promise.resolve(null);
        return Promise.all([stv, nx, A.getCurrentUser(), top10Lauf]).then(function (r) {
          if (n !== lauf || !fe) { return; } var f = w.firstChild; f.innerHTML = '';
          aufbauen(A, uid, i, f, n, r[0], r[1], st, r[2] && r[2].Policy && r[2].Policy.EnableContentDownloading);
          H.classList.remove('bf-detail'); w.classList.add('da'); var z = f.querySelector('#bf-zu'); if (z && !mob()) { z.focus({ preventScroll: true }); }
        });
      });
    }).then(null, function (e) { if (window.console) { console.warn('blokiflix fenster', e); } if (n === lauf) { feWeiter(); } });
  }
  /* Titel-Art, die wir nicht selbst zeigen (Person, Sender …): Eintrag zurücknehmen und Jellyfins eigene Seite öffnen */
  function feWeiter() { var id = detailId; feSchliess(true); feNach = function () { if (feShow0) { feShow0.call(window.Emby.Page, '/details?id=' + id + '&serverId=' + api().serverId()); } else { location.hash = '/details?id=' + id; } }; history.back(); }
  /* Schließen: Karte sinkt und verblasst, Hintergrund wird hell; blockiert dabei keine Klicks. Beim Start eines Films ohne Animation */
  function feWeg(w) {
    var d = w.querySelector('#bf-d'), h = w.classList.contains('handy'), t = h ? 320 : 280;
    function raus() { if (w.parentNode) { w.parentNode.removeChild(w); } }
    if (!w.classList.contains('bf-fzu') || !d) { raus(); return; }
    d.style.transformOrigin = '50% ' + Math.round(w.scrollTop + window.innerHeight / 2) + 'px';
    d.animate([{ opacity: 1, transform: 'none' }, h ? { opacity: .3, transform: 'translateY(' + Math.round(window.innerHeight * .55) + 'px)' } : { opacity: 0, transform: 'translateY(26px) scale(.94)' }], { duration: t, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' });
    w.animate([{ backgroundColor: 'rgba(0,0,0,.7)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: t, easing: 'ease-in-out', fill: 'forwards' }); setTimeout(raus, t);
  }
  function feSchliess(sofort) {
    if (!fe) { return; } var w = fe.w; clearTimeout(fe.uhr);
    if (!sofort && w.classList.contains('da') && w.animate && !H.classList.contains('transparentDocument') && !/^#\/video/.test(location.hash) && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { w.classList.add('bf-fzu'); }
    fe = null; aufraeumen(); H.classList.remove('bf-ov'); document.documentElement.style.removeProperty('--bf-sb'); feWeg(w);
  }
  function feOeffne(h, schonDa) {
    var id = schonDa ? h : feId(h), s = history.state || {}, n = {}, k; if (!id) { return; } zu();
    if (!schonDa) { for (k in s) { n[k] = s[k]; } n.idx = (s.idx == null ? 0 : s.idx) + 1; n.bfI = id; feEigen = true; try { feAdr0.call(history, n, '', location.hash || '#/home'); } finally { feEigen = false; } }
    if (!fe) { document.documentElement.style.setProperty('--bf-sb', (window.innerWidth - document.documentElement.clientWidth) + 'px'); fe = { w: feBau() }; H.classList.add('bf-ov'); }
    feZeige(id);
  }
  /* Anzeige folgt immer dem Verlaufseintrag */
  function feAbgleich() {
    if (feIstDlg() || feNach) { return; } var id = (history.state || {}).bfI;
    if (id && feErlaubt()) { if (!fe) { feOeffne(id, true); } else if (detailId !== id) { feZeige(id); } } else if (fe) { feSchliess(); }
  }
  function feGeh(h) { if (feErlaubt()) { feOeffne(h); } else { location.hash = h.slice(1); } }
  function fensterZu() { if (!fe) { return false; } if ((history.state || {}).bfI) { history.back(); } else { feSchliess(); } return true; }

  /* Klicks auf Titel-Links abfangen (Jellyfins eigene Karten und unsere) */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !e.target.closest) { return; }
    if (!fe && !feErlaubt()) { return; }
    var k = e.target.closest('button, input, select, .itemAction[data-action]:not([data-action="link"])'), a = e.target.closest('a[href*="#/details?"]'); if (!a || (k && a.contains(k) && k !== a)) { return; }
    if (a.target === '_blank' || a.hasAttribute('download')) { return; }
    var h = a.getAttribute('href'), t = (a.closest('[data-type]') || a).getAttribute('data-type'); h = h.slice(h.indexOf('#')); if (!feId(h) || (t && FE_ARTEN.indexOf(t) < 0) || /^#\/details\?id=[0-9a-f]+&(?:amp;)?type=/i.test(h)) { return; }
    if (a.closest('.rechts2, .infos')) { return; }
    e.preventDefault(); e.stopPropagation(); feOeffne(h.replace(/&amp;/g, '&'));
  }, true);
  /* Jellyfins eigene Navigation (Banner, Karten ohne Link) läuft über Emby.Page.show */
  function feHaken() {
    var P = window.Emby && window.Emby.Page; feAbgleich(); if (!P || !P.show || P.show.bfFe) { return; } var alt = feShow0 = P.show;
    P.show = function (pfad, o) {
      var h = '#' + String(pfad || '').replace(/^#?\/?/, '/'), i = o && o.item;
      if (feId(h) && feErlaubt() && !(i && i.Type && FE_ARTEN.indexOf(i.Type) < 0)) { feOeffne(h); return Promise.resolve(); }
      return alt.apply(this, arguments);
    }; P.show.bfFe = true;
  }
  window.addEventListener('popstate', function () {
    var neu2 = feLetzt !== location.hash, f = feNach; feLetzt = location.hash; if (f) { feNach = null; setTimeout(f, 0); return; }
    feAbgleich(); if (neu2) { feHole(location.hash); }
  });
  /* Jellyfin ändert den Verlauf selbst (aufgerufen aus der pushState-/replaceState-Umleitung) */
  function feSeite(art) {
    var s = history.state || {}, k, n = {}; if (feEigen) { return; }
    if (fe && art === 'replaceState' && !s.bfI && location.hash === feLetzt && !feIstDlg()) { for (k in s) { n[k] = s[k]; } n.bfI = detailId; feErsatz.call(history, n, '', location.hash); }
    feLetzt = location.hash; feAbgleich();
  }
  /* Position der Seite merken und nach dem Neuladen der Seite (z. B. nach dem Player) wieder anfahren */
  function feMerk() { var h = location.hash; if (/^#\/(home|movies|tv)/.test(h) && !H.classList.contains('transparentDocument')) { fePos = fePos || {}; if (window.pageYOffset > 0 || !fe) { fePos[h] = window.pageYOffset; } } }
  function feHole(h) {
    var y = fePos && fePos[h], t = Date.now(); if (!y || y < 200) { return; }
    function stopp() { t = 0; } ['wheel', 'touchstart', 'keydown'].forEach(function (x) { window.addEventListener(x, stopp, { passive: true, once: true }); });
    (function ruck() { if (Date.now() - t > 6000 || location.hash !== h) { return; } if (document.documentElement.scrollHeight >= y + window.innerHeight * .8 && Math.abs(window.pageYOffset - y) > 4) { window.scrollTo(0, y); } setTimeout(ruck, 120); })();
  }
  /* „Weitere Optionen“ im Fenster: Jellyfins Kontextmenü zum Titel */
  var urKnopf0 = urKnopf;
  urKnopf = function (s, k, b) {
    if (!s || s.closest && !s.closest('#bf-f')) { return urKnopf0(s, k, b); }
    var d = document.getElementById('bf-d'), i = d && d.bfItem; if (!i) { return; }
    var h = el('<div is="emby-itemscontainer" class="itemsContainer bf-hilf"><div data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '"><button type="button" class="itemAction" data-action="menu"></button></div></div>');
    b.parentNode.insertBefore(h, b.nextSibling); setTimeout(function () { h.querySelector('button').click(); }, 160); setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
  };
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !fe || e.defaultPrevented) { return; } if (document.querySelector('.actionSheet.opened')) { e.preventDefault(); if (feIstDlg()) { history.back(); } return; } if (!document.querySelector('#bf-pf, .dialogContainer .dialog.opened')) { e.preventDefault(); fensterZu(); } });

  /* Folge für „Fortsetzen/Abspielen“ einer Serie: angefangene Folge zuerst, dann die nächste, sonst die erste */
  function naechsteFolge(A, uid, i, ur) {
    function passt(f) { return f && f.LocationType !== 'Virtual' && (ur.Type !== 'Season' || f.SeasonId === ur.Id) ? f : null; } var F = 'Overview,MediaStreams';
    return hole({ ParentId: ur.Id, IncludeItemTypes: 'Episode', Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 1, Fields: F }).then(function (l) { return l[0]; }, function () {}).then(function (a) {
      return A.getNextUpEpisodes({ SeriesId: i.Id, UserId: uid, Limit: 1, Fields: F }).then(function (r) { return (r.Items || [])[0]; }, function () {}).then(function (n) {
        var da = a && a.UserData && a.UserData.LastPlayedDate;
        /* seit dem Anfangen der Folge wurde weitergeschaut -> nächste Folge */
        if (a && n && a.Id !== n.Id && da && (n.ParentIndexNumber * 1000 + n.IndexNumber) > (a.ParentIndexNumber * 1000 + a.IndexNumber) && n.UserData && n.UserData.LastPlayedDate > da) { return passt(n) || a; }
        return a || passt(n) || hole({ ParentId: ur.Id, IncludeItemTypes: 'Episode', SortBy: 'ParentIndexNumber,IndexNumber', Limit: 1, Fields: F, MinIndexNumber: 1, ExcludeLocationTypes: 'Virtual' }).then(function (l) { return l[0]; }, function () {});
      });
    });
  }
  /* Titel einer Sammlung. Jellyfin fasst darin Filme zu anderen Sammlungen zusammen (auch zu den Personen-Sammlungen) -> selbst auflösen */
  function sammlungTitel(b) {
    var o = { ParentId: b.Id, Fields: 'Overview,ChildCount,Studios,ProviderIds,Tags', SortBy: 'PremiereDate' }, tg = b.Tags || [];
    return hole({ ParentId: b.Id, Recursive: false, Fields: o.Fields, SortBy: o.SortBy }).then(function (l) {
      var kisten = l.filter(function (x) { return x.Type === 'BoxSet'; }), da = l.filter(function (x) { return x.Type !== 'BoxSet'; }); if (!kisten.length) { return l; }
      o.IncludeItemTypes = 'Movie,Series';
      return hole(o).then(function (alle) {
        if (tg.indexOf('Personen-Sammlung') >= 0) { return alle; }
        var w = String(b.Name).split(/[\s.+]/), wort = (/^studio$/i.test(w[0]) && w[1] || w[0]).toLowerCase(), tm = (b.ProviderIds || {}).Tmdb, st = tg.indexOf('Studio-Sammlung') >= 0;
        return alle.filter(function (x) {
          if (da.some(function (y) { return y.Id === x.Id; })) { return true; }
          return st ? (x.Studios || []).some(function (s) { return s.Name.toLowerCase().indexOf(wort) >= 0; }) : !!tm && (x.ProviderIds || {}).TmdbCollection === tm;
        });
      });
    });
  }

  /* ═══ Mein Verlauf (#/search?bf=verlauf): alles Geschaute des angemeldeten Kontos, nach Tagen gruppiert, einzeln oder als ganze Serie löschbar.
     „Löschen“ = in Jellyfin als nicht gesehen markieren (Datum, Stand und Haken weg); vorher wird der Stand gemerkt, „Rückgängig“ setzt ihn exakt zurück.
     PC und Fernseher: eigene Ebene #bf-ve. Handy: Seite #bf-ms (mobil.js ruft veSeite). ═══ */
  var veAlt = null, veAkt = null, veDlg = null, veGeist = 0, veRueck = 10000, VE_SCHRITT = 50;
  var VE_ARTEN = [['alle', 'Alles', 'Movie,Episode,Video'], ['filme', 'Filme', 'Movie,Video'], ['serien', 'Serien', 'Episode']];
  function veHier(h) { return /^#\/search(\.html)?\?(?:.*&)?bf=verlauf(&|$)/.test(h); }
  /* Jellyfin liefert UTC mit bis zu sieben Nachkommastellen: selbst lesen (alte Fernseher stolpern darüber) */
  function veMs(s) { var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0; }
  function veTagNr(ms) { var d = new Date(ms); d.setHours(12, 0, 0, 0); return Math.round(d.getTime() / 864e5); }
  function veTag(ms) {
    var d = new Date(ms), h = new Date(), n = veTagNr(h.getTime()) - veTagNr(ms);
    if (n <= 0) { return spW('Heute', 'Oggi', 'Today'); } if (n === 1) { return spW('Gestern', 'Ieri', 'Yesterday'); }
    if (n < 7) { return spW(['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])[d.getDay()]; }
    return d.getDate() + (spAn ? ' ' : '. ') + spW(['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])[d.getMonth()] + (d.getFullYear() === h.getFullYear() ? '' : ' ' + d.getFullYear());
  }
  function veUhr(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  /* ── Server ── */
  function veAdr(weg, id) { var A = api(); return A.getUrl(weg + id + (weg === 'UserItems/' ? '/UserData' : ''), { userId: A.getCurrentUserId() }); }
  function veStand(id) { return api().getJSON(veAdr('UserItems/', id)); }
  function veAus(id) { return api().ajax({ type: 'DELETE', url: veAdr('UserPlayedItems/', id) }); }
  function veSetze(id, u) {
    var d = { Played: !!u.Played, PlaybackPositionTicks: u.PlaybackPositionTicks || 0, PlayCount: u.PlayCount || 0 }; if (u.LastPlayedDate) { d.LastPlayedDate = u.LastPlayedDate; }
    return api().ajax({ type: 'POST', url: veAdr('UserItems/', id), data: JSON.stringify(d), contentType: 'application/json' });
  }
  function veHat(u) { return !!(u && (u.LastPlayedDate || u.Played || u.PlaybackPositionTicks || u.PlayCount)); }
  /* Ein Schritt der Liste: neueste zuerst; Titel ohne Datum stehen am Ende, dort ist der Verlauf zu Ende */
  function veHole(art, ab, zahl) {
    var typ = VE_ARTEN.filter(function (a) { return a[0] === art; })[0][2];
    return hole({ IncludeItemTypes: typ, SortBy: 'DatePlayed,SortName', SortOrder: 'Descending', StartIndex: ab, Limit: zahl }).then(function (l) {
      var mit = l.filter(function (i) { return i.UserData && i.UserData.LastPlayedDate; });
      return { l: mit.filter(function (i) { return !vsIst(i); }), ende: l.length < zahl || mit.length < l.length };
    });
  }

  /* ── Seite ── */
  function veSeite(ort) {
    var w = el('<div class="ve"><header class="ve-k"><button type="button" class="ve-zk" aria-label="Zurück">' + icon('arrow_back') + '</button><h1>Mein Verlauf</h1></header><div class="ve-cs">' +
      VE_ARTEN.map(function (a) { return '<button type="button" class="ve-c bf-f" data-art="' + a[0] + '" aria-pressed="false">' + a[1] + '</button>'; }).join('') + '</div><div class="ve-l"></div><div class="ve-ende"></div></div>');
    var S = { w: w, ort: ort, uid: api().getCurrentUserId(), liste: w.querySelector('.ve-l'), ende: w.querySelector('.ve-ende'), art: 'alle', fokus: '', sichtbar: true };
    w.veS = S; veAkt = S; veLeeren(S);
    w.querySelector('.ve-zk').onclick = function () { if (history.length > 1) { history.back(); } else { location.hash = '#/home'; } };
    w.addEventListener('click', function (e) { veKlick(S, e); });
    w.addEventListener('focusin', function (e) { var k = veKey(e.target); if (k) { S.fokus = k; if (tv()) { veSicht(S, e.target); } } });
    w.addEventListener('mousemove', function (e) { if (!tv() || (!e.movementX && !e.movementY)) { return; } var f = e.target.closest && e.target.closest('.bf-f'); if (f && f !== document.activeElement) { f.focus({ preventScroll: true }); } });
    ort.addEventListener('scroll', function () { if (w.parentNode === ort) { if (ort.offsetHeight) { ort.veY = ort.scrollTop; } veMehr(S); } }, { passive: true });
    ort.appendChild(w); veFilter(S); veLade(S);
  }
  function veLeeren(S) { veUhrAus(S); S.roh = []; S.geister = []; S.weg = {}; S.auf = {}; S.ueber = 0; S.fertig = false; S.laedt = false; S.fehler = false; S.lauf = (S.lauf || 0) + 1; S.knoten = {}; S.liste.innerHTML = ''; }
  function veUhrAus(S) { (S.geister || []).forEach(function (g) { clearTimeout(g.uhr); }); }
  function veFilter(S) { Array.prototype.forEach.call(S.w.querySelectorAll('.ve-c'), function (b) { var an = b.getAttribute('data-art') === S.art; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an ? 'true' : 'false'); }); }
  function veLade(S) {
    var lauf = S.lauf; if (S.laedt || S.fertig || S.fehler || S.arbeit) { return; } S.laedt = true; veFuss(S);
    veHole(S.art, S.roh.length + S.ueber, VE_SCHRITT).then(function (r) {
      var da = {}; if (lauf !== S.lauf) { return; } S.laedt = false; S.roh.forEach(function (i) { da[i.Id] = 1; });
      var neue = r.l.filter(function (i) { return !da[i.Id] && !S.weg[i.Id]; }); S.ueber += r.l.length - neue.length; S.roh = S.roh.concat(neue); S.fertig = r.ende;
      veZeichne(S); veMehr(S);
      /* Fernseher: beim ersten Laden gleich auf die oberste Zeile */
      if (!S.begonnen && S.roh.length) { S.begonnen = true; var f = veFelder(S)[0]; if (tv() && S.sichtbar && !veDlg && !tsOffen() && f && (!S.fokus || S.fokus === 'calle')) { f.focus({ preventScroll: true }); } }
    }, function () { if (lauf === S.lauf) { S.laedt = false; S.fehler = true; veFuss(S); } });
  }
  /* nachladen, solange unten weniger als eine Bildschirmhöhe Vorrat ist */
  function veMehr(S) { var o = S.ort; if (S.w.parentNode === o && o.clientHeight && o.scrollTop + o.clientHeight * 2 > o.scrollHeight) { veLade(S); } }
  /* nach der Rückkehr (Titelfenster, Wiedergabe): leise neu holen und nur Geändertes neu zeichnen */
  function veFrisch(S) {
    var lauf = S.lauf, n = Math.max(VE_SCHRITT, S.roh.length + S.ueber); if (S.laedt || S.arbeit) { return; }
    veHole(S.art, 0, n).then(function (r) {
      if (lauf !== S.lauf || S.laedt || S.arbeit) { return; } var l = r.l.filter(function (i) { return !S.weg[i.Id]; });
      S.roh = l; S.ueber = r.l.length - l.length; S.fertig = r.ende; S.fehler = false; veZeichne(S); veMehr(S);
    }, function () {});
  }
  function veFuss(S) {
    var leer = !S.roh.length && !S.geister.length, h = '';
    if (S.fehler) { h = '<div class="ve-nix"><p>Dein Verlauf konnte nicht geladen werden.</p><button type="button" class="ve-kn bf-f" data-a="nochmal">Erneut versuchen</button></div>'; }
    else if (S.laedt) { h = leer ? '<div class="ve-warte">' + '1234'.split('').map(function () { return '<span></span>'; }).join('') + '</div>' : '<p class="ve-leise">Wird geladen …</p>'; }
    else if (leer && S.fertig) {
      h = '<div class="ve-nix">' + icon('history') + '<b>' + (S.art === 'filme' ? 'Noch keine Filme in deinem Verlauf' : S.art === 'serien' ? 'Noch keine Serien in deinem Verlauf' : 'Dein Verlauf ist noch leer') + '</b><p>Alles, was du anschaust, findest du hier wieder.</p><a class="ve-kn bf-f" href="#/home">Titel entdecken</a></div>';
    }
    if (S.ende.veH !== h) { S.ende.veH = h; S.ende.innerHTML = h; }
  }

  /* ── Zeilen ── */
  function veEp(i) { var s = i.ParentIndexNumber, f = i.IndexNumber, n = ttFn(i), t = s === 0 ? spW('Special', 'Speciale', 'Special') : f == null ? '' : (s == null ? spW('Folge ', 'Episodio ', 'Episode ') + f : spW('Staffel ', 'Stagione ', 'Season ') + s + spW(', Folge ', ', episodio ', ', episode ') + f); return t && n ? t + ': ' + n : t || n || i.Name; }
  function veRest(i) { var u = i.UserData || {}; return u.PlaybackPositionTicks && i.RunTimeTicks > u.PlaybackPositionTicks ? { p: Math.max(3, Math.min(100, 100 * u.PlaybackPositionTicks / i.RunTimeTicks)), t: 'noch ' + kurzDauer(i.RunTimeTicks - u.PlaybackPositionTicks) } : null; }
  function veSerienBild(i) { var p = i.ParentBackdropImageTags || []; return i.ParentBackdropItemId && p.length ? bild(i.ParentBackdropItemId, 'Backdrop', p[0], 320) : quer(i, 320); }
  /* Liste aus Titeln, Seriengruppen (zwei oder mehr Folgen am selben Tag) und gerade Gelöschtem, neueste zuerst */
  function veEintraege(S) {
    var tage = {}, l = [], grp = {};
    S.roh.forEach(function (i) { var ms = veMs(i.UserData.LastPlayedDate), tg = veTagNr(ms); if (i.Type === 'Episode' && i.SeriesId) { var k = tg + '|' + i.SeriesId; (grp[k] = grp[k] || []).push(i); } });
    S.roh.forEach(function (i, n) {
      var ms = veMs(i.UserData.LastPlayedDate), tg = veTagNr(ms), k = tg + '|' + i.SeriesId, g = i.Type === 'Episode' && i.SeriesId ? grp[k] : null;
      if (g && g.length > 1) { if (g[0] === i) { l.push({ k: 'g' + k, gk: k, ms: ms, n: n, g: g }); } } else { l.push({ k: 'e' + i.Id, ms: ms, n: n, i: i }); }
    });
    S.geister.forEach(function (x) { l.push({ k: 'x' + x.nr, ms: x.ms, n: x.n - .5, x: x }); });
    l.sort(function (a, b) { return veTagNr(b.ms) - veTagNr(a.ms) || b.ms - a.ms || a.n - b.n; });
    var raus = [], alt = null;
    l.forEach(function (e) {
      var t = veTag(e.ms); if (t !== alt) { alt = t; raus.push({ k: 't' + veTagNr(e.ms), t: t }); }
      raus.push(e); if (e.g && S.auf[e.gk]) { e.g.forEach(function (i) { raus.push({ k: 'e' + i.Id, ms: veMs(i.UserData.LastPlayedDate), i: i, kind: true }); }); }
    });
    return raus;
  }
  function veSig(S, e) {
    if (e.t) { return e.t; } if (e.x) { return e.x.text + e.x.kn; }
    var u = e.i && e.i.UserData; return e.g ? e.g.map(function (i) { return i.Id; }).join() + e.ms + !!S.auf[e.gk] : e.ms + '|' + u.PlaybackPositionTicks + '|' + u.Played + '|' + !!e.kind;
  }
  function veZeile(S, e) {
    var z, i, r, innen, bildUrl, fern = tv();
    if (e.t) { z = el('<h2 class="ve-tag"></h2>'); z.textContent = e.t; return z; }
    if (e.x) {
      z = el('<div class="ve-z ve-weg" role="status"><span class="ve-t"><b></b><span></span></span>' + (e.x.kn ? '<button type="button" class="ve-kn ve-a bf-f" data-a="zurueck">Rückgängig</button>' : '<span class="ve-a bf-f" tabindex="-1"></span>') + '</div>');
      z.querySelector('b').textContent = e.x.titel; z.querySelector('.ve-t span').textContent = e.x.text; z.veE = e; return z;
    }
    i = e.g ? e.g[0] : e.i; r = e.g ? null : veRest(i); bildUrl = e.g ? veSerienBild(i) : quer(i, 320);
    innen = '<span class="ve-b" style="' + css(bildUrl) + '">' + (r ? '<i class="ve-p"><u style="width:' + r.p + '%"></u></i>' : '') + '</span><span class="ve-t"><b>' + esc(e.g || i.Type === 'Episode' ? i.SeriesName || i.Name : i.Name) + '</b>' +
      (e.g ? '<span class="ve-u ve-auf"><span>' + e.g.length + ' Folgen</span>' + icon(S.auf[e.gk] ? 'expand_less' : 'expand_more') + '</span>' : i.Type === 'Episode' ? '<span class="ve-u">' + esc(veEp(i)) + '</span>' : '') +
      (r ? '<span class="ve-r">' + r.t + '</span>' : '') + '</span><span class="ve-h">' + veUhr(e.ms) + '</span>';
    z = el('<div class="ve-z' + (e.kind ? ' ve-kind' : '') + (e.g ? ' ve-grp' : '') + '">' +
      (fern ? '<div class="ve-a bf-f" tabindex="-1" role="button">' + innen + '</div>'
        : (e.g ? '<button type="button" class="ve-a bf-f" aria-expanded="' + !!S.auf[e.gk] + '">' + innen + '</button>' : '<a class="ve-a bf-f" data-type="' + esc(i.Type) + '" href="' + esc(link(i)) + '">' + innen + '</a>') +
          '<button type="button" class="ve-x" data-a="x" title="Aus dem Verlauf löschen" aria-label="Aus dem Verlauf löschen">' + icon('close') + '</button>') + '</div>');
    z.veE = e; return z;
  }
  /* nur Geändertes neu bauen: Fokus und Rollstand bleiben stehen */
  function veZeichne(S) {
    var l = veEintraege(S), da = {}, ref = S.liste.firstChild, akt = document.activeElement, hatte = !!akt && S.liste.contains(akt), stelle = hatte ? veIndex(S, akt) : 0;
    l.forEach(function (e) {
      var sig = veSig(S, e), z = S.knoten[e.k];
      if (!z || z.veSig !== sig) { var neu = veZeile(S, e); neu.veSig = sig; neu.veK = e.k; if (z && z.parentNode) { if (ref === z) { ref = neu; } S.liste.replaceChild(neu, z); } z = neu; } else if (z.veE) { z.veE = e; }
      S.knoten[e.k] = z; da[e.k] = 1;
      if (z !== ref) { S.liste.insertBefore(z, ref); } else { ref = z.nextSibling; }
    });
    while (ref) { var w = ref.nextSibling; S.liste.removeChild(ref); ref = w; }
    Object.keys(S.knoten).forEach(function (k) { if (!da[k]) { delete S.knoten[k]; } });
    veFuss(S);
    if (hatte && (!akt.parentNode || !S.liste.contains(akt))) { veFokus(S, stelle); }
  }
  function veKey(f) { if (!f || !f.classList || !f.classList.contains('bf-f')) { return ''; } if (f.classList.contains('ve-c')) { return 'c' + f.getAttribute('data-art'); } var z = f.closest('.ve-z'); return z ? z.veK : 'ende'; }
  function veFelder(S) { return Array.prototype.slice.call(S.w.querySelectorAll('.ve-l .ve-a.bf-f, .ve-ende .bf-f')); }
  function veIndex(S, f) { return Math.max(0, veFelder(S).indexOf(f)); }
  /* Fokus auf die gemerkte Zeile, sonst auf die an derselben Stelle, sonst auf den Filter */
  function veFokus(S, stelle) {
    var z = S.knoten[S.fokus], f = z && z.querySelector('.ve-a.bf-f'), l = veFelder(S), c = /^c(.+)$/.exec(S.fokus);
    if (c) { f = S.w.querySelector('.ve-c[data-art="' + c[1] + '"]'); }
    if (!f && stelle != null) { f = l[Math.min(stelle, l.length - 1)]; }
    if (!f) { f = S.fokus ? l[0] : null; } if (!f) { f = l[0] || S.w.querySelector('.ve-c.an'); }
    if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} if (tv()) { veSicht(S, f); } }
  }
  function veSicht(S, f) { /* Fernseher: Auswahl im sichtbaren Bereich halten */
    var o = S.ort, r = f.getBoundingClientRect(), h = window.innerHeight;
    if (f.classList.contains('ve-c')) { o.scrollTop = 0; return; }
    if (r.bottom > h * .9) { o.scrollTop += r.bottom - h * .9; } else if (r.top < h * .26) { o.scrollTop = Math.max(0, o.scrollTop - (h * .26 - r.top)); }
  }
  function veKlick(S, e) {
    var t = e.target.closest ? e.target : e.target.parentNode, c = t.closest('.ve-c'), z = t.closest('.ve-z'), a = t.closest('[data-a]'), x = z && z.veE;
    if (c) { if (c.getAttribute('data-art') !== S.art && !S.arbeit) { S.art = c.getAttribute('data-art'); veLeeren(S); veFilter(S); S.ort.scrollTop = 0; veLade(S); } return; }
    if (a && a.getAttribute('data-a') === 'nochmal') { S.fehler = false; veLade(S); return; }
    if (!x) { return; }
    if (x.x) { if (a && x.x.kn) { e.preventDefault(); veZurueck(S, x.x); } return; }
    if (a && a.getAttribute('data-a') === 'x') { e.preventDefault(); e.stopPropagation(); if (!x.g && x.i.Type !== 'Episode') { veLoesche(S, [x.i]); } else { veMenue(S, x); } return; }
    if (!t.closest('.ve-a')) { return; }
    if (tv()) { e.preventDefault(); veMenue(S, x); return; }
    if (x.g) { veKlapp(S, x); }
  }
  function veKlapp(S, x) { S.auf[x.gk] = !S.auf[x.gk]; veZeichne(S); var k = S.knoten[x.k]; if (k && tv()) { k.querySelector('.ve-a').focus({ preventScroll: true }); } veMehr(S); }
  function veOeffne(i) { ttStub[i.Id] = i; location.hash = link(i); }

  /* ── Menü und Nachfrage ── */
  function veDlgZu(ohneFokus) {
    var d = veDlg; if (!d) { return; } veDlg = null; if (d.w.parentNode) { d.w.parentNode.removeChild(d.w); }
    if (!ohneFokus && d.S.sichtbar) { if (tv()) { veFokus(d.S, d.stelle); } else if (d.vor && d.vor.isConnected) { try { d.vor.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function veFenster(S, titel, unter, punkte, leise) {
    var d = veDlg;
    if (!d) {
      d = veDlg = { S: S, vor: document.activeElement, stelle: veIndex(S, document.activeElement), w: el('<div id="bf-ve-d" role="dialog" aria-modal="true" data-scroll-mode-y="custom"><div class="ve-db"></div></div>') };
      d.w.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b.veTun) { b.veTun(); } else if (e.target === d.w && !d.fest) { veDlgZu(); } });
      document.body.appendChild(d.w);
    }
    d.fest = !!leise; var k = d.w.firstChild; k.innerHTML = '<b></b>' + (unter ? '<p></p>' : '');
    k.querySelector('b').textContent = titel; if (unter) { k.querySelector('p').textContent = unter; }
    punkte.forEach(function (p) { var b = el('<button type="button" class="ve-dk' + (p[2] ? ' ' + p[2] : '') + '" tabindex="0">' + (p[3] ? icon(p[3]) : '') + '<span class="ve-dt"></span></button>'); b.querySelector('.ve-dt').textContent = p[0]; b.veTun = p[1]; k.appendChild(b); });
    var f = k.querySelector('button'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  function veMenue(S, x) {
    var i = x.g ? x.g[0] : x.i, serie = i.Type === 'Episode' && i.SeriesId, p = [], zu = ['Abbrechen', function () { veDlgZu(); }, '', 'close'];
    if (tv()) {
      if (x.g) { p.push([S.auf[x.gk] ? 'Folgen ausblenden' : 'Folgen anzeigen', function () { veDlgZu(true); veKlapp(S, x); }, '', S.auf[x.gk] ? 'expand_less' : 'expand_more']); p.push(['Serie öffnen', function () { veDlgZu(true); veOeffne({ Id: i.SeriesId, ServerId: i.ServerId, Name: i.SeriesName, Type: 'Series' }); }, '', 'play_arrow']); }
      else { p.push(['Öffnen', function () { veDlgZu(true); veOeffne(i); }, '', 'play_arrow']); }
    }
    p.push([x.g ? (spW('Diese ' + x.g.length + ' Folgen löschen', 'Elimina questi ' + x.g.length + ' episodi', 'Remove these ' + x.g.length + ' episodes')) : 'Aus dem Verlauf löschen', function () { veDlgZu(true); veLoesche(S, x.g || [i]); }, '', 'delete']);
    if (serie) { p.push(['Ganze Serie aus dem Verlauf löschen', function () { veSerie(S, x); }, '', 'delete_sweep']); }
    p.push(zu); veFenster(S, x.g || serie ? i.SeriesName || i.Name : i.Name, x.g ? x.g.length + ' Folgen' : serie ? veEp(i) : '', p);
  }
  function veSerie(S, x) {
    var i = x.g ? x.g[0] : x.i, name = i.SeriesName || i.Name, d;
    if (S.arbeit) { hinweis('Bitte kurz warten'); return; }
    veFenster(S, name, 'Wird geladen …', [['Abbrechen', function () { veDlgZu(); }, '', 'close']]); d = veDlg;
    hole({ ParentId: i.SeriesId, IncludeItemTypes: 'Episode', Limit: 3000 }).then(function (l) {
      if (veDlg !== d) { return; } l = l.filter(function (f) { return veHat(f.UserData); });
      if (!l.length) { veDlgZu(); veFrisch(S); return; }
      veFenster(S, name, l.length === 1 ? 'Die Folge gilt dann als nicht gesehen.' : 'Alle ' + l.length + ' Folgen gelten dann als nicht gesehen.', [['Löschen', function () { veLoesche(S, l, name, true); }, 'rot', 'delete'], ['Abbrechen', function () { veDlgZu(); }, '', 'close']]);
    }, function () { if (veDlg === d) { veDlgZu(); } hinweis('Das hat nicht geklappt'); });
  }

  /* ── Löschen und Rückgängig: immer eine Anfrage nach der anderen ── */
  function veReihe(l, tun, stand) {
    var n = 0;
    return new Promise(function (ja, nein) { (function weiter() { if (n >= l.length) { ja(); return; } stand(n + 1); tun(l[n]).then(function () { n++; weiter(); }, nein); })(); });
  }
  /* items = Titel aus der Liste bzw. (frisch = true) gerade geladene Folgen einer Serie */
  function veLoesche(S, items, serienName, frisch) {
    var viele = items.length > 1, gemacht = [], halt = false, lauf = S.lauf, erste = items[0];
    if (S.arbeit) { hinweis('Bitte kurz warten'); return; }
    if (items.some(function (i) { return S.weg[i.Id]; })) { return; }
    if (viele) { S.arbeit = true; }
    items.forEach(function (i) { S.weg[i.Id] = 1; });
    var z = !viele && S.knoten['e' + erste.Id]; if (z) { z.classList.add('ve-laeuft'); }
    function stand(n) { if (!viele) { return; } veFenster(S, serienName || erste.SeriesName || erste.Name, 'Wird gelöscht … ' + n + ' von ' + items.length, [['Anhalten', function () { halt = true; }, '', 'stop']], true); }
    veReihe(items, function (i) {
      if (halt) { return Promise.reject('halt'); }
      return (frisch ? Promise.resolve(i.UserData) : veStand(i.Id)).then(function (u) { return veAus(i.Id).then(function () { gemacht.push({ id: i.Id, alt: u, i: i }); }); });
    }, stand).then(function () { fertig(''); }, function (f) { fertig(f === 'halt' ? 'halt' : 'fehler'); });
    function fertig(wie) {
      if (viele) { S.arbeit = false; veDlgZu(true); }
      if (wie === 'fehler') { hinweis('Das hat nicht geklappt'); }
      var ok = {}; gemacht.forEach(function (g) { ok[g.id] = 1; }); items.forEach(function (i) { if (!ok[i.Id]) { delete S.weg[i.Id]; } });
      if (z) { z.classList.remove('ve-laeuft'); }
      ttGespielt = Date.now(); /* Fernseher-Startseite holt „Weiterschauen“ neu */
      if (!gemacht.length || lauf !== S.lauf) { return; }
      var raus = [], n = 0;
      S.roh = S.roh.filter(function (i, m) { if (!ok[i.Id]) { return true; } if (!raus.length) { n = m; } raus.push(i); return false; });
      if (serienName) { gemacht.forEach(function (g) { S.weg[g.id] = 1; }); }
      var ms = raus.length ? veMs(raus[0].UserData.LastPlayedDate) : veMs(gemacht[0].alt.LastPlayedDate) || Date.now();
      var g = { nr: ++veGeist, n: n, ms: ms, gemacht: gemacht, raus: raus, serie: !!serienName, kn: true, titel: serienName || (erste.Type === 'Episode' ? erste.SeriesName || erste.Name : erste.Name),
        text: gemacht.length > 1 ? gemacht.length + ' Folgen aus dem Verlauf gelöscht' : serienName || erste.Type === 'Episode' ? 'Folge aus dem Verlauf gelöscht' : 'Aus dem Verlauf gelöscht' };
      S.geister.push(g); S.fokus = 'x' + g.nr; veUhrAn(S, g); veZeichne(S);
      if (S.sichtbar && tv()) { veFokus(S); } else if (S.sichtbar && viele) { var k = S.knoten[S.fokus]; if (k) { k.querySelector('.ve-a').focus({ preventScroll: true }); } }
      veMehr(S);
    }
  }
  function veUhrAn(S, g) { clearTimeout(g.uhr); g.uhr = setTimeout(function () { var n = S.geister.indexOf(g); if (n < 0) { return; } S.geister.splice(n, 1); veZeichne(S); veMehr(S); }, veRueck); }
  function veZurueck(S, g) {
    var lauf = S.lauf, offen = g.gemacht.slice(), n = 0, alle = offen.length;
    if (S.arbeit) { hinweis('Bitte kurz warten'); return; } S.arbeit = true; clearTimeout(g.uhr);
    g.kn = false; g.text = 'Wird wiederhergestellt …'; veZeichne(S);
    veReihe(offen, function (x) { return veSetze(x.id, x.alt).then(function () { n++; delete S.weg[x.id]; }); }, function (m) { if (alle > 1 && lauf === S.lauf) { g.text = 'Wird wiederhergestellt … ' + m + ' von ' + alle; veZeichne(S); } }).then(function () {
      S.arbeit = false; ttGespielt = Date.now(); if (lauf !== S.lauf) { return; }
      var m = S.geister.indexOf(g); if (m >= 0) { S.geister.splice(m, 1); }
      var da = {}; S.roh.forEach(function (i) { da[i.Id] = 1; });
      S.roh = S.roh.concat(g.raus.filter(function (i) { return !da[i.Id]; })).map(function (i, k) { return [veMs(i.UserData.LastPlayedDate), k, i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
      S.fokus = g.raus.length ? 'e' + g.raus[0].Id : ''; veZeichne(S);
      /* in einer Seriengruppe verschwunden: dann die Gruppe wählen */
      if (g.raus.length && !S.knoten[S.fokus]) { S.fokus = 'g' + veTagNr(veMs(g.raus[0].UserData.LastPlayedDate)) + '|' + g.raus[0].SeriesId; }
      if (S.sichtbar && tv()) { veFokus(S); }
      hinweis('Wieder in deinem Verlauf'); veFrisch(S);
    }, function () {
      S.arbeit = false; if (lauf !== S.lauf) { return; }
      g.gemacht = offen.slice(n); g.kn = true; g.text = 'Wiederherstellen hat nicht geklappt'; veUhrAn(S, g); veZeichne(S); hinweis('Das hat nicht geklappt');
    });
  }

  /* ── Takt: Ebene auf- und abbauen ── */
  function veTakt() {
    var A = api(), h = adr(), hier = !!A && veHier(h) && !H.classList.contains('transparentDocument'), uid = hier ? A.getCurrentUserId() : '', eigen = hier && (tv() || !mob());
    var e = document.getElementById('bf-ve'), w, S;
    H.classList.toggle('bf-ve', eigen);
    if (e && (!eigen || e.veUid !== uid)) { e.veT = Date.now(); veAlt = e; e.parentNode.removeChild(e); e = null; }
    if (eigen && !e && document.body) {
      if (veAlt && veAlt.veUid === uid && Date.now() - veAlt.veT < 6e5) { e = veAlt; document.body.appendChild(e); e.scrollTop = e.veY || 0; }
      else { if (veAlt && veAlt.firstChild) { veUhrAus(veAlt.firstChild.veS); } e = el('<div id="bf-ve" data-scroll-mode-x="custom" data-scroll-mode-y="custom"></div>'); e.veUid = uid; document.body.appendChild(e); veSeite(e); }
      veAlt = null;
    }
    w = hier ? document.querySelector('#bf-ve > .ve, #bf-ms > .ve') : null;
    if (!w) { if (veAkt) { veAkt.sichtbar = false; } veDlgZu(true); return; }
    S = veAkt = w.veS;
    if (S.uid !== uid) { S.uid = uid; veLeeren(S); veLade(S); }
    if (!S.sichtbar) { S.sichtbar = true; veFrisch(S); if (tv()) { veFokus(S); } }
    if (S.fenster && !fe) { veFrisch(S); } S.fenster = !!fe;
    if (tv() && !veDlg && !tsOffen() && !S.w.contains(document.activeElement)) { veFokus(S); }
    if (!S.fertig && !S.laedt) { veMehr(S); }
  }
  /* ── Tasten: Menü (alle Geräte) und Fernsteuerung der Seite ── */
  function veTaste(e) {
    var S, r, a = document.activeElement, l, n, z = null;
    if (e.ctrlKey || e.altKey || e.metaKey) { return; }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (veDlg) {
      r = ttTasteL(e); if (e.key === 'Tab') { r = e.shiftKey ? 'h' : 'u'; }
      if (!r) { if (e.key === ' ') { e.stopImmediatePropagation(); } return; } halt();
      l = Array.prototype.slice.call(veDlg.w.querySelectorAll('button')); n = l.indexOf(a);
      if (r === 'z' || r === 'rueck') { if (!veDlg.fest) { veDlgZu(); } } else if (r === 'ok') { if (!e.repeat && l[n]) { l[n].click(); } }
      else if (l.length) { z = l[r === 'h' || r === 'l' ? Math.max(0, n - 1) : Math.min(l.length - 1, n + 1)]; z.focus({ preventScroll: true }); }
      return;
    }
    S = veAkt; if (!tv() || !S || !S.sichtbar || !veHier(location.hash) || tsOffen()) { return; }
    r = ttTasteL(e); if (!r) { return; } halt();
    if (r === 'z' || r === 'rueck') { history.back(); return; }
    if (!S.w.contains(a) || !a.classList.contains('bf-f')) { veFokus(S); return; }
    if (r === 'ok') { if (!e.repeat) { a.click(); } return; }
    l = veFelder(S);
    if (a.classList.contains('ve-c')) {
      if (r === 'l') { z = a.previousElementSibling; } else if (r === 'r') { z = a.nextElementSibling; } else if (r === 'u') { z = l[0]; } else if (!e.repeat) { tvAuf(); }
    } else {
      n = l.indexOf(a);
      if (r === 'u') { z = l[n + 1]; if (n > l.length - 9) { veLade(S); } } else if (r === 'h') { z = n > 0 ? l[n - 1] : S.w.querySelector('.ve-c.an'); }
    }
    if (z) { z.focus({ preventScroll: true }); }
  }
  window.addEventListener('keydown', veTaste, true);
  /* Zeile in den Einstellungen (einst.js) */
  function veEinst(k) {
    var T = { de: ['Mein Verlauf', 'Was du geschaut hast, ansehen und löschen'], en: ['Viewing history', 'See and delete what you have watched'], it: ['La mia cronologia', 'Vedi ed elimina ciò che hai guardato'] }, t = T[eiSprache()] || T.en;
    if (k) { k.appendChild(el('<a class="z emby-button" data-ei="verlauf" href="#/search?bf=verlauf">' + icon('history') + '<span class="t"><b>' + t[0] + '</b><i>' + t[1] + '</i></span>' + icon('chevron_right') + '</a>')); }
  }

  /* ═══ Anmeldeseite: nur Gestaltung, die Anmeldung selbst bleibt die von Jellyfin ═══ */
  var AM_TEXT = {
    de: ['Melde dich an', 'Mit deinem Blokiflix-Konto', 'Anmelden', 'Hilfe', 'Passwort anzeigen', 'Passwort verbergen'],
    en: ['Enter your info to sign in', 'With your Blokiflix account', 'Sign in', 'Get help', 'Show password', 'Hide password'],
    it: ['Accedi', 'Con il tuo account Blokiflix', 'Accedi', 'Aiuto', 'Mostra password', 'Nascondi password']
  };
  var amKopf = -1;
  function amHilfe(p, an) { var b = p.querySelector('.bf-hilfe'); p.classList.toggle('bf-hilfe-auf', an); if (b) { b.setAttribute('aria-expanded', an ? 'true' : 'false'); } }
  function amFelder(p) {
    Array.prototype.forEach.call(p.querySelectorAll('form .inputContainer'), function (c) {
      var i = c.querySelector('input'), auto = false; if (!i) { return; }
      try { auto = i.matches(':-webkit-autofill'); } catch (e) {} c.classList.toggle('bf-leer', !i.value && !auto && document.activeElement !== i);
    });
  }
  function anmelden() {
    var p = null, m = /^#\/(login|forgotpasswordpin|forgotpassword)(\?|$)/.exec(location.hash), art = m && m[1];
    if (art !== 'forgotpassword') { amMailWeg(); }
    if (m) { Array.prototype.forEach.call(document.querySelectorAll(art === 'login' ? '#loginPage' : art === 'forgotpassword' ? '#forgotPasswordPage' : '.forgotPasswordPinPage'), function (x) { if (!x.classList.contains('hide')) { p = x; } }); }
    var f = p && p.querySelector(art === 'login' ? '.manualLoginForm' : 'form'); H.classList.toggle('bf-login', !!f); if (!f) { return; }
    if (art === 'login') { if (!f.querySelector('.bf-hilfe')) { amBau(p, f); } p.classList.add('bf-vg'); } else if (art === 'forgotpassword' && amPerMail(p)) { amMailBau(p); } else if (!f.querySelector('.bf-wege')) { amVergessen(p, f, art === 'forgotpassword'); }
    /* Leerraum, den Jellyfin ueber der Seite fuer seine Kopfzeile laesst, und Zurueck-Knopf (nur mit Benutzerauswahl) */
    var o = p.offsetParent, z = art === 'login' && f.querySelector('.btnCancel'), k = o ? Math.round(o.getBoundingClientRect().top + (window.pageYOffset || 0)) : 68; if (k !== amKopf) { amKopf = k; H.style.setProperty('--bf-kopf', k + 'px'); }
    H.classList.toggle('bf-lzur', !!z && !z.classList.contains('hide')); amFelder(p);
  }
  function amSprache(x) { return x[spCode] || x.en; }
  function amBau(p, f) {
    var t = amSprache(AM_TEXT), h = f.querySelector('h1'), s = f.querySelector('button[type="submit"]'), pw = f.querySelector('input[type="password"]'), hi;
    if (!s) { return; } if (h) { h.textContent = t[0]; h.parentNode.parentNode.insertBefore(el('<p class="bf-unter">' + t[1] + '</p>'), h.parentNode.nextSibling); }
    if (s.querySelector('span')) { s.querySelector('span').textContent = t[2]; }
    hi = el('<button type="button" class="bf-hilfe" aria-expanded="false"><span>' + t[3] + '</span>' + icon('expand_more') + '</button>'); f.insertBefore(hi, s.nextSibling);
    hi.onclick = function () { amHilfe(p, !p.classList.contains('bf-hilfe-auf')); };
    if (pw) {
      var a = el('<button type="button" class="bf-auge" tabindex="-1" aria-label="' + t[4] + '">' + icon('visibility') + '</button>'); pw.parentNode.appendChild(a);
      a.onmousedown = function (e) { e.preventDefault(); };
      a.onclick = function () { var z = pw.type === 'password'; pw.type = z ? 'text' : 'password'; a.setAttribute('aria-label', z ? t[5] : t[4]); a.firstChild.className = 'material-icons ' + (z ? 'visibility_off' : 'visibility'); };
      /* vor dem Absenden wieder verdecken, damit der Passwort-Manager es als Passwort erkennt */
      f.addEventListener('submit', function () { if (pw.type !== 'password') { a.onclick(); } }, true);
    }
    ['input', 'change', 'focusin', 'focusout', 'animationstart'].forEach(function (e) { f.addEventListener(e, function () { setTimeout(function () { amFelder(p); }, 0); }); });
    /* klappt die Anmeldung nicht, stehen Zwei-Faktor, Quick Connect usw. gleich offen da */
    f.addEventListener('submit', function () { setTimeout(function () { if (H.classList.contains('bf-login') && p.isConnected && !p.classList.contains('hide')) { amHilfe(p, true); } }, 2500); });
  }

  /* ═══ Passwort vergessen: Jellyfin legt nur im Heimnetz einen Code (30 Min. gueltig) als Datei auf dem Server ab und meldet
     auch bei unbekanntem Namen Erfolg; der eingegebene Code wird danach selbst das neue Passwort (Jellyfin 12.1, DefaultPasswordResetProvider) ═══ */
  var AM_PW = {
    de: { h: 'Passwort vergessen', t: ['Gib deinen Benutzernamen ein. Dann wird auf dem Server ein Code für dich hinterlegt. Sag danach dem Admin Bescheid, er gibt dir den Code.'], k: 'Das geht nur zu Hause im Heimnetz. Unterwegs fragst du am besten direkt den Admin.', b: 'Code anfordern', w: 'Ich habe schon einen Code', z: 'Zurück zur Anmeldung',
      h2: 'Code eingeben', t2: 'Gib den Code genau so ein, wie du ihn vom Admin bekommen hast. Danach ist dieser Code dein neues Passwort.', k2: 'Du kannst es nach dem Anmelden in deinem Profil ändern.', b2: 'Passwort zurücksetzen', w2: 'Neuen Code anfordern', l2: 'Code',
      dh: 'Sag jetzt dem Admin Bescheid', dt: 'Wenn es den Benutzernamen „%“ gibt und du im Heimnetz bist, liegt jetzt ein Code auf dem Server. Er gilt 30 Minuten.', dt2: 'Der Admin gibt dir den Code. Auf der nächsten Seite trägst du ihn ein.', da: 'Für den Admin: ', db: 'Weiter zur Code-Eingabe',
      fh: 'Dein Passwort ist zurückgesetzt', ft: 'Dein Code ist jetzt das Passwort für %. Melde dich damit an und ändere es danach in deinem Profil.', fb: 'Zur Anmeldung',
      e1: 'Das hat gerade nicht geklappt. Versuche es gleich noch einmal oder frag direkt den Admin.', e2: 'Der Code stimmt nicht oder ist abgelaufen. Prüfe ihn oder fordere einen neuen an.' },
    en: { h: 'Forgot password', t: ['Enter your username. A code will then be stored for you on the server. Tell the admin afterwards, they will give you the code.'], k: 'This only works at home on the local network. When you are away, ask the admin directly.', b: 'Request code', w: 'I already have a code', z: 'Back to sign in',
      h2: 'Enter your code', t2: 'Enter the code exactly as the admin gave it to you. It then becomes your new password.', k2: 'You can change it in your profile after signing in.', b2: 'Reset password', w2: 'Request a new code', l2: 'Code',
      dh: 'Now tell the admin', dt: 'If the username “%” exists and you are on the home network, a code is now on the server. It is valid for 30 minutes.', dt2: 'The admin will give you the code. Enter it on the next page.', da: 'For the admin: ', db: 'Continue to enter code',
      fh: 'Your password has been reset', ft: 'Your code is now the password for %. Sign in with it and change it in your profile afterwards.', fb: 'Go to sign in',
      e1: 'That did not work. Try again in a moment or ask the admin directly.', e2: 'The code is wrong or has expired. Check it or request a new one.' },
    it: { h: 'Password dimenticata', t: ['Inserisci il tuo nome utente. Sul server verrà salvato un codice per te. Poi avvisa l\'amministratore: ti darà il codice.'], k: 'Funziona solo a casa, nella rete domestica. Se sei fuori, chiedi direttamente all\'amministratore.', b: 'Richiedi codice', w: 'Ho già un codice', z: 'Torna all\'accesso',
      h2: 'Inserisci il codice', t2: 'Inserisci il codice esattamente come te l\'ha dato l\'amministratore. Diventerà la tua nuova password.', k2: 'Dopo l\'accesso puoi cambiarla nel tuo profilo.', b2: 'Reimposta password', w2: 'Richiedi un nuovo codice', l2: 'Codice',
      dh: 'Ora avvisa l\'amministratore', dt: 'Se il nome utente «%» esiste e sei nella rete domestica, ora sul server c\'è un codice. Vale 30 minuti.', dt2: 'L\'amministratore ti darà il codice. Inseriscilo nella pagina seguente.', da: 'Per l\'amministratore: ', db: 'Continua con il codice',
      fh: 'La password è stata reimpostata', ft: 'Il codice è ora la password di %. Accedi e poi cambiala nel tuo profilo.', fb: 'Vai all\'accesso',
      e1: 'Non ha funzionato. Riprova tra poco o chiedi direttamente all\'amministratore.', e2: 'Il codice è sbagliato o scaduto. Controllalo o richiedine uno nuovo.' }
  };
  var amErgebnis = null;
  function amFehler(f, text) {
    var a = f.querySelector('.bf-fehl'), c = f.querySelector('.inputContainer'); if (a) { a.parentNode.removeChild(a); } if (!text || !c) { return; }
    c.parentNode.insertBefore(el('<div class="bf-fehl" role="alert">' + icon('error_outline') + '<span>' + esc(text) + '</span></div>'), c.nextSibling);
  }
  function amVergessen(p, f, eins) {
    var t = amSprache(AM_PW), h = f.querySelector('h1, h2'), s = f.querySelector('button[type="submit"]'), i = f.querySelector('input'), c = f.querySelector('.inputContainer'); if (!h || !s || !i || !c) { return; }
    h.textContent = eins ? t.h : t.h2; s.querySelector('span').textContent = eins ? t.b : t.b2; i.required = true;
    c.parentNode.insertBefore(el('<p class="bf-text">' + esc(eins ? t.t[0] : t.t2) + '</p>'), c); c.parentNode.insertBefore(el('<p class="bf-text klein">' + esc(eins ? t.k : t.k2) + '</p>'), c);
    if (eins) { i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.setAttribute('spellcheck', 'false'); } else { c.querySelector('label').textContent = t.l2; i.setAttribute('autocapitalize', 'characters'); i.setAttribute('autocorrect', 'off'); i.setAttribute('spellcheck', 'false'); amCodeHaken(); }
    f.appendChild(el('<div class="bf-wege"><a href="#/' + (eins ? 'forgotpasswordpin' : 'forgotpassword') + '">' + esc(eins ? t.w : t.w2) + '</a><a href="#/login">' + esc(t.z) + '</a></div>'));
    ['input', 'focusin', 'focusout'].forEach(function (e) { f.addEventListener(e, function () { if (e === 'input') { amFehler(f); } setTimeout(function () { amFelder(p); }, 0); }); });
    /* Jellyfin sagt bei einem Fehler auf diesen Seiten gar nichts */
    f.addEventListener('submit', function () { amErgebnis = null; amFehler(f); setTimeout(function () { if (H.classList.contains('bf-login') && f.isConnected && !p.classList.contains('hide') && !document.querySelector('.dialog.opened') && !f.querySelector('.bf-fehl') && !amErgebnis) { amFehler(f, t.e1); } }, 9000); }, true);
    amBeob();
  }
  function amCodeHaken() {
    var A = window.ApiClient, alt = A && A.ajax; if (!alt || alt.bfAm) { return; }
    A.ajax = function (o) {
      var r = alt.apply(this, arguments); if (!o || !/\/Users\/ForgotPassword\/Pin/i.test(o.url || '')) { return r; }
      return r.then(function (x) { amErgebnis = x; return x; }, function (e) { var q = document.querySelector('.forgotPasswordPinPage:not(.hide) form'), t = amSprache(AM_PW); amErgebnis = {}; if (q) { amFehler(q, e && e.status === 404 ? t.e2 : t.e1); } throw e; });
    }; A.ajax.bfAm = true;
  }
  /* Hinweisfenster von Jellyfin: gleiche Knöpfe und Abläufe, verständlicher Text */
  function amBeob() {
    if (amBeob.an || !window.MutationObserver) { return; } amBeob.an = true;
    new MutationObserver(function () { if (H.classList.contains('bf-login') && /^#\/forgotpassword/.test(location.hash)) { Array.prototype.forEach.call(document.querySelectorAll('.dialogContainer .dialog:not(.bf-amd)'), amDialog); } }).observe(document.body, { childList: true, subtree: true });
  }
  function amDialog(d) {
    var x = d.querySelector('.text'), h = d.querySelector('.formDialogHeaderTitle'), b = d.querySelector('.btnOption'), t = amSprache(AM_PW), n = document.querySelector('#forgotPasswordPage #txtName'), pf = x && /\S*passwordreset\S*\.json/i.exec(x.innerText || x.textContent); if (!x) { return; } d.classList.add('bf-amd');
    if (pf) { if (h) { h.textContent = t.dh; } x.innerHTML = '<p class="bf-text">' + esc(t.dt.replace('%', n ? n.value.trim() : '')) + '</p><p class="bf-text">' + esc(t.dt2) + '</p><p class="bf-text klein">' + esc(t.da) + '<code>' + esc(pf[0]) + '</code></p>'; if (b) { b.textContent = t.db; } }
    else if (amErgebnis && amErgebnis.Success) { if (h) { h.textContent = t.fh; } x.innerHTML = '<p class="bf-text">' + t.ft.split('%').map(esc).join('<b>' + esc((amErgebnis.UsersReset || []).join(', ')) + '</b>') + '</p>'; if (b) { b.textContent = t.fb; } }
  }

  /* ═══ Passwort vergessen per E-Mail: Plugin Jellyfin Security (ab Wiederherstellung = an). Es verschickt KEINEN kurzen Code,
     sondern einen Link (30 Min., einmal gueltig) mit 64 Zeichen; die Antwort auf die Anforderung ist immer gleich und
     hoechstens 3 E-Mails je Eingabe in 15 Min. (darueber hinaus still verworfen). Ist sie aus, bleibt der Weg ueber den Admin ═══ */
  var AM_MAIL = {
    de: { h: 'Passwort vergessen', t: 'Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link zum Zurücksetzen.', k: 'Statt der Adresse geht auch dein Benutzername.', l: 'E-Mail-Adresse', b: 'E-Mail senden', z: 'Zurück zur Anmeldung',
      h2: 'Schau in dein Postfach', b2: 'E-Mail-App öffnen',
      nm: 'E-Mail nochmal senden', nw: 'Nochmal senden in % s',
      ev: 'Zu viele Versuche. Warte 15 Minuten und probiere es dann noch einmal.', e: 'Das hat gerade nicht geklappt. Versuche es gleich noch einmal oder frag den Admin.', em: 'Du hast schon 3 E-Mails angefordert. Warte 15 Minuten, dann geht es wieder.' },
    en: { h: 'Forgot password', t: 'Enter your email address. We will email you a link to reset your password.', k: 'Your username works too.', l: 'Email address', b: 'Send email', z: 'Back to sign in',
      h2: 'Check your inbox', b2: 'Open email app',
      nm: 'Send email again', nw: 'Send again in % s',
      ev: 'Too many attempts. Wait 15 minutes and try again.', e: 'That did not work. Try again in a moment or ask the admin.', em: 'You have already requested 3 emails. Wait 15 minutes and try again.' },
    it: { h: 'Password dimenticata', t: 'Inserisci il tuo indirizzo e-mail. Ti mandiamo un link per reimpostare la password.', k: 'Va bene anche il nome utente.', l: 'Indirizzo e-mail', b: 'Invia e-mail', z: 'Torna all\'accesso',
      h2: 'Controlla la posta', b2: 'Apri l\'app e-mail',
      nm: 'Invia di nuovo l\'e-mail', nw: 'Invia di nuovo tra % s',
      ev: 'Troppi tentativi. Aspetta 15 minuti e riprova.', e: 'Non ha funzionato. Riprova tra poco o chiedi all\'amministratore.', em: 'Hai già richiesto 3 e-mail. Aspetta 15 minuti e riprova.' }
  };
  var amCfg = null, amCfgLaeuft = false, amWann = [], amUhr = 0;
  function amHttp(pfad, daten, fertig) {
    var x = new XMLHttpRequest(), A = api(), u = 'TwoFactorAuth/' + pfad;
    x.open(daten ? 'POST' : 'GET', A && A.getUrl ? A.getUrl(u) : '../' + u, true); x.timeout = daten ? 30000 : 5000;
    if (daten) { x.setRequestHeader('Content-Type', 'application/json'); }
    x.onloadend = function () { var j = null; try { j = JSON.parse(x.responseText); } catch (e) {} fertig(x.status, j || {}); };
    x.send(daten ? JSON.stringify(daten) : null);
  }
  /* true = per E-Mail; solange die Antwort fehlt, bleibt das Formular unsichtbar */
  function amPerMail(p) {
    if (amCfg !== null) { p.classList.remove('bf-warte'); return amCfg; }
    p.classList.add('bf-warte');
    if (!amCfgLaeuft) { amCfgLaeuft = true; amHttp('public-config', null, function (s, j) { amCfgLaeuft = false; amCfg = s === 200 && j.passwordRecoveryEnabled === true; anmelden(); }); }
    /* bis dahin auch nicht den anderen Weg aufbauen */
    return true;
  }
  function amMailWeg() {
    amCfg = null;
    Array.prototype.forEach.call(document.querySelectorAll('form.bf-mail'), function (x) { x.parentNode.classList.remove('bf-mf'); x.parentNode.removeChild(x); });
    clearInterval(amUhr);
  }
  function amMailBau(p) {
    if (amCfg !== true || p.querySelector('form.bf-mail')) { return; }
    var alt = p.querySelector('form'), n = el('<form class="forgotPasswordForm bf-mail" novalidate></form>');
    alt.parentNode.classList.add('bf-mf'); alt.parentNode.appendChild(n);
    ['input', 'change', 'focusin', 'focusout', 'animationstart'].forEach(function (e) { n.addEventListener(e, function () { if (e === 'input') { amMailFehler(n); } setTimeout(function () { amFelder(p); }, 0); }); });
    n.onsubmit = function (ev) { ev.preventDefault(); if (n.bfAb && !n.querySelector('button[type="submit"]').disabled) { n.bfAb(); } return false; };
    amMail1(p, n, '');
  }
  function amFeld(id, text, art, voll) {
    var t = amSprache(AM_MAIL);
    return '<div class="inputContainer"><label class="inputLabel" for="' + id + '">' + esc(text) + '</label><input class="emby-input" id="' + id + '" type="' + art + '" autocomplete="' + voll + '" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      (art === 'password' ? '<button type="button" class="bf-auge" tabindex="-1" aria-label="' + esc(t.auge) + '">' + icon('visibility') + '</button>' : '') + '</div>';
  }
  function amKnopf(text) { return '<button type="submit" class="raised button-submit block emby-button"><span>' + esc(text) + '</span></button>'; }
  function amMailFehler(n, text, vor) {
    var a = n.querySelector('.bf-fehl'), b = n.querySelector('button[type="submit"]'); if (a) { a.parentNode.removeChild(a); }
    if (text && b) { b.parentNode.insertBefore(el('<div class="bf-fehl" role="alert">' + icon('error_outline') + '<span>' + esc(text) + '</span></div>'), b); }
  }
  /* wie das Plugin: hoechstens 3 Anforderungen in 15 Min., sonst verwirft es sie, ohne etwas zu sagen */
  function amDarf() { var j = Date.now(); amWann = amWann.filter(function (z) { return j - z < 9e5; }); return amWann.length < 3; }
  function amSenden(n, wer, gut) {
    var t = amSprache(AM_MAIL), b = n.querySelector('button[type="submit"]'); amMailFehler(n);
    if (!amDarf()) { amMailFehler(n, t.em); return; }
    if (b) { b.disabled = true; }
    amHttp('PasswordReset/Request', { Identifier: wer }, function (s) {
      if (!n.isConnected) { return; } if (b) { b.disabled = false; }
      if (s !== 200) { amMailFehler(n, s === 429 ? t.ev : t.e); return; }
      amWann.push(Date.now()); gut();
    });
  }
  function amMail1(p, n, wer) {
    var t = amSprache(AM_MAIL), i;
    clearInterval(amUhr);
    n.innerHTML = '<h1>' + esc(t.h) + '</h1><p class="bf-text">' + esc(t.t) + '</p><p class="bf-text klein">' + esc(t.k) + '</p>' + amFeld('bfMailWer', t.l, 'text', 'email') + amKnopf(t.b) +
      '<div class="bf-wege"><a href="#/login">' + esc(t.z) + '</a></div>';
    i = n.querySelector('input'); i.setAttribute('inputmode', 'email'); i.value = wer;
    n.bfAb = function () { var v = i.value.trim(); if (!v) { i.focus(); return; } amSenden(n, v, function () { amMail2(p, n, v); }); };
    amFelder(p);
  }
  /* Öffnet das Postfach: am Handy die E-Mail-App, am PC die Seite des Anbieters (einen Link, der überall die App öffnet, gibt es nicht) */
  function amPostfach(wer) {
    var u = navigator.userAgent, d = (/@([^@\s]+)$/.exec(wer) || [])[1] || '', w = '', l = [[/^(gmail|googlemail)\./, 'https://mail.google.com/mail/'], [/^(outlook|hotmail|live|msn)\./, 'https://outlook.live.com/mail/'], [/^gmx\./, 'https://www.gmx.net/'], [/^web\.de$/, 'https://web.de/'], [/^(icloud|me|mac)\.com$/, 'https://www.icloud.com/mail'], [/^(yahoo|ymail)\./, 'https://mail.yahoo.com/'], [/^t-online\.de$/, 'https://email.t-online.de/'], [/^(proton|protonmail|pm)\./, 'https://mail.proton.me/'], [/^libero\.it$/, 'https://mail.libero.it/']];
    d = d.toLowerCase(); l.forEach(function (x) { if (x[0].test(d)) { w = x[1]; } });
    if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) { location.href = 'message://'; return; }
    if (window.NativeShell && window.NativeShell.openUrl) { window.NativeShell.openUrl(w || 'mailto:'); return; }
    if (/Android/.test(u) && /mail\.google/.test(w)) { location.href = 'intent://mail.google.com/mail/#Intent;scheme=https;package=com.google.android.gm;S.browser_fallback_url=' + encodeURIComponent(w) + ';end'; return; }
    if (w) { window.open(w, '_blank', 'noopener'); } else { location.href = 'mailto:'; }
  }
  function amMail2(p, n, wer) {
    var t = amSprache(AM_MAIL), nm;
    n.innerHTML = '<div class="bf-post">' + icon('mark_email_unread') + '</div><h1 role="status">' + esc(t.h2) + '</h1>' + amKnopf(t.b2) + '<div class="bf-wege"><button type="button" class="bf-nochmal"></button><a href="#/login">' + esc(t.z) + '</a></div>';
    nm = n.querySelector('.bf-nochmal'); clearInterval(amUhr);
    function warte() {
      var letzte = amWann[amWann.length - 1] || 0, s = Math.ceil((letzte + 60000 - Date.now()) / 1000);
      nm.disabled = s > 0; nm.textContent = s > 0 ? t.nw.replace('%', s) : t.nm; if (s <= 0 || !n.isConnected) { clearInterval(amUhr); }
    }
    function los() { clearInterval(amUhr); warte(); if (nm.disabled) { amUhr = setInterval(warte, 1000); } }
    nm.onclick = function () { amSenden(n, wer, los); }; los();
    n.bfAb = function () { amPostfach(wer); };
    amFelder(p); window.scrollTo(0, 0);
  }

  /* ═══ Sammlungen: Übersicht mit breiten Karten + eigene Seite je Sammlung ═══ */
  var sm = null, smAdr = '', smAlt = {}, smPos = {}, smKlick = 0;
  try { smPos = JSON.parse(sessionStorage.getItem('bf-sm') || '{}') || {}; } catch (e) {}
  function smName(b) { return String(b.Name).replace(/\s*(Filmreihe|Collection)$/i, '').replace(/\s*\.{2,}$/, ''); }
  function smArt(b) { var t = b.Tags || []; return t.indexOf('Studio-Sammlung') >= 0 ? 's' : t.indexOf('Personen-Sammlung') >= 0 ? 'p' : 'f'; }
  function smWeg(pid, id) { return '#/boxsets?topParentId=' + pid + '&collectionType=boxsets' + (id ? '&bfs=' + id : ''); }
  function smZahl(n, e, m) { return n + ' ' + (n === 1 ? e : m); }
  function smFlaeche(b, w) { var t = b.ImageTags || {}; return smArt(b) === 'p' && t.Primary ? bild(b.Id, 'Primary', t.Primary, w) : smArt(b) === 's' && t.Thumb ? bild(b.Id, 'Thumb', t.Thumb, w) : (b.BackdropImageTags || []).length ? bild(b.Id, 'Backdrop', b.BackdropImageTags[0], w) : ''; }

  function smKarte(b, pid) {
    var art = smArt(b), u = smFlaeche(b, 480), n = smName(b);
    var k = el('<a class="bf-smk a-' + art + '" href="' + esc(smWeg(pid, b.Id)) + '" aria-label="' + esc(n) + '">' + (u ? '<img loading="lazy" alt="" src="' + esc(u) + '">' : '') +
      (art === 'f' || !u ? '<span class="t"><b>' + esc(n) + '</b>' + (b.ChildCount ? '<i>' + smZahl(b.ChildCount, 'Titel', 'Titel') + '</i>' : '') + '</span>' + icon('arrow_forward') : '') + '</a>');
    if (!u) { sammlungTitel(b).then(function (l) { l = l.filter(function (x) { return quer(x, 10); }); if (l[0]) { k.insertBefore(el('<img alt="" src="' + esc(quer(l[0], 480)) + '">'), k.firstChild); } }, function () {}); }
    return k;
  }
  function smReihe(karten) {
    var w = el('<div class="bf-reihe"><button class="bf-pf l" aria-label="Zurück">' + icon('chevron_left') + '</button><div class="bf-band"></div><button class="bf-pf r" aria-label="Weiter">' + icon('chevron_right') + '</button></div>'), b = w.querySelector('.bf-band');
    karten.forEach(function (k) { b.appendChild(k); });
    function pf() { w.classList.toggle('anfang', b.scrollLeft < 8); w.classList.toggle('ende', b.scrollLeft + b.clientWidth > b.scrollWidth - 8); }
    b.addEventListener('scroll', pf, { passive: true }); setTimeout(pf, 400);
    w.querySelector('.l').onclick = function () { b.scrollBy({ left: -b.clientWidth * .85, behavior: 'smooth' }); };
    w.querySelector('.r').onclick = function () { b.scrollBy({ left: b.clientWidth * .85, behavior: 'smooth' }); };
    return w;
  }
  function smUebersicht(pid) {
    var w = el('<div id="bf-sm" class="alle"><div class="kopfz"><h1>Sammlungen</h1></div><div class="inhalt"></div></div>'), z = w.querySelector('.inhalt');
    hole({ IncludeItemTypes: 'BoxSet', Fields: 'Tags,ChildCount,ProviderIds,SortName', SortBy: 'SortName' }).then(function (l) {
      l = l.filter(function (b) { return b.ChildCount !== 0 || smArt(b) === 'p'; }); /* die eigene Sammlung auch, wenn noch nichts angefragt ist */
      function nur(a) { return l.filter(function (b) { return smArt(b) === a; }); }
      function karten(x) { return x.map(function (b) { return smKarte(b, pid); }); }
      function gitter2(x, k) { var g = el('<div class="smg ' + k + '"></div>'); karten(x).forEach(function (y) { g.appendChild(y); }); return g; }
      var s = nur('s'), f = nur('f').map(function (b, n) { return [b, n]; }).sort(function (a, b) { return (b[0].ChildCount || 0) - (a[0].ChildCount || 0) || a[1] - b[1]; }).map(function (x) { return x[0]; }), p = nur('p');
      if (p.length) { z.appendChild(abschnitt('Deine Sammlung', smReihe(karten(p)), 'smp')); }
      if (s.length) { z.appendChild(abschnitt('Studios & Sender', smReihe(karten(s)))); }
      if (f.length) { z.appendChild(abschnitt('Filmreihen', gitter2(f, ''))); }
      if (!l.length) { z.appendChild(el('<p class="nix">Hier gibt es noch keine Sammlungen.</p>')); }
    }, function () { z.appendChild(el('<p class="nix">Die Sammlungen konnten nicht geladen werden.</p>')); smAlt = {}; });
    return w;
  }
  function smSeite(pid, id) {
    var A = api(), w = el('<div id="bf-sm" class="eine"><div class="smheld"><div class="wand"></div><div class="in"><a class="zur" href="' + esc(smWeg(pid)) + '">' + icon('arrow_back') + 'Sammlungen</a><h1></h1><p class="z"></p></div></div><div class="inhalt"></div></div>'), z = w.querySelector('.inhalt'), wa = w.querySelector('.wand');
    A.getItem(A.getCurrentUserId(), id).then(function (b) {
      w.querySelector('h1').textContent = smName(b);
      return sammlungTitel(b).then(function (l) {
        var art = smArt(b), fi, se, ja, po, u, n, t = b.Overview || ''; l = l.filter(function (x) { return x.Type === 'Movie' || x.Type === 'Series'; }); if (art !== 'f') { l = l.slice().reverse(); }
        fi = l.filter(function (x) { return x.Type === 'Movie'; }); se = l.filter(function (x) { return x.Type === 'Series'; }); ja = l.map(jahr).filter(Boolean).sort();
        w.querySelector('.z').textContent = [[fi.length ? smZahl(fi.length, 'Film', 'Filme') : '', se.length ? smZahl(se.length, 'Serie', 'Serien') : ''].filter(Boolean).join(' und '), ja.length ? (ja[0] === ja[ja.length - 1] ? ja[0] : ja[0] + ' – ' + ja[ja.length - 1]) : ''].filter(Boolean).join(' • ');
        if (/\s(der|die|das|und|eine?|ist)\s/.test(t) && !/\s(the|of|and)\s/.test(t)) { w.querySelector('.in').appendChild(el('<p class="b">' + esc(t) + '</p>')); }
        po = l.filter(function (x) { return (x.ImageTags || {}).Primary; });
        if (po.length >= 8) { /* Plakatwand der Sammlungsseite */
          for (u = '', n = 0; n < 32; n++) { ja = po[(n * (po.length % 3 ? 3 : 1) + Math.floor(n / po.length)) % po.length]; u += '<img alt="" src="' + esc(bild(ja.Id, 'Primary', ja.ImageTags.Primary, 300)) + '">'; }
          wa.innerHTML = '<div class="pl">' + u + '</div>';
        } else { u = art === 'f' && smFlaeche(b, 1920) || quer(l.filter(function (x) { return (x.BackdropImageTags || []).length; })[0] || l[0] || b, 1920); wa.classList.add('ein'); wa.setAttribute('style', css(u)); }
        [[se.length ? 'Filme' : '', fi], [fi.length ? 'Serien' : '', se]].forEach(function (x) {
          if (!x[1].length) { return; } var g = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); x[1].forEach(function (i) { g.appendChild(kachel(i)); }); z.appendChild(x[0] ? abschnitt(x[0], g) : g);
        });
        if (!l.length) { z.appendChild(el('<p class="nix">' + (art === 'p' ? 'Hier erscheinen die Filme und Serien, die du anfragst.' : 'In dieser Sammlung ist gerade kein Titel verfügbar.') + '</p>')); }
      });
    }).then(null, function () { smAlt = {}; z.innerHTML = '<p class="nix">Diese Sammlung ist nicht verfügbar.</p>'; });
    return w;
  }

  function smStelle(h, y) { /* Stelle wiederherstellen, sobald die Seite lang genug ist */
    var t = Date.now(); window.scrollTo(0, y); if (!y) { return; } function stopp() { t = 0; } ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (x) { window.addEventListener(x, stopp, { passive: true, once: true }); });
    (function ruck() { if (Date.now() - t > 4000 || adr() !== h) { return; } if (Math.abs((window.pageYOffset || 0) - y) > 4 && document.documentElement.scrollHeight >= y + window.innerHeight * .8) { window.scrollTo(0, y); } setTimeout(ruck, 120); })();
  }
  function sammlung() {
    var h = adr(), m = /^#\/boxsets\?(.*)$/.exec(h), pid = m && (/topParentId=([0-9a-f]+)/.exec(m[1]) || [])[1], id = m && (/&bfs=([0-9a-f]+)/.exec(m[1]) || [])[1], s = null, da = !!(pid && api() && !/[?&]tab=[1-9]/.test(h));
    H.classList.toggle('bf-sm', da); H.classList.toggle('bf-sm1', !!(da && id)); if (!da) { sm = null; smAdr = ''; return; }
    if (H.classList.contains('bf-m') && mKopf) { H.classList.add('bf-mkopf'); mKopf.querySelector('h1').textContent = 'Sammlungen'; }
    Array.prototype.forEach.call(document.querySelectorAll('#boxsetsPage'), function (x) { if (!x.classList.contains('hide') && x.offsetParent) { s = x; } });
    if (!s || (sm && smAdr === h && sm.parentNode === s)) { return; }
    var a = smAlt[h]; Array.prototype.forEach.call(document.querySelectorAll('#bf-sm'), function (x) { x.parentNode.removeChild(x); });
    if (!a || Date.now() - a.t > 6e5) { a = smAlt[h] = { el: id ? smSeite(pid, id) : smUebersicht(pid), t: Date.now() }; }
    sm = a.el; smAdr = h; s.appendChild(sm); smStelle(h, Date.now() - smKlick < 2500 ? 0 : smPos[h] || 0); smKlick = 0;
  }
  window.addEventListener('scroll', function () { if (sm && smAdr === adr() && sm.offsetParent && !H.classList.contains('transparentDocument') && (window.pageYOffset > 0 || !fe)) { smPos[smAdr] = window.pageYOffset; } }, { passive: true });
  window.addEventListener('pagehide', function () { try { sessionStorage.setItem('bf-sm', JSON.stringify(smPos)); } catch (e) {} });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href*="#/boxsets?"]')) { smKlick = Date.now(); } }, true);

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

  /* ═══ Meine Liste (#/home?tab=1): eigene Seite statt Jellyfins Favoriten (Filter wie in der App) ═══ */
  var ml = null, mlZeit = 0, mlNeu = 0, mlPos = 0, mlF = {}, mlS = 'neu';
  try { mlS = localStorage.getItem('bf-ml-sort') || 'neu'; } catch (e) {}
  function mlBau() {
    var w = el('<div id="bf-ml"><div class="kopfz"><h1>Meine Liste</h1><span class="sw"><select aria-label="Sortieren"><option value="neu">Neu auf Blokiflix</option><option value="az">A–Z</option><option value="jahr">Erscheinungsjahr</option></select>' + icon('expand_more') + '</span></div><div class="bf-chips"></div><div class="inhalt"></div></div>');
    var z = w.querySelector('.inhalt'), c = w.querySelector('.bf-chips'), s = w.querySelector('select'), alle = [];
    var ARTEN = [['Filme', function (i) { return i.Type === 'Movie'; }, 'a'], ['Serien', function (i) { return i.Type !== 'Movie'; }, 'a'], ['Nicht angefangen', function (i) { return !mlAn(i); }, 'b'], ['Angefangen', mlAn, 'b']];
    function mlAn(i) { var u = i.UserData || {}; return !!(u.Played || u.PlaybackPositionTicks || (i.Type !== 'Movie' && u.PlayedPercentage)); }
    function gitter3(l) { var g = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); l.forEach(function (i) { g.appendChild(kachel(i)); }); return g; }
    function zeig() {
      var l = alle.filter(function (i) { return ARTEN.every(function (a) { return mlF[a[2]] !== a[0] || a[1](i); }); }), t, f;
      l.sort(function (a, b) { return mlS === 'az' ? String(a.SeriesName || a.Name).localeCompare(String(b.SeriesName || b.Name), 'de') : mlS === 'jahr' ? (b.ProductionYear || 0) - (a.ProductionYear || 0) : String(b.DateCreated || '').localeCompare(String(a.DateCreated || '')); });
      t = l.filter(function (i) { return i.Type === 'Movie' || i.Type === 'Series'; }); f = l.filter(function (i) { return i.Type === 'Season' || i.Type === 'Episode'; });
      z.innerHTML = ''; if (t.length) { z.appendChild(gitter3(t)); } if (f.length) { z.appendChild(abschnitt('Staffeln und Folgen', gitter3(f))); }
      if (!alle.length) { z.appendChild(el('<div class="nix"><b>Deine Liste ist noch leer</b><p>Tippe bei einem Film oder einer Serie auf ' + icon('add') + ', dann findest du den Titel hier wieder.</p><a href="#/home">Titel entdecken</a></div>')); }
      else if (!l.length) { z.appendChild(el('<div class="nix"><p>Kein Titel in deiner Liste passt zu dieser Auswahl.</p></div>')); }
    }
    function knoepfe() {
      c.innerHTML = ''; ARTEN.forEach(function (a) {
        var n = alle.filter(a[1]).length, b, an = mlF[a[2]] === a[0]; if (!an && (!n || n === alle.length)) { return; }
        b = el('<button' + (an ? ' class="an" aria-pressed="true"' : ' aria-pressed="false"') + '>' + a[0] + (an ? icon('close') : '') + '</button>'); b.onclick = function () { mlF[a[2]] = an ? '' : a[0]; knoepfe(); zeig(); }; c.appendChild(b);
      });
    }
    s.value = mlS; s.onchange = function () { mlS = s.value; try { localStorage.setItem('bf-ml-sort', mlS); } catch (e) {} zeig(); };
    hole({ IncludeItemTypes: 'Movie,Series,Season,Episode', Filters: 'IsFavorite', Limit: 500 }).then(function (l) { alle = l; w.classList.toggle('leer', !l.length); knoepfe(); zeig(); },
      function () { z.innerHTML = ''; z.appendChild(el('<div class="nix"><p>Deine Liste konnte nicht geladen werden.</p></div>')); mlZeit = 0; });
    return w;
  }
  function meineListe() {
    var da = !!(api() && /^#\/home(\.html)?\?(.*&)?tab=1(&|$)/.test(adr())), s = null, kam; kam = da && !H.classList.contains('bf-ml'); H.classList.toggle('bf-ml', da); if (!da) { return; }
    if (H.classList.contains('bf-m') && mKopf) { H.classList.add('bf-mkopf'); mKopf.querySelector('h1').textContent = 'Meine Liste'; }
    Array.prototype.forEach.call(document.querySelectorAll('#indexPage'), function (x) { if (!x.classList.contains('hide') && x.offsetParent) { s = x; } }); if (!s) { H.classList.remove('bf-ml'); return; }
    if (ml && ml.parentNode === s && !kam && (mlNeu < mlZeit || fe)) { return; }
    if (ml && ml.parentNode === s && mlNeu < mlZeit && Date.now() - mlZeit < 6e4) { smStelle(adr(), mlPos); return; }
    if (mlNeu >= mlZeit && Date.now() - mlNeu < 600) { if (kam) { H.classList.remove('bf-ml'); } return; } /* der Server soll die Änderung erst gespeichert haben */
    var y = kam ? 0 : window.pageYOffset || 0; Array.prototype.forEach.call(document.querySelectorAll('#bf-ml'), function (x) { x.parentNode.removeChild(x); });
    mlZeit = Date.now(); ml = mlBau(); s.appendChild(ml); if (y) { smStelle(adr(), y); }
  }
  window.addEventListener('scroll', function () { if (ml && ml.offsetParent && !fe && !H.classList.contains('transparentDocument')) { mlPos = window.pageYOffset || 0; } }, { passive: true });
  /* Kacheln auf der Seite: abgewählter Titel bleibt stehen (nochmal tippen = zurück); Vorschaukarte und Titelfenster laden die Liste neu */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.liste, .k-liste2'); if (b && !b.closest('#bf-ml')) { mlNeu = Date.now(); } }, true);

  /* ═══ Ladekreis: rot ab dem ersten Bild ═══
     Jellyfin lädt laden.css erst nach dem Start; bis dahin wäre der Kreis blau. Darum steht das Nötigste auch hier (Aussehen wie in laden.css). */
  (function () {
    var s = document.createElement('style'); s.id = 'la-frueh';
    s.textContent = '@keyframes la-dreh{to{transform:rotate(360deg)}}.mdl-spinner{box-sizing:border-box;border:3px solid #e50914;border-top-color:transparent;border-radius:50%;pointer-events:none}.mdl-spinner .mdl-spinner__layer{display:none}.mdl-spinner.mdlSpinnerActive{animation:la-dreh .9s linear infinite}' +
      '.docspinner{width:60px;height:60px;margin:-30px 0 0 -30px;border-width:4px}.layout-mobile .docspinner{width:48px;height:48px;margin:-24px 0 0 -24px}.layout-tv .docspinner{width:84px;height:84px;margin:-42px 0 0 -42px;border-width:6px}';
    (document.head || document.documentElement).appendChild(s);
  })();
  /* ═══ Lautstärke im Player: Jellyfins Kasten oben rechts ist weg (laden.css); wer per Taste oder Mausrad ändert, sieht dafür kurz die Leiste mit dem Regler ═══ */
  var laZuletzt = 0;
  function laZeig() {
    if (tv() || H.classList.contains('layout-mobile') || H.classList.contains('bf-gesperrt') || !/^#\/video/.test(location.hash) || document.getElementById('bf-pf') || document.querySelector('.dialogContainer .dialog.opened')) { return; }
    var j = Date.now(); if (j - laZuletzt < 80) { return; } laZuletzt = j;
    window.dispatchEvent(new CustomEvent('command', { detail: { command: 'info' } })); /* Jellyfins eigener Weg, die Leiste einzublenden */
  }
  window.addEventListener('keydown', function (e) { if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && /^(ArrowUp|ArrowDown|Up|Down|m|M)$/.test(e.key)) { setTimeout(laZeig, 0); } }, true);
  window.addEventListener('wheel', function (e) {
    if (!/^#\/video/.test(location.hash)) { return; }
    if (e.target && e.target.closest && e.target.closest('#bf-pf')) { e.stopPropagation(); return; } /* Blättern in Folgen/Audio darf die Lautstärke nicht verstellen */
    if (e.deltaY) { setTimeout(laZeig, 0); }
  }, { capture: true, passive: true });
  /* ═══ Ladekreis beim Puffern ═══
     Jellyfin zeigt seinen Kreis nur beim Starten; bleibt das Bild mitten im Film stehen, kommt nichts. Hier wird derselbe Kreis (.docspinner) mitbenutzt, so gibt es nie zwei. */
  var laWart = 0, laWacht = 0;
  function laFertig(v) { return !document.body.contains(v) || v.readyState >= 3 || !!v.error || v.ended; }
  function laAus() { var r = document.querySelector('body > .docspinner'); clearInterval(laWacht); laWacht = 0; if (r) { r.classList.remove('mdlSpinnerActive'); } }
  function laAn(v) {
    var r = document.querySelector('body > .docspinner'); laWart = 0; if (!r || laWacht || laFertig(v) || (v.paused && !v.seeking)) { return; }
    r.classList.add('mdlSpinnerActive'); laWacht = setInterval(function () { if (laFertig(v)) { laAus(); } }, 250);
  }
  ['waiting', 'seeking', 'playing', 'canplay', 'timeupdate'].forEach(function (n) {
    window.addEventListener(n, function (e) {
      var v = e.target; if (!v || v.tagName !== 'VIDEO' || !v.classList.contains('htmlvideoplayer')) { return; }
      if (n === 'waiting' || n === 'seeking') { if (!laWart && !laWacht) { laWart = setTimeout(function () { laAn(v); }, 350); } return; }
      if (laFertig(v)) { clearTimeout(laWart); laWart = 0; if (laWacht) { laAus(); } }
    }, true);
  });

  /* ═══ Zahnrad-Menue im Player: eigenes Menue ueber dem Zahnrad, bedient Jellyfins Aktionsmenue unsichtbar ═══
     za.blatt = gerade offenes (unsichtbares) Jellyfin-Menue, za.pfad = wo es steht ('' = Hauptmenue), za.sicht = was wir zeigen */
  var za = null, zaOffen = 0, zaPutzt = false, zaNochmal = false;
  var ZA_REIHE = ['playbackrate', 'quality', 'aspectratio', 'repeatmode', 'suboffset', 'stats'], ZA_DIREKT = { suboffset: 1, stats: 1 };
  var ZA_KLEIN = { cover: 'Füllt den Bildschirm, Ränder werden abgeschnitten', fill: 'Füllt den Bildschirm, Bild wird verzerrt' };
  function zaText(t) { return String(t || '').replace(/^Auto (\d.*)$/, 'Auto ($1)').replace(' - Direct', ' (Original)').replace(/\.0x/, 'x').replace(/(\d)\.(\d)/g, '$1,$2').replace('Mbps', 'Mbit/s').replace('kbps', 'kbit/s').replace(/^Keine$/, 'Aus'); }
  function zaRad() { return osd && osd.querySelector('.pille.zahn'); }
  function zaBlatt(ohne) { var l = document.querySelectorAll('.actionSheet.opened'), n; for (n = l.length - 1; n >= 0; n--) { if (l[n] !== ohne && l[n].querySelector('.actionSheetMenuItem')) { return l[n]; } } return null; }
  function zaZeile(s, id) { var r = null; Array.prototype.forEach.call(s.querySelectorAll('.actionSheetMenuItem'), function (b) { if (b.getAttribute('data-id') === String(id)) { r = b; } }); return r; }
  function zaLesen(s) {
    return Array.prototype.map.call(s.querySelectorAll('.actionSheetMenuItem'), function (b) {
      var h = b.querySelector('.actionsheetMenuItemIcon.check'), n = b.querySelector('.actionSheetItemText'), a = b.querySelector('.actionSheetItemAsideText');
      return { id: b.getAttribute('data-id'), name: zaText(n && n.textContent.trim()), wert: zaText(a && a.textContent.trim()), an: !!h && h.style.visibility !== 'hidden' };
    });
  }
  function zaKlick(s, b) { s.bfGeplant = true; b.click(); }
  function zaSchliesse(s) { /* Jellyfin schliesst seine Menues auch per Rechtsklick daneben: ein einziges Ereignis, kein Nebeneffekt */
    if (s.bfGeplant || !s.parentNode) { return; } s.bfGeplant = true; s.parentNode.dispatchEvent(new MouseEvent('contextmenu', { bubbles: false, cancelable: true }));
  }
  function zaRuhe(dann) { var n = 0; (function w() { if (zaOffen > 0 && n++ < 60) { setTimeout(w, 15); } else { zaOffen = 0; dann(); } })(); }
  function zaWarten(ohne, gut) {
    var z = za, n = 0;
    (function such() {
      if (za !== z) { return; } var s = zaBlatt(ohne);
      if (!s) { if (n++ < 200) { setTimeout(such, 15); } else { zaZu(); } return; }
      z.blatt = s; zaOffen++;
      s.addEventListener('close', function zuEnde() { s.removeEventListener('close', zuEnde); zaOffen--; if (z.blatt === s) { z.blatt = null; z.pfad = null; if (!s.bfGeplant && za === z) { zaZu(); } } });
      gut(s);
    })();
  }
  function zaHin(pfad, gut) { /* Jellyfins Menue an die gewuenschte Stelle bringen */
    var z = za;
    function haupt(dann) {
      if (z.blatt && z.pfad === '') { dann(z.blatt); return; }
      if (z.blatt) { zaSchliesse(z.blatt); }
      zaRuhe(function () { var k = osd && osd.parentNode && osd.parentNode.querySelector('.btnVideoOsdSettings'); if (za !== z) { return; } if (!k) { zaZu(); return; } k.click(); zaWarten(null, function (s) { z.pfad = ''; dann(s); }); });
    }
    if (z.blatt && z.pfad === pfad) { gut(z.blatt); return; }
    haupt(function (s) {
      if (!pfad) { gut(s); return; } var b = zaZeile(s, pfad); if (!b) { zaZu(); return; }
      zaKlick(s, b); zaWarten(s, function (u) { z.pfad = pfad; gut(u); });
    });
  }
  function zaAuf() {
    if (tv()) { zaTv(); return false; }
    if (za) { zaZu(); return true; }
    if (zaPutzt) { zaNochmal = true; return true; }
    if (!osd || !osd.parentNode || !osd.parentNode.querySelector('.btnVideoOsdSettings')) { return false; }
    var z = za = { id: osdId, blatt: null, pfad: null, sicht: '', haupt: [], e: null, arbeitet: true }; H.classList.add('bf-za-an');
    zaHin('', function (s) {
      z.haupt = zaLesen(s).sort(function (a, b) { return ZA_REIHE.indexOf(a.id) - ZA_REIHE.indexOf(b.id); }); z.arbeitet = false;
      /* das leere .dialog.opened haelt Jellyfins Leiste sichtbar, solange unser Menue offen ist */
      z.e = el('<div id="bf-za"><div class="dialogContainer"><div class="dialog opened"></div></div><div class="bk" role="menu"></div></div>'); document.body.appendChild(z.e);
      z.e.addEventListener('click', function (e) { if (e.target === z.e) { zaZu(); } }); z.e.addEventListener('wheel', function (e) { e.stopPropagation(); });
      z.e.addEventListener('contextmenu', function (e) { e.preventDefault(); if (e.target === z.e) { zaZu(); } });
      z.ort = function () { zaOrt(z); }; window.addEventListener('resize', z.ort); window.addEventListener('keydown', zaTaste, true);
      /* Folge gewechselt, Player verlassen oder Jellyfin zeigt eine Meldung (z. B. Wiedergabefehler) → Platz machen */
      z.uhr = setInterval(function () { if (z.id !== osdId || !osd || !osd.isConnected || !H.classList.contains('bf-osd') || document.querySelector('body > .dialogContainer > .dialog.opened:not(.actionSheet)')) { zaZu(); } }, 400);
      zaMal(z);
    });
    return true;
  }
  function zaZu() {
    var z = za, n = 0, frei = 0; if (!z) { return; } za = null; zaPutzt = true; clearInterval(z.uhr); window.removeEventListener('resize', z.ort); window.removeEventListener('keydown', zaTaste, true);
    if (z.e) { z.e.classList.add('geht'); setTimeout(function () { if (z.e.parentNode) { z.e.parentNode.removeChild(z.e); } }, 130); }
    (function putz() { /* auch ein Menue wegraeumen, das gerade erst aufgeht */
      var s = zaBlatt(null); if (s) { zaSchliesse(s); frei = 0; } else { frei++; }
      if ((frei < (z.arbeitet ? 20 : 3) || zaOffen > 0) && n++ < 50) { setTimeout(putz, 30); return; }
      zaOffen = 0; zaPutzt = false; H.classList.remove('bf-za-an');
      if (zaNochmal) { zaNochmal = false; zaAuf(); return; }
      setTimeout(zaWach, 200); /* Leiste blendet danach wieder von selbst aus */
    })();
  }
  function zaWach() { if (!za && window.PointerEvent) { [5, 60].forEach(function (p) { document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', screenX: p, screenY: p, clientX: p, clientY: p })); }); } }
  function zaOrt(z) {
    var k = z.e.querySelector('.bk'), g = zaRad(), r = g && g.getBoundingClientRect(), B = window.innerWidth, breit = Math.min(z.sicht === 'playbackrate' ? 560 : 420, B - 32), re;
    var unten = H.classList.contains('layout-mobile') || !r || !r.width || r.top < 300 || B < 600; z.e.classList.toggle('unten', unten);
    if (unten) { k.style.cssText = ''; return; }
    re = Math.max(16, Math.min(B - r.right, B - 16 - breit));
    k.style.width = breit + 'px'; k.style.right = re + 'px'; k.style.bottom = Math.round(window.innerHeight - r.top + 14) + 'px'; k.style.maxHeight = Math.round(r.top - 14 - 24) + 'px';
  }
  function zaMal(z) {
    var k = z.e.querySelector('.bk'), p = z.sicht, m = z.haupt.filter(function (x) { return x.id === p; })[0], h, st = document.querySelector('.playerStats');
    if (!p) {
      h = '<div class="kopf nurunten"><b>Einstellungen</b><button type="button" class="x" title="Schließen">' + icon('close') + '</button></div><div class="li">' + z.haupt.map(function (x) {
        var w = x.id === 'stats' && st && !st.classList.contains('hide') ? 'An' : x.wert;
        return '<button type="button" role="menuitem" class="ze" data-z="' + esc(x.id) + '"><span>' + esc(x.name) + '</span>' + (w ? '<em>' + esc(w) + '</em>' : '') + (ZA_DIREKT[x.id] ? '' : icon('chevron_right')) + '</button>';
      }).join('') + '<button type="button" role="menuitem" class="ze" data-z="bfschlaf"><span>Schlaf-Timer</span><em>' + esc(slText()) + '</em>' + icon('chevron_right') + '</button></div>';
    } else {
      h = '<div class="kopf"><button type="button" class="z" title="Zurück">' + icon('arrow_back') + '</button><b>' + esc(m ? m.name : '') + '</b><button type="button" class="x nurunten" title="Schließen">' + icon('close') + '</button></div>';
      if (p === 'playbackrate') {
        var r = function (x) { return '<button type="button" role="menuitemradio" data-w="' + esc(x.id) + '"' + (x.an ? ' class="an"' : '') + '><i></i><span>' + esc(x.name) + (+x.id === 1 ? ' (Normal)' : '') + '</span></button>'; };
        h += '<div class="tempo"><div class="leiste">' + z.liste.filter(function (x) { return +x.id <= 1.5; }).map(r).join('') + '</div><div class="mehr"><b>Schneller</b>' + z.liste.filter(function (x) { return +x.id > 1.5; }).map(r).join('') + '</div></div>';
      } else {
        h += '<div class="li">' + z.liste.map(function (x) { return '<button type="button" role="menuitemradio" class="wa' + (x.an ? ' an' : '') + '" data-w="' + esc(x.id) + '">' + icon('check') + '<span>' + esc(x.name) + (p === 'aspectratio' && ZA_KLEIN[x.id] ? '<small>' + ZA_KLEIN[x.id] + '</small>' : '') + '</span>' + (x.wert ? '<em>' + esc(x.wert) + '</em>' : '') + '</button>'; }).join('') + '</div>';
      }
    }
    k.innerHTML = h; k.setAttribute('data-sicht', p || 'haupt'); zaOrt(z);
    Array.prototype.forEach.call(k.querySelectorAll('button'), function (b) {
      b.onclick = function () { if (za !== z) { return; } if (b.classList.contains('x')) { zaZu(); } else if (b.classList.contains('z')) { zaZurueck(z); } else if (b.hasAttribute('data-z')) { zaTiefer(z, b.getAttribute('data-z')); } else { zaWahl(z, b.getAttribute('data-w')); } };
    });
    var an = k.querySelector('.li .an'), li = k.querySelector('.li'); if (an && li.scrollHeight > li.clientHeight) { li.scrollTop = an.offsetTop - li.offsetTop - li.clientHeight / 2; }
    if (z.tasten) { zaFokus(z, k.querySelector('.an') || k.querySelector('.ze')); }
  }
  function zaTiefer(z, id) {
    if (z.arbeitet) { return; } if (id === 'bfschlaf') { zaZu(); slMenuAuf(); return; } z.arbeitet = true;
    if (ZA_DIREKT[id]) { zaHin('', function (s) { var b = zaZeile(s, id); if (b) { zaKlick(s, b); } z.arbeitet = false; zaZu(); }); return; }
    zaHin(id, function (s) { z.arbeitet = false; z.sicht = id; z.von = id; z.liste = zaLesen(s); zaMal(z); });
  }
  function zaZurueck(z) { /* sofort das bekannte Hauptmenue zeigen, die Werte im Hintergrund auffrischen */
    if (z.arbeitet || !z.sicht) { return; } z.sicht = ''; z.arbeitet = true; zaMal(z); if (z.tasten) { zaFokus(z, z.e.querySelector('[data-z="' + z.von + '"]')); }
    zaHin('', function (s) {
      z.arbeitet = false; var neu = zaLesen(s); z.haupt.forEach(function (x) { var y = neu.filter(function (q) { return q.id === x.id; })[0], e = z.e.querySelector('[data-z="' + x.id + '"] em'); if (y) { x.wert = y.wert; if (e && e.textContent !== y.wert && x.id !== 'stats') { e.textContent = y.wert; } } });
    });
  }
  function zaWahl(z, id) {
    if (z.arbeitet) { return; } z.arbeitet = true; var h = z.haupt.filter(function (x) { return x.id === z.sicht; })[0];
    z.liste.forEach(function (x) { x.an = x.id === String(id); if (x.an && h) { h.wert = x.name; } });
    Array.prototype.forEach.call(z.e.querySelectorAll('[data-w]'), function (b) { b.classList.toggle('an', b.getAttribute('data-w') === String(id)); });
    zaHin(z.sicht, function (s) {
      var b = zaZeile(s, id); if (b) { zaKlick(s, b); }
      zaRuhe(function () { z.arbeitet = false; if (za !== z) { return; } if (z.e.classList.contains('unten')) { setTimeout(function () { if (za === z) { zaZu(); } }, 260); } else if (z.tasten) { zaFokus(z, z.e.querySelector('.an')); } });
    });
  }
  function zaFokus(z, b) { /* Jellyfins Menue nimmt beim Aufgehen den Fokus weg → nachfassen */
    if (!b || za !== z) { return; } b.focus();
    [40, 140].forEach(function (t) { setTimeout(function () { var a = document.activeElement; if (za === z && z.e.contains(b) && (!a || a === document.body)) { b.focus(); } }, t); });
  }
  function zaTaste(e) {
    var z = za, k = e.key, a = document.activeElement, l, n, tempo; if (!z || !z.e || e.ctrlKey || e.altKey || e.metaKey) { return; }
    if (['Escape', 'Esc', 'Tab', 'Enter', ' ', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) < 0) { return; }
    e.stopImmediatePropagation(); z.tasten = true; if (!z.e.contains(a)) { a = null; }
    if ((k === 'Enter' || k === ' ') && a) { return; } /* Browser loest den Knopf selbst aus */
    e.preventDefault(); if (k === 'Escape' || k === 'Esc') { zaZu(); return; } if (k === 'Backspace') { zaZurueck(z); return; } if (k === 'Enter' || k === ' ') { return; }
    tempo = z.sicht === 'playbackrate'; if (k === 'ArrowLeft' && z.sicht && !tempo) { zaZurueck(z); return; } if (k === 'ArrowRight' && !tempo) { if (a && a.querySelector('.chevron_right')) { a.click(); } return; }
    l = Array.prototype.filter.call(z.e.querySelectorAll('button'), function (b) { return b.offsetParent; }); n = l.indexOf(a);
    if (n < 0) { zaFokus(z, z.e.querySelector('.an') || z.e.querySelector('.ze') || l[0]); return; }
    n += k === 'ArrowUp' || k === 'ArrowLeft' || (k === 'Tab' && e.shiftKey) ? -1 : 1; zaFokus(z, l[(n + l.length) % l.length]);
  }
  function zaTv() { /* Fernseher: Jellyfins Menue samt Fernbedienungs-Steuerung bleibt, nur Platz und Aussehen aendern sich */
    var g = zaRad(), r = g && g.getBoundingClientRect(), s = document.getElementById('bf-za-tv'), leer = 0; if (!r || !r.width) { return; }
    if (!s) { s = document.createElement('style'); s.id = 'bf-za-tv'; document.head.appendChild(s); }
    s.textContent = 'html.bf-za-tv .actionSheet { right: ' + Math.max(24, Math.round(Math.min(window.innerWidth - r.right, window.innerWidth - 640))) + 'px !important; bottom: ' + Math.round(window.innerHeight - r.top + 16) + 'px !important; max-height: ' + Math.round(r.top - 60) + 'px !important; }';
    if (H.classList.contains('bf-za-tv')) { return; } H.classList.add('bf-za-tv');
    (function wach() { leer = document.querySelector('.actionSheet') ? 0 : leer + 1; if (leer > 10) { H.classList.remove('bf-za-tv'); } else { setTimeout(wach, 150); } })();
  }

/* bilder.js: Bildgroessen nach Anzeige und Pixeldichte (wenige feste Stufen), Banner-Plugin verkleinern, Platzhalter, Vorladen */
var BF_STUFEN = [180, 240, 300, 360, 480, 640, 760, 900, 1280, 1920];
function bfDpr(max) { return Math.min(window.devicePixelRatio || 1, max); }
function bfHandy() { return H.classList.contains('layout-mobile'); }
function bfRauf(px) { var n; for (n = 0; n < BF_STUFEN.length; n++) { if (BF_STUFEN[n] >= px - 4) { return BF_STUFEN[n]; } } return 1920; }
/* Banner ueber die ganze Breite */
function bfGross() { return bfHandy() || window.innerWidth * bfDpr(2) <= 1340 ? 1280 : 1920; }
/* w = gewuenschte Breite bei Pixeldichte 1; kleine Werte (Farbverlauf) bleiben */
function bfStufe(w) {
  if (w <= 200) { return w; }
  if (w >= 1280) { return Math.min(w, bfGross()); }
  return bfDpr(1.5) <= 1 ? w : bfRauf(Math.min(1280, w * bfDpr(1.5)));
}
/* ohne getScaledImageUrl: das rechnet maxWidth noch mal mit der Pixeldichte hoch (Handy: 480 -> 1440) */
function bfUrl(id, typ, tag, px) { return api().getUrl('Items/' + id + '/Images/' + typ, { tag: tag, maxWidth: px, quality: 80 }); }
/* Plakatbreite wie --pw im CSS */
function bfPw() {
  var w = window.innerWidth, pw = w >= 1700 ? w * 0.932 / 7.4 - 14 : w >= 900 ? w * 0.932 / 6.4 - 12 : w >= 600 ? w * 0.19 : w * 0.29, px = pw * bfDpr(2.5), s = [180, 240, 360, 480], n;
  for (n = 0; n < s.length; n++) { if (s[n] >= px - 8) { return s[n]; } }
  return 480;
}

/* Platzhalterfarbe: Mittelwert steckt in Zeichen 3-6 des BlurHash */
function bfFarbe(i, tag) {
  try {
    var z = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~', h = i.ImageBlurHashes.Primary[tag], v = 0, n;
    for (n = 2; n < 6; n++) { v = v * 83 + z.indexOf(h.charAt(n)); }
    return 'rgb(' + (v >> 16 & 255) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ')';
  } catch (e) { return ''; }
}
/* Plakat weich einblenden; bei Fehler ebenfalls sichtbar machen */
function bfWeich(k, i, tag) {
  var img = k.querySelector('img.p'), f = bfFarbe(i, tag); if (!img) { return; }
  if (f) { img.parentNode.style.backgroundColor = f; }
  function da() { img.classList.remove('bf-wt'); }
  img.classList.add('bf-wt'); img.addEventListener('load', da); img.addEventListener('error', da);
}
/* grosses Bild ueber kleinem: das kleine ist sofort da */
function bfZwei(gross, klein) { return gross && klein && gross !== klein ? "background-image:url('" + esc(gross.replace(/'/g, '%27')) + "'),url('" + esc(klein.replace(/'/g, '%27')) + "')" : css(gross); }

/* Titelbild schon beim Ueberfahren/Antippen holen */
var bfVorT = 0, bfVorWar = {};
function bfVor(e) {
  var t = e.target && e.target.closest && e.target.closest('.bf-k, .bf-sk, .bf-rk'), i = t && t.bfItem;
  clearTimeout(bfVorT); if (!i || tv() || !api() || bfVorWar[i.Id]) { return; }
  bfVorT = setTimeout(function () { try { var u = quer(i, 1600); if (u) { bfVorWar[i.Id] = 1; new Image().src = u; } } catch (x) {} }, e.type === 'touchstart' ? 90 : 200);
}
document.addEventListener('mouseover', bfVor, { passive: true });
document.addEventListener('touchstart', bfVor, { passive: true });
document.addEventListener('touchmove', function () { clearTimeout(bfVorT); }, { passive: true });

/* ── Banner-Plugin (Media Bar): laedt sonst Originale; am Handy ist es ausgeblendet ── */
var BF_LEER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function bfMbAdr(u, typ) {
  if (tv() || !u || u.indexOf('maxWidth=') >= 0) { return u; }
  var w = typ === 'Backdrop' ? bfGross() : typ === 'Logo' ? (bfDpr(2) > 1.25 ? 900 : 500) : 480;
  u += (u.indexOf('?') < 0 ? '?' : '&') + 'maxWidth=' + w;
  return bfHandy() ? BF_LEER + '#bf=' + encodeURIComponent(u) : u;
}
function bfMbHaken(mb) {
  try {
    var sc = mb.SlideCreator, alt = sc.buildImageUrl, neu = sc.createSlideElement, cfg = mb.CONFIG;
    if (sc.bfHaken) { return; } sc.bfHaken = true;
    sc.buildImageUrl = function (item, typ) { var u = alt.apply(this, arguments); try { return bfMbAdr(u, typ); } catch (e) { return u; } };
    /* am Handy auch keine Trailer im unsichtbaren Banner */
    sc.createSlideElement = function () {
      var t = cfg.enableTrailers, aus = !tv() && bfHandy();
      if (aus) { cfg.enableTrailers = false; }
      try { return neu.apply(this, arguments); } finally { if (aus) { cfg.enableTrailers = t; } }
    };
  } catch (e) {}
}
if (window.slideshowPure) { bfMbHaken(window.slideshowPure); } else {
  try {
    var bfMbWert;
    Object.defineProperty(window, 'slideshowPure', { configurable: true, enumerable: true, get: function () { return bfMbWert; }, set: function (v) { bfMbWert = v; bfMbHaken(v); } });
  } catch (e) {}
}
/* Banner doch sichtbar (Fenster gedreht/vergroessert): echte Adressen einsetzen */
function bfBilder() {
  if (bfHandy() && !tv()) { return; }
  var l = document.querySelectorAll('#slides-container img[src^="data:image/gif"]'), n, s, p;
  for (n = 0; n < l.length; n++) { s = l[n].getAttribute('src'); p = s.indexOf('#bf='); if (p > 0) { l[n].src = decodeURIComponent(s.slice(p + 4)); } }
}
/* Verkleinern fehlgeschlagen: Original laden */
document.addEventListener('error', function (e) {
  var i = e.target; if (!i || i.tagName !== 'IMG' || !i.closest || !i.closest('#slides-container') || i.bfOrig || !/[?&]maxWidth=\d+/.test(i.src)) { return; }
  i.bfOrig = true; i.src = i.src.replace(/&maxWidth=\d+/, '').replace(/\?maxWidth=\d+&?/, '?');
  setTimeout(function () { i.classList.remove('image-failed'); }, 0);
}, true);

  /* ═══ Eigenes Banner auf der Startseite (ersetzt das Plugin „Media Bar“): 8 Titel, blaettert von selbst um.
     PC: grosse Karte als erstes Kind der Startseite (scrollt mit). Handy: dieselbe Liste in der Plakatkarte aus mobil.js.
     Der Balken im aktiven Punkt IST die Uhr (CSS-Animation, weiter bei animationend) – angehalten steht er einfach still. ═══ */
  var BN_ZAHL = 8, BN_NEU_TAGE = 42, bnP = null, bnZeit = 0, bnWer = '', bnWeg = false, bnPc = null, bnHy = null, bnLeer = false;
  var BN_MAUS = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);

  /* ── Plugin stilllegen: keine Abfragen, keine Bilder, keine Uhr (Weg wie ttBannerAus() in tv-seiten.js) ── */
  function bnPluginAus() {
    var mb = window.slideshowPure; if (!mb || tv()) { return; }
    try {
      var m = mb.SlideshowManager, u = mb.ApiUtils, c = document.getElementById('slides-container'), leer = function () { return Promise.resolve([]); };
      if (!m.bfBn) {
        m.bfBn = true; m.loadSlideshowData = leer; mb.CONFIG.enableTrailers = false;
        /* laeuft das Laden schon: seine zwei Quellen liefern nichts mehr */
        if (u) { u.fetchListEntries = function () { return Promise.resolve({ ids: [], filters: [] }); }; u.fetchItemsFromServer = leer; u.fetchListedItems = leer; }
      }
      if (c && c.querySelector('.slide')) { mb.reset(); } /* war schon fertig: abraeumen, Uhr anhalten */
      mb.STATE.slideshow.hasInitialized = true; /* slidesInit() kehrt damit sofort um */
    } catch (e) {}
  }

  /* ── Auswahl: neu hinzugefuegt (gute Wertung) zuerst, dann Top 10; je Tag feste Reihenfolge; Rechte des Kontos gelten in jeder Abfrage ── */
  function bnZahl(t) { var h = 2166136261, i; for (i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24); } return h >>> 0; }
  function bnGut(i) {
    var u = i.UserData || {};
    return (i.Type === 'Movie' || i.Type === 'Series') && i.BackdropImageTags && i.BackdropImageTags.length && i.ImageTags && i.ImageTags.Logo &&
      !u.Played && !u.PlaybackPositionTicks && !(i.Type === 'Series' && u.PlayedPercentage > 0);
  }
  function bnWahl(neue, tops, rest, tag) {
    var aus = [], da = {}, nr = {}, grenze = Date.now() - BN_NEU_TAGE * 864e5;
    function misch(l) { return l.map(function (i) { return [bnZahl(tag + i.Id), i]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); }
    function nimm(i, art, bis) {
      var k = (i.Name || '').toLowerCase() + '|' + (i.ProductionYear || ''); if (aus.length >= bis || !bnGut(i) || da[i.Id] || da[k]) { return; }
      da[i.Id] = da[k] = 1; aus.push({ i: i, art: nr[i.Id] ? 'top' : art, nr: nr[i.Id] || 0 });
    }
    ['Movie', 'Series'].forEach(function (t) { ((top10 || {})[t] || []).forEach(function (id, n) { nr[id] = n + 1; }); });
    var frisch = misch(neue.filter(function (i) { return new Date(i.DateCreated).getTime() > grenze && (i.CommunityRating || 0) >= 6; }));
    var beliebt = tops.slice().sort(function (a, b) { return (nr[a.Id] || 99) - (nr[b.Id] || 99) || (a.Type === 'Movie' ? -1 : 1); });
    frisch.forEach(function (i) { nimm(i, 'neu', BN_ZAHL / 2); });
    beliebt.forEach(function (i) { nimm(i, 'top', BN_ZAHL); });
    frisch.forEach(function (i) { nimm(i, 'neu', BN_ZAHL); });
    misch(rest.filter(function (i) { return (i.CommunityRating || 0) >= 6.5; })).concat(rest).forEach(function (i) { nimm(i, '', BN_ZAHL); });
    return aus;
  }
  function bnLaden() {
    var A = api(), d = new Date(), tag, wer; if (!A) { return Promise.resolve([]); }
    tag = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); wer = A.getCurrentUserId() + tag;
    /* neu laden nur nach 30 Minuten UND wenn man zwischendurch woanders war - nie unter den Augen */
    if (bnP && bnWer === wer && !(bnWeg && Date.now() - bnZeit > 18e5)) { bnWeg = false; return bnP; }
    bnWer = wer; bnZeit = Date.now(); bnWeg = false;
    var F = FELDER + ',Overview';
    function q(o) { o.Fields = F; o.ImageTypeLimit = 1; return hole(o).then(null, function () { return null; }); }
    bnP = top10Lauf.then(function () {
      var ids = ((top10 || {}).Movie || []).concat((top10 || {}).Series || []);
      return Promise.all([
        q({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 40, Filters: 'IsUnplayed', ImageTypes: 'Backdrop,Logo' }),
        ids.length ? q({ Ids: ids.join(',') }) : Promise.resolve([])
      ]);
    }).then(function (r) {
      if (!r[0] && !r[1]) { throw 0; }
      var l = bnWahl(r[0] || [], r[1] || [], [], tag); if (l.length >= BN_ZAHL) { return l; }
      return q({ IncludeItemTypes: 'Movie,Series', SortBy: 'CommunityRating', SortOrder: 'Descending', Limit: 60, Filters: 'IsUnplayed', ImageTypes: 'Backdrop,Logo' }).then(function (rest) { return bnWahl(r[0] || [], r[1] || [], rest || [], tag); });
    });
    bnP.then(null, function () { bnP = null; bnZeit = 0; });
    return bnP;
  }

  /* ── Karussell (PC und Handy) ── */
  function bnFsk(t) { var m = /^(?:FSK|DE)?[-: ]?(0|6|12|16|18)\+?$/i.exec(t || ''); return m ? 'FSK ' + m[1] : t || ''; }
  function bnSchild(x) { return x.art === 'top' ? 'Nr. ' + x.nr + ' der Top 10' : x.art === 'neu' ? 'Neu auf Blokiflix' : ''; }
  function bnDaten(i) {
    var u = i.UserData || {};
    return ' data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '');
  }
  function bnFolie(x) {
    var i = x.i, lg = logo(i), f = bnFsk(i.OfficialRating), s = bnSchild(x), z = [], d;
    if (i.ProductionYear) { z.push('<span>' + i.ProductionYear + '</span>'); }
    if (f) { z.push('<span class="bn-k">' + esc(f) + '</span>'); }
    if (i.Type === 'Series' && i.ChildCount) { z.push('<span>' + i.ChildCount + (i.ChildCount === 1 ? ' Staffel' : ' Staffeln') + '</span>'); }
    if (i.Type !== 'Series' && i.RunTimeTicks) { z.push('<span>' + dauer(i.RunTimeTicks) + '</span>'); }
    if ((i.Genres || []).length) { z.push('<span class="bn-g">' + i.Genres.slice(0, 3).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('') + '</span>'); }
    d = el('<div class="bn-s"' + bnDaten(i) + '><img class="bn-bg" alt="" draggable="false" src="' + esc(quer(i, 1920)) + '"><div class="bn-in">' +
      (s ? '<span class="bn-schild">' + s + '</span>' : '') +
      (lg ? '<img class="bn-lg" alt="' + esc(i.Name) + '" src="' + esc(lg) + '">' : '<h2>' + esc(i.Name) + '</h2>') +
      '<div class="bn-info">' + z.join('') + '</div><p>' + esc(i.Overview || '') + '</p><div class="bn-kn"><button type="button" class="itemAction weiss" data-action="' + ((i.UserData || {}).PlaybackPositionTicks ? 'resume' : 'play') + '">' + icon('play_arrow') + 'Abspielen</button><a class="grau" href="' + esc(link(i)) + '">' + icon('info_outline') + 'Weitere Infos</a></div></div>' +
      (f ? '<span class="bn-fsk">' + esc(f) + '</span>' : '') + '</div>');
    var bild1 = d.querySelector('.bn-lg');
    if (bild1) { bild1.onerror = function () { var h = el('<h2>' + esc(i.Name) + '</h2>'); bild1.parentNode.replaceChild(h, bild1); }; }
    d.addEventListener('click', function (e) { if (!e.target.closest('button, a')) { feGeh(link(i)); } });
    return d;
  }
  /* Serien: „Abspielen“ meint die naechste Folge – erst nachschlagen, wenn der Titel dran ist */
  function bnFolge(d, i) {
    var A = api(), b = d.querySelector('.itemAction'); if (!A || !b || i.Type !== 'Series' || d.bfFolge) { return; } d.bfFolge = true;
    naechsteFolge(A, A.getCurrentUserId(), i, i).then(function (f) {
      if (!f) { return; } var v = el('<button ' + abspielAttr(f) + '></button>').attributes, n;
      for (n = 0; n < v.length; n++) { b.setAttribute(v[n].name, v[n].value); }
    }, function () { d.bfFolge = false; });
  }
  function bnBau(s, n) {
    if (s.folien[n]) { return s.folien[n]; }
    var x = s.l[n], d;
    if (s.handy) {
      d = mheld(x.i); d.classList.add('bn-s'); var t = bnSchild(x);
      if (t) { d.querySelector('.in').insertBefore(el('<span class="bn-schild">' + t + '</span>'), d.querySelector('.in').firstChild); }
    } else { d = bnFolie(x); }
    d.setAttribute('aria-hidden', 'true'); s.folien[n] = d; s.bahn.appendChild(d); return d;
  }
  function bnZeige(s, n, richtung) {
    var z = s.l.length, alt = s.folien[s.n], neuF, p;
    n = (n % z + z) % z; neuF = bnBau(s, n);
    if (alt && alt !== neuF) {
      alt.classList.remove('an'); alt.setAttribute('aria-hidden', 'true');
      if (s.handy) { neuF.style.transition = 'none'; neuF.style.transform = 'translateX(' + (richtung < 0 ? -104 : 104) + '%)'; void neuF.offsetWidth; neuF.style.transition = ''; alt.style.transform = 'translateX(' + (richtung < 0 ? 104 : -104) + '%)'; } else { void neuF.offsetWidth; }
    }
    if (s.handy) { neuF.style.transform = ''; }
    s.n = n; neuF.classList.add('an'); neuF.removeAttribute('aria-hidden'); bnFolge(neuF, s.l[n].i);
    p = s.punkte.children; Array.prototype.forEach.call(p, function (b, k) { b.classList.remove('an'); b.removeAttribute('aria-current'); if (k === n) { void b.offsetWidth; b.classList.add('an'); b.setAttribute('aria-current', 'true'); } });
    clearTimeout(s.vorUhr); s.vorUhr = setTimeout(function () { if (z > 1) { bnBau(s, (s.n + 1) % z); } }, 1800); /* naechstes Bild vorladen */
    bnFarbe(s); bnPruef(s);
  }
  function bnFarbe(s) { if (s && H.classList.contains('bf-start') && s.wurzel.offsetParent && s.l[s.n]) { ton(quer(s.l[s.n].i, 200)); } }
  function bnOffen() {
    if (H.classList.contains('bf-ov')) { return true; }
    return Array.prototype.some.call(document.querySelectorAll('#bf-g, #bf-f, #bf-sus, #bf-mf, #bf-npw, #bf-gw, #bf-kat, #bf-na, .dialogContainer .dialog, [aria-modal="true"], .MuiModal-root, .bf-ov'), function (x) { return x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden'; });
  }
  function bnVideo() { return H.classList.contains('transparentDocument') || Array.prototype.some.call(document.querySelectorAll('video'), function (v) { return !v.paused && !v.ended && !(v.parentNode && /(^| )bf-cl( |$)/.test(v.parentNode.className)); }); }
  function bnPruef(s) {
    if (!s || !s.wurzel.isConnected) { return; }
    var h = !!(document.hidden || !s.sicht || s.finger || s.tast || (BN_MAUS && !s.handy && s.wurzel.matches(':hover')) || !H.classList.contains('bf-start') || bnOffen() || bnVideo());
    if (h !== s.steht) { s.steht = h; s.wurzel.classList.toggle('bn-halt', h); }
  }
  function bnKarussell(l, handy) {
    var w = el('<div class="' + (handy ? 'bnm' : 'bn') + '" tabindex="0" role="region" aria-label="Ausgewählte Titel"><div is="emby-itemscontainer" class="itemsContainer bn-bahn"></div>' +
      (handy || l.length < 2 ? '' : '<button type="button" class="bn-pf l" aria-label="Voriger Titel">' + icon('chevron_left') + '</button><button type="button" class="bn-pf r" aria-label="Nächster Titel">' + icon('chevron_right') + '</button>') +
      '<div class="bn-punkte">' + (l.length < 2 ? '' : l.map(function (x, n) { return '<button type="button" aria-label="Titel ' + (n + 1) + ' von ' + l.length + '"><i></i></button>'; }).join('')) + '</div></div>');
    var s = { wurzel: w, l: l, handy: handy, n: 0, folien: [], bahn: w.querySelector('.bn-bahn'), punkte: w.querySelector('.bn-punkte'), sicht: false, finger: false, tast: false, steht: false, vorUhr: 0 };
    function geh(d) { if (l.length < 2) { return; } var fokus = s.folien[s.n] && s.folien[s.n].contains(document.activeElement); bnZeige(s, s.n + d, d); if (fokus) { w.focus({ preventScroll: true }); } }
    s.punkte.addEventListener('click', function (e) { var b = e.target.closest('button'), n; if (!b) { return; } n = Array.prototype.indexOf.call(s.punkte.children, b); if (n !== s.n) { bnZeige(s, n, n > s.n ? 1 : -1); } });
    s.punkte.addEventListener('animationend', function (e) { if (e.target.parentNode.classList.contains('an')) { bnPruef(s); if (!s.steht) { geh(1); } } });
    Array.prototype.forEach.call(w.querySelectorAll('.bn-pf'), function (b) { b.onclick = function () { geh(b.classList.contains('l') ? -1 : 1); }; });
    w.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); s.tast = true; geh(e.key === 'ArrowRight' ? 1 : -1); bnPruef(s); } });
    ['mouseenter', 'mouseleave'].forEach(function (n) { w.addEventListener(n, function () { bnPruef(s); }); });
    /* Tastaturfokus haelt an; ein Mausklick (kein :focus-visible) nicht dauerhaft */
    w.addEventListener('focusin', function (e) { try { s.tast = e.target.matches(':focus-visible'); } catch (x) { s.tast = false; } bnPruef(s); });
    w.addEventListener('focusout', function (e) { if (!w.contains(e.relatedTarget)) { s.tast = false; bnPruef(s); } });
    var x0 = 0, y0 = 0, dx = 0, quer1 = false, gewischt = 0;
    w.addEventListener('touchstart', function (e) { if (e.touches.length !== 1) { return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; quer1 = false; s.finger = true; bnPruef(s); }, { passive: true });
    w.addEventListener('touchmove', function (e) {
      if (!s.finger) { return; } var a = e.touches[0].clientX - x0, b = e.touches[0].clientY - y0; if (!quer1 && Math.abs(a) > 10 && Math.abs(a) > Math.abs(b) * 1.4) { quer1 = l.length > 1; }
      if (quer1) { dx = a; if (handy && s.folien[s.n]) { s.folien[s.n].style.transition = 'none'; s.folien[s.n].style.transform = 'translateX(' + a + 'px)'; } }
    }, { passive: true });
    function los() {
      if (!s.finger) { return; } s.finger = false; var f = s.folien[s.n]; if (handy && f) { f.style.transition = ''; }
      if (quer1) { gewischt = Date.now(); }
      if (quer1 && Math.abs(dx) > 45) { geh(dx < 0 ? 1 : -1); } else if (handy && f) { f.style.transform = ''; }
      bnPruef(s);
    }
    w.addEventListener('touchend', los); w.addEventListener('touchcancel', los);
    w.addEventListener('click', function (e) { if (Date.now() - gewischt < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
    if (window.IntersectionObserver) { new IntersectionObserver(function (e) { var x = e[e.length - 1]; s.sicht = x.isIntersecting && x.intersectionRatio >= .35; bnPruef(s); }, { threshold: [0, .35, .7] }).observe(w); } else { s.sicht = true; }
    bnZeige(s, 0, 1);
    return s;
  }
  document.addEventListener('visibilitychange', function () { bnPruef(bnPc); bnPruef(bnHy); });

  /* ── PC: Karte als erstes Kind der Startseite ── */
  function bnSeite() {
    var c = null; Array.prototype.forEach.call(document.querySelectorAll('.homeSectionsContainer'), function (x) { if (x.offsetParent) { c = x; } });
    if (!c) { bnLaden(); return; }
    var box = bnSeite.box || (bnSeite.box = el('<div id="bf-bn" class="laedt"></div>'));
    if (box.parentNode !== c) { c.insertBefore(box, c.firstChild); }
    c.classList.add('bn-da'); c.classList.toggle('bn-leer', bnLeer);
    bnLaden().then(function (l) {
      if (box.bfL === l) { return; } box.bfL = l; bnLeer = !l.length;
      var ids = l.map(function (x) { return x.i.Id; }).join(); if (bnPc && box.bfIds === ids) { return; } box.bfIds = ids;
      if (bnPc) { clearTimeout(bnPc.vorUhr); box.removeChild(bnPc.wurzel); bnPc = null; }
      box.classList.remove('laedt'); if (l.length) { bnPc = bnKarussell(l, false); box.appendChild(bnPc.wurzel); bnFarbe(bnPc); }
      if (box.parentNode) { box.parentNode.classList.toggle('bn-leer', bnLeer); }
    }, function () {});
  }
  /* ── Handy: ersetzt den Platzhalter .pl der Kopfkarte aus mobil.js ── */
  function bnHandy(k) {
    bnLaden().then(function (l) {
      var p = k.querySelector('.pl'), sk = document.getElementById('bf-msk');
      if (!l.length) { if (p) { k.removeChild(p); } if (sk) { sk.parentNode.removeChild(sk); } return; }
      var ids = l.map(function (x) { return x.i.Id; }).join(), alt = k.querySelector('.bnm');
      if (!bnHy || bnHy.ids !== ids) { if (bnHy) { clearTimeout(bnHy.vorUhr); } bnHy = bnKarussell(l, true); bnHy.ids = ids; }
      if (p || (alt && alt !== bnHy.wurzel)) { k.replaceChild(bnHy.wurzel, p || alt); }
      bnFarbe(bnHy);
    }, function () { var p = k.querySelector('.pl'), sk = document.getElementById('bf-msk'); if (p) { k.removeChild(p); } if (sk) { sk.parentNode.removeChild(sk); } });
  }
  function bnTakt() {
    bnPluginAus(); if (!api()) { return; }
    if (!H.classList.contains('bf-start')) { bnWeg = true; bnPruef(bnPc); bnPruef(bnHy); return; }
    if (mob()) {
      var k = document.querySelector('.homePage:not(.hide) .bf-mkarte') || document.querySelector('.bf-mkarte'); if (k && bnWeg) { bnHandy(k); }
      bnFarbe(bnHy); bnPruef(bnHy);
    } else { bnSeite(); bnFarbe(bnPc); bnPruef(bnPc); }
  }
  bnPluginAus();

  /* ═══ Mit zwei Fingern aufziehen (Handy, Tablet): Bild füllt den Bildschirm, zusammenziehen = ganzes Bild ═══
     Benutzt Jellyfins Bildformat „cover“ (im Zahnrad „Zuschneiden“), das merkt sich Jellyfin je Gerät. Hochkant bleibt es immer beim ganzen Bild;
     geht sehr viel verloren (4:3-Serien), gilt es nur für den Titel, bei dem man es selbst aufgezogen hat. */
  var az = null, azFuer = '', azUhr = 0;
  function azVideo() {
    if (tv() || document.hidden || !document.querySelector('#videoOsdPage:not(.hide)') || H.classList.contains('bf-gesperrt') || document.querySelector('#bf-vs, #bf-pf, .actionSheet.opened, .dialogContainer .dialog.opened')) { return null; }
    var v = document.querySelector('video.htmlvideoplayer'); return v && v.videoWidth && v.clientHeight ? v : null;
  }
  function azMehr(v) { var a = v.videoWidth / v.videoHeight, b = v.clientWidth / v.clientHeight; return a > b ? a / b : b / a; } /* so viel größer muss das Bild werden, bis nichts frei bleibt */
  function azGeht(v) { var m = azMehr(v); return m > 1.015 && m < 1.85; }
  function azAn() { var m = tlMgr(), p = m && m.getCurrentPlayer(); return !!p && m.getAspectRatio(p) === 'cover'; }
  function azPruef() { /* neuer Titel, gedreht: gemerktes Füllen nur, wo es passt */
    var v = document.querySelector('video.htmlvideoplayer'), m = v && v.videoWidth && v.clientHeight && !tv() ? azMehr(v) : 1;
    H.classList.toggle('bf-aznein', m >= 1.85 || m > 1.5 && azFuer !== osdId);
  }
  function azSag(t, z) {
    var a = document.getElementById('bf-az'); if (a) { a.parentNode.removeChild(a); }
    a = el('<div id="bf-az" role="status">' + icon(z) + '<span>' + t + '</span></div>'); document.body.appendChild(a);
    clearTimeout(azUhr); azUhr = setTimeout(function () { a.classList.add('weg'); setTimeout(function () { if (a.parentNode) { a.parentNode.removeChild(a); } }, 260); }, 1300);
  }
  function azWeit(e) { var a = e.touches[0], b = e.touches[1]; return Math.sqrt(Math.pow(a.clientX - b.clientX, 2) + Math.pow(a.clientY - b.clientY, 2)); }
  function azHalt(e) { if (e.cancelable) { e.preventDefault(); } e.stopImmediatePropagation(); }
  window.addEventListener('touchstart', function (e) {
    if (e.touches.length < 2) { return; } var v = az ? null : azVideo(), t = e.target;
    if (az) { azHalt(e); return; } if (!v || t.closest && t.closest('.li, input, #bf-g, #bf-ge')) { return; }
    azHalt(e); var an = azAn() && !H.classList.contains('bf-aznein');
    az = { v: v, d: azWeit(e) || 1, an: an, geht: azGeht(v), mehr: azMehr(v), s: an ? 1 : 0, bewegt: false };
  }, { capture: true, passive: false });
  window.addEventListener('touchmove', function (e) {
    if (!az) { return; } azHalt(e); if (e.touches.length < 2 || !az.geht) { return; }
    var q = azWeit(e) / az.d, voll = az.mehr, g = (az.an ? voll : 1) * q;
    if (Math.abs(q - 1) > 0.04) { az.bewegt = true; } if (!az.bewegt) { return; }
    g = Math.max(1, Math.min(voll, g)); az.s = (g - 1) / (voll - 1);
    az.v.style.transition = 'none'; az.v.style.transform = 'scale(' + (az.an ? g / voll : g) + ')';
  }, { capture: true, passive: false });
  function azLeisteWeg() { /* der erste Finger hat Jellyfins Leiste umgeschaltet (pointerdown), bevor der zweite da war: nach dem Aufziehen soll sie weg sein */
    var p = document.querySelector('#videoOsdPage:not(.hide)'), b = p && p.querySelector('.videoOsdBottom');
    if (b && !H.classList.contains('bf-tl') && !b.classList.contains('videoOsdBottom-hidden') && window.PointerEvent) { p.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })); }
  }
  function azEnde(e) {
    var x = az, an, m; if (!x) { return; } azHalt(e); if (e.touches.length) { return; } az = null; /* erst wenn beide Finger weg sind, sonst zählt der zweite als Tippen */
    if (!x.bewegt) { return; } setTimeout(azLeisteWeg, 330); an = x.an ? x.s > 0.75 : x.s > 0.25; /* schon ein Stück in die andere Richtung reicht */
    x.v.style.transition = 'transform .18s ease-out'; x.v.style.transform = 'scale(' + (x.an ? (an ? 1 : 1 / x.mehr) : (an ? x.mehr : 1)) + ')';
    setTimeout(function () {
      x.v.style.transition = ''; x.v.style.transform = ''; if (an === x.an) { return; }
      m = tlMgr(); if (!m) { return; } azFuer = an ? osdId : ''; H.classList.remove('bf-aznein'); m.setAspectRatio(an ? 'cover' : 'auto');
      azSag(an ? 'Bild füllt den Bildschirm' : 'Ganzes Bild', an ? 'zoom_out_map' : 'aspect_ratio');
    }, 190);
  }
  window.addEventListener('touchend', azEnde, { capture: true, passive: false });
  window.addEventListener('touchcancel', azEnde, { capture: true, passive: false });
  /* iPhone und iPad vergrößern sonst die ganze Seite */
  ['gesturestart', 'gesturechange'].forEach(function (n) { window.addEventListener(n, function (e) { if (az || azVideo()) { e.preventDefault(); } }, { capture: true, passive: false }); });
  document.addEventListener('loadedmetadata', function (e) { if (e.target.classList && e.target.classList.contains('htmlvideoplayer')) { azPruef(); setTimeout(azPruef, 2500); } }, true); /* osdId kommt etwas später */
  window.addEventListener('resize', function () { setTimeout(azPruef, 80); });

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

  /* ═══ Einstellungen als eigene Seite: links Navigation (PC), rechts Karten. Die Formulare und das Speichern bleiben die von Jellyfin,
     gezeigt wird nur, was in EI_JA steht. Alles andere ist vom Server bzw. vom Design festgelegt und wird ausgeblendet. ═══ */
  var EI_TEXT = {
    de: { h: 'Einstellungen', zur: 'Zurück zu Blokiflix', mein: 'Mein Blokiflix', konto: 'Konto und Sicherheit', gucken: 'Schauen', profil: 'Profilbild und Passwort', profilu: 'Bild und Passwort ändern', tfa: 'Zwei-Faktor-Anmeldung', tfau: 'Zusätzlicher Code beim Anmelden',
      code: 'Gerät mit Code anmelden', codeu: 'Zum Beispiel einen Fernseher', sprache: 'Sprache', spracheu: 'Sprache der Oberfläche', play: 'Wiedergabe', playu: 'Ton, Bildqualität, nächste Folge und Vorspann', ut: 'Untertitel-Darstellung', utu: 'Größe, Schrift und Farbe',
      ton: 'Ton', tonl: 'Bevorzugte Sprache', bildq: 'Bildqualität', ql: 'Qualität auf diesem Gerät', folge: 'Folgen', auto: 'Nächste Folge automatisch abspielen', vor: 'Vorspann', rueck: 'Rückblick',
      nie: 'Nicht anbieten', knopf: 'Knopf „Überspringen“ zeigen', immer: 'Automatisch überspringen', probe: 'So sehen deine Untertitel aus', geraet: 'Gilt nur auf diesem Gerät.', codeh: 'Wähle auf dem anderen Gerät „Quick Connect“ und gib hier den Code ein, der dort steht.', codel: 'Code', codek: 'Anmelden', pw: 'Passwort ändern' },
    en: { h: 'Settings', zur: 'Back to Blokiflix', mein: 'My Blokiflix', konto: 'Account and security', gucken: 'Watching', profil: 'Profile picture and password', profilu: 'Change your picture and password', tfa: 'Two-factor sign-in', tfau: 'Extra code when signing in',
      code: 'Sign in a device with a code', codeu: 'For example a TV', sprache: 'Language', spracheu: 'Language of the interface', play: 'Playback', playu: 'Audio, picture quality, next episode and intros', ut: 'Subtitle appearance', utu: 'Size, font and colour',
      ton: 'Audio', tonl: 'Preferred language', bildq: 'Picture quality', ql: 'Quality on this device', folge: 'Episodes', auto: 'Play the next episode automatically', vor: 'Intro', rueck: 'Recap',
      nie: 'Do not offer', knopf: 'Show the “Skip” button', immer: 'Skip automatically', probe: 'This is how your subtitles look', geraet: 'Applies to this device only.', codeh: 'Choose “Quick Connect” on the other device and enter the code shown there.', codel: 'Code', codek: 'Sign in', pw: 'Change password' },
    it: { h: 'Impostazioni', zur: 'Torna a Blokiflix', mein: 'Il mio Blokiflix', konto: 'Account e sicurezza', gucken: 'Visione', profil: 'Immagine del profilo e password', profilu: 'Cambia immagine e password', tfa: 'Accesso a due fattori', tfau: 'Codice aggiuntivo per accedere',
      code: 'Accedi su un dispositivo con un codice', codeu: 'Per esempio una TV', sprache: 'Lingua', spracheu: 'Lingua dell\'interfaccia', play: 'Riproduzione', playu: 'Audio, qualità video, episodio successivo e sigla', ut: 'Aspetto dei sottotitoli', utu: 'Dimensione, carattere e colore',
      ton: 'Audio', tonl: 'Lingua preferita', bildq: 'Qualità video', ql: 'Qualità su questo dispositivo', folge: 'Episodi', auto: 'Riproduci automaticamente l\'episodio successivo', vor: 'Sigla', rueck: 'Riassunto',
      nie: 'Non proporre', knopf: 'Mostra il pulsante "Salta"', immer: 'Salta automaticamente', probe: 'Così appaiono i sottotitoli', geraet: 'Vale solo su questo dispositivo.', codeh: 'Scegli "Quick Connect" sull\'altro dispositivo e inserisci qui il codice che vedi.', codel: 'Codice', codek: 'Accedi', pw: 'Cambia password' }
  };
  /* [Schlüssel, Adresse, Symbol, Gruppe, nicht am Fernseher] */
  var EI_SEITEN = [['profil', 'userprofile', 'person', 'konto', 0], ['tfa', '', 'security', 'konto', 1], ['code', 'quickconnect', 'phonelink_lock', 'konto', 1], ['sprache', 'mypreferencesdisplay', 'language', 'gucken', 0], ['play', 'mypreferencesplayback', 'play_circle_outline', 'gucken', 0], ['ut', 'mypreferencessubtitles', 'subtitles', 'gucken', 0]];
  /* sichtbare Felder je Seite: [Element, Beschriftung, Überschrift davor] */
  var EI_JA = {
    play: [['#selectAudioLanguage', 'tonl', 'ton'], ['.fldVideoInNetworkQuality', 'ql', 'bildq'], ['.fldVideoInternetQuality', 'ql', 'bildq'], ['.fldEpisodeAutoPlay', 'auto', 'folge'], ['#segmentTypeAction__Intro', 'vor', ''], ['#segmentTypeAction__Recap', 'rueck', '']],
    ut: [['#selectTextSize', '', ''], ['#selectTextWeight', '', ''], ['#selectFont', '', ''], ['#inputTextColor', '', ''], ['#selectDropShadow', '', '']],
    sprache: [['input[name="language"]', '', '']]
  };
  var eiAlt = '', eiNetz = null, eiNetzLauf = false;
  function eiNetzHolen() { if (eiNetzLauf) { return; } eiNetzLauf = true; api().getEndpointInfo().then(function (r) { eiNetz = !!(r && r.IsInNetwork); }, function () { eiNetz = true; }); }
  /* gewählte Sprache des Kontos (Jellyfin merkt sie sich je Gerät); das lang-Attribut der Seite bleibt nach einem Wechsel manchmal stehen */
  function eiSprache() { return spCode; }
  function eiT() { return EI_TEXT[eiSprache()] || EI_TEXT.en; }
  function eiAdr(x) { var A = api(); return '#/' + x[1] + '?userId=' + A.getCurrentUserId(); }
  function eiListe() { var s = !!document.querySelector('script[src*="TwoFactorAuth/"]'); return EI_SEITEN.filter(function (x) { return !(x[4] && tv()) && (s || x[0] !== 'tfa'); }); }
  function eiPunkt(x, T, klein) {
    return '<a class="z emby-button" data-ei="' + x[0] + '" href="' + (x[1] ? eiAdr(x) : '#') + '">' + icon(x[2]) + '<span class="t"><b>' + esc(T[x[0]]) + '</b>' + (klein ? '' : '<i>' + esc(T[x[0] + 'u']) + '</i>') + '</span>' + (klein ? '' : icon('chevron_right')) + '</a>';
  }
  /* Zwei-Faktor-Seite: gehört dem Security-Plugin, deshalb über dessen eigenen Eintrag bzw. die feste Adresse öffnen */
  function eiTfa(e) { e.preventDefault(); e.stopPropagation(); var k = document.getElementById('__twofactor_settings_tile'); if (k) { k.click(); } else { location.href = api().getUrl('TwoFactorAuth/Setup'); } }
  function eiNav(akt, T) {
    var n = el('<nav class="bf-eis"><a class="zur" href="#/home">' + icon('arrow_back') + esc(T.zur) + '</a>' + '<a class="z emby-button' + (akt === 'menue' ? ' an' : '') + '" href="#/mypreferencesmenu">' + icon('settings') + '<span class="t"><b>' + esc(T.h) + '</b></span></a>' + eiListe().map(function (x) { return eiPunkt(x, T, 1); }).join('') + '</nav>'), a = n.querySelector('[data-ei="' + akt + '"]');
    if (a) { a.classList.add('an'); } return n;
  }
  function eiUebersicht(T) {
    var u = exNutzer, w = el('<div class="bf-eiu"></div>');
    if (u && !tv()) { w.appendChild(el('<a class="bf-eip" href="' + eiAdr(EI_SEITEN[0]) + '"><span class="bf-pbild">' + mBild(u, 160) + '</span><b>' + esc(u.Name) + '</b></a>')); }
    ['konto', 'gucken'].forEach(function (g) {
      var l = eiListe().filter(function (x) { return x[3] === g; }); if (!l.length) { return; }
      w.appendChild(el('<section><h2>' + esc(T[g]) + '</h2><div class="k">' + l.map(function (x) { return eiPunkt(x, T, 0); }).join('') + '</div></section>'));
      if (g === 'gucken' && typeof veEinst === 'function') { veEinst(w.lastChild.querySelector('.k')); }
    });
    w.appendChild(bfVon()); return w;
  }
  function eiFeld(e) { while (e && e.parentNode && !/(^|\s)(selectContainer|checkboxContainer|inputContainer|MuiFormControl-root)(\s|$)/.test(String(e.className))) { e = e.parentNode; } return e && e.classList ? e : null; }
  function eiSetze(e, t) { if (e && t && e.textContent !== t) { e.textContent = t; } }
  function eiFormular(s, art, T) {
    var da = 0, zuletzt = '';
    (EI_JA[art] || []).forEach(function (x) {
      var e = s.querySelector(x[0]), f = eiFeld(e), b, k; if (!f) { return; } da++;
      /* Jellyfin hat zwei Bildqualitäten (zu Hause / unterwegs) und zeigt in der Android-App beide -> nur die zeigen, die gerade gilt */
      if (/NetworkQuality|InternetQuality/.test(x[0]) && eiNetz !== /InNetwork/.test(x[0])) { f.classList.remove('bf-ja'); return; }
      if (!f.classList.contains('bf-ja')) { f.classList.add('bf-ja'); }
      if (x[1]) { b = f.querySelector('.selectLabel') || f.querySelector('.checkboxLabel') || f.querySelector('label span'); eiSetze(b, T[x[1]]); }
      if (x[2] && !f.classList.contains('hide') && x[2] !== zuletzt) { zuletzt = x[2]; k = f.previousElementSibling; if (!k || !k.classList.contains('bf-eih')) { f.parentNode.insertBefore(el('<h2 class="bf-eih">' + esc(T[x[2]]) + '</h2>'), f); } }
      if (/segmentTypeAction/.test(x[0]) && !e.bfText) { e.bfText = 1; [].forEach.call(e.options, function (o) { var t = { None: T.nie, AskToSkip: T.knopf, Skip: T.immer }[o.value]; if (t) { o.textContent = t; } }); }
    });
    if (art === 'ut') { eiProbe(s, T); }
    return da;
  }
  /* Vorschau der Untertitel: Jellyfin rechnet die Darstellung aus, wir übernehmen sie in ein festes Bild über dem Formular */
  function eiProbe(s, T) {
    var q = s.querySelector('.subtitleappearance-fullpreview-text'), f = s.querySelector('form'), p; if (!q || !f) { return; } p = s.querySelector('.bf-eiv');
    if (!p) { p = el('<div class="bf-eiv"><span></span></div>'); p.firstChild.textContent = T.probe; f.insertBefore(p, f.firstChild); f.addEventListener('input', function () { setTimeout(function () { eiProbe(s, T); }, 60); }); f.addEventListener('change', function () { setTimeout(function () { eiProbe(s, T); }, 60); }); }
    if (p.bfStil !== q.getAttribute('style')) { p.bfStil = q.getAttribute('style'); p.firstChild.setAttribute('style', p.bfStil || ''); }
  }
  function einstellungen() {
    var m = /^#\/(mypreferences(?:menu|display|playback|subtitles)|userprofile|quickconnect)\b(.*)$/.exec(adr()), A = api(), id = A && A.getCurrentUserId(), fremd = m && (/userId=([0-9a-f]+)/.exec(m[2]) || [])[1], T, art, s = null, k;
    if (!m || !id || (fremd && fremd !== id)) { H.classList.remove('bf-ein'); eiAlt = ''; return; }
    if (tv() && typeof extrasLaden === 'function') { extrasLaden(); }
    H.classList.add('bf-ein'); T = eiT(); art = m[1] === 'mypreferencesmenu' ? 'menue' : EI_SEITEN.filter(function (x) { return x[1] === m[1]; })[0][0];
    if (H.classList.contains('bf-m') && mKopf) { H.classList.add('bf-mkopf'); mKopf.querySelector('h1').textContent = T.h; }
    [].forEach.call(document.querySelectorAll('.userPreferencesPage'), function (x) { if (!x.classList.contains('hide') && x.offsetParent) { s = x; } }); if (!s) { return; }
    if (s.bfArt !== art + eiSprache()) { /* neue Seite: Navigation und Kopf einsetzen */
      [].forEach.call(s.querySelectorAll('.bf-eis, .bf-eik, .bf-eiu'), function (x) { x.parentNode.removeChild(x); }); s.bfArt = art + eiSprache(); s.bfWer = '';
      k = el('<div class="bf-eik"><a class="zur" href="' + (art === 'menue' ? '#/search?bf=mein' : '#/mypreferencesmenu') + '">' + icon('arrow_back') + esc(art === 'menue' ? T.mein : T.h) + '</a><h1>' + esc(art === 'menue' ? T.h : T[art]) + '</h1></div>');
      s.insertBefore(k, s.firstChild); s.insertBefore(eiNav(art, T), k); s.classList.add('bf-eig'); s.setAttribute('data-ei', art);
      [].forEach.call(s.querySelectorAll('.bf-eis [data-ei="tfa"]'), function (x) { x.addEventListener('click', eiTfa); });
      if (art === 'ut' || art === 'play') { k.appendChild(el('<p>' + esc(art === 'ut' ? T.geraet : '') + '</p>')); }
    }
    if (art === 'menue') {
      if (s.bfWer !== id + !!exNutzer) { s.bfWer = id + !!exNutzer; k = s.querySelector('.bf-eiu'); if (k) { s.removeChild(k); } k = eiUebersicht(T); s.insertBefore(k, s.querySelector('.bf-eik').nextSibling); [].forEach.call(k.querySelectorAll('[data-ei="tfa"]'), function (x) { x.addEventListener('click', eiTfa); }); if (tv()) { k = k.querySelector('a'); if (k) { k.focus(); } } }
      s.classList.add('bf-eif'); return;
    }
    if (art === 'play') { eiNetzHolen(); }
    if (EI_JA[art]) { if (eiFormular(s, art, T)) { s.classList.add('bf-eif'); } return; }
    if (art === 'code') { eiSetze(s.querySelector('.verticalSection > div:not(.inputContainer)'), T.codeh); eiSetze(s.querySelector('.inputLabel'), T.codel); eiSetze(s.querySelector('.button-submit span'), T.codek); }
    if (art === 'profil' && (k = s.querySelector('.updatePasswordForm')) && !k.querySelector('.bf-eih')) { k.insertBefore(el('<h2 class="bf-eih">' + esc(T.pw) + '</h2>'), k.firstChild); }
    s.classList.add('bf-eif');
  }
  /* Sprache gewechselt: nach dem Speichern neu laden, sonst bleibt die halbe Oberfläche in der alten Sprache */
  document.addEventListener('submit', function (e) {
    var s = e.target.closest && e.target.closest('.bf-eig[data-ei="sprache"]'), f = s && s.querySelector('input[name="language"]'), alt = eiSprache(), n = 0; if (!f) { return; }
    var neu = f.value, key = api().getCurrentUserId() + '-language'; if (!neu || neu.slice(0, 2) === alt.slice(0, 2)) { return; }
    (function warte() { if (localStorage.getItem(key) === neu) { setTimeout(function () { location.reload(); }, 500); } else if (n++ < 40) { setTimeout(warte, 100); } })();
  }, true);

  /* ═══ Android-App (Jellyfin for Android) ═══
     Die App lädt unsere Oberfläche in einer WebView, spielt Videos aber mit ihrem eigenen Player (ExoPlayer) – dort gibt es unsere Leiste nicht.
     Hier: ExoPlayer lehnt ab -> Jellyfins Webplayer (mit unserer Leiste). Ein eingestellter externer Player (VLC …) bleibt unberührt.
     Dazu Querformat/Vollbild, Zurück-Taste, Herunterladen und zwei Wege unter „Mein Blokiflix“. Außerhalb der App passiert hier nichts. */
  var apDa = !!(window.NativeInterface && window.NativePlayer), apImVideo = false, apVoll = false, apExo = null;
  function apEigen() { return apDa && !(window.ExternalPlayer && window.ExternalPlayer.isEnabled()); }
  function apOhneExo(x) { if (x) { x.canPlayItem = function () { return false; }; } return x; }
  /* Die App legt ihren Player erst beim Start von Jellyfin als window.ExoPlayer ab: beim Ablegen abfangen, sonst reicht der allererste Start nicht */
  if (apDa) {
    if (window.ExoPlayer) { apOhneExo(window.ExoPlayer); } else {
      Object.defineProperty(window, 'ExoPlayer', { configurable: true, enumerable: true, get: function () { return apExo; }, set: function (x) { apExo = apOhneExo(x); } });
    }
  }
  function apSchirm(an) { var n = window.NativeShell; apVoll = an; if (n) { if (an) { n.enableFullscreen(); } else { n.disableFullscreen(); } } apKnopf(); }
  function apKnopf() {
    var b = document.querySelector('#videoOsdPage:not(.hide) .btnFullscreen'), i = b && b.querySelector('.material-icons'), k = apVoll ? 'fullscreen_exit' : 'fullscreen';
    if (b) { b.classList.remove('hide'); } /* Jellyfin blendet ihn in der App aus */
    if (i && !i.classList.contains(k)) { i.classList.remove('fullscreen', 'fullscreen_exit'); i.classList.add(k); }
  }
  /* Zurück-Taste: erst unser Fenster im Player schließen; bei Bildschirmsperre nichts tun */
  function apZurueck() {
    var n = window.NavigationHelper; if (!n || n.bfAp) { return; } var alt = n.goBack; n.bfAp = true;
    n.goBack = function () {
      if (H.classList.contains('bf-gesperrt')) { return; }
      var z = document.querySelector('#bf-pf .zu'); if (z) { z.click(); return; }
      return alt.apply(this, arguments);
    };
  }
  function app() {
    if (!apDa) { return; }
    var im = !!vs || /^#\/video/.test(location.hash);
    if (im !== apImVideo) { apImVideo = im; apSchirm(im); }
    apZurueck(); apKnopf();
  }
  /* „Mein Blokiflix“: weg(symbol, text, funktion) kommt aus mobil.js */
  function apWege(weg) {
    if (!apDa || !window.NativeShell) { return; }
    weg('file_download', 'Downloads', function () { window.NativeShell.openDownloadManager(); });
    weg('phone_android', 'App-Einstellungen', function () { window.NativeShell.openClientSettings(); });
  }
  if (apDa) {
    /* Herunterladen: an die Download-Verwaltung der App geben, wie Jellyfin selbst (Knöpfe ohne Adresse, siehe ladeAttr) */
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-bf-laden], a[href*="/Download?"]'), n = window.NativeShell, m, A = api();
      if (!a || !n || !n.downloadFiles || !A) { return; }
      m = a.getAttribute('data-bf-laden'); m = m ? [0, m] : /\/Items\/([0-9a-f-]+)\/Download/i.exec(a.href); if (!m) { return; }
      e.preventDefault(); e.stopImmediatePropagation();
      function los(i) {
        var t = (i && i.Name) || 'Video', p = (i && i.Path) || t;
        n.downloadFiles([{ url: ladeUrl(m[1]), itemId: m[1], serverId: A.serverId(), title: t, filename: p.replace(/^.*[\\\/]/, '') }]);
      }
      A.getItem(A.getCurrentUserId(), m[1]).then(los, function () { los(null); });
    }, true);
    /* Vollbildknopf: die WebView kann kein Vollbild -> Querformat und Systemleisten der App schalten */
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#videoOsdPage .btnFullscreen')) { return; }
      e.preventDefault(); e.stopImmediatePropagation(); apSchirm(!apVoll);
    }, true);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && apImVideo && apVoll) { apSchirm(true); } });
  }

  /* ═══ Begrüßung nach dem Anmelden: Schriftzug im Lichtstreif, Profilbild und Name, dann blendet die Startseite ein (eigene Gestaltung, ohne Ton).
     Der Merker liegt in sessionStorage, damit er auch den Umweg über die 2FA-Seite übersteht. Antippen überspringt ═══ */
  var GR_TEXT = { de: 'Willkommen, %', en: 'Welcome, %', it: 'Ciao, %' }, grLaeuft = false;
  function grMerker(v) { try { if (v === undefined) { return +sessionStorage.getItem('bf-gruss') || 0; } if (v) { sessionStorage.setItem('bf-gruss', v); } else { sessionStorage.removeItem('bf-gruss'); } } catch (e) {} return 0; }
  function gruss() {
    var A = api(), id, m; if (grLaeuft) { return; }
    if (H.classList.contains('bf-login')) { if (Date.now() - grMerker() > 2000) { grMerker(Date.now()); } return; }
    m = grMerker(); if (!m) { return; } if (Date.now() - m > 6e5) { grMerker(0); return; }
    id = A && A.getCurrentUserId(); if (!id || !(A.accessToken && A.accessToken()) || !/^#\/home/.test(location.hash) || !document.body) { return; }
    grMerker(0); grLaeuft = true;
    var t = GR_TEXT[spCode] || GR_TEXT.en, ab = Date.now(), zu = false, d = el('<div id="bf-gw" role="status"><div class="gl"></div><div class="in"><div class="lo"><i></i></div><div class="wer"></div></div></div>');
    function ende() { if (zu) { return; } zu = true; d.classList.add('aus'); setTimeout(function () { if (d.parentNode) { d.parentNode.removeChild(d); } H.classList.remove('bf-gruss'); grLaeuft = false; }, 650); }
    document.body.appendChild(d); H.classList.add('bf-gruss'); d.onclick = ende;
    A.getCurrentUser().then(function (u) { var w = d.querySelector('.wer'); w.innerHTML = mBild(u, 240) + '<b>' + esc(t.replace('%', u.Name)) + '</b>'; w.classList.add('da'); }, function () {});
    (function warte() { /* mindestens 2,5 s, dann sobald die Startseite Bilder zeigt, höchstens 5 s */
      if (zu) { return; } var z = Date.now() - ab, n = z < 2500 ? 0 : Array.prototype.filter.call(document.querySelectorAll('.page:not(.hide) img'), function (x) { return x.naturalWidth && x.offsetWidth > 60; }).length;
      if (z > 5000 || n >= 3 || (z > 2500 && !/^#\/home/.test(location.hash))) { ende(); return; } setTimeout(warte, 100);
    })();
  }

  /* ═══ Reste (Vorsilbe rs): Listenseiten #/list, „Alle von A bis Z“, Rechtsklick/langes Druecken auf Kacheln,
     Fehlerseiten, Serverauswahl, Jellyfins Hinweis-Fenster. Nicht im TV-Layout. ═══ */
  var rsL = null, rsLAdr = '', rsM = null, rsZeit = 0, rsSort = 'az', rsFalschId = '', rsFalschDa = false;
  var RS_KACHEL = '.card[data-id], .listItem[data-id], .bf-k[data-id], .bf-held[data-id], .rs-f[data-id]';
  var RS_ARTEN = { Movie: 1, Series: 1, Season: 1, Episode: 1, Video: 1, BoxSet: 1, MusicVideo: 1 };
  var RS_NAMEN = { Movie: 'Filme', Series: 'Serien', Season: 'Staffeln', Episode: 'Folgen', Video: 'Videos', BoxSet: 'Sammlungen', Playlist: 'Playlists', favoritemovies: 'Filme' };
  function rsDaten(i) {
    var u = i.UserData || {};
    return 'data-id="' + esc(i.Id) + '" data-serverid="' + esc(i.ServerId) + '" data-type="' + esc(i.Type) + '" data-mediatype="' + (i.IsFolder ? '' : 'Video') + '" data-isfolder="' + (i.IsFolder ? 'true' : 'false') + '"' + (u.PlaybackPositionTicks ? ' data-positionticks="' + u.PlaybackPositionTicks + '"' : '');
  }
  /* Jellyfins eigene Aktion (abspielen bzw. altes Menue) ueber ein unsichtbares Hilfselement ausloesen */
  function rsAktion(i, art, x, y) {
    var h = el('<div is="emby-itemscontainer" class="itemsContainer rs-hilf"><div ' + rsDaten(i) + '><button type="button" class="itemAction" data-action="' + art + '"></button></div></div>');
    h.style.left = (x || 0) + 'px'; h.style.top = (y || 0) + 'px'; document.body.appendChild(h); setTimeout(function () { h.querySelector('button').click(); }, 30); setTimeout(function () { if (h.parentNode) { h.parentNode.removeChild(h); } }, 30000);
  }
  function rsSpielArt(i) { return (i.UserData || {}).PlaybackPositionTicks ? 'resume' : 'play'; }

  /* ── Listenseiten ── */
  function rsWerte(h) {
    var o = {}, q = h.indexOf('?'); if (q < 0) { return o; }
    h.slice(q + 1).split('&').forEach(function (p) { var k = p.split('='); try { o[k[0]] = decodeURIComponent(k[1] || ''); } catch (e) {} });
    return o;
  }
  function rsListenArt(h) { /* null = Seite bleibt, wie sie ist (Live TV, Musik) */
    var w; if (!/^#\/list\?/.test(h)) { return null; } w = rsWerte(h);
    if (w.type && w.type !== 'nextup' && !RS_NAMEN[w.type]) { return null; }
    if (w.musicGenreId || w.artistId || w.IsAiring || w.IsMovie || w.IsSeries) { return null; }
    return w;
  }
  function rsFolge(i) {
    var u = i.UserData || {}, p = u.PlayedPercentage, b = quer(i, 480), nr = i.Type === 'Episode' && i.IndexNumber != null ? 'S' + i.ParentIndexNumber + ':F' + i.IndexNumber + (i.IndexNumberEnd ? '-' + i.IndexNumberEnd : '') + ' ' : '';
    var k = el('<div class="rs-f" ' + rsDaten(i) + '><div class="b"><a href="' + esc(link(i)) + '" aria-label="' + esc((i.SeriesName ? i.SeriesName + ': ' : '') + i.Name) + '">' + (b ? '<img loading="lazy" alt="" src="' + esc(b) + '">' : '') + '</a>' +
      '<button type="button" class="itemAction pl" data-action="' + rsSpielArt(i) + '" title="Abspielen" aria-label="Abspielen">' + icon('play_arrow') + '</button>' + (p ? '<span class="fort"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</div>' +
      '<a class="t" href="' + esc(link(i)) + '"><b>' + esc(i.SeriesName || i.Name) + '</b><span>' + esc(i.SeriesName ? nr + i.Name : '') + '</span></a></div>');
    k.bfItem = i; return k;
  }
  /* Nachladen beim Scrollen; hol(ab) liefert die naechsten 60 */
  function rsNach(z, lauf2, hol, bau, leer, einmal) {
    var ab = 0, fertig = false, laedt = false, e = el('<div class="rs-ende"></div>'), o = null; z.appendChild(e);
    function mehr() {
      if (fertig || laedt || z.rsLauf !== lauf2) { if (o && z.rsLauf !== lauf2) { o.disconnect(); } return; } laedt = true;
      hol(ab).then(function (l) {
        if (z.rsLauf !== lauf2) { return; } bau(l); fertig = einmal || l.length < 60; ab += 60; laedt = false;
        if (!l.length && ab === 60) { z.insertBefore(el('<div class="rs-nix"><p>' + leer + '</p></div>'), e); }
        if (!fertig && e.getBoundingClientRect().top < window.innerHeight + 900) { mehr(); }
      }, function () { if (z.rsLauf !== lauf2) { return; } laedt = false; fertig = true; z.insertBefore(el('<div class="rs-nix"><p>Das konnte nicht geladen werden.</p></div>'), e); });
    }
    if (window.IntersectionObserver) { o = new IntersectionObserver(function (x) { if (x[0].isIntersecting) { mehr(); } }, { rootMargin: '900px' }); o.observe(e); }
    mehr();
  }
  function rsListeBau(w) {
    var A = api(), uid = A.getCurrentUserId(), wurzel = el('<div id="bf-rsl"><div class="rs-kopf"><h1></h1></div><div class="rs-inhalt"></div></div>'), z = wurzel.querySelector('.rs-inhalt'), h1 = wurzel.querySelector('h1');
    var nextup = w.type === 'nextup', fav = w.IsFavorite === 'true' || w.type === 'favoritemovies', typ = w.type === 'favoritemovies' ? 'Movie' : nextup ? '' : w.type || '';
    var gid = w.genreId || w.studioId || w.personId || w.parentId || '', breit = null, poster = null, lauf2 = z.rsLauf = 1;
    var titel = nextup ? 'Als Nächstes' : fav ? (RS_NAMEN[typ] || 'Titel') + ' in meiner Liste' : RS_NAMEN[typ] || 'Titel';
    h1.textContent = gid ? '' : titel; wurzel.bfTitel = h1.textContent;
    if (gid && !nextup) { A.getItem(uid, gid).then(function (i) { h1.textContent = i.Name + (typ && RS_NAMEN[typ] && !/CollectionFolder|UserView|Folder/.test(i.Type) ? ' · ' + RS_NAMEN[typ] : ''); wurzel.bfTitel = h1.textContent; }, function () { h1.textContent = titel; wurzel.bfTitel = titel; }); }
    function hol(ab) {
      var q;
      if (nextup) { return A.getNextUpEpisodes({ UserId: uid, Limit: 100, Fields: 'DateCreated', ImageTypeLimit: 1, EnableTotalRecordCount: false }).then(function (r) { return r.Items || []; }); }
      q = { StartIndex: ab, Limit: 60, SortBy: w.SortBy || 'SortName', SortOrder: w.SortOrder || 'Ascending' };
      if (typ) { q.IncludeItemTypes = typ; } else if (w.genreId || w.studioId || w.personId || w.tag) { q.IncludeItemTypes = 'Movie,Series'; }
      if (w.genreId) { q.GenreIds = w.genreId; } if (w.studioId) { q.StudioIds = w.studioId; } if (w.personId) { q.PersonIds = w.personId; } if (w.tag) { q.Tags = w.tag; }
      if (w.parentId) { q.ParentId = w.parentId; if (!typ && !w.genreId && !w.studioId) { q.Recursive = false; } }
      if (fav) { q.Filters = 'IsFavorite'; }
      return hole(q);
    }
    function bau(l) {
      l.forEach(function (i) {
        var quadrat = i.Type === 'Episode' || i.Type === 'Video';
        if (quadrat) { if (!breit) { breit = el('<div is="emby-itemscontainer" class="rs-raster itemsContainer"></div>'); z.insertBefore(breit, z.querySelector('.rs-ende')); } breit.appendChild(rsFolge(i)); }
        else { if (!poster) { poster = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); z.insertBefore(poster, z.querySelector('.rs-ende')); } poster.appendChild(kachel(i)); }
      });
    }
    rsNach(z, lauf2, hol, bau, nextup ? 'Gerade wartet keine neue Folge auf dich.' : fav ? 'Deine Liste ist noch leer.' : 'Hier gibt es noch nichts.', nextup);
    return wurzel;
  }
  function rsListe() {
    var h = adr(), w = api() ? rsListenArt(h) : null, s = null;
    H.classList.toggle('rs-liste', !!w);
    if (!w) { /* die Seite behaelt rs-seite (stoebern() darf sie waehrend des Wechsels nicht nehmen), ausser sie zeigt jetzt eine andere Liste */
      rsLAdr = ''; if (/^#\/list/.test(h)) { Array.prototype.forEach.call(document.querySelectorAll('.rs-seite'), function (x) { x.classList.remove('rs-seite'); }); Array.prototype.forEach.call(document.querySelectorAll('#bf-rsl'), function (x) { x.parentNode.removeChild(x); }); rsL = null; } return; }
    Array.prototype.forEach.call(document.querySelectorAll('.page.libraryPage'), function (x) { if (!x.classList.contains('hide') && x.querySelector('.itemsViewSettingsContainer')) { s = x; } });
    if (!s) { return; }
    if (!rsL || rsLAdr !== h) { if (rsL && rsL.parentNode) { rsL.parentNode.classList.remove('rs-seite'); rsL.parentNode.removeChild(rsL); } rsL = rsListeBau(w); rsLAdr = h; window.scrollTo(0, 0); }
    if (rsL.parentNode !== s) { s.appendChild(rsL); }
    s.classList.add('rs-seite');
    if (H.classList.contains('bf-m') && mKopf) { var t = mKopf.querySelector('h1'); H.classList.add('bf-mkopf'); if (t.textContent !== rsL.bfTitel && rsL.bfTitel) { t.textContent = rsL.bfTitel; } }
  }

  /* ── „Alle von A bis Z“ (Filme und Serien) ── */
  function rsAlle(z, pid, typ) {
    var buchstabe = '', film = typ === 'Movie', ARTEN = { az: ['SortName', 'Ascending'], neu: [film ? 'DateCreated' : 'DateLastContentAdded', 'Descending'], jahr: ['PremiereDate,SortName', 'Descending'], wert: ['CommunityRating,SortName', 'Descending'] };
    z.bfLauf = (z.bfLauf || 0) + 1; z.innerHTML = '';
    var w = el('<div class="rs-alle"><div class="rs-sort"><select aria-label="Sortieren"><option value="az">A–Z</option><option value="neu">Neu auf Blokiflix</option><option value="jahr">Erscheinungsjahr</option><option value="wert">Bewertung</option></select></div><nav class="rs-abc" aria-label="Buchstaben"></nav><div class="rs-inhalt"></div></div>'), s = w.querySelector('select'), abc = w.querySelector('.rs-abc'), inh = w.querySelector('.rs-inhalt'), lauf2 = 0;
    '#ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (c) { abc.appendChild(el('<button type="button" data-b="' + c + '" aria-pressed="false">' + c + '</button>')); });
    z.appendChild(w);
    function lade() {
      var a = ARTEN[rsSort] || ARTEN.az, g = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); inh.rsLauf = ++lauf2; inh.innerHTML = ''; inh.appendChild(g);
      abc.style.display = rsSort === 'az' ? '' : 'none'; w.classList.toggle('mit-abc', rsSort === 'az');
      Array.prototype.forEach.call(abc.children, function (b) { var an = b.getAttribute('data-b') === buchstabe; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); });
      rsNach(inh, lauf2, function (ab) {
        var q = { ParentId: pid, IncludeItemTypes: typ, SortBy: a[0], SortOrder: a[1], StartIndex: ab, Limit: 60 };
        if (rsSort === 'az' && buchstabe) { if (buchstabe === '#') { q.NameLessThan = 'A'; } else { q.NameStartsWith = buchstabe; } }
        return hole(q);
      }, function (l) { l.forEach(function (i) { g.appendChild(kachel(i)); }); }, 'Kein Titel mit diesem Buchstaben.');
    }
    s.value = rsSort; s.onchange = function () { rsSort = s.value; buchstabe = ''; lade(); };
    abc.onclick = function (e) { var b = e.target.closest('button'); if (!b) { return; } buchstabe = buchstabe === b.getAttribute('data-b') ? '' : b.getAttribute('data-b'); window.scrollTo(0, 0); lade(); };
    lade();
  }

  /* ── Menue bei Rechtsklick (PC) bzw. langem Druecken ── */
  function rsZu() { var m = rsM; if (!m) { return; } rsM = null; if (m.e.parentNode) { m.e.parentNode.removeChild(m.e); } }
  function rsVerwaltung() { return /^#\/(dashboard|configurationpage|metadata|wizard)/.test(location.hash); }
  function rsZiel(t) { /* Kachel, fuer die unser Menue zustaendig ist */
    var k, typ; if (tv() || !t || !t.closest || rsVerwaltung() || t.closest('.rs-hilf, .bf-hilf, .dialogContainer, input, textarea')) { return null; }
    k = t.closest(RS_KACHEL); if (!k || !api()) { return null; }
    typ = k.getAttribute('data-type') || (k.bfItem && k.bfItem.Type) || '';
    if (/^(Program|TvChannel|LiveTvChannel|LiveTvProgram|Timer|SeriesTimer|Recording|Audio|MusicAlbum|MusicArtist|Photo|PhotoAlbum|Book)$/.test(typ) || k.getAttribute('data-timerid') || k.getAttribute('data-seriestimerid')) { return null; }
    return { k: k, id: k.getAttribute('data-id'), typ: typ };
  }
  function rsZeile(sym, text, fn) {
    var b = el('<button type="button" role="menuitem">' + icon(sym) + '<span>' + esc(text) + '</span></button>');
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); rsZu(); fn(); }; return b;
  }
  function rsNeuLaden() { if (rsL) { rsLAdr = ''; } if (typeof mlNeu !== 'undefined') { mlNeu = Date.now(); } }
  function rsFuellen(m, i, u, weiter) {
    var A = api(), uid = A.getCurrentUserId(), li = m.e.querySelector('.li'), d = i.UserData || {}, p = (u && u.Policy) || {}, serie = i.Type === 'Series' || i.Type === 'Season';
    m.e.querySelector('.kopf').textContent = i.SeriesName ? i.SeriesName + (i.Type === 'Episode' && i.IndexNumber != null ? ' · S' + i.ParentIndexNumber + ':F' + i.IndexNumber : ' · ' + i.Name) : i.Name;
    li.innerHTML = '';
    if (i.LocationType !== 'Virtual' && i.Type !== 'BoxSet') { li.appendChild(rsZeile('play_arrow', 'Abspielen', function () { rsAktion(i, rsSpielArt(i)); })); }
    li.appendChild(rsZeile('info_outline', 'Weitere Infos', function () { feGeh(link(i)); }));
    li.appendChild(rsZeile(d.IsFavorite ? 'check' : 'add', d.IsFavorite ? 'Aus „Meine Liste“ entfernen' : 'Meine Liste', function () {
      var f = !d.IsFavorite;
      A.updateFavoriteStatus(uid, i.Id, f).then(function () {
        d.IsFavorite = f; rsNeuLaden();
        Array.prototype.forEach.call(document.querySelectorAll('.bf-k[data-id="' + i.Id + '"], .bf-held[data-id="' + i.Id + '"]'), function (k) { var x = k.querySelector('.liste .material-icons'); if (k.bfItem) { (k.bfItem.UserData = k.bfItem.UserData || {}).IsFavorite = f; } if (x) { x.className = 'material-icons ' + (f ? 'check' : 'add'); } });
        hinweis(f ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt');
      }, function () { hinweis('Das hat nicht geklappt'); });
    }));
    if (i.Type !== 'BoxSet') {
      li.appendChild(rsZeile(d.Played ? 'visibility_off' : 'visibility', d.Played ? 'Nicht gesehen' : 'Gesehen', function () {
        var g = !d.Played;
        (g ? A.markPlayed(uid, i.Id, new Date()) : A.markUnplayed(uid, i.Id)).then(function () {
          d.Played = g; rsNeuLaden();
          Array.prototype.forEach.call(document.querySelectorAll('.bf-k[data-id="' + i.Id + '"] .fort, .rs-f[data-id="' + i.Id + '"] .fort'), function (x) { x.style.display = 'none'; });
          hinweis(g ? 'Als gesehen markiert' : 'Als nicht gesehen markiert');
        }, function () { hinweis('Das hat nicht geklappt'); });
      }));
    }
    if (p.EnableContentDownloading && i.CanDownload && !serie && i.Type !== 'BoxSet') {
      li.appendChild(rsZeile('file_download', 'Herunterladen', function () {
        var a = el('<a class="rs-laden" ' + ladeAttr(i.Id) + '></a>'); document.body.appendChild(a); a.click(); hinweis('Download gestartet'); setTimeout(function () { if (a.parentNode) { a.parentNode.removeChild(a); } }, 2000);
      }));
    }
    if (weiter && d.PlaybackPositionTicks) {
      li.appendChild(rsZeile('close', 'Aus „Weiterschauen“ entfernen', function () {
        var k = m.ziel; fortWeg(i).then(function (ok) { if (ok && k.classList.contains('card')) { k.style.display = 'none'; } });
      }));
    }
    if (p.IsAdministrator) { li.appendChild(rsZeile('more_horiz', 'Mehr (Verwaltung)', function () { rsAktion(i, 'menu', m.x, m.y); })); }
  }
  function rsAuf(z, x, y) {
    var A = api(), sheet = window.innerWidth < 700 || H.classList.contains('layout-mobile'), sec = z.k.closest('.verticalSection, section'), h2 = sec && sec.querySelector('h2, h3'), m;
    var weiter = !!(sec && (sec.classList.contains('ContinueWatching') || (h2 && /Weiterschauen|Continua|Continue/.test(h2.textContent))));
    if (rsM && rsM.ziel === z.k && Date.now() - rsM.zeit < 900) { return; }
    rsZu(); if (typeof zu === 'function') { zu(); }
    m = rsM = { ziel: z.k, x: x, y: y, zeit: Date.now(), e: el('<div id="bf-rsm"' + (sheet ? ' class="unten"' : '') + '><div class="feld" role="menu"><div class="kopf"></div><div class="li"><p>Lädt …</p></div></div></div>') };
    document.body.appendChild(m.e);
    function ort() { var f = m.e.firstChild; if (sheet) { return; } f.style.left = Math.max(8, Math.min(x, window.innerWidth - f.offsetWidth - 8)) + 'px'; f.style.top = Math.max(8, Math.min(y, window.innerHeight - f.offsetHeight - 8)) + 'px'; }
    ort();
    m.e.addEventListener('click', function (e) { if (e.target === m.e && Date.now() - m.zeit > 500) { e.preventDefault(); e.stopPropagation(); rsZu(); } });
    m.e.addEventListener('contextmenu', function (e) { e.preventDefault(); if (e.target === m.e && Date.now() - m.zeit > 900) { rsZu(); } });
    Promise.all([A.getItem(A.getCurrentUserId(), z.id), A.getCurrentUser()]).then(function (r) {
      if (rsM !== m) { return; } if (!RS_ARTEN[r[0].Type]) { rsZu(); return; }
      rsFuellen(m, r[0], r[1], weiter); ort();
    }, function () { if (rsM === m) { rsZu(); hinweis('Das hat nicht geklappt'); } });
  }
  window.addEventListener('contextmenu', function (e) {
    var z; if (rsM && rsM.e.contains(e.target)) { return; }
    z = rsZiel(e.target); if (!z) { return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (z.typ && !RS_ARTEN[z.typ]) { return; } /* Bibliotheks-Kacheln u. ae.: gar kein Menue */
    rsZeit = Date.now(); rsAuf(z, e.clientX, e.clientY);
  }, true);
  /* iPhone kennt kein contextmenu beim langen Druecken -> selbst messen */
  (function () {
    var t = 0, x = 0, y = 0;
    function ab() { clearTimeout(t); t = 0; }
    window.addEventListener('touchstart', function (e) {
      var z, p; ab(); if (e.touches.length !== 1 || (rsM && rsM.e.contains(e.target))) { return; }
      z = rsZiel(e.target); if (!z || (z.typ && !RS_ARTEN[z.typ])) { return; }
      p = e.touches[0]; x = p.clientX; y = p.clientY;
      t = setTimeout(function () { t = 0; if (z.k.isConnected) { rsZeit = Date.now(); rsAuf(z, x, y); } }, 600);
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', function (e) { var p = e.touches[0]; if (t && p && (Math.abs(p.clientX - x) > 10 || Math.abs(p.clientY - y) > 10)) { ab(); } }, { capture: true, passive: true });
    window.addEventListener('touchend', function (e) { ab(); if (rsM && Date.now() - rsZeit < 1500 && rsM.ziel.contains(e.target) && e.cancelable) { e.preventDefault(); } }, true);
    window.addEventListener('touchcancel', ab, true);
    window.addEventListener('scroll', ab, true);
  })();
  window.addEventListener('click', function (e) {
    var t = e.target, z, b;
    if (!t || !t.closest) { return; }
    if (rsM && !rsM.e.contains(t) && Date.now() - rsZeit < 900) { e.preventDefault(); e.stopImmediatePropagation(); return; } /* der Klick nach dem langen Druecken */
    b = t.closest('[data-action="menu"]'); if (!b) { return; } /* Jellyfins „⋮“ auf den Kacheln */
    z = rsZiel(b); if (!z || !RS_ARTEN[z.typ]) { return; }
    e.preventDefault(); e.stopImmediatePropagation(); rsZeit = 0; rsAuf(z, e.clientX, e.clientY);
  }, true);
  window.addEventListener('keydown', function (e) { if (rsM && (e.key === 'Escape' || e.key === 'Esc')) { e.preventDefault(); e.stopImmediatePropagation(); rsZu(); } }, true);
  window.addEventListener('popstate', rsZu);
  window.addEventListener('hashchange', rsZu);
  window.addEventListener('wheel', function (e) { if (rsM && !rsM.e.contains(e.target)) { rsZu(); } }, { passive: true });

  /* ── Fehlerseiten ── */
  function rsVerlaufen() {
    var w = el('<div class="rs-404"><div class="in"><h1>Hast du dich verlaufen?</h1><p>Diese Seite gibt es nicht oder der Titel ist nicht mehr da. Auf der Startseite gibt es jede Menge zu entdecken.</p><a href="#/home">Zur Startseite</a></div></div>');
    if (api()) { hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Limit: 1, ImageTypes: 'Backdrop' }).then(function (l) { if (l[0]) { var i = l[0]; w.setAttribute('style', css(bfUrl(i.Id, 'Backdrop', (i.BackdropImageTags || [])[0], 1280))); } }, function () {}); }
    return w;
  }
  function rsFehler() {
    var s = document.getElementById('fallbackPage'), A = api(), h = adr(), id, w;
    if (s && !s.querySelector('.rs-404')) { s.appendChild(rsVerlaufen()); }
    H.classList.toggle('rs-verlaufen', !!s && !s.classList.contains('hide'));
    id = (/^#\/details\?(?:.*&)?id=([^&]*)/.exec(h) || [])[1] || (history.state && history.state.bfI) || '';
    if (id !== rsFalschId) {
      rsFalschId = id; rsFalschDa = false;
      if (id && A) {
        var weg = function () { if (rsFalschId === id) { rsFalschDa = true; rsFehler(); } };
        A.getItem(A.getCurrentUserId(), id).then(function (i) { if (!i || /^(UserRootFolder|AggregateFolder)$/.test(i.Type)) { weg(); } }, function (r) { if (r && (r.status === 404 || r.status === 400)) { weg(); } });
      }
    }
    w = document.getElementById('bf-rsw');
    if (rsFalschDa && !w) { w = rsVerlaufen(); w.id = 'bf-rsw'; w.addEventListener('click', function (e) { if (e.target.closest('a')) { e.preventDefault(); location.hash = '#/home'; } }); document.body.appendChild(w); }
    else if (!rsFalschDa && w) { w.parentNode.removeChild(w); }
  }

  /* ── Serverauswahl und Hinweis-Fenster ── */
  function rsKleinkram() {
    Array.prototype.forEach.call(document.querySelectorAll('#selectServerPage .loginSquareCard .cardImageContainer'), function (c) {
      if (!c.querySelector('.cardImageIcon.storage') || c.querySelector('img.rs-logo')) { return; }
      c.appendChild(el('<img class="rs-logo" alt="" src="' + esc(wortmarke()) + '">'));
    });
    if (rsVerwaltung()) { return; }
    Array.prototype.forEach.call(document.querySelectorAll('.dialogContainer .dialog .btnOption'), function (b) {
      var d = b.closest('.dialog'); if (d && !d.classList.contains('rs-dlg') && !d.classList.contains('actionSheet') && !d.classList.contains('bf-amd')) { d.classList.add('rs-dlg'); }
    });
  }
  function rsTakt() {
    /* Jellyfins Mehrfachauswahl (Kaestchen beim langen Druecken) abschalten */
    if (!rsVerwaltung()) { Array.prototype.forEach.call(document.querySelectorAll('.itemsContainer'), function (c) { if (c.multiSelect && c.enableMultiSelect) { c.enableMultiSelect(false); } }); }
    rsListe(); rsFehler(); rsKleinkram();
  }

  /* ── Fernseher: Menue oben (nur layout-tv): Profil links, in der Mitte Suche, Woerter und Symbole, rechts Glocke und Logo.
     tvMenue() = Takt, tvAuf() = Auswahl geht in die Leiste (Taste „hoch“ am oberen Rand der Seite), tvMenueZu(ohneFokus) = zurueck in die Seite, tvLage() = Leiste faehrt weg, wenn man weiter unten ist ── */
  var tm = null, tmUid = '', tmAuf = false, tmVor = null, tmNr = 0, tmHash = '', tmStand = 0, tmSperre = 0, tmTakt = 0, tmViews = {};
  function tvZeigbar() {
    return !!api() && !/^#?\/?(login|selectserver|addserver|forgotpassword|forgotpasswordpin|quickconnect|wizard|video|dashboard|configurationpage|configuration)\b/i.test(location.hash.replace(/^#\//, '')) &&
      !H.classList.contains('transparentDocument') && !H.classList.contains('bf-osd');
  }
  function tvGesehen(jetzt) {
    var k = 'bf-tv-gesehen-' + tmUid, v = 0;
    try { if (jetzt) { localStorage.setItem(k, String(Date.now())); } v = parseInt(localStorage.getItem(k), 10); } catch (e) {}
    return v || Date.now() - 7 * 864e5;
  }
  function tvZahl() {
    if (!tm) { return; } tmStand = Date.now(); var m = tm, seitWann = tvGesehen();
    hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending', Limit: 50 }).then(function (l) {
      if (m !== tm) { return; } m.bfTitel = l.filter(function (i) { return i.DateCreated && new Date(i.DateCreated).getTime() > seitWann; }).length; tvZahlZeigen();
    }, function () {});
  }
  function tvZahlZeigen() { /* ungelesene Nachrichten gehen vor, sonst die Zahl neuer Titel */
    if (!tm) { return; } var n = tm.bfTitel || 0, z = tm.querySelector('.tm-zahl');
    z.textContent = n >= 50 ? '50+' : n || ''; z.style.display = n ? '' : 'none';
  }
  function tvAktiv() {
    var h = location.hash, q = (/[?&]bf=(\w+)/.exec(h) || [])[1], par = (/[?&](?:topParentId|parentId)=([0-9a-f]{32})/.exec(h) || [])[1];
    if (/^#\/search/.test(h)) { return q === 'verlauf' ? 'profil' : !q || q === 'suche' ? 'suche' : q === 'neu' && /[?&]l=neu\b/.test(h) ? 'glocke' : q; }
    if (/^#\/(movies|tv|tvshows)\b/.test(h) && par) { return par === tmViews.movies ? 'filme' : par === tmViews.tvshows ? 'serien' : ''; }
    if (/^#\/livetv/.test(h)) { return 'livetv'; }
    if (/^#\/(mypreferences|userprofile)/.test(h)) { return 'profil'; }
    return /^#?(\/(home(\.html)?)?)?(\?tab=0)?$/.test(h) ? 'start' : '';
  }
  function tvZeichnen() {
    if (!tm) { return; } var an = tvAktiv();
    Array.prototype.forEach.call(tm.querySelectorAll('.tm-p'), function (p, n) {
      var a = p.getAttribute('data-p') === an, f = tmAuf && n === tmNr;
      if (p.classList.contains('an') !== a) { p.classList.toggle('an', a); }
      if (p.classList.contains('f') !== f) { p.classList.toggle('f', f); }
    });
  }
  function tvBauen(A) {
    tmUid = A.getCurrentUserId(); if (tm && tm.parentNode) { tm.parentNode.removeChild(tm); } tmAuf = false; H.classList.remove('bf-tvm-auf');
    var P = function (id, ic, t, z, art) { return '<div class="tm-p' + (art ? ' ' + art : '') + '" tabindex="-1" role="menuitem" aria-label="' + t + '" data-p="' + id + '"' + (z ? ' data-z="' + esc(z) + '"' : '') + '>' + (ic ? '<span class="tm-i">' + icon(ic) + (id === 'glocke' ? '<b class="tm-zahl" style="display:none"></b>' : '') + '</span>' : '') + '<span class="tm-t">' + t + '</span></div>'; };
    var m = tm = el('<div id="bf-tvm" data-scroll-mode-x="custom" data-scroll-mode-y="custom" role="menu" aria-label="Menü"><div class="tm-dunkel"></div><div class="tm-l">' +
      '<div class="tm-p tm-ich" tabindex="-1" role="menuitem" aria-label="Profil" data-p="profil"><span class="tm-bild"></span>' + icon('arrow_drop_down') + '</div>' +
      '<div class="tm-m">' + P('suche', 'search', 'Suche', '#/search', 'sym') + P('start', '', 'Startseite', '#/home') + P('serien', '', 'Serien') + P('filme', '', 'Filme') + P('livetv', '', 'Live TV', '#/livetv') + P('liste', '', 'Meine Liste', '#/search?bf=liste') +
      P('neu', 'trending_up', 'Neu und beliebt', '#/search?bf=neu', 'sym') + P('kategorien', 'category', 'Kategorien', '#/search?bf=kategorien', 'sym') + P('zufall', 'shuffle', 'Überrasch mich', '', 'sym') + '</div>' +
      '<div class="tm-r">' + P('glocke', 'notifications', 'Benachrichtigungen', '#/search?bf=neu&l=neu', 'sym') + '<span class="tm-logo"></span></div>' +
      '<div class="tm-sub"><div class="tm-wer"></div>' + P('s-wechsel', 'switch_account', 'Profil wechseln') + P('s-verlauf', 'history', 'Mein Verlauf', '#/search?bf=verlauf') + P('s-einst', 'settings', 'Einstellungen', '#/mypreferencesmenu') + (tvBeenden() ? P('s-ende', 'power_settings_new', 'Blokiflix beenden') : '') + '</div></div></div>');
    /* erst zeigen, wenn klar ist, welche Bibliotheken der Benutzer hat */
    var da = function (id, z) { var p = m.querySelector('[data-p="' + id + '"]'); if (z) { p.setAttribute('data-z', z); p.style.display = ''; } else if (p) { p.style.display = 'none'; } };
    ['serien', 'filme', 'livetv'].forEach(function (x) { da(x); });
    A.getUserViews({}, tmUid).then(function (r) {
      if (m !== tm) { return; } tmViews = {};
      (r.Items || []).forEach(function (v) { if (v.CollectionType && !tmViews[v.CollectionType]) { tmViews[v.CollectionType] = v.Id; } });
      if (tmViews.movies) { da('filme', '#/movies?topParentId=' + tmViews.movies + '&collectionType=movies'); }
      if (tmViews.tvshows) { da('serien', '#/tv?topParentId=' + tmViews.tvshows + '&collectionType=tvshows'); }
      if (tmViews.livetv) { da('livetv', '#/livetv?collectionType=livetv'); }
      tvZeichnen();
    }, function () {});
    A.getCurrentUser().then(function (u) {
      if (m !== tm) { return; } var b = m.querySelector('.tm-bild'); m.querySelector('.tm-wer').textContent = u.Name || '';
      b.textContent = (u.Name || '?').charAt(0).toUpperCase();
      if (u.PrimaryImageTag && A.getUserImageUrl) { var g = new Image(); g.onload = function () { b.textContent = ''; b.style.backgroundImage = 'url("' + g.src + '")'; }; g.src = A.getUserImageUrl(u.Id, { type: 'Primary', tag: u.PrimaryImageTag, width: 160 }); }
    }, function () {});
    var wo = function (e) { var p = e.target.closest ? e.target.closest('.tm-p') : null; return p ? tvPunkte().indexOf(p) : -1; };
    /* Magic Remote / Maus: nur echte Bewegung zaehlt, nicht ein Zeiger, der zufaellig dort liegt */
    m.querySelector('.tm-l').addEventListener('mousemove', function (e) {
      if (!e.movementX && !e.movementY) { return; } if (!tmAuf) { tvAuf(true); }
      var n = wo(e); if (n >= 0) { var x = Array.prototype.indexOf.call(m.querySelectorAll('.tm-p'), tvPunkte()[n]); if (x !== tmNr) { tmNr = x; tvZeichnen(); } }
    });
    m.querySelector('.tm-l').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var n = wo(e); if (n < 0) { if (m.classList.contains('sub')) { tvSub(false); } return; } if (!tmAuf) { tvAuf(true); } tvGehe(tvPunkte()[n]); });
    m.querySelector('.tm-dunkel').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); tvMenueZu(); });
    m.querySelector('.tm-dunkel').addEventListener('mousemove', function (e) { if (tmAuf && m.bfMaus && (e.movementX || e.movementY) && e.clientY > window.innerHeight * .16 && !m.classList.contains('sub')) { tvMenueZu(); } });
    document.body.appendChild(m); tvZahl(); tvZahlZeigen();
  }
  function tvPunkte() {
    var sub = tm && tm.classList.contains('sub');
    return tm ? Array.prototype.filter.call(tm.querySelectorAll('.tm-p'), function (p) { return p.style.display !== 'none' && /^s-/.test(p.getAttribute('data-p')) === sub; }) : [];
  }
  function tvHuelle() { try { return window.parent !== window && /tizen/i.test(navigator.userAgent); } catch (e) { return false; } } /* eigene Samsung-App: Seite steckt in ihrem Rahmen */
  function tvBeenden() { var n = window.NativeShell && window.NativeShell.AppHost; return tvHuelle() ? function () { window.parent.postMessage('blokiflix:beenden', '*'); } : n && n.exit ? function () { n.exit(); } : null; }
  function tvSub(an) { /* Liste unter dem Profilbild */
    tm.classList.toggle('sub', an); var p = an ? tvPunkte()[0] : tm.querySelector('.tm-ich');
    tmNr = Array.prototype.indexOf.call(tm.querySelectorAll('.tm-p'), p); tvZeichnen(); try { p.focus({ preventScroll: true }); } catch (e) {}
  }
  function tvAuf(maus) {
    if (tmAuf || !tm || !H.classList.contains('bf-leiste') || H.classList.contains('bf-ttv')) { return false; } /* Titelseite: ganzer Bildschirm ohne Menue, */
    var a = document.activeElement; tmVor = a && a !== document.body && !tm.contains(a) ? a : null;
    tmAuf = true; tm.bfMaus = maus === true; tm.classList.toggle('tief', H.classList.contains('bf-tvm-weg')); H.classList.add('bf-tvm-auf'); H.classList.remove('bf-tvm-weg');
    var alle = Array.prototype.slice.call(tm.querySelectorAll('.tm-p')), an = tvAktiv(), p = tvPunkte().filter(function (x) { return x.getAttribute('data-p') === an; })[0] || tm.querySelector('[data-p="start"]');
    tmNr = alle.indexOf(p); tvZeichnen(); try { p.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }
  function tvMenueZu(ohneFokus) {
    if (!tmAuf) { return; } tmAuf = false; H.classList.remove('bf-tvm-auf'); tm.classList.remove('sub'); tvZeichnen(); setTimeout(tvLage, 0); var v = tmVor; tmVor = null;
    if (ohneFokus) { if (document.activeElement && tm.contains(document.activeElement)) { document.activeElement.blur(); } return; }
    if (ttS && ttS.w.parentNode) { ttFokus(v && ttS.w.contains(v) ? v : ttS.fokus); return; }
    if (tsS && tsS.w.parentNode) { tsFokus(v && tsS.w.contains(v) ? v : tsS.fokus); return; }
    if (!v || !v.isConnected || !v.getClientRects().length) { v = Array.prototype.filter.call(document.querySelectorAll('.page:not(.hide) .card, .page:not(.hide) button, .page:not(.hide) a'), function (x) { return x.offsetParent; })[0]; }
    if (v) { try { v.focus({ preventScroll: true }); } catch (e) {} } else if (document.activeElement) { document.activeElement.blur(); }
  }
  function tvGehe(p) {
    var id = p.getAttribute('data-p'), z = p.getAttribute('data-z'); tmSperre = Date.now() + 900;
    if (id === 'profil') { tvSub(!tm.classList.contains('sub')); return; } if (id === 's-ende') { tvBeenden()(); return; }
    if (id === 's-wechsel') { tvMenueZu(true); if (window.Dashboard && window.Dashboard.logout) { window.Dashboard.logout(); } return; }
    if (id === 'zufall') {
      tvMenueZu(); hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'Random', Filters: 'IsUnplayed', Limit: 1, Fields: FELDER + ',Overview' }).then(function (l) { if (l[0]) { ttStub[l[0].Id] = l[0]; location.hash = link(l[0]); } else { hinweis('Du hast schon alles gesehen'); } }, function () { hinweis('Gerade nicht möglich'); });
      return;
    }
    if (id === 'glocke') { tvGesehen(true); tvZahl(); }
    if (!z || id === tvAktiv() || z === location.hash) { tvMenueZu(); if (ttS && ttS.oben) { ttS.oben(); } return; }
    tvMenueZu(true); location.hash = z;
  }
  function tvLage() { /* weiter unten auf der Seite faehrt die Leiste weg, ganz oben kommt sie wieder */
    var w = false, s, n = 0;
    if (!tmAuf && H.classList.contains('bf-leiste')) {
      if (H.classList.contains('bf-ve')) { s = document.getElementById('bf-ve'); w = !!s && s.scrollTop > 20; }
      else if (H.classList.contains('bf-tvs')) { w = !!tsS && tsS.re.scrollTop > 20; }
      else if (H.classList.contains('bf-tvo')) { /* unter einer Titelseite zaehlt schon die Seite, die danach wieder da ist */
        for (s = ttS; s && s.art === 'titel' && !s.nurSub && n < 9; n++) { s = s.unter; }
        if (s && s.nurSub) { w = !!s.rz && s.rz.scrollTop > 20; } else if (s && s.reihen) { for (n = 0; n < s.reihen.length && s.reihen[n].weg; n++) { /* leere Reihen zaehlen nicht */ } w = s.zeile > n; }
      } else { w = (window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0) > 40; }
    }
    if (H.classList.contains('bf-tvm-weg') !== w) { H.classList.toggle('bf-tvm-weg', w); }
  }
  function tvTaste(e) {
    if (!H.classList.contains('bf-tv') || !tm) { return; }
    var k = e.keyCode || e.which, n = e.key, ho = k === 38 || n === 'ArrowUp', weg = function () { e.preventDefault(); e.stopImmediatePropagation(); };
    if (tmAuf) {
      if (e.ctrlKey || e.metaKey || e.altKey) { return; }
      var pu = tvPunkte(), alle = Array.prototype.slice.call(tm.querySelectorAll('.tm-p')), i = pu.indexOf(alle[tmNr]), neuNr = -1, sub = tm.classList.contains('sub');
      var li = k === 37 || n === 'ArrowLeft', re = k === 39 || n === 'ArrowRight', ru = k === 40 || n === 'ArrowDown';
      if (li || re || ho || ru || k === 9) {
        weg(); if (k === 9 || (e.repeat && Date.now() - tmTakt < 95)) { return; } tmTakt = Date.now();
        if (sub) { if (ru) { neuNr = Math.min(pu.length - 1, i + 1); } else if (ho && i > 0) { neuNr = i - 1; } else if (!e.repeat) { tvSub(false); } }
        else if (li) { neuNr = Math.max(0, i - 1); } else if (re) { neuNr = Math.min(pu.length - 1, i + 1); } else if (ru && !e.repeat) { tvMenueZu(); }
      }
      else if (k === 13 || n === 'Enter' || k === 32) { weg(); if (!e.repeat && pu[i]) { tvGehe(pu[i]); } }
      else if (k === 461 || k === 10009 || k === 27 || k === 8 || n === 'GoBack' || n === 'BrowserBack' || n === 'Escape') { weg(); if (sub) { tvSub(false); } else { tvMenueZu(); } }
      if (neuNr >= 0 && pu[neuNr]) { tm.bfMaus = false; tmNr = alle.indexOf(pu[neuNr]); tvZeichnen(); try { pu[neuNr].focus({ preventScroll: true }); } catch (x) {} }
      return;
    }
    /* Enter gedrueckt gehalten: nicht gleich das erste Element der neuen Seite ausloesen */
    if ((k === 13 || n === 'Enter') && e.repeat && Date.now() < tmSperre) { weg(); return; }
    /* unsere eigenen Seiten rufen tvAuf() selbst, wenn oben Schluss ist */
    if (!ho || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || !H.classList.contains('bf-leiste') || H.classList.contains('bf-tvo') || H.classList.contains('bf-tvs') || H.classList.contains('bf-mf-offen') || tsOffen()) { return; }
    var a = document.activeElement, h = location.hash, y = window.pageYOffset;
    if (a && (a.tagName === 'TEXTAREA' || a.type === 'range' || a.isContentEditable || a.getAttribute('role') === 'slider')) { return; }
    /* erst Jellyfin selbst nach oben gehen lassen; nur wenn sich nichts bewegt, in die Leiste */
    setTimeout(function () { if (!tmAuf && document.activeElement === a && location.hash === h && window.pageYOffset === y && !tsOffen()) { tvAuf(); } }, 70);
  }
  window.addEventListener('keydown', tvTaste, true);
  document.addEventListener('focus', function () { if (tm) { setTimeout(tvLage, 0); } }, true);
  document.addEventListener('scroll', function () { if (tm) { tvLage(); } }, true);
  /* Zeiger der Magic Remote ganz oben am Rand holt die weggefahrene Leiste zurueck */
  document.addEventListener('mousemove', function (e) { if (tm && !tmAuf && e.clientY < window.innerHeight * .05 && (e.movementX || e.movementY) && H.classList.contains('bf-tvm-weg') && !tsOffen()) { tvAuf(true); } }, true);
  function tvMenue() {
    var A = api(), z = tvZeigbar(), h = location.hash;
    if (h !== tmHash) { tmHash = h; if (tmAuf) { tvMenueZu(true); } }
    if (H.classList.contains('bf-leiste') !== z) { H.classList.toggle('bf-leiste', z); if (!z) { tvMenueZu(true); } }
    H.classList.toggle('bf-reiter', /^#\/(livetv|music|homevideos)\b/.test(h) || /^#\/(movies|tv|tvshows)\?.*tab=[1-9]/.test(h));
    if (!A || !z) { return; }
    if (!tm || !tm.isConnected || tmUid !== A.getCurrentUserId()) { tvBauen(A); }
    if (/^#\/search\?.*\bl=neu\b/.test(h) && tm.bfNeu !== h) { tm.bfNeu = h; tvGesehen(true); tvZahl(); } else if (!/\bl=neu\b/.test(h)) { tm.bfNeu = ''; }
    if (Date.now() - tmStand > 6e5) { tvZahl(); }
    tvZeichnen(); tvLage();
  }

  /* ── Fernseher: Suche, Kategorien, Neu und beliebt, Meine Liste (alles unter #/search, damit Zurueck normal funktioniert) ── */
  var tsS = null, tsVor = '', tsX = -1, tsY = -1;
  function tsArt() { return (/[?&]bf=(\w+)/.exec(location.hash) || [])[1] || 'suche'; }
  function tsWahl() { return decodeURIComponent((/[?&]l=([^&]+)/.exec(location.hash) || [])[1] || ''); }
  function tsWeg(ganz) {
    H.classList.remove('bf-tvs'); if (!tsS) { return; }
    if (tsS.w.parentNode) { tsS.w.parentNode.removeChild(tsS.w); }
    if (ganz) { tsS.lauf++; clearTimeout(tsS.uhr); tsS = null; }
  }
  function tvSuche() {
    var A = api(), an = /^#\/search(\.html)?(\?|$)/.test(location.hash);
    if (!an) { tsVor = location.hash; tsWeg(!A); return; }
    if (!A) { tsWeg(true); return; }
    if (tsArt() === 'verlauf') { tsWeg(true); return; } /* eigene Ebene: verlauf.js */
    H.classList.add('bf-tvs');
    var uid = A.getCurrentUserId(), art = tsArt(), wahl = tsWahl(), key = uid + art + wahl;
    if (tsS && tsS.w.parentNode && tsS.key === key) { tsFokusHalten(); return; }
    /* aus einer Detailseite/Wiedergabe zurueck: alles wie vorher, sonst frisch anfangen */
    if (tsS && tsS.key === key && /^#\/(details|video)/.test(tsVor)) {
      document.body.appendChild(tsS.w); tsS.re.scrollTop = tsS.reY || 0; tsS.ls.scrollTop = tsS.lsY || 0; tsFokus(tsS.fokus); return;
    }
    tsWeg(true); tsBau(key, art, wahl);
  }
  function tsOffen() { return H.classList.contains('bf-tvm-auf') || !!document.querySelector('.dialogContainer .dialog.opened, .dialogContainer .opened, dialog[open]'); }
  function tsFokus(e) { if (!tsS || !e || !tsS.w.contains(e)) { e = tsS && (tsS.ta ? tsS.ta.children[2] : tsS.ls.querySelector('.an') || tsS.ls.firstChild); } if (e) { tsS.fokus = e; e.focus({ preventScroll: true }); } }
  function tsFokusHalten() {
    var a = document.activeElement; if (!tsS || tsS.w.contains(a) || tsOffen()) { return; }
    if (!a || a === document.body || a === H || !a.offsetParent || (a.closest && a.closest('#reactRoot, .skinHeader, #slides-container'))) { tsFokus(tsS.fokus); }
  }
  function tsBau(key, art, wahl) {
    var w = el('<div id="bf-tvs" class="bf-tve ' + esc(art) + '"' + ttEig + '><div class="li"></div><div class="re"' + ttEig + '><h1></h1><div class="ra"></div><p class="nix"></p></div></div>');
    var S = tsS = { w: w, key: key, art: art, li: w.firstChild, re: w.lastChild, h: w.querySelector('h1'), ra: w.querySelector('.ra'), nix: w.querySelector('.nix'), text: '', lauf: 0, uhr: 0, quelle: null, q: '', fokus: null };
    if (art === 'suche') {
      S.tx = el('<div class="tx"></div>'); S.li.appendChild(S.tx);
      S.ta = el('<div class="ta"><div class="ks br bf-f" tabindex="-1" data-t=" " aria-label="Leerzeichen">' + icon('space_bar') + '</div><div class="ks br bf-f" tabindex="-1" data-t="weg" aria-label="Löschen">' + icon('backspace') + '</div>' +
        'abcdefghijklmnopqrstuvwxyz1234567890'.split('').map(function (c) { return '<div class="ks bf-f" tabindex="-1" data-t="' + c + '">' + c + '</div>'; }).join('') + '</div>');
      S.li.appendChild(S.ta);
    }
    S.ls = el('<div class="ls"' + ttEig + '></div>'); S.li.appendChild(S.ls);
    S.neuK = {}; S.wp = el('<p class="wp"></p>'); S.re.insertBefore(S.wp, S.ra);
    w.addEventListener('click', tsKlick);
    w.addEventListener('mousemove', function (e) { /* Magic Remote: Zeiger waehlt aus, aber nicht wenn nur der Inhalt darunter wegrollt */
      if (tsOffen()) { return; }
      if (Math.abs(e.clientX - tsX) + Math.abs(e.clientY - tsY) < 4) { return; } tsX = e.clientX; tsY = e.clientY;
      var f = e.target.closest && e.target.closest('.bf-f'); if (f && f !== document.activeElement) { f.focus({ preventScroll: true }); }
    });
    w.addEventListener('focusin', function (e) { var f = e.target; if (!f.classList || !f.classList.contains('bf-f')) { return; } S.fokus = f; tsBeiFokus(S, f); });
    S.re.addEventListener('scroll', function () { if (w.parentNode) { S.reY = S.re.scrollTop; } tsBilder(S); tsNachladen(S); }, { passive: true });
    S.ls.addEventListener('scroll', function () { if (w.parentNode) { S.lsY = S.ls.scrollTop; } }, { passive: true });
    document.body.appendChild(w);
    var start = null;
    if (art === 'suche') { tsText(S); tsGenres(S, false); start = S.ta.children[2]; tsBeliebt(S); } else {
      if (art === 'kategorien') { tsGenres(S, true); } else if (art === 'liste') { tsListe(S, [['Alles', 'alles', 'Movie,Series'], ['Filme', 'filme', 'Movie'], ['Serien', 'serien', 'Series']].map(function (x) { return { n: x[0], k: x[1], h: x[0] === 'Alles' ? 'Meine Liste' : 'Meine Liste: ' + x[0], leer: 'Noch nichts auf deiner Liste. Öffne einen Titel und wähle „Meine Liste“.', q: { IncludeItemTypes: x[2], Filters: 'IsFavorite', SortBy: 'SortName' } }; })); } else {
        tsListe(S, [{ n: 'Neu hinzugefügt', k: 'neu', q: { IncludeItemTypes: 'Movie,Series', SortBy: 'DateCreated', SortOrder: 'Descending' } }, { n: 'Neue Folgen', k: 'folgen', q: { IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending' } },
          { n: 'Top 10 Filme', k: 'filme', ids: 'Movie' }, { n: 'Top 10 Serien', k: 'serien', ids: 'Series' }]);
      }
      Array.prototype.forEach.call(S.ls.children, function (z) { if (!start || (wahl && (z.bfE.k === wahl || z.bfE.n === wahl))) { start = z; } });
      if (start) { tsQuelle(S, start.bfE, start); tsZeileZeigen(S, start); }
    }
    tsFokus(start);
  }
  function tsListe(S, l) {
    S.ls.innerHTML = ''; S.ls.scrollTop = 0;
    l.forEach(function (e) { var z = el('<div class="lz bf-f" tabindex="-1">' + (e.i ? icon(e.i) : '') + '<span>' + esc(e.n) + '</span></div>'); z.bfE = e; S.ls.appendChild(z); });
  }
  function tsGenreE(g) { return { n: g[0], k: g[0], q: { IncludeItemTypes: 'Movie,Series', Genres: g[1], SortBy: 'DateCreated', SortOrder: 'Descending' } }; }
  function tsGenres(S, alle) {
    tsListe(S, (alle ? [{ n: 'Alle Filme', k: 'filme', h: 'Alle Filme von A bis Z', q: { IncludeItemTypes: 'Movie', SortBy: 'SortName' } }, { n: 'Alle Serien', k: 'serien', h: 'Alle Serien von A bis Z', q: { IncludeItemTypes: 'Series', SortBy: 'SortName' } },
      { n: 'Sammlungen', k: 'sammlungen', leer: 'Hier gibt es für dich keine Sammlungen.', q: { IncludeItemTypes: 'BoxSet', SortBy: 'SortName' } }] : []).concat(GENRES.map(tsGenreE)));
  }
  function tsText(S) { S.tx.innerHTML = S.text ? '<span>' + esc(S.text.length > 22 ? '…' + S.text.slice(-21) : S.text).replace(/ /g, '&nbsp;') + '</span><i></i>' : '<em>Filme, Serien, Personen</em>'; }

  /* Raster rechts fuellen: e = { h|n Ueberschrift, q Abfrage | ids Top-10-Liste | l fertige Liste } */
  function tsQuelle(S, e, zeile) {
    if (S.quelle === e) { return; }
    clearTimeout(S.uhr); S.quelle = e; var lauf2 = ++S.lauf; S.ab = 0; S.fertig = !e.q; S.laedt = false; S.ids = {};
    Array.prototype.forEach.call(S.ls.children, function (z) { z.classList.toggle('an', z === zeile); });
    S.h.textContent = e.h || e.n; S.nix.textContent = ''; S.postSig = ''; S.wp.textContent = ''; S.wp.style.display = 'none';
    if (e.l) {
      S.ra.innerHTML = ''; S.ra.bfBis = 0; S.re.scrollTop = 0; tsKacheln(S, e.l);
      if (!S.ra.children.length && !e.warten) { S.nix.textContent = e.leer || 'Hier ist noch nichts.'; } return;
    }
    S.leeren = true;
    if (e.ids) {
      top10Lauf.then(function () { var ids = (top10 || {})[e.ids] || []; return ids.length ? nachIds(ids) : []; }).then(function (l) { if (S.lauf !== lauf2) { return; } tsLeeren(S); tsKacheln(S, l.slice(0, 10), true); if (!l.length) { S.nix.textContent = 'Gerade gibt es keine Top 10.'; } }, function () { tsFehler(S, lauf2); });
    } else { tsMehr(S); }
  }
  function tsLeeren(S) { if (S.leeren) { S.leeren = false; S.ra.innerHTML = ''; S.ra.bfBis = 0; S.re.scrollTop = 0; } }
  function tsFehler(S, lauf2) { if (S.lauf !== lauf2) { return; } S.laedt = false; S.fertig = true; tsLeeren(S); if (!S.ra.children.length) { S.nix.textContent = 'Das konnte gerade nicht geladen werden.'; } S.quelle = null; }
  function tsMehr(S) {
    var e = S.quelle, lauf2 = S.lauf, q = {}, k; if (!e || !e.q || S.fertig || S.laedt) { return; } S.laedt = true;
    for (k in e.q) { q[k] = e.q[k]; } q.StartIndex = S.ab; q.Limit = 40;
    hole(q).then(function (l) {
      if (S.lauf !== lauf2) { return; } tsLeeren(S); S.ab += 40; S.fertig = l.length < 40; S.laedt = false; tsKacheln(S, l);
      if (!S.ra.children.length) { S.nix.textContent = e.leer || 'Hier ist noch nichts.'; } else { tsNachladen(S); }
    }, function () { tsFehler(S, lauf2); });
  }
  function tsNachladen(S) { if (S === tsS && S.w.parentNode && !S.fertig && !S.laedt && S.re.scrollTop + S.re.clientHeight * 2 > S.re.scrollHeight) { tsMehr(S); } }
  /* Plakat, gemeinsam fuer Suche, Startseite und Titelseite. o = { nr: Zahl auf rotem Eck, gross: Top-10-Ziffer, breit: Querbild, px: Bildbreite }.
     Bilder haengen an data-src und werden erst geholt, wenn man in die Naehe kommt (tvBilder) */
  function tvKachel(i, o) {
    o = o || {}; var ep = i.Type === 'Episode' || i.Type === 'Season', t = ep ? i.SeriesPrimaryImageTag : (i.ImageTags || {}).Primary, px = o.px || 360, p = (i.UserData || {}).PlayedPercentage;
    var u = o.breit ? ((i.ImageTags || {}).Thumb ? bild(i.Id, 'Thumb', i.ImageTags.Thumb, 480) : quer(i, 480)) : t ? bild(ep ? i.SeriesId : i.Id, 'Primary', t, px) : quer(i, 480);
    var in10 = !o.nr && !o.gross && ['Movie', 'Series'].some(function (x) { return ((top10 || {})[x] || []).indexOf(i.Id) >= 0; });
    var s = i.Type === 'Series' && neu(i.DateLastMediaAdded, 10) && !neu(i.DateCreated, 10) ? 'Neue Folgen' : !ep && i.Type !== 'BoxSet' && neu(i.DateCreated, 10) ? 'Neu' : '', name = (i.SeriesName ? i.SeriesName + ': ' : '') + i.Name;
    var k = el('<a class="tk bf-f' + (o.gross ? ' t10' : '') + (o.breit ? ' breit' : '') + '" tabindex="-1" href="' + esc(link(i)) + '" aria-label="' + esc((o.gross ? 'Platz ' + o.gross + ': ' : '') + name) + '">' + (o.gross ? '<b class="zi z' + o.gross + '" data-n="' + o.gross + '" aria-hidden="true">' + o.gross + '</b>' : '') +
      '<span class="b">' + (u ? '<img alt="" data-src="' + esc(u) + '">' : '<b>' + esc(i.SeriesName || i.Name) + '</b>') + (o.nr ? '<span class="nr">' + o.nr + '</span>' : in10 ? '<span class="top">TOP<br>10</span>' : '') + (s && !p ? '<span class="sch">' + s + '</span>' : '') +
      (i.Type === 'Episode' && i.IndexNumber != null ? '<span class="sf">S' + i.ParentIndexNumber + ':F' + i.IndexNumber + '</span>' : '') + (p ? '<span class="fo"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</span></a>');
    var f = t && !o.breit && !ep ? bfFarbe(i, t) : ''; if (f) { k.querySelector('.b').style.backgroundColor = f; }
    k.bfItem = i; k.addEventListener('click', function () { ttStub[i.Id] = i; }); return k;
  }
  function tvBilder(z, bis) { /* z = Element mit Kacheln als Kinder: Bilder bis Nummer bis holen */
    var k = z.children, n, g; for (n = z.bfBis || 0; n < k.length && n < bis; n++) { g = k[n].querySelector('img[data-src]'); if (g) { g.src = g.getAttribute('data-src'); g.removeAttribute('data-src'); } }
    z.bfBis = Math.max(z.bfBis || 0, Math.min(n, k.length));
  }
  function tsKacheln(S, l, nummern) {
    l.forEach(function (i, n) { if (!S.ids[i.Id]) { S.ids[i.Id] = 1; S.ra.appendChild(tvKachel(i, { nr: nummern ? n + 1 : 0, px: 360 })); } });
    tsBilder(S);
  }
  function tsBilder(S) { var h = window.innerHeight, zh = S.ra.firstChild ? S.ra.firstChild.offsetHeight || h * .4 : h * .4; tvBilder(S.ra, 4 * (Math.ceil((S.re.scrollTop + h) / zh) + 2)); }
  function tsBeliebt(S) { /* Top 10 Filme und Serien abwechselnd, danach gut bewertete Titel */
    var e = S.basis = { h: 'Beliebte Suchen', l: [] }, lauf2 = ++S.lauf; S.quelle = e; S.h.textContent = e.h; S.fertig = true;
    Promise.all([top10Lauf.then(function () { var f = (top10 || {}).Movie || [], s = (top10 || {}).Series || [], ids = [], n; for (n = 0; n < 10; n++) { if (f[n]) { ids.push(f[n]); } if (s[n]) { ids.push(s[n]); } } return ids.length ? nachIds(ids) : []; }).then(null, function () { return []; }),
      hole({ IncludeItemTypes: 'Movie,Series', SortBy: 'CommunityRating', SortOrder: 'Descending', MinCommunityRating: 7, Limit: 40 }).then(null, function () { return []; })]).then(function (r) {
      e.l = r[0].concat(r[1].filter(function (x) { return !r[0].some(function (y) { return y.Id === x.Id; }); }));
      if (S.lauf !== lauf2) { return; } S.quelle = null; tsQuelle(S, e);
    });
  }

  /* Suchen */
  function tsTippe(S, t) {
    var neuT = t === 'weg' ? S.text.slice(0, -1) : S.text.length < 40 ? (S.text + t).replace(/^ +/, '').replace(/ {2,}/g, ' ') : S.text;
    if (neuT === S.text) { return; } S.text = neuT; tsText(S); clearTimeout(S.suchUhr); clearTimeout(S.uhr); S.sLauf = (S.sLauf || 0) + 1;
    if (!S.text.trim()) { tsGenres(S); if (S.beliebt || (S.basis && S.basis.h === 'Beliebte Suchen')) { S.quelle = null; tsQuelle(S, S.beliebt || S.basis); S.basis = S.beliebt || S.basis; } return; }
    if (!S.beliebt) { S.beliebt = S.basis; }
    S.suchUhr = setTimeout(function () { tsSuchen(S, S.text.trim(), S.sLauf); }, 300);
  }
  function tsRang(n, t) { n = tsGlatt(n); t = tsGlatt(t); return n === t ? 0 : n.indexOf(t) === 0 ? 1 : (' ' + n).indexOf(' ' + t) >= 0 ? 2 : 3; }
  function tsGlatt(s) { s = String(s).toLowerCase(); return (s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s).replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function tsSuchen(S, t, sl) {
    var A = api(), uid = A.getCurrentUserId(), q = { IncludeItemTypes: 'Movie,Series', Limit: 60 };
    function titel(x) { var o = {}, k; for (k in q) { o[k] = q[k]; } o.searchTerm = x; return hole(o); }
    /* ohne Umlaut-Tasten: „koenig“ findet auch „König“ */
    var um = t.replace(/([aou])e/gi, '$1');
    titel(t).then(function (l) { return l.length || um === t ? l : titel(um); }).then(function (l) {
      if (S.sLauf !== sl) { return; }
      l = l.map(function (i, n) { return [tsRang(i.Name, t), n, i]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
      var e = S.basis = { h: 'Ergebnisse für „' + t + '“', l: l, leer: 'Zu „' + t + '“ wurde nichts gefunden. Probiere einen anderen Titel, eine Person oder ein Genre.' };
      var pers = [];
      var gen = GENRES.filter(function (g) { return tsRang(spGen(g[0]), t) < 3; }).slice(0, 3).map(function (g) { var x = tsGenreE(g); x.i = 'category'; return x; });
      function zeigen() {
        var fi = S.w.parentNode && S.ls.contains(document.activeElement) ? Array.prototype.indexOf.call(S.ls.children, document.activeElement) : -1;
        tsListe(S, gen.concat(l.slice(0, 6).map(function (i) { return { n: i.Name + (l.some(function (x) { return x !== i && x.Name === i.Name; }) && i.ProductionYear ? ' (' + i.ProductionYear + ')' : ''), i: i.Type === 'Series' ? 'tv' : 'movie', zu: link(i), titel: i }; })).concat(pers));
        if (fi >= 0) { tsFokus(S.ls.children[Math.min(fi, S.ls.children.length - 1)] || S.ta.children[2]); }
      }
      S.quelle = null; tsQuelle(S, e); zeigen();
      if (t.length < 2) { return; }
      A.getPeople(uid, { searchTerm: t, Limit: 12 }).then(function (r) {
        var p = (r.Items || r || []).map(function (x, n) { return [tsRang(x.Name, t), n, x]; }).filter(function (x) { return x[0] < 3; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, 6).map(function (x) { return x[2]; });
        /* nur Personen, zu denen es fuer diesen Benutzer auch Titel gibt */
        return Promise.all(p.map(function (x) { return hole({ PersonIds: x.Id, IncludeItemTypes: 'Movie,Series', Limit: 1 }).then(function (y) { return y.length ? { n: x.Name, i: 'person', h: 'Titel mit ' + x.Name, q: { PersonIds: x.Id, IncludeItemTypes: 'Movie,Series', SortBy: 'PremiereDate', SortOrder: 'Descending' } } : null; }, function () { return null; }); }));
      }).then(function (p) {
        p = p.filter(Boolean).slice(0, 4); if (S.sLauf !== sl || !p.length) { return; } var aktiv = S.quelle; pers = p; zeigen();
        if (!l.length && aktiv === e && !S.ra.contains(document.activeElement)) { S.quelle = null; tsQuelle(S, p[0], S.ls.querySelectorAll('.lz')[gen.length]); } /* nur eine Person passt -> gleich ihre Titel zeigen */
      }, function () {});
    }, function () { if (S.sLauf === sl) { S.quelle = null; tsQuelle(S, { h: 'Ergebnisse für „' + t + '“', l: [], leer: 'Die Suche antwortet gerade nicht.' }); } });
  }

  /* Bedienung */
  function tsBeiFokus(S, f) {
    clearTimeout(S.uhr);
    if (f.bfSatz) { S.wp.textContent = f.bfSatz.filter(Boolean).join(' · '); }
    if (f.bfE) {
      var e = f.bfE.zu ? S.basis : f.bfE; if (S.quelle !== e) { S.uhr = setTimeout(function () { if (S.fokus === f) { tsQuelle(S, e, f.bfE.zu ? null : f); } }, 380); }
    } else if (S.ta && S.ta.contains(f) && S.basis && S.quelle !== S.basis && S.basis.l.length) { S.uhr = setTimeout(function () { tsQuelle(S, S.basis); }, 380); }
  }
  function tsKlick(e) {
    var f = e.target.closest && e.target.closest('.bf-f'), S = tsS; if (!f || !S) { return; }
    if (f.getAttribute('data-t')) { e.preventDefault(); tsTippe(S, f.getAttribute('data-t')); if (f !== document.activeElement) { f.focus({ preventScroll: true }); } return; }
    if (f.bfE) { if (f.bfE.zu) { S.fokus = f; ttStub[f.bfE.titel.Id] = f.bfE.titel; location.hash = f.bfE.zu; } else { tsQuelle(S, f.bfE, f); } }
  }
  function tsZeileZeigen(S, z) { var a = z.offsetTop, b = a + z.offsetHeight, L = S.ls; if (a < L.scrollTop + 8) { L.scrollTop = Math.max(0, a - z.offsetHeight); } else if (b > L.scrollTop + L.clientHeight - z.offsetHeight) { L.scrollTop = b - L.clientHeight + z.offsetHeight; } }
  function tsHin(S, z, schnell) {
    if (!z) { return; } z.focus({ preventScroll: true });
    if (S.ls.contains(z)) { tsZeileZeigen(S, z); } else if (S.ra.contains(z)) {
      var y = z.offsetTop < S.ra.offsetTop + 10 ? 0 : z.offsetTop - Math.round(window.innerHeight * .05);
      if (schnell || !S.re.scrollTo) { S.re.scrollTop = y; } else { S.re.scrollTo({ top: y, behavior: 'smooth' }); }
      tvBilder(S.ra, Array.prototype.indexOf.call(S.ra.children, z) + 14);
    }
  }
  function tsLinks(S) { /* zurueck in die linke Spalte: dorthin, wo man war */
    var z = S.links && S.li.contains(S.links) ? S.links : null; return z || S.ls.querySelector('.an') || (S.ta ? S.ta.children[2] : S.ls.firstChild);
  }
  function tsRechts(S) { /* erstes sichtbares Plakat, bzw. das zuletzt gewaehlte */
    var k = S.ra.children, n; if (S.rechts && S.ra.contains(S.rechts) && S.rechtsLauf === S.lauf) { return S.rechts; }
    for (n = 0; n < k.length; n++) { if (k[n].offsetTop >= S.re.scrollTop) { return k[n]; } } return k[0];
  }
  function tsTaste(e) {
    var S = tsS; if (!S || !S.w.parentNode || !tv() || e.ctrlKey || e.altKey || e.metaKey) { return; }
    var a = document.activeElement, c = e.keyCode, r = { 37: 'l', 38: 'h', 39: 'r', 40: 'u' }[c] || { ArrowLeft: 'l', ArrowUp: 'h', ArrowRight: 'r', ArrowDown: 'u' }[e.key];
    if (tsOffen()) { return; } /* offenes Menue oder Dialog hat Vorrang */
    if (!S.w.contains(a)) { tsFokusHalten(); a = document.activeElement; if (!S.w.contains(a)) { return; } }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (c === 13 || e.key === 'Enter') { halt(); if (!e.repeat || a.getAttribute('data-t') === 'weg') { a.click(); } return; }
    if (S.ta && e.key === 'Backspace' && S.text) { halt(); if (!S.ta.contains(a)) { S.ta.children[1].focus({ preventScroll: true }); } tsTippe(S, 'weg'); return; }
    if (S.ta && e.key && e.key.length === 1 && (e.key !== ' ' || S.text)) { halt(); if (!S.ta.contains(a)) { S.ta.children[2].focus({ preventScroll: true }); } tsTippe(S, e.key.toLowerCase()); return; }
    if (!r) { return; } halt();
    var z = null, n, v, oben = e.repeat ? null : 'menue'; /* ganz oben geht „hoch“ in die Leiste */
    if (S.ra.contains(a)) {
      n = Array.prototype.indexOf.call(S.ra.children, a); v = S.ra.children;
      if (r === 'l') { z = n % 4 ? v[n - 1] : tsLinks(S); } else if (r === 'r') { z = n % 4 < 3 ? v[n + 1] : null; } else if (r === 'h') { z = v[n - 4] || oben; } else { z = v[n + 4] || (Math.floor(n / 4) < Math.floor((v.length - 1) / 4) ? v[v.length - 1] : null); }
      if (z && z.nodeType && S.ra.contains(z)) { S.rechts = z; S.rechtsLauf = S.lauf; }
    } else {
      S.links = a;
      if (S.ta && S.ta.contains(a)) {
        v = S.ta.children; n = Array.prototype.indexOf.call(v, a);
        if (n < 2) { z = r === 'l' ? (n ? v[0] : null) : r === 'r' ? (n ? 'rechts' : v[1]) : r === 'u' ? v[n ? 6 : 2] : oben; } else {
          var sp = (n - 2) % 6; z = r === 'l' ? (sp ? v[n - 1] : null) : r === 'r' ? (sp < 5 ? v[n + 1] : 'rechts') : r === 'h' ? (n < 8 ? v[sp < 3 ? 0 : 1] : v[n - 6]) : v[n + 6] || S.ls.firstChild;
        }
      } else if (r === 'l') { return; } else if (r === 'r') { z = 'rechts'; if (a.bfE && S.quelle !== (a.bfE.zu ? S.basis : a.bfE)) { tsQuelle(S, a.bfE.zu ? S.basis : a.bfE, a.bfE.zu ? null : a); return; } } else { z = r === 'u' ? a.nextElementSibling : a.previousElementSibling || (S.ta ? S.ta.children[S.taUnten || 32] : oben); }
      if (S.ta && S.ta.contains(a) && z && z.nodeType && S.ls.contains(z)) { S.taUnten = Array.prototype.indexOf.call(S.ta.children, a); }
    }
    if (z === 'menue') { if (typeof tvAuf === 'function') { tvAuf(); } return; }
    if (z === 'rechts') { z = tsRechts(S); if (S.leeren || !z) { return; } if (z) { S.rechts = z; S.rechtsLauf = S.lauf; } }
    tsHin(S, z, e.repeat);
  }
  window.addEventListener('keydown', tsTaste, true);

  /* ═══ Fernseher: Startseite, Filme, Serien (#bf-tvh) und Titelseite (#bf-tvt) ═══
     Eigene Ebenen ueber Jellyfins Seiten (die sind solange ausgeblendet, html.bf-tvo). Adresse und Verlauf bleiben die von Jellyfin, darum arbeitet
     „Zurueck“ normal. ttS = sichtbare Ebene; ttLager merkt sich die letzten Ebenen samt Fokus, damit „Zurueck“ sofort an derselben Stelle landet.
     Abspielen laeuft ueber Jellyfins eigene Klick-Aktionen (emby-itemscontainer + data-action). */
  var ttS = null, ttLager = {}, ttFolge = [], ttUid = '', ttGespielt = 0, ttNativ = {}, ttStub = {}, ttX = -1, ttY = -1, ttRad = 0, ttTakt = 0;
  var ttEig = ' data-scroll-mode-x="custom" data-scroll-mode-y="custom"'; /* sonst schiebt Jellyfins Scroll-Hilfe (TV, bei jedem Fokus) unsere Ebenen aus dem Bild */
  function ttZiel() {
    var h = location.hash, m, p; if (!tvZeigbar()) { return ''; }
    if (/^#?(\/(home(\.html)?)?)?(\?tab=0)?$/.test(h)) { return 'start'; }
    m = /^#\/(movies|tv|tvshows)\?/.exec(h); p = m && !/[?&]tab=[1-9]/.test(h) && (/topParentId=([0-9a-f]{32})/.exec(h) || [])[1];
    if (p) { return (m[1] === 'movies' ? 'filme:' : 'serien:') + p; }
    if (tmViews.livetv && /^#\/livetv\b/.test(h) && !/[?&]tab=[1-9]/.test(h)) { return 'livetv'; }
    m = /^#\/details\?(?:.*&)?id=([0-9a-f]{32})/.exec(h); return m && !ttNativ[m[1]] ? 'titel:' + m[1] : '';
  }
  var ttRueck = 0; /* wann zuletzt „Zurueck“ gedrueckt wurde: Jellyfin fuehrt auf Titelseiten keine Verlaufsnummer */
  function ttLeeren2(S) { Array.prototype.forEach.call(document.querySelectorAll('#bf-tvh'), function (w) { if (w !== S.unter.w) { ttRaus(w); } }); }
  function ttRaus(w) { if (w.parentNode) { w.parentNode.removeChild(w); } }
  function ttFort(S) { clearTimeout(S.geht); S.geht = 0; S.w.classList.remove('rein', 'geht'); if (S !== ttS) { ttRaus(S.w); } }
  function ttLeeren(x) { Array.prototype.forEach.call(document.querySelectorAll('#bf-tvh, #bf-tvt'), function (w) { if (w !== x && !w.classList.contains('geht')) { ttRaus(w); } }); }
  function ttNachher(w, f) { /* f laeuft, wenn das Ausblenden wirklich zu Ende ist (nicht nach Uhr: langsame Fernseher fangen spaeter an) */
    var t = 0; function ab(e) { if (e && e.target !== w) { return; } clearTimeout(t); w.removeEventListener('animationend', ab); w.removeEventListener('webkitAnimationEnd', ab); f(); } w.addEventListener('animationend', ab); w.addEventListener('webkitAnimationEnd', ab); t = setTimeout(ab, 1500);
  }
  function ttWeg(art) { /* art: 'geht' = Ebene blendet oben aus, 'bleibt' = liegt weiter fertig unter der neuen (Titel nur kurz), sonst sofort weg */
    var S = ttS; H.classList.remove('bf-tvo', 'bf-ttv'); if (!S) { return; } ttS = null; clearTimeout(S.zuUhr); if (S.zu) { S.zu = false; art = ''; }
    if (!art || !S.w.parentNode) { ttFort(S); return; } clearTimeout(S.geht); S.w.classList.remove('rein');
    if (art === 'geht') { S.w.classList.add('geht'); if (S.w.contains(document.activeElement)) { document.activeElement.blur(); } ttNachher(S.w, function () { if (S !== ttS) { ttFort(S); } }); }
    else if (S.art === 'titel') { S.geht = setTimeout(function () { ttFort(S); }, 700); }
  }
  function ttSchliessen(S) { /* „Zurueck“ auf der Titelseite: erst ausblenden, dann die Adresse wechseln. Andersherum baut Jellyfin gleichzeitig seine Seite auf und am Fernseher faellt die Animation aus */
    var u = S.unter; if (S.zu) { return true; } ttRueck = Date.now(); if (!u || u === S || !ttLager[u.key]) { return false; }
    S.zu = true; if (u.w.parentNode !== document.body) { document.body.insertBefore(u.w, S.w); u.zeigen(); } clearTimeout(S.geht); S.w.classList.remove('rein', 'her', 'auf');
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (ttS !== S || !S.zu) { return; } if (u.art === 'start') { H.classList.remove('bf-ttv'); } S.w.classList.add('geht');
      ttNachher(S.w, function () { if (ttS === S && S.zu) { ttRueck = Date.now(); history.back(); S.zuUhr = setTimeout(function () { if (ttS === S && S.zu) { S.zu = false; S.w.classList.remove('geht'); } }, 2500); } });
    }); });
    return true;
  }
  function tvSeiten() {
    var A = api(), z = ttZiel(), uid = A ? A.getCurrentUserId() : '', S, x;
    if (/^#\/video/.test(location.hash) || H.classList.contains('bf-osd')) { ttGespielt = Date.now(); }
    if (ttUid !== uid) { ttWeg(); ttLeeren(); ttLager = {}; ttFolge = []; ttUid = uid; }
    if (!z) { ttWeg(ttS && ttS.art === 'titel' && !/^#\/video/.test(location.hash) ? 'geht' : ''); ttLeeren(); return; }
    if (ttS && ttS.key === z && ttS.w.parentNode) { ttHalten(); return; }
    var vor = ttS, titel = z.indexOf('titel:') === 0, back = vor && vor.art === 'titel' && (!titel || Date.now() - ttRueck < 4000); ttRueck = 0;
    ttWeg(back ? 'geht' : titel ? 'bleibt' : ''); S = ttLager[z];
    if (S && Date.now() - S.stand > 36e5) { S = null; }
    ttFolge = ttFolge.filter(function (k) { return k !== z; }); ttFolge.push(z);
    while (ttFolge.length > 6) { x = ttFolge.shift(); delete ttLager[x]; }
    var alt = S && S.stand < ttGespielt; if (!S) { S = ttLager[z] = z.indexOf('titel:') === 0 ? ttTitel(z, z.slice(6)) : z === 'livetv' ? tlvSeite(z) : ttStart(z); }
    ttS = S; ttFort(S); if (titel && !back) { S.w.classList.remove('her', 'auf'); S.w.classList.add('rein'); S.geht = setTimeout(function () { S.w.classList.remove('rein'); }, 900); } H.classList.add('bf-tvo'); H.classList.toggle('bf-ttv', S.art === 'titel' && !S.nurSub); if (titel) { if (!back && (vor || Date.now() - ttGespielt > 6000)) { S.unter = vor; } document.body.appendChild(S.w); if (S.unter && S.unter.art === 'start') { ttLeeren2(S); } } else { if (S.w.parentNode !== document.body) { document.body.appendChild(S.w); } ttLeeren(S.w); }
    if (titel && !back && vor && S.rl && !S.nurSub) { if (S.sicht) { S.zurueck(); } S.wo = ''; S.fokus = S.rl.querySelector('.kz'); S.beiMaus(S.fokus); } /* neu geoeffnet: wieder auf „Abspielen“ */
    if (alt) { S.stand = Date.now(); S.frisch(); } S.zeigen(); ttFokus(S.fokus);
  }
  function ttFokus(e) {
    var S = ttS; if (!S) { return; } if (!e || !S.w.contains(e) || !e.getClientRects().length) { e = S.erst() || S.w; }
    if (e !== S.w) { S.fokus = e; } try { e.focus({ preventScroll: true }); } catch (x) {}
  }
  function ttHalten() { var a = document.activeElement; if (!ttS || tsOffen() || (a !== ttS.w && ttS.w.contains(a))) { return; } if (a === ttS.w && !ttS.erst()) { return; } ttFokus(ttS.fokus); }
  function ttTasteL(e) { /* l h r u = links hoch rechts unten, z = zurueck, ok */
    var c = e.keyCode || e.which, n = e.key;
    return { 37: 'l', 38: 'h', 39: 'r', 40: 'u', 13: 'ok', 461: 'z', 10009: 'z', 27: 'z', 8: 'rueck' }[c] || { ArrowLeft: 'l', ArrowUp: 'h', ArrowRight: 'r', ArrowDown: 'u', Enter: 'ok', Escape: 'z', GoBack: 'z', BrowserBack: 'z', Backspace: 'rueck' }[n] || '';
  }
  function ttTaste(e) {
    var S = ttS, r; if (!S || !S.w.parentNode || !tv() || e.ctrlKey || e.altKey || e.metaKey || tsOffen()) { return; } r = ttTasteL(e); if (!r) { return; }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (S.zu) { halt(); return; }
    if (r === 'z' || r === 'rueck') { if (S.zurueck()) { halt(); } else if (S.art === 'titel' && ttSchliessen(S)) { halt(); } else if (r === 'z' && S.art === 'start' && typeof tvHuelle === 'function' && tvHuelle()) { halt(); tvBeenden()(); } else if (r === 'rueck') { halt(); if (S.art !== 'start') { history.back(); } } return; }
    if (!S.w.contains(document.activeElement) || document.activeElement === S.w) { ttFokus(S.fokus); }
    if (r === 'l' && document.activeElement === S.w) { return; }
    halt(); if (r === 'ok') { if (!e.repeat && document.activeElement !== S.w) { if (!S.ok || !S.ok()) { document.activeElement.click(); } } return; }
    /* gedrueckt gehalten: nicht schneller, als der Fernseher zeichnen kann */
    if (e.repeat && Date.now() - ttTakt < 95) { return; } ttTakt = Date.now(); S.geh(r, e.repeat);
  }
  window.addEventListener('keydown', ttTaste, true);
  function ttMaus(S) { /* Magic Remote: Zeiger waehlt aus, Rad blaettert */
    S.w.addEventListener('mousemove', function (e) {
      if (tsOffen() || Math.abs(e.clientX - ttX) + Math.abs(e.clientY - ttY) < 4) { return; } ttX = e.clientX; ttY = e.clientY;
      var f = e.target.closest && e.target.closest('.bf-f'); if (f && f !== document.activeElement) { S.fokus = f; f.focus({ preventScroll: true }); if (S.beiMaus) { S.beiMaus(f); } }
      if (S.rand) { S.rand(e); }
    });
    if (S.rad) { S.w.addEventListener('wheel', function (e) { if (tsOffen() || Date.now() - ttRad < 260 || Math.abs(e.deltaY) < 2) { return; } ttRad = Date.now(); S.rad(e.deltaY > 0 ? 'u' : 'h'); }, { passive: true }); }
  }
  function ttIndex(l, e) { return Array.prototype.indexOf.call(l, e); }
  /* grosses Bild: Hintergrund des Titels, bei Folgen der der Serie */
  function ttGross(i) {
    var b = i.BackdropImageTags || [], p = i.ParentBackdropImageTags || [];
    return b.length ? bild(i.Id, 'Backdrop', b[0], 1280) : i.ParentBackdropItemId && p.length ? bild(i.ParentBackdropItemId, 'Backdrop', p[0], 1280) : i.Type === 'BoxSet' ? '' : quer(i, 1280);
  }
  function ttBild(d, u, dann) { /* erst laden, dann zeigen */
    if (d.bfU === u) { return; } d.bfU = u; if (!u) { d.classList.remove('da'); d.style.backgroundImage = ''; return; }
    var g = new Image(); g.onload = function () { if (d.bfU !== u) { return; } d.style.backgroundImage = 'url("' + u + '")'; d.classList.add('da'); if (dann) { dann(); } }; g.src = u;
  }
  function ttKopf(i) { var l = logo(i, 500), n = i.SeriesName || i.Name; return l ? '<img class="lg" alt="' + esc(n) + '" src="' + esc(l) + '">' : '<h1' + (String(n).length > 26 ? ' class="lang"' : '') + '>' + esc(n) + '</h1>'; }
  function ttFn(f) { return !f.Name || /S\d+E\d+/i.test(f.Name) ? '' : f.Name; } /* Dateiname statt Titel: weglassen */
  function ttStand(i) { var u = i.UserData || {}; return u.PlaybackPositionTicks && i.RunTimeTicks ? '<div class="stand"><i><u style="width:' + Math.min(100, u.PlayedPercentage || 0) + '%"></u></i><span>Noch ' + kurzDauer(i.RunTimeTicks - u.PlaybackPositionTicks) + '</span></div>' : ''; }
  function ttKn(ic, t, o) { o = o || {}; return '<' + (o.a ? 'a href="' + esc(o.a) + '"' : 'button type="button"') + ' tabindex="-1" class="kz bf-f' + (o.k ? ' ' + o.k : '') + '"' + (o.d ? ' data-tt="' + o.d + '"' : '') + (o.p ? ' ' + o.p : '') + '>' + icon(ic) + '<span>' + esc(t) + '</span>' + (o.r ? '<em>' + esc(o.r) + '</em>' : '') + '</' + (o.a ? 'a' : 'button') + '>'; }

  /* ── Startseite, Filme, Serien: oben Banner, darunter Reihen. Banner zuerst; in den Reihen zeigt der obere Teil den gewaehlten Titel ── */
  function ttStart(key) {
    var art = key.split(':')[0], pid = key.split(':')[1] || '', typ = art === 'filme' ? 'Movie' : art === 'serien' ? 'Series' : 'Movie,Series', A = api(), uid = A.getCurrentUserId();
    var w = el('<div id="bf-tvh" class="bf-tve ' + art + '" tabindex="-1"' + ttEig + '><div class="hb gross"></div><div class="hb klein"></div><div class="hv"></div><div class="ba"></div><div class="in"></div><div class="hr"><div class="hz"></div></div></div>');
    var S = { key: key, art: art, w: w, ba: w.querySelector('.ba'), info: w.querySelector('.in'), z: w.querySelector('.hz'), zeile: -1, reihen: [], fokus: null, stand: Date.now(), uhr: 0 };
    function q(o) { var r = { IncludeItemTypes: typ, Fields: FELDER + ',Overview', Limit: 20 }, k; if (pid) { r.ParentId = pid; } for (k in o) { r[k] = o[k]; } return hole(r); }
    function dazu(t, hol, o) { var r = o || {}; r.t = t; r.hol = hol; r.n = 0; r.stand = 0; S.reihen.push(r); }
    function zehn(t) { return function () { return top10Lauf.then(function () { var ids = (top10 || {})[t] || []; return ids.length ? hole({ Ids: ids.join(','), Fields: FELDER + ',Overview' }) : []; }).then(function (l) { var ids = (top10 || {})[t] || []; return l.sort(function (a, b) { return ids.indexOf(a.Id) - ids.indexOf(b.Id); }).slice(0, 10); }); }; }
    function naechste() { return A.getNextUpEpisodes({ UserId: uid, Limit: 20, Fields: FELDER + ',Overview', ImageTypeLimit: 1, EnableTotalRecordCount: false, EnableResumable: false }).then(function (r) { return r.Items || []; }); }
    var film = art !== 'serien', serie = art !== 'filme', gen = GENRES.slice();
    if (art === 'start') { dazu('Top 10 Filme', zehn('Movie'), { zehn: true, min: 5 }); } else { dazu(film ? 'Top 10 Filme' : 'Top 10 Serien', zehn(typ), { zehn: true, min: 5 }); }
    dazu('Weiterschauen', function () { return q({ IncludeItemTypes: art === 'start' ? 'Movie,Episode' : film ? 'Movie' : 'Episode', Filters: 'IsResumable', SortBy: 'DatePlayed', SortOrder: 'Descending', Limit: 40 }).then(function (l) { var da = {}; return l.filter(function (i) { var k = i.SeriesId || i.Id; if (da[k]) { return false; } da[k] = 1; return true; }).slice(0, 20); }); }, { min: 1, stets: true });
    if (serie) { dazu('Nächste Folge', naechste, { min: 1, stets: true }); }
    if (art === 'start') { dazu('Nach deinem Geschmack', lbHole, { min: 5 }); }
    dazu('Neu auf Blokiflix', function () { return q({ SortBy: 'DateCreated', SortOrder: 'Descending' }); });
    if (art === 'start') { dazu('Top 10 Serien', zehn('Series'), { zehn: true, min: 5 }); }
    if (serie) { dazu('Neue Folgen', function () { return q({ IncludeItemTypes: 'Series', SortBy: 'DateLastContentAdded', SortOrder: 'Descending' }); }); }
    dazu('Meine Liste', function () { return q({ Filters: 'IsFavorite', SortBy: 'DateCreated', SortOrder: 'Descending' }); }, { min: 1 });
    if (art === 'start') { dazu('Studios & Sender', function () { return hole({ IncludeItemTypes: 'BoxSet', Tags: 'Studio-Sammlung', SortBy: 'SortName', Fields: 'Overview,ChildCount,Tags' }); }, { breit: true }); }
    if (art === 'start') { gen = gen.sort(function () { return Math.random() - .5; }).slice(0, 9); }
    gen.forEach(function (g) { dazu(g[0] === 'Liebesfilme' && art !== 'filme' ? 'Romantik' : g[0], function () { return q({ Genres: g[1], SortBy: 'Random' }); }); });
    S.reihen.forEach(function (r) {
      r.d = el('<div class="hs' + (r.zehn ? ' zehn' : '') + (r.breit ? ' brt' : '') + '"><h2>' + esc(r.t) + '</h2><div class="hl"></div></div>'); r.l = r.d.lastChild; r.d.bfR = r; S.z.appendChild(r.d);
      r.l.innerHTML = '123456789'.split('').map(function () { return '<span class="tk leer' + (r.zehn ? ' t10' : '') + '"><span class="b"></span></span>'; }).join('');
    });

    function karten(r) { return r.stand === 2 ? r.l.children : []; }
    function fuellen(r, l) {
      var war = S.fokus && r.l.contains(S.fokus), v = r.l.children[r.n], id = r.stand === 2 && v && v.bfItem && v.bfItem.Id;
      r.stand = 2; r.weg = l.length < (r.min || 4); r.l.innerHTML = ''; r.l.bfBis = 0; r.n = 0;
      if (r.weg) { if (r.d.parentNode) { S.z.removeChild(r.d); } } else {
        l.forEach(function (i, n) { r.l.appendChild(tvKachel(i, { gross: r.zehn ? n + 1 : 0, breit: r.breit, px: 240 })); if (i.Id === id) { r.n = n; } });
        if (!r.d.parentNode) { var n = S.reihen.indexOf(r) + 1; while (S.reihen[n] && !S.reihen[n].d.parentNode) { n++; } S.z.insertBefore(r.d, S.reihen[n] ? S.reihen[n].d : null); }
        tvBilder(r.l, 9);
      }
      if (S.zeile >= 0 && r === S.reihen[S.zeile] && r.weg) { S.zeile = S.reihen.indexOf(nachbar(S.zeile, 1) || nachbar(S.zeile, -1) || r); if (S.reihen[S.zeile].weg) { S.zeile = -1; } war = true; }
      stellen(true); if (war && ttS === S && !tsOffen()) { zielen(); }
      nachladen();
    }
    function lade(r) {
      if (r.stand === 1) { return; } var neuLauf = r.lauf = (r.lauf || 0) + 1; if (!r.stand) { r.stand = 1; }
      r.hol().then(function (l) { if (r.lauf === neuLauf) { fuellen(r, l); } }, function () { if (r.lauf === neuLauf && r.stand !== 2) { fuellen(r, []); } });
    }
    /* immer drei Reihen im Voraus */
    function nachladen() { var n = Math.max(0, S.zeile), z = 0; for (; n < S.reihen.length && z < 4; n++) { if (!S.reihen[n].weg) { z++; if (!S.reihen[n].stand) { lade(S.reihen[n]); } } } }
    function nachbar(n, d) { for (n += d; n >= 0 && n < S.reihen.length; n += d) { if (!S.reihen[n].weg) { return S.reihen[n]; } } return null; }
    function schieb(e, ax, px, hart) { if (hart) { e.style.transition = 'none'; } e.style.transform = 'translate' + ax + '(' + -px + 'px)'; if (hart) { e.offsetWidth; /* ohne Uebergang anwenden */ e.style.transition = ''; } }
    function maxX(r) { var k = r.l.lastElementChild; return k ? Math.max(0, k.offsetLeft + k.offsetWidth - Math.round(window.innerWidth * .93)) : 0; }
    function reiheStellen(r, hart) {
      var k = karten(r)[r.n]; if (!k) { return; } var x = Math.min(k.offsetLeft, maxX(r)); r.x = x; schieb(r.l, 'X', x, hart); tvBilder(r.l, r.n + 11);
    }
    function stellen(hart) {
      var ob = S.zeile < 0, r = S.reihen[S.zeile]; if (S.w.classList.contains('oben') !== ob) { S.w.classList.toggle('oben', ob); }
      schieb(S.z, 'Y', ob || !r || !r.d.parentNode ? 0 : r.d.offsetTop, hart); if (!ob && r) { reiheStellen(r, hart); }
    }
    function zeigInfo(i) {
      if (!i || S.item === i) { return; } S.item = i; var ep = i.Type === 'Episode';
      S.info.innerHTML = ttKopf(i) + (i.Type === 'BoxSet' ? '<div class="bf-meta"><span>Sammlung' + (i.ChildCount ? ' • ' + i.ChildCount + ' Titel' : '') + '</span></div>' : detailMeta(i, null)) + (ep ? '<h3>S' + i.ParentIndexNumber + ':F' + i.IndexNumber + (ttFn(i) ? ' „' + esc(ttFn(i)) + '“' : '') + '</h3>' : '') + ttStand(i) + '<p>' + esc(i.Overview) + '</p>';
      clearTimeout(S.uhr); S.uhr = setTimeout(function () { if (S.item === i) { ttBild(w.querySelector('.klein'), ttGross(i)); } }, S.item0 ? 280 : 0); S.item0 = true;
    }
    function zielen() { /* Fokus auf das Element der aktuellen Stelle */
      var e; if (S.zeile < 0) { e = S.kn && S.ba.contains(S.kn) ? S.kn : S.ba.querySelector('.bf-f'); } else { e = karten(S.reihen[S.zeile])[S.reihen[S.zeile].n]; if (e) { zeigInfo(e.bfItem); } }
      if (e) { ttFokus(e); }
    }
    function abgleich() { /* der Zeiger hat vielleicht eine andere Kachel gewaehlt */
      var a = document.activeElement, d = a && a.closest && a.closest('.hs'); if (!d) { if (S.ba.contains(a)) { S.zeile = -1; S.kn = a; } return; } S.zeile = S.reihen.indexOf(d.bfR); d.bfR.n = Math.max(0, ttIndex(d.bfR.l.children, a));
    }
    S.erst = function () { return S.zeile < 0 ? S.ba.querySelector('.bf-f') : karten(S.reihen[S.zeile])[S.reihen[S.zeile].n]; };
    S.geh = function (r, rep) {
      abgleich(); var z, k, l, n;
      if (S.zeile < 0) {
        l = S.ba.querySelectorAll('.bf-f'); n = ttIndex(l, document.activeElement);
        if (r === 'l') { if (n > 0) { S.kn = l[n - 1]; } else { return; } } else if (r === 'r') { S.kn = l[Math.min(l.length - 1, n + 1)]; } else if (r === 'u') { z = nachbar(-1, 1); if (z && z.stand === 2) { S.zeile = S.reihen.indexOf(z); } } else { if (!rep) { tvAuf(); } return; }
      } else {
        z = S.reihen[S.zeile]; k = karten(z);
        if (r === 'l') { if (z.n > 0) { z.n--; } else { return; } } else if (r === 'r') { z.n = Math.min(k.length - 1, z.n + 1); } else {
          z = nachbar(S.zeile, r === 'u' ? 1 : -1); if (z && z.stand === 2) { S.zeile = S.reihen.indexOf(z); } else if (!z && r === 'h' && !rep) { if (!S.ba.firstChild) { tvAuf(); return; } S.zeile = -1; } else { return; }
        }
      }
      stellen(); zielen(); nachladen();
    };
    S.oben = function () { if (S.ba.firstChild) { S.zeile = -1; S.reihen.forEach(function (x) { if (x.stand === 2 && !x.weg && x.n) { x.n = 0; reiheStellen(x, true); } }); } else { S.zeile = S.reihen.indexOf(nachbar(-1, 1) || S.reihen[0]); S.reihen[S.zeile].n = 0; } stellen(); zielen(); };
    S.zurueck = function () { if (S.zeile < 0 || !S.ba.firstChild) { return false; } S.oben(); return true; };
    S.rad = function (r) { if (r === 'h' && (S.zeile < 0 || (!S.ba.firstChild && !nachbar(S.zeile, -1)))) { return; } S.geh(r); };
    S.beiMaus = function (f) { if (S.zeile >= 0 && f.bfItem) { zeigInfo(f.bfItem); } if (S.ba.contains(f)) { S.kn = f; } };
    S.rand = function (e) { /* Zeiger am Rand einer Reihe: weiterschieben */
      var d = e.target.closest('.hs'), r = d && d.bfR, b = window.innerWidth, k; if (!r || r.stand !== 2 || Date.now() - (S.randT || 0) < 420) { return; } k = r.l.children; r.x = r.x || 0;
      var dx = e.clientX > b * .95 ? 1 : e.clientX < b * .06 && r.x > 0 ? -1 : 0, x; if (!dx) { return; } S.randT = Date.now();
      x = Math.max(0, Math.min(r.x + dx * b * .5, maxX(r))); r.x = x; schieb(r.l, 'X', x); tvBilder(r.l, Math.ceil((x + b * 1.6) / k[0].offsetWidth));
    };
    S.frisch = function () { S.reihen.forEach(function (r) { if (r.stets && r.stand === 2) { lade(r); } }); if (S.held) { banner(S.held); } };
    S.zeigen = function () { stellen(true); nachladen(); };

    /* Banner */
    function banner(i) {
      S.held = i; (i.Type === 'Series' ? naechsteFolge(A, uid, i, i).then(null, function () { return null; }) : A.getItem(uid, i.Id).then(null, function () { return i; })).then(function (f) {
        var u = f && f.UserData || {}, weiter = u.PlaybackPositionTicks > 0, war = S.kn && S.ba.contains(S.kn) ? ttIndex(S.ba.querySelectorAll('.bf-f'), S.kn) : 0, leer = !S.ba.firstChild, l;
        var t10 = ((top10 || {})[i.Type] || []).indexOf(i.Id) + 1;
        S.ba.innerHTML = ttKopf(i) + detailMeta(i, i.Type === 'Series' ? null : f) + (t10 ? '<div class="beliebt"><span class="top">TOP<br>10</span>Platz ' + t10 + (i.Type === 'Series' ? ' bei Serien' : ' bei Filmen') + '</div>' : '') + '<p>' + esc(i.Overview) + '</p><div class="kn">' +
          (f ? '<div is="emby-itemscontainer" class="itemsContainer">' + ttKn('play_arrow', weiter ? 'Fortsetzen' : 'Abspielen', { k: 'itemAction', p: abspielAttr(f) }) + '</div>' : '') + ttKn('info_outline', 'Weitere Infos', { a: link(i) }) + '</div>';
        ttStub[i.Id] = i; ttBild(w.querySelector('.gross'), ttGross(i)); l = S.ba.querySelectorAll('.bf-f'); S.kn = l[Math.min(war, l.length - 1)];
        if (leer && S.wartet) { S.wartet = false; S.zeile = -1; stellen(true); }
        if (S.zeile < 0) { S.fokus = S.kn; if (ttS === S && !tsOffen()) { ttFokus(S.kn); } }
      });
    }
    var bq = { SortBy: 'Random', Limit: 16, ImageTypes: 'Backdrop', Filters: 'IsUnplayed', MinCommunityRating: 6 };
    function gut(l) { return l.filter(function (x) { return x.Overview && x.BackdropImageTags && x.BackdropImageTags.length && x.ImageTags && x.ImageTags.Logo; })[0] || l.filter(function (x) { return x.BackdropImageTags && x.BackdropImageTags.length; })[0]; }
    S.w.classList.add('oben');
    q(bq).then(function (l) { var i = gut(l); return i ? i : q({ SortBy: 'Random', Limit: 16, ImageTypes: 'Backdrop' }).then(gut); }).then(null, function () { return null; }).then(function (i) {
      if (i) { banner(i); return; }
      /* kein Banner moeglich: gleich in die erste Reihe */
      S.wartet = true; (function w2(n) { var r = nachbar(-1, 1); if (S.ba.firstChild) { return; } if (r && r.stand === 2) { S.zeile = S.reihen.indexOf(r); stellen(true); if (ttS === S) { zielen(); } } else if (n < 40) { setTimeout(function () { w2(n + 1); }, 250); } else { S.info.innerHTML = '<h1>Blokiflix</h1><p>Hier gibt es gerade nichts zu sehen. Versuch es gleich noch einmal.</p>'; } })(0);
    });
    ttMaus(S); return S;
  }

  var ttWunsch = null; /* vorab gewaehlte Ton-/Untertitelspur: {id, a, u} */
  function ttListe(an) { return an ? 'Aus „Meine Liste“ entfernen' : 'Zu „Meine Liste“ hinzufügen'; }
  function ttWunschAn() { /* vom Player gerufen, sobald die laufenden Spuren bekannt sind */
    var x = ttWunsch; if (!x || !osdItem || x.id !== osdItem.Id) { return; } ttWunsch = null; function ut() { if (x.u != null && x.u !== utAn) { waehle('u', x.u); } }
    if (x.a != null && x.a !== tonAn) { waehle('a', x.a, function () { setTimeout(ut, 600); }); } else { ut(); }
  }
  /* ── Titelseite ── */
  function ttTitel(key, id) {
    var A = api(), uid = A.getCurrentUserId(), w = el('<div id="bf-tvt" class="bf-tve" tabindex="-1"' + ttEig + '><div class="hb gross"></div><div class="hv"></div><div class="ti"></div><div class="sf"></div></div>');
    var S = { key: key, art: 'titel', w: w, ti: w.querySelector('.ti'), sf: w.lastChild, fokus: null, stand: Date.now(), sicht: '', lauf: 0, folgen: {} }, i = null, ziel = null, st = [], tr = [];
    if (ttStub[id]) { vorab(ttStub[id]); }
    function vorab(x) { if (x.Type === 'BoxSet' || x.Type === 'Person') { return; } ttBild(w.querySelector('.gross'), ttGross(x)); S.ti.innerHTML = '<div class="tx">' + ttKopf(x) + (x.Type === 'Episode' ? '' : detailMeta(x, null) + '<p>' + esc(x.Overview) + '</p>') + '</div>'; }
    function laden(auf) {
      var n = ++S.lauf;
      A.getItem(uid, id).then(function (ur) {
        if (n !== S.lauf) { return; }
        if (['Movie', 'Series', 'Season', 'Episode', 'BoxSet', 'Video'].indexOf(ur.Type) < 0) { ttNativ[id] = 1; delete ttLager[key]; takt(); return; }
        if (ur.Type === 'BoxSet') { i = ur; kiste(); return; }
        return (ur.SeriesId ? A.getItem(uid, ur.SeriesId).then(null, function () { return ur; }) : Promise.resolve(ur)).then(function (x) {
          var ist = x.Type === 'Series';
          return Promise.all([ist ? A.getSeasons(x.Id, { userId: uid, Fields: 'ChildCount' }).then(function (r) { return r.Items || []; }, function () { return []; }) : [], ur.Type === 'Episode' ? ur : ist ? naechsteFolge(A, uid, x, ur).then(null, function () { return null; }) : null, top10Lauf]).then(function (r) {
            if (n !== S.lauf) { return; } i = x; st = r[0]; ziel = ist ? r[1] : x; if (ziel && ziel.LocationType === 'Virtual') { ziel = null; }
            tr = eindeutig(trVon(x).map(function (t) { return yt(t.Url); }).filter(Boolean)); malen(auf);
            if (ur.Type === 'Season' && !auf) { unter('folgen', ur.Id); } else if (auf && S.sicht === 'folgen') { S.folgen = {}; staffel(S.sid, true); }
          });
        });
      }).then(null, function () {
        if (n !== S.lauf || i) { return; } S.ti.innerHTML = '<h1>Das hat nicht geklappt</h1><p>Dieser Titel lässt sich gerade nicht öffnen.</p><div class="kn">' + ttKn('arrow_back', 'Zurück', { d: 'zurueck' }) + '</div>'; if (ttS === S) { ttFokus(S.erst()); }
      });
    }
    function malen(auf) { /*: Text oben links, darunter Daumen und eine schlichte Liste, nur die gewaehlte Zeile ist weiss */
      var serie = i.Type === 'Series', u = (ziel || {}).UserData || {}, weiter = u.PlaybackPositionTicks > 0, t10 = ((top10 || {})[i.Type] || []).indexOf(i.Id) + 1, nrT = serie && ziel ? 'S' + ziel.ParentIndexNumber + ':F' + ziel.IndexNumber : '', bs = namen('Actor'), rg = namen('Director');
      var text = (weiter && serie && ziel.Overview) || i.Overview || '', echte = st.filter(function (x) { return x.IndexNumber > 0; }).length || st.length, ud = i.UserData || {}, attr = ziel ? abspielAttr(ziel) : '';
      function z(k, ic, t, o) { o = o || {}; o.p = (o.p || '') + ' data-k="' + k + '"'; return ttKn(ic, t, o); }
      function du(k, ic, t, an) { return '<button type="button" tabindex="-1" class="du bf-f' + (an ? ' an' : '') + '" data-tt="' + k + '" data-k="' + k + '" aria-label="' + t + '">' + (ic ? icon(ic) : lbBild('liebe')) + '</button>'; }
      S.cvId = i.Id; ttBild(w.querySelector('.gross'), ttGross(i));
      S.ti.innerHTML = '<div class="tx">' + ttKopf(i) + detailMeta(i, ziel && !serie ? ziel : null) + (t10 ? '<div class="beliebt"><span class="top">TOP<br>10</span>Platz ' + t10 + (serie ? ' bei Serien' : ' bei Filmen') + '</div>' : '') +
        (weiter && serie ? '<h3>' + nrT + (ttFn(ziel) ? ' „' + esc(ttFn(ziel)) + '“' : '') + '</h3>' : '') + (weiter ? ttStand(ziel) : '') + '<p>' + esc(text) + '</p>' + (bs.length ? '<div class="le">Besetzung: ' + bs.slice(0, 3).join(', ') + '</div>' : '') + (rg.length ? '<div class="le">Regie: ' + rg.slice(0, 2).join(', ') + '</div>' : '') + '</div>' +
        '<div class="ro"><div is="emby-itemscontainer" class="itemsContainer rl"><div class="dr">' + du('nicht', 'thumb_down_alt', 'Nichts für mich', lbWert(ud) === 'nicht') + du('mag', 'thumb_up_alt', 'Gefällt mir', lbWert(ud) === 'mag') + du('liebe', '', 'Liebe ich', lbWert(ud) === 'liebe') + '<span class="dt"></span></div>' +
        (ziel ? z('play', 'play_arrow', (weiter ? 'Fortsetzen' : 'Abspielen') + (nrT ? ' ' + nrT : ''), { k: 'itemAction', p: attr }) : '') +
        (weiter ? z('vorn', 'replay', 'Von Anfang an ansehen', { k: 'itemAction', p: attr.replace('data-action="resume"', 'data-action="play"').replace(/ data-positionticks="\d+"/, '') }) : '') +
        (serie && st.length ? z('folgen', 'video_library', 'Folgen', { d: 'folgen', r: echte + (echte === 1 ? ' Staffel' : ' Staffeln') }) : '') + (tr.length ? z('trailer', 'theaters', 'Trailer', { d: 'trailer' }) : '') + z('aehnlich', 'view_list', 'Ähnliche Titel', { d: 'aehnlich' }) +
        (ziel ? z('ton', 'subtitles', 'Audio und Untertitel', { d: 'ton' }) : '') + z('liste', ud.IsFavorite ? 'check' : 'add', ttListe(ud.IsFavorite), { d: 'liste' }) + z('mehr', 'info_outline', 'Besetzung und weitere Infos', { d: 'mehr' }) +
        z('gesehen', ud.Played ? 'visibility_off' : 'visibility', ud.Played ? 'Als ungesehen markieren' : 'Als gesehen markieren', { d: 'gesehen' }) + '</div></div>';
      S.rl = S.ti.querySelector('.rl'); S.stand = Date.now(); if (!auf) { S.o = 0; S.wo = ''; }
      var f = (S.wo && S.rl.querySelector('[data-k="' + S.wo + '"]')) || S.rl.querySelector('.kz'); if (S.sicht) { S.haupt = f; } else { S.fokus = f; if (ttS === S && !tsOffen()) { ttFokus(f); } } rollen(f);
    }
    function namen(art) { return eindeutig((i.People || []).filter(function (p) { return p.Type === art; }).map(function (p) { return esc(p.Name); })); }
    function rollen(f) { /* fuenf Zeilen sind zu sehen; am Rand wird blass, was noch kommt */
      if (!S.rl || !f) { return; } var l = S.rl.children, n = ttIndex(l, f.classList.contains('du') ? f.parentNode : f), m = l.length, N = 5, o = S.o || 0, k; if (n < 0) { return; }
      if (m <= N) { o = 0; } else { if (n <= o) { o = Math.max(0, n - 1); } if (n >= o + N - 1) { o = Math.min(m - N, n - N + 2); } }
      S.o = o; S.rl.style.transform = 'translateY(' + (-.062 * o * window.innerHeight).toFixed(1) + 'px)'; /* px: alte Fernseher koennen hier kein vh */
      for (k = 0; k < m; k++) { l[k].classList.toggle('blass', (o > 0 && k === o) || (k === o + N - 1 && o + N < m)); l[k].classList.toggle('fort', k < o || k > o + N - 1); }
      S.rl.querySelector('.dt').textContent = f.classList.contains('du') ? f.getAttribute('aria-label') : '';
    }
    function unter(art, wahl) {
      S.haupt = S.fokus; S.sicht = art; w.className = 'bf-tve sub auf ' + art; S.sf.innerHTML = '';
      if (art === 'folgen') {
        S.sf.innerHTML = '<div class="fl">' + ttKopf(i) + '<div class="ls"' + ttEig + '></div></div><div is="emby-itemscontainer" class="itemsContainer fr"' + ttEig + '></div>'; S.ls = S.sf.querySelector('.ls'); S.fr = S.sf.querySelector('.fr');
        st.forEach(function (x) { var z = el('<div class="lz bf-f" tabindex="-1"><span>' + esc(stTeile(x)[0]) + (stTeile(x)[1] ? ' <small>(' + stTeile(x)[1] + ')</small>' : '') + '</span></div>'); z.bfSt = x; S.ls.appendChild(z); });
        S.ls.addEventListener('focusin', function (e) { var z = e.target; clearTimeout(S.uhr); if (z.bfSt && z.bfSt.Id !== S.sid) { S.uhr = setTimeout(function () { if (document.activeElement === z) { staffel(z.bfSt.Id); } }, 320); } });
        S.fr.addEventListener('scroll', function () { S.frY = S.fr.scrollTop; }, { passive: true });
        staffel(wahl || (ziel && ziel.SeasonId) || (st.filter(function (x) { return x.IndexNumber > 0; })[0] || st[0]).Id, true);
      } else if (art === 'aehnlich') {
        rasterBau('Ähnliche Titel'); S.lauf2 = (S.lauf2 || 0) + 1; var n = S.lauf2; aehnlich(A, uid, i).then(null, function () { return []; }).then(function (l) { if (S.sicht === 'aehnlich' && n === S.lauf2) { rasterFuellen(l.slice(0, 18), 'Dazu gibt es gerade nichts Ähnliches.'); } });
      } else if (art === 'mehr') { infos(); } else if (art === 'ton') { tonWahl(); }
      else if (art === 'trailer') { S.sf.innerHTML = '<div class="tr">' + ytRahmen(tr[0]) + '</div><div class="trz">Zurück: Trailer beenden</div>'; S.fokus = null; w.focus({ preventScroll: true }); }
    }
    function infos() {
      function sp(t, l) { return l.length ? '<div class="ig"><h3>' + t + '</h3>' + l.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>' : ''; }
      var bs = eindeutig((i.People || []).filter(function (p) { return p.Type === 'Actor'; }).slice(0, 12).map(function (p) { return esc(p.Name) + (p.Role ? ' <span>' + esc(p.Role) + '</span>' : ''); }));
      S.sf.innerHTML = '<div class="mi">' + ttKopf(i) + '<p>' + esc(i.Overview) + '</p><div class="is">' + sp('Besetzung', bs) + '<div>' + sp('Regie', namen('Director').slice(0, 4)) + sp('Drehbuch', namen('Writer').slice(0, 4)) + sp('Genres', (i.Genres || []).slice(0, 5).map(esc)) + '</div><div>' +
        sp('Altersfreigabe', i.OfficialRating ? [esc(i.OfficialRating)] : []) + sp('Bewertung', i.CommunityRating ? [Math.round(i.CommunityRating * 10) + ' %'] : []) + sp('Erschienen', jahr(i) ? [String(jahr(i))] : []) + sp('Studio', (i.Studios || []).slice(0, 3).map(function (x) { return esc(x.Name); })) + '</div></div></div>';
      S.fokus = null; w.focus({ preventScroll: true });
    }
    function tonWahl() { /* Sprache schon vor dem Start waehlen; gilt fuer das naechste Abspielen dieses Titels (ttWunsch) */
      S.sf.innerHTML = '<div class="mi"></div>'; S.fokus = null; w.focus({ preventScroll: true });
      A.getItem(uid, ziel.Id).then(function (v) {
        if (S.sicht !== 'ton') { return; } var a = spuren(v, 'Audio'), t = spuren(v, 'Subtitle'), w2 = ttWunsch && ttWunsch.id === v.Id ? ttWunsch : {}, an = w2.a != null ? w2.a : (a.filter(function (x) { return x.IsDefault; })[0] || a[0] || {}).Index, as = a.filter(function (x) { return x.Index === an; })[0] || {}, ut = w2.u != null ? w2.u : (t.filter(function (x) { return x.IsForced && x.Language === as.Language; })[0] || { Index: -1 }).Index; /* erzwungene Untertitel laufen von selbst mit */
        var mehrfach = function (x) { return a.filter(function (q) { return sprache(q) === sprache(x); }).length > 1; };
        function z(art, n, tx, da) { return '<button type="button" tabindex="-1" class="tz bf-f' + (da ? ' da' : '') + '" data-tt="spur" data-art="' + art + '" data-nr="' + n + '">' + icon('check') + '<span>' + esc(tx) + '</span></button>'; }
        S.sf.innerHTML = '<div class="mi">' + ttKopf(i) + '<div class="is ton"><div class="ig"><h3>Audio</h3>' + (a.length ? a.map(function (x) { return z('a', x.Index, sprache(x) + (mehrfach(x) ? ' – ' + (x.Title && x.Title !== x.Language ? x.Title : [x.Codec ? x.Codec.toUpperCase() : '', x.ChannelLayout || ''].join(' ')) : ''), x.Index === an); }).join('') : '<div>Keine Auswahl</div>') + '</div><div class="ig"><h3>Untertitel</h3>' + z('u', -1, 'Aus', ut === -1) + t.map(function (x) { return z('u', x.Index, utName(x), x.Index === ut); }).join('') + '</div></div></div>';
        S.wahlId = v.Id; S.fokus = S.sf.querySelector('.tz.da') || S.sf.querySelector('.tz'); if (ttS === S && !tsOffen()) { ttFokus(S.fokus); }
      }, function () { if (S.sicht === 'ton') { S.zurueck(); hinweis('Das hat nicht geklappt'); } });
    }
    function rasterBau(t) { S.sf.innerHTML = '<div class="rz"' + ttEig + '><h1>' + esc(t) + '</h1><div class="ra">' + '123456789012'.split('').map(function () { return '<span class="tk leer"><span class="b"></span></span>'; }).join('') + '</div><p class="nix"></p></div>'; S.rz = S.sf.firstChild; S.ra = S.sf.querySelector('.ra'); S.fokus = null; if (ttS === S) { w.focus({ preventScroll: true }); } }
    function rasterFuellen(l, leer) {
      S.ra.innerHTML = ''; S.ra.bfBis = 0; l.forEach(function (x) { S.ra.appendChild(tvKachel(x, { px: 360 })); }); tvBilder(S.ra, 24); S.sf.querySelector('.nix').textContent = l.length ? '' : leer;
      S.rz.addEventListener('scroll', function () { S.rzY = S.rz.scrollTop; if (S.ra.firstChild) { tvBilder(S.ra, 6 * (Math.ceil((S.rzY + window.innerHeight) / S.ra.firstChild.offsetHeight) + 2)); } }, { passive: true });
      S.fokus = S.ra.firstChild; if (ttS === S && !tsOffen()) { ttFokus(S.fokus); }
    }
    function kiste() { S.nurSub = true; if (ttS === S) { H.classList.remove('bf-ttv'); } S.sicht = 'aehnlich'; w.className = 'bf-tve sub aehnlich kiste'; rasterBau(i.Name); sammlungTitel(i).then(null, function () { return []; }).then(function (l) { rasterFuellen(l, 'In dieser Sammlung ist für dich noch nichts.'); }); }
    function staffel(sid, hin) {
      S.sid = sid; clearTimeout(S.uhr); Array.prototype.forEach.call(S.ls.children, function (z) { z.classList.toggle('an', z.bfSt.Id === sid); });
      var z = S.ls.querySelector('.an'); if (hin && z) { zeile(S.ls, z); S.fokus = z; if (ttS === S && !tsOffen()) { ttFokus(z); } }
      function da(l) {
        if (S.sid !== sid || S.sicht !== 'folgen') { return; } S.folgen[sid] = l; S.fr.innerHTML = ''; S.fr.scrollTop = 0; S.fr.bfBis = 0;
        l.forEach(function (f) {
          var u = f.UserData || {}, p = u.Played ? 100 : u.PlayedPercentage, fehlt = f.LocationType === 'Virtual', b = quer(f, 480);
          var k = el('<div class="fz bf-f' + (fehlt ? ' fehlt' : ' itemAction') + '" tabindex="-1" role="button" ' + (fehlt ? '' : abspielAttr(f)) + '><span class="b">' + (b ? '<img alt="" data-src="' + esc(b) + '">' : '') + (u.Played ? '<span class="ges">' + icon('check') + '</span>' : '') + (p ? '<span class="fo"><i style="width:' + Math.min(100, p) + '%"></i></span>' : '') + '</span>' +
            '<span class="t"><b>' + (ttFn(f) ? (f.IndexNumber == null ? '' : f.IndexNumber + '. ') + esc(f.Name) : f.IndexNumber == null ? esc(f.Name) : 'Folge ' + f.IndexNumber) + '</b><em>' + (fehlt ? 'Noch nicht verfügbar' : dauer(f.RunTimeTicks)) + '</em><p>' + esc(f.Overview) + '</p></span></div>');
          k.bfItem = f; S.fr.appendChild(k);
        });
        tvBilder(S.fr, 8); if (!l.length) { S.fr.innerHTML = '<p class="nix">Hier ist noch keine Folge.</p>'; }
        if (hin || S.rueber) { S.rueber = false; var v = ziel && Array.prototype.filter.call(S.fr.children, function (k) { return k.bfItem && k.bfItem.Id === ziel.Id; })[0] || S.fr.querySelector('.bf-f'); if (v) { hinz(v, true); } }
      }
      if (S.folgen[sid]) { da(S.folgen[sid]); return; }
      S.fr.innerHTML = '1234'.split('').map(function () { return '<div class="fz leer"><span class="b"></span></div>'; }).join('');
      A.getEpisodes(i.Id, { seasonId: sid, userId: uid, Fields: 'Overview' }).then(function (e) { da(e.Items || []); }, function () { if (S.sid === sid && S.sicht === 'folgen') { S.fr.innerHTML = '<p class="nix">Die Folgen konnten gerade nicht geladen werden.</p>'; } });
    }
    function zeile(L, z) { var a = z.offsetTop, b = a + z.offsetHeight; if (a < L.scrollTop + z.offsetHeight) { L.scrollTop = Math.max(0, a - z.offsetHeight); } else if (b > L.scrollTop + L.clientHeight - z.offsetHeight) { L.scrollTop = b - L.clientHeight + z.offsetHeight; } }
    function hinz(z, hart) { /* Folge anwaehlen: steht etwas unterhalb des oberen Randes */
      var y = Math.max(0, z.offsetTop - Math.round(window.innerHeight * .24)); if (hart || !S.fr.scrollTo) { S.fr.scrollTop = y; } else { S.fr.scrollTo({ top: y, behavior: 'smooth' }); }
      tvBilder(S.fr, ttIndex(S.fr.children, z) + 7); S.fokus = z; if (ttS === S && !tsOffen()) { ttFokus(z); }
    }
    S.erst = function () { return S.sicht === 'trailer' || S.sicht === 'mehr' ? null : S.sicht === 'ton' || S.sicht === 'ital' || S.sicht === 'empf' ? S.sf.querySelector('.tz') : S.sicht === 'folgen' ? S.ls.querySelector('.an') || S.ls.firstChild : S.sicht === 'aehnlich' ? S.ra.querySelector('.bf-f') : S.ti.querySelector('.kz'); };
    S.geh = function (r, rep) {
      var a = document.activeElement, l, n, z;
      if (S.sicht === 'trailer' || S.sicht === 'mehr') { return; }
      if (S.sicht === 'ton' || S.sicht === 'ital' || S.sicht === 'empf') {
        if (!a.classList.contains('tz')) { return; } n = a.parentNode; if (r === 'l' || r === 'r') { z = r === 'l' ? n.previousElementSibling : n.nextElementSibling; z = z && (z.querySelector('.tz.da') || z.querySelector('.tz')); } else { z = r === 'u' ? a.nextElementSibling : a.previousElementSibling; if (z && !z.classList.contains('tz')) { z = null; } }
        if (z) { ttFokus(z); if (z.scrollIntoView) { z.scrollIntoView({ block: 'nearest' }); } } return;
      }
      if (S.sicht === 'folgen') {
        if (S.fr.contains(a)) { if (r === 'l') { z = S.ls.querySelector('.an'); if (z) { zeile(S.ls, z); ttFokus(z); } } else { z = r === 'u' ? a.nextElementSibling : r === 'h' ? a.previousElementSibling : null; if (z) { hinz(z, rep); } } return; }
        if (r === 'l') { return; }
        if (r === 'r') { if (a.bfSt && a.bfSt.Id !== S.sid) { S.rueber = true; staffel(a.bfSt.Id); } else if (S.folgen[S.sid]) { z = ziel && ziel.SeasonId === S.sid && Array.prototype.filter.call(S.fr.children, function (k) { return k.bfItem && k.bfItem.Id === ziel.Id; })[0]; z = S.fz && S.fr.contains(S.fz) ? S.fz : z || S.fr.querySelector('.bf-f'); if (z) { hinz(z, true); } } else { S.rueber = true; } return; }
        z = r === 'u' ? a.nextElementSibling : a.previousElementSibling; if (z) { zeile(S.ls, z); ttFokus(z); } return;
      }
      if (S.sicht === 'aehnlich') {
        l = S.ra.children; n = ttIndex(l, a); if (n < 0) { return; }
        if (r === 'l') { z = n % 6 ? l[n - 1] : null; } else if (r === 'r') { z = n % 6 < 5 ? l[n + 1] : null; } else if (r === 'h') { z = l[n - 6]; if (!z && S.nurSub && !rep) { tvAuf(); return; } } else { z = l[n + 6] || (Math.floor(n / 6) < Math.floor((l.length - 1) / 6) ? l[l.length - 1] : null); }
        if (z) { tvBilder(S.ra, ttIndex(l, z) + 20); n = z.offsetTop < S.ra.offsetTop + 10 ? 0 : z.offsetTop - Math.round(window.innerHeight * .08); if (rep || !S.rz.scrollTo) { S.rz.scrollTop = n; } else { S.rz.scrollTo({ top: n, behavior: 'smooth' }); } ttFokus(z); } return;
      }
      if (!S.rl) { return; } l = S.rl.querySelectorAll('.kz'); var d = S.rl.querySelectorAll('.du');
      if (a.classList.contains('du')) { z = r === 'u' ? l[0] : r === 'l' ? d[ttIndex(d, a) - 1] : r === 'r' ? d[ttIndex(d, a) + 1] : null; } else if (r === 'u') { z = l[ttIndex(l, a) + 1]; } else if (r === 'h') { n = ttIndex(l, a); z = n > 0 ? l[n - 1] : d[1]; }
      if (z) { rollen(z); ttFokus(z); }
    };
    S.beiMaus = function (f) { if (!S.sicht) { rollen(f); } };
    S.ok = function () { if (S.sicht === 'trailer' || S.sicht === 'mehr') { S.zurueck(); return true; } return false; };
    S.zurueck = function () {
      if (!S.sicht || S.nurSub) { return false; } if (S.sicht === 'folgen') { clearTimeout(S.uhr); } S.sicht = ''; S.sid = ''; w.className = 'bf-tve her'; S.sf.innerHTML = ''; S.fokus = S.haupt && S.ti.contains(S.haupt) ? S.haupt : S.ti.querySelector('.kz'); rollen(S.fokus); ttFokus(S.fokus); return true;
    };
    S.zeigen = function () { if (S.sicht === 'folgen') { S.fr.scrollTop = S.frY || 0; } if (S.sicht === 'aehnlich' && S.rz) { S.rz.scrollTop = S.rzY || 0; } };
    S.frisch = function () { if (!S.nurSub) { laden(true); } };
    w.addEventListener('focusin', function (e) { var k = e.target.getAttribute('data-k'); if (k && !S.sicht) { S.wo = k; } if (S.sicht === 'folgen' && e.target.classList.contains('fz')) { S.fz = e.target; } });
    w.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-tt]'), d = b && b.getAttribute('data-tt'), u, f; if (e.target.closest('.lz')) { staffel(e.target.closest('.lz').bfSt.Id); return; } if (!b) { return; } e.preventDefault(); u = i && (i.UserData = i.UserData || {});
      if (d === 'zurueck') { history.back(); } else if (d === 'folgen' || d === 'aehnlich' || d === 'trailer' || d === 'mehr' || d === 'ton' || d === 'empf') { S.fokus = b; unter(d); }
      else if (d === 'liste') { f = !u.IsFavorite; A.updateFavoriteStatus(uid, i.Id, f).then(function () { u.IsFavorite = f; b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'check' : 'add'); b.querySelector('span:not(.material-icons)').textContent = ttListe(f); hinweis(f ? 'Zu „Meine Liste“ hinzugefügt' : 'Aus „Meine Liste“ entfernt'); }, function () { hinweis('Das hat nicht geklappt'); }); }
      else if (d === 'mag' || d === 'nicht' || d === 'liebe') { lbTv(S.rl, i, d); }
      else if (d === 'spur') {
        if (!ttWunsch || ttWunsch.id !== S.wahlId) { ttWunsch = { id: S.wahlId }; } ttWunsch[b.getAttribute('data-art')] = +b.getAttribute('data-nr'); Array.prototype.forEach.call(b.parentNode.querySelectorAll('.tz'), function (x) { x.classList.toggle('da', x === b); });
      }
      else if (d === 'gesehen') { f = !u.Played; (f ? A.markPlayed(uid, i.Id, new Date()) : A.markUnplayed(uid, i.Id)).then(function () { u.Played = f; ttGespielt = Date.now(); b.querySelector('.material-icons').className = 'material-icons ' + (f ? 'visibility_off' : 'visibility'); b.querySelector('span:not(.material-icons)').textContent = f ? 'Als ungesehen markieren' : 'Als gesehen markieren'; hinweis(f ? 'Als gesehen markiert' : 'Als ungesehen markiert'); }, function () { hinweis('Das hat nicht geklappt'); }); }
    });
    laden(); ttMaus(S); return S;
  }

  /* ── Banner-Plugin (Media Bar) am Fernseher stilllegen: es laedt sonst Bilder in voller Groesse und YouTube-Trailer hinter unserer Startseite ── */
  function ttBannerAus(mb) {
    var m = mb && mb.SlideshowManager, alt = m && m.loadSlideshowData; if (!alt || m.bfTv) { return; } m.bfTv = true;
    m.loadSlideshowData = function () { if (tv()) { try { mb.CONFIG.enableTrailers = false; } catch (e) {} return Promise.resolve(); } return alt.apply(this, arguments); };
  }
  try { if (window.slideshowPure) { ttBannerAus(window.slideshowPure); } else { document.addEventListener('DOMContentLoaded', function () { ttBannerAus(window.slideshowPure); }); } } catch (e) {}

  /* ═══ Live TV am Fernseher (#/livetv ohne Reiter): eigene Seite im System von tv-seiten.js ═══
     Oben der gewählte Sender (Bild, Titel, Zeit, Kurztext), darunter Reihen und zum Schluss das Programm als Liste (Sender, jetzt, danach).
     Daten aus livetv.js (tlHole/lvHole), Starten über sender.js (tlOeffne). Reihen werden erst gefüllt, wenn sie in die Nähe kommen. */
  var tlvTexte = {}, tlvRecht = null, tlvRechtFuer = '';
  function tlvFilm(p) { return p.min >= 70 && p.min < 260 && (p.IsMovie || (p.bib && p.bib.Type === 'Movie')) && !/doku|show|magazin|konzert/i.test(p.info); }
  function tlvSeite(key) {
    var A = api(), uid = A.getCurrentUserId(), w = el('<div id="bf-tvh" class="bf-tve livetv" tabindex="-1"' + ttEig + '><div class="hb klein"></div><div class="tlv-gl"></div><div class="hv"></div><div class="in"><h1>Live TV</h1><p></p></div>' +
      '<div class="tlv-ch"><button type="button" class="kz bf-f" tabindex="-1" data-tlv="programm">' + icon('view_list') + '<span>Programm</span></button></div><div class="hr"><div class="hz"></div></div></div>');
    var S = { key: key, art: 'livetv', w: w, ch: w.querySelector('.tlv-ch'), info: w.querySelector('.in'), z: w.querySelector('.hz'), gl: w.querySelector('.tlv-gl'), zeile: 0, reihen: [], fokus: null, stand: Date.now(), kn: null, uhr: 0, tuhr: 0, wann: 0 };
    if (tlvRechtFuer !== uid) { tlvRechtFuer = uid; tlvRecht = false; A.getCurrentUser().then(function (u) { var p = (u && u.Policy) || {}; if (tlvRechtFuer === uid) { tlvRecht = !!(p.IsAdministrator || p.EnableLiveTvManagement); } }, function () {}); }
    /* Aufnahmen (Jellyfins Seite) nur anbieten, wenn es welche gibt oder das Konto aufnehmen darf */
    A.getJSON(A.getUrl('LiveTv/Recordings', { UserId: uid, Limit: 1, EnableImages: false, EnableTotalRecordCount: false })).then(function (r) { return !!(r && r.Items && r.Items.length); }, function () { return false; }).then(function (da) {
      if (da || tlvRecht) { S.ch.appendChild(el('<button type="button" class="kz bf-f" tabindex="-1" data-tlv="aufnahmen">' + icon('fiber_manual_record') + '<span>Aufnahmen</span></button>')); }
    });
    S.z.innerHTML = '<div class="hs"><h2>Jetzt live</h2><div class="hl">' + '12345'.split('').map(function () { return '<span class="tk breit leer"><span class="b"></span></span>'; }).join('') + '</div></div>';

    /* ── Reihen ── */
    function bau(d) {
      var n = Date.now(), alt = S.reihen[S.zeile], merk = alt && alt.l[alt.n], r = [], de = d.kan, zu = tlZuletzt().map(tlSender).filter(Boolean), kom, i, j;
      function live(l) { return l.map(function (k) { return { k: k, p: lvJetzt(k) || null }; }).sort(function (a, b) { return (a.p && !a.p.leer ? 0 : 1) - (b.p && !b.p.leer ? 0 : 1) || a.k.nr - b.k.nr; }); }
      function dazu(t, l, o) { if (l.length) { o = o || {}; o.t = t; o.l = l; o.n = 0; r.push(o); } }
      function sendungen(t, f, je) { dazu(t, lvEinmal(kom.filter(f), 18, je).map(function (p) { return { k: p.k, p: p }; })); }
      kom = d.alle.filter(function (p) { return !p.leer && p.e > n + 3e5 && p.s < n + 252e5; });
      dazu('Jetzt live', live(de));
      dazu('Zuletzt gesehen', zu.map(function (k) { return { k: k, p: lvJetzt(k) || null }; }));
        sendungen('Filme', tlvFilm, 3); ['Nachrichten', 'Sport', 'Kinder', 'Serien', 'Dokumentationen'].forEach(function (t) { LV_REIHEN.forEach(function (x) { if (x[0] === t) { sendungen(t, x[1], t === 'Sport' ? 8 : 3); } }); });
      d.kan.forEach(function (k, m) { var p = lvJetzt(k) || null, f = k.prg.filter(function (q) { return q !== p && q.s >= (p ? p.e - 6e4 : n); }).slice(0, 2); dazu(m ? '' : 'Programm', [{ k: k, p: p }].concat(f.map(function (q) { return { k: k, p: q }; })), { prg: true }); });
      S.z.innerHTML = ''; S.reihen = r; S.wann = 0;
      r.forEach(function (x) {
        if (x.prg && x.t) { x.kopf = el('<h2>' + esc(x.t) + '</h2>'); S.z.appendChild(x.kopf); }
        x.d = el(x.prg ? '<div class="tlv-p"></div>' : '<div class="hs"><h2>' + esc(x.t) + '</h2><div class="hl"></div></div>'); x.d.bfR = x; x.hl = x.prg ? null : x.d.lastChild; S.z.appendChild(x.d);
        if (!x.va && (!x.prg || x.l[0].p)) { i = x.l[0].p; if (i && (!S.wann || i.e < S.wann)) { S.wann = i.e; } }
      });
      if (alt) { S.zeile = 0; for (i = 0; i < r.length; i++) { if (alt.prg ? r[i].prg && r[i].l[0].k.Id === alt.l[0].k.Id : r[i].t === alt.t) { S.zeile = i; if (merk) { for (j = 0; j < r[i].l.length; j++) { if (r[i].l[j].k.Id === merk.k.Id && (alt.prg ? j === alt.n : !alt.va || r[i].l[j].p.Id === merk.p.Id)) { r[i].n = j; break; } } } break; } } }
      fuelle(); stellen(true);
    }
    function kachel(o) {
      var k = o.k, p = o.p, n = Date.now(), an = !p || (p.s <= n && !p.va), b = lvBild(p, 480), g = lvLogo(k, 240);
      var e = el('<button type="button" class="tk breit bf-f' + (b ? ' mitbild' : '') + '" tabindex="-1" aria-label="' + esc((p ? p.Name + ', ' : '') + k.Name) + '"><span class="b">' + (b ? '<img class="bi" alt="" data-src="' + esc(b) + '">' : '') + (g ? '<img class="lg2" alt="" data-src="' + esc(g) + '">' : '<b class="lg2">' + esc(k.Name) + '</b>') + (an ? (p ? '<span class="fo"><i></i></span>' : '') : '<span class="um">' + esc(lvTag(p.s) + lvZeit(p.s)) + '</span>') + '</span><span class="tn">' + esc(p ? p.Name : k.Name) + '</span><span class="ts"><i>' + esc(tlNummer(k)) + '</i>' + esc(k.Name) + '</span></button>');
      e.bfO = o; return e;
    }
    function zelle(o, m) {
      var p = o.p, an = !p || p.s <= Date.now(), e = el('<button type="button" class="tz2 bf-f" tabindex="-1"><b>' + esc(p ? p.Name : 'Kein Programm bekannt') + '</b><i>' + (p ? esc(lvZeit(p.s) + ' – ' + lvZeit(p.e)) : '') + '</i>' + (an && p ? '<span class="fo"><i></i></span>' : '') + '</button>'); e.bfO = o; e.bfN = m; return e;
    }
    function fuelleEine(x) {
      if (x.voll) { return; } x.voll = true; var k = x.l[0].k, g;
      if (x.prg) { g = lvLogo(k, 120); x.d.innerHTML = '<span class="ks"><em>' + esc(tlNummer(k)) + '</em><span class="kl">' + (g ? '<img alt="" src="' + esc(g) + '">' : '') + '</span><b>' + esc(k.Name) + '</b></span><div class="zz"></div>'; x.hl = x.d.lastChild; x.l.forEach(function (o, m) { x.hl.appendChild(zelle(o, m)); }); lvFarbe(k, function (f) { x.d.classList.toggle('lweiss', !!f.weiss); }); }
      else { x.l.forEach(function (o) { x.hl.appendChild(kachel(o)); }); x.bis = 0; }
      fort(x);
    }
    function fuelle() { var n = Math.max(0, S.zeile), m, prg; for (m = Math.max(0, n - 3); m < S.reihen.length; m++) { prg = S.reihen[m].prg; if (m > n + (prg ? 9 : 2)) { break; } fuelleEine(S.reihen[m]); } }
    function bilder(x, bis) { /* Bilder einer Reihe bis zur Kachel bis */
      if (x.prg || !x.voll) { return; } var c = x.hl.children, n, l, m; for (n = x.bis || 0; n < c.length && n < bis; n++) { l = c[n].querySelectorAll('img[data-src]'); for (m = 0; m < l.length; m++) { l[m].src = l[m].getAttribute('data-src'); l[m].removeAttribute('data-src'); } farbe(c[n]); } x.bis = Math.max(x.bis || 0, Math.min(n, c.length));
    }
    function farbe(e) { lvFarbe(e.bfO.k, function (f) { e.firstChild.style.backgroundColor = 'hsl(' + f.h + ', ' + f.s + '%, 18%)'; e.classList.toggle('lweiss', !!f.weiss); }); var b = e.querySelector('.bi'); if (b) { b.onerror = function () { e.classList.remove('mitbild'); if (b.parentNode) { b.parentNode.removeChild(b); } }; } }
    function fort(x) { var c = x.hl ? x.hl.children : [], n, f, p; for (n = 0; n < c.length; n++) { f = c[n].querySelector('.fo i'); p = c[n].bfO.p; if (f && p) { f.style.width = anteil(p) + '%'; } } }
    function anteil(p) { return Math.max(1, Math.min(100, (Date.now() - p.s) / (p.e - p.s) * 100)).toFixed(1); }

    /* ── Stellung ── */
    function schieb(e, ax, px, hart) { if (hart) { e.style.transition = 'none'; } e.style.transform = 'translate' + ax + '(' + -Math.round(px) + 'px)'; if (hart) { e.offsetWidth; e.style.transition = ''; } }
    function maxX(x) { var k = x.hl.lastElementChild; return k ? Math.max(0, k.offsetLeft + k.offsetWidth - Math.round(window.innerWidth * .93)) : 0; }
    function stellen(hart) {
      var x = S.reihen[S.zeile], k, y, ende; if (!x) { schieb(S.z, 'Y', 0, hart); if (S.reihen[0]) { bilder(S.reihen[0], 8); } return; }
      ende = S.z.offsetHeight - window.innerHeight * .46; y = (x.kopf || x.d).offsetTop; schieb(S.z, 'Y', Math.max(0, Math.min(y, ende)), hart);
      if (!x.prg && x.hl.children[x.n]) { k = x.hl.children[x.n]; x.x = Math.min(k.offsetLeft, maxX(x)); schieb(x.hl, 'X', x.x, hart); bilder(x, x.n + 7); } [1, 2].forEach(function (m) { if (S.reihen[S.zeile + m]) { bilder(S.reihen[S.zeile + m], 6); } });
    }
    function wo() { var x = S.reihen[S.zeile]; return x && x.hl && x.hl.children[x.n]; }
    function zielen() { var e = S.zeile < 0 ? (S.kn || S.ch.firstChild) : wo(); if (e) { if (e.bfO) { zeigInfo(e.bfO); } ttFokus(e); } }
    function abgleich() { var a = document.activeElement, d = a && a.closest && a.closest('.hs, .tlv-p'); if (!d || !d.bfR) { if (S.ch.contains(a)) { S.zeile = -1; S.kn = a; } return; } S.zeile = S.reihen.indexOf(d.bfR); d.bfR.n = Math.max(0, ttIndex(d.bfR.hl.children, a)); }

    /* ── oberer Teil ── */
    function zeigInfo(o) {
      var k = o.k, p = o.p, n = Date.now(), an = !p || (p.s <= n && !p.va), id = k.Id + (p ? p.Id : ''), b, g, t; if (S.item === id) { return; } S.item = id; S.o = o;
      g = lvLogo(k, 240); t = p ? p.Name : k.Name;
      S.info.innerHTML = '<div class="tlv-s"><b>' + esc(tlNummer(k)) + '</b>' + (g ? '<img alt="" src="' + esc(g) + '">' : '') + '<span>' + esc(k.Name) + '</span></div><h1' + (t.length > 21 ? ' class="lang"' : '') + '>' + esc(t) + '</h1>' + (p ? '<div class="bf-meta">' + (an ? '<span class="live">LIVE</span>' : '') + '<span>' + esc((an ? '' : lvTag(p.s)) + lvZeit(p.s) + ' – ' + lvZeit(p.e)) + '</span><span class="re">' + esc(an ? lvRest(p.e) : dauer((p.e - p.s) * 1e4)) + '</span></div>' + (an ? '<div class="stand"><i><u style="width:' + anteil(p) + '%"></u></i></div>' : '') + (p.unter ? '<h3>' + esc(p.unter) + '</h3>' : '') + '<p></p>' : '<p>Zu diesem Sender gibt es keine Programmangaben.</p>');
      lvFarbe(k, function (f) { if (S.item !== id) { return; } var s = S.info.querySelector('.tlv-s'); if (s) { s.classList.toggle('lweiss', !!f.weiss); } });
      clearTimeout(S.tuhr); S.tuhr = setTimeout(function () {
        if (S.item !== id) { return; } b = p && p.bib ? quer(p.bib, 1280) : lvBild(p, 640); ttBild(w.querySelector('.klein'), b); S.gl.classList.toggle('da', !b);
        if (!b) { S.gl.innerHTML = lvLogo(k, 600) ? '<img alt="" src="' + esc(lvLogo(k, 600)) + '">' : '<b>' + esc(k.Name) + '</b>'; lvFarbe(k, function (f) { if (S.item === id) { S.gl.classList.toggle('lweiss', !!f.weiss); S.gl.style.background = 'radial-gradient(circle at 62% 53%, hsl(' + f.h + ', ' + f.s + '%, 22%) 0%, #141414 62%)'; } }); }
        if (p) { if (tlvTexte[p.Id] != null) { text(tlvTexte[p.Id]); } else { lvText(p, function (x) { tlvTexte[p.Id] = x; if (S.item === id) { text(x); } }); } }
      }, 260);
      function text(x) { var e = S.info.querySelector('p'); if (e) { e.textContent = x; } }
    }

    /* ── Bedienung ── */
    S.erst = function () { return S.zeile < 0 ? S.kn || S.ch.firstChild : wo(); };
    S.geh = function (r, rep) {
      abgleich(); var x = S.reihen[S.zeile], l, n;
      if (S.zeile < 0) { l = S.ch.children; n = ttIndex(l, document.activeElement); if (r === 'l') { if (n > 0) { S.kn = l[n - 1]; } else { return; } } else if (r === 'r') { S.kn = l[Math.min(l.length - 1, n + 1)]; } else if (r === 'u') { if (S.reihen.length) { S.zeile = 0; } } else { if (!rep) { tvAuf(); } return; } }
      else if (!x) { if (r === 'h') { S.zeile = -1; } }
      else if (r === 'l') { if (x.n > 0) { x.n--; } else { return; } } else if (r === 'r') { x.n = Math.min(x.hl.children.length - 1, x.n + 1); }
      else if (r === 'u') { if (S.zeile >= S.reihen.length - 1) { return; } S.zeile++; fuelle(); if (S.reihen[S.zeile].prg && x.prg) { S.reihen[S.zeile].n = Math.min(x.n, S.reihen[S.zeile].l.length - 1); } }
      else { if (S.zeile === 0) { if (rep) { return; } S.zeile = -1; } else { S.zeile--; fuelle(); if (S.reihen[S.zeile].prg && x.prg) { S.reihen[S.zeile].n = Math.min(x.n, S.reihen[S.zeile].l.length - 1); } } }
      stellen(); zielen();
    };
    S.oben = function () { S.zeile = 0; if (S.reihen[0]) { S.reihen[0].n = 0; } fuelle(); stellen(); zielen(); };
    S.zurueck = function () { if (S.zeile <= 0 && !(S.reihen[0] && S.zeile === 0 && S.reihen[0].n > 0)) { return false; } S.oben(); return true; };
    S.rad = function (r) { if (r === 'h' && S.zeile <= 0) { return; } S.geh(r); };
    S.beiMaus = function (f) { abgleich(); if (f.bfO) { zeigInfo(f.bfO); } };
    S.rand = function (e) { var d = e.target.closest('.hs'), x = d && d.bfR, b = window.innerWidth, dx, y; if (!x || !x.voll || Date.now() - (S.randT || 0) < 420) { return; } x.x = x.x || 0; dx = e.clientX > b * .95 ? 1 : e.clientX < b * .06 && x.x > 0 ? -1 : 0; if (!dx) { return; } S.randT = Date.now(); y = Math.max(0, Math.min(x.x + dx * b * .5, maxX(x))); x.x = y; schieb(x.hl, 'X', y); bilder(x, Math.ceil((y + b * 1.6) / x.hl.children[0].offsetWidth)); };
    S.programm = function () { for (var n = 0; n < S.reihen.length; n++) { if (S.reihen[n].prg) { S.zeile = n; fuelle(); stellen(true); zielen(); return; } } };
    w.addEventListener('click', function (e) {
      var b = e.target.closest('.bf-f'), a = b && b.getAttribute('data-tlv'), o = b && b.bfO; if (!b) { return; } e.preventDefault(); e.stopPropagation(); S.fokus = b; abgleich();
      if (a === 'programm') { S.programm(); } else if (a === 'aufnahmen') { location.hash = '#/livetv?collectionType=livetv&tab=3'; }
        else if (o && (!o.p || o.p.s <= Date.now())) { tlOeffne(o.k); }
      else if (o && tlvRecht) { ttNativ[o.p.Id] = 1; location.hash = lvDetail(o.p); } /* Jellyfins Sendungsseite, dort Aufnehmen (wie am PC) */
      else if (o) { hinweis('Beginnt um ' + lvZeit(o.p.s) + ' auf ' + o.k.Name); }
    });

    /* ── Daten und Uhr ── */
    function neu(alt) {
      if (S.laedt) { return; } S.laedt = true;
      tlHole(alt || 18e5).then(function (d) {
        S.laedt = false; if (!d || !d.kan.length) { if (!S.reihen.length) { S.z.innerHTML = ''; S.info.innerHTML = '<h1>Live TV</h1><p>Live TV antwortet gerade nicht. Versuch es gleich noch einmal.</p>'; } return; }
        var war = ttS === S && !tsOffen() && (document.activeElement === S.w || document.activeElement === document.body || S.z.contains(document.activeElement)); S.item = ''; bau(d); if (war) { zielen(); } else if (wo()) { zeigInfo(wo().bfO); }
      }, function () { S.laedt = false; });
    }
    function uhr() {
      if (ttS !== S || !S.w.parentNode) { clearInterval(S.uhr); S.uhr = 0; return; } if (document.hidden) { return; } var n = Date.now(), o = S.o, e;
      if (!S.reihen.length || (S.wann && n > S.wann)) { neu(); return; } /* eine Sendung ist zu Ende */
      S.reihen.forEach(function (x) { if (x.voll) { fort(x); } }); if (o && o.p && o.p.s <= n && !o.p.va) { e = S.info.querySelector('.stand u'); if (e) { e.style.width = anteil(o.p) + '%'; } e = S.info.querySelector('.re'); if (e) { tlText(e, lvRest(o.p.e)); } }
    }
    S.frisch = function () { neu(); };
    S.zeigen = function () { if (!S.uhr) { S.uhr = setInterval(uhr, 20000); } if (S.reihen.length) { fuelle(); stellen(true); if (S.wann && Date.now() > S.wann) { neu(); } } else { neu(); } };
    ttMaus(S); return S;
  }
  function takt() { try { spTakt(); vsTakt(); app(); awTakt(); wbTakt();
    if (!tv()) { H.classList.add('bf-js'); menue(); seiten(); mobil(); ppTakt(); lbTakt(); bnTakt(); feHaken(); anmelden(); kopf(); suche(); sammlung(); livetv(); lsTakt(); meineListe(); rsTakt(); gruss(); einstellungen(); geTakt(); gpTakt(); }
    else { H.classList.add('bf-tv'); tvSuche(); tvSeiten(); tvMenue(); einstellungen(); }
    detail(); tlTakt(); veTakt(); fzTakt(); player(); pausenbild(); naechsteFenster(); if (seit && Date.now() - seit > 9000) { H.classList.add('bf-bereit'); } } catch (e) { if (window.console) { console.warn('blokiflix', e); } } }
  window.addEventListener('scroll', function () { H.classList.toggle('bf-scrolled', (window.pageYOffset || 0) > 10); if (karte) { zu(); } feMerk(); }, { passive: true });
  /* Jellyfin wechselt Seiten per pushState (kein hashchange) -> sofort reagieren, sonst blitzt das alte Layout auf */
  ['pushState', 'replaceState'].forEach(function (f) {
    var alt = history[f]; if (!alt) { return; }
    history[f] = function () { var e = alt.apply(this, arguments); try { if (!feEigen) { feSeite(f); zu(); takt(); } } catch (x) {} return e; };
  });
  window.addEventListener('popstate', function () { zu(); takt(); });
  window.addEventListener('hashchange', function () { zu(); takt(); });
  document.addEventListener('viewshow', function () { setTimeout(takt, 0); });
  setInterval(takt, 500); takt();
})();
