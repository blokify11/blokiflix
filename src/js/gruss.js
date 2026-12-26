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
    var t = GR_TEXT[(spAn ? 'it' : H.lang || navigator.language || 'de').slice(0, 2).toLowerCase()] || GR_TEXT.en, ab = Date.now(), zu = false, d = el('<div id="bf-gw" role="status"><div class="gl"></div><div class="in"><div class="lo"><i></i></div><div class="wer"></div></div></div>');
    function ende() { if (zu) { return; } zu = true; d.classList.add('aus'); setTimeout(function () { if (d.parentNode) { d.parentNode.removeChild(d); } H.classList.remove('bf-gruss'); grLaeuft = false; }, 650); }
    document.body.appendChild(d); H.classList.add('bf-gruss'); d.onclick = ende;
    A.getCurrentUser().then(function (u) { var w = d.querySelector('.wer'); w.innerHTML = mBild(u, 240) + '<b>' + esc(t.replace('%', u.Name)) + '</b>'; w.classList.add('da'); }, function () {});
    (function warte() { /* mindestens 2,5 s, dann sobald die Startseite Bilder zeigt, höchstens 5 s */
      if (zu) { return; } var z = Date.now() - ab, n = z < 2500 ? 0 : Array.prototype.filter.call(document.querySelectorAll('.page:not(.hide) img'), function (x) { return x.naturalWidth && x.offsetWidth > 60; }).length;
      if (z > 5000 || n >= 3 || (z > 2500 && !/^#\/home/.test(location.hash))) { ende(); return; } setTimeout(warte, 100);
    })();
  }
