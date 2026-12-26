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
