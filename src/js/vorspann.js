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
