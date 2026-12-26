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
