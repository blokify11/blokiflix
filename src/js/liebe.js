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
