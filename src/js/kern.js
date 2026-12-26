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

  /*@@BAUSTEINE@@*/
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
