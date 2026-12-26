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
