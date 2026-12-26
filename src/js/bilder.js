/* bilder.js: Bildgroessen nach Anzeige und Pixeldichte (wenige feste Stufen), Banner-Plugin verkleinern, Platzhalter, Vorladen */
var BF_STUFEN = [180, 240, 300, 360, 480, 640, 760, 900, 1280, 1920];
function bfDpr(max) { return Math.min(window.devicePixelRatio || 1, max); }
function bfHandy() { return H.classList.contains('layout-mobile'); }
function bfRauf(px) { var n; for (n = 0; n < BF_STUFEN.length; n++) { if (BF_STUFEN[n] >= px - 4) { return BF_STUFEN[n]; } } return 1920; }
/* Banner ueber die ganze Breite */
function bfGross() { return bfHandy() || window.innerWidth * bfDpr(2) <= 1340 ? 1280 : 1920; }
/* w = gewuenschte Breite bei Pixeldichte 1; kleine Werte (Farbverlauf) bleiben */
function bfStufe(w) {
  if (w <= 200) { return w; }
  if (w >= 1280) { return Math.min(w, bfGross()); }
  return bfDpr(1.5) <= 1 ? w : bfRauf(Math.min(1280, w * bfDpr(1.5)));
}
/* ohne getScaledImageUrl: das rechnet maxWidth noch mal mit der Pixeldichte hoch (Handy: 480 -> 1440) */
function bfUrl(id, typ, tag, px) { return api().getUrl('Items/' + id + '/Images/' + typ, { tag: tag, maxWidth: px, quality: 80 }); }
/* Plakatbreite wie --pw im CSS */
function bfPw() {
  var w = window.innerWidth, pw = w >= 1700 ? w * 0.932 / 7.4 - 14 : w >= 900 ? w * 0.932 / 6.4 - 12 : w >= 600 ? w * 0.19 : w * 0.29, px = pw * bfDpr(2.5), s = [180, 240, 360, 480], n;
  for (n = 0; n < s.length; n++) { if (s[n] >= px - 8) { return s[n]; } }
  return 480;
}

/* Platzhalterfarbe: Mittelwert steckt in Zeichen 3-6 des BlurHash */
function bfFarbe(i, tag) {
  try {
    var z = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~', h = i.ImageBlurHashes.Primary[tag], v = 0, n;
    for (n = 2; n < 6; n++) { v = v * 83 + z.indexOf(h.charAt(n)); }
    return 'rgb(' + (v >> 16 & 255) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ')';
  } catch (e) { return ''; }
}
/* Plakat weich einblenden; bei Fehler ebenfalls sichtbar machen */
function bfWeich(k, i, tag) {
  var img = k.querySelector('img.p'), f = bfFarbe(i, tag); if (!img) { return; }
  if (f) { img.parentNode.style.backgroundColor = f; }
  function da() { img.classList.remove('bf-wt'); }
  img.classList.add('bf-wt'); img.addEventListener('load', da); img.addEventListener('error', da);
}
/* grosses Bild ueber kleinem: das kleine ist sofort da */
function bfZwei(gross, klein) { return gross && klein && gross !== klein ? "background-image:url('" + esc(gross.replace(/'/g, '%27')) + "'),url('" + esc(klein.replace(/'/g, '%27')) + "')" : css(gross); }

/* Titelbild schon beim Ueberfahren/Antippen holen */
var bfVorT = 0, bfVorWar = {};
function bfVor(e) {
  var t = e.target && e.target.closest && e.target.closest('.bf-k, .bf-sk, .bf-rk'), i = t && t.bfItem;
  clearTimeout(bfVorT); if (!i || tv() || !api() || bfVorWar[i.Id]) { return; }
  bfVorT = setTimeout(function () { try { var u = quer(i, 1600); if (u) { bfVorWar[i.Id] = 1; new Image().src = u; } } catch (x) {} }, e.type === 'touchstart' ? 90 : 200);
}
document.addEventListener('mouseover', bfVor, { passive: true });
document.addEventListener('touchstart', bfVor, { passive: true });
document.addEventListener('touchmove', function () { clearTimeout(bfVorT); }, { passive: true });

/* ── Banner-Plugin (Media Bar): laedt sonst Originale; am Handy ist es ausgeblendet ── */
var BF_LEER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function bfMbAdr(u, typ) {
  if (tv() || !u || u.indexOf('maxWidth=') >= 0) { return u; }
  var w = typ === 'Backdrop' ? bfGross() : typ === 'Logo' ? (bfDpr(2) > 1.25 ? 900 : 500) : 480;
  u += (u.indexOf('?') < 0 ? '?' : '&') + 'maxWidth=' + w;
  return bfHandy() ? BF_LEER + '#bf=' + encodeURIComponent(u) : u;
}
function bfMbHaken(mb) {
  try {
    var sc = mb.SlideCreator, alt = sc.buildImageUrl, neu = sc.createSlideElement, cfg = mb.CONFIG;
    if (sc.bfHaken) { return; } sc.bfHaken = true;
    sc.buildImageUrl = function (item, typ) { var u = alt.apply(this, arguments); try { return bfMbAdr(u, typ); } catch (e) { return u; } };
    /* am Handy auch keine Trailer im unsichtbaren Banner */
    sc.createSlideElement = function () {
      var t = cfg.enableTrailers, aus = !tv() && bfHandy();
      if (aus) { cfg.enableTrailers = false; }
      try { return neu.apply(this, arguments); } finally { if (aus) { cfg.enableTrailers = t; } }
    };
  } catch (e) {}
}
if (window.slideshowPure) { bfMbHaken(window.slideshowPure); } else {
  try {
    var bfMbWert;
    Object.defineProperty(window, 'slideshowPure', { configurable: true, enumerable: true, get: function () { return bfMbWert; }, set: function (v) { bfMbWert = v; bfMbHaken(v); } });
  } catch (e) {}
}
/* Banner doch sichtbar (Fenster gedreht/vergroessert): echte Adressen einsetzen */
function bfBilder() {
  if (bfHandy() && !tv()) { return; }
  var l = document.querySelectorAll('#slides-container img[src^="data:image/gif"]'), n, s, p;
  for (n = 0; n < l.length; n++) { s = l[n].getAttribute('src'); p = s.indexOf('#bf='); if (p > 0) { l[n].src = decodeURIComponent(s.slice(p + 4)); } }
}
/* Verkleinern fehlgeschlagen: Original laden */
document.addEventListener('error', function (e) {
  var i = e.target; if (!i || i.tagName !== 'IMG' || !i.closest || !i.closest('#slides-container') || i.bfOrig || !/[?&]maxWidth=\d+/.test(i.src)) { return; }
  i.bfOrig = true; i.src = i.src.replace(/&maxWidth=\d+/, '').replace(/\?maxWidth=\d+&?/, '?');
  setTimeout(function () { i.classList.remove('image-failed'); }, 0);
}, true);
