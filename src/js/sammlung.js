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
