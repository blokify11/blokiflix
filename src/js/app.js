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
