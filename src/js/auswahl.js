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
