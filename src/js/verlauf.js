  /* ═══ Mein Verlauf (#/search?bf=verlauf): alles Geschaute des angemeldeten Kontos, nach Tagen gruppiert, einzeln oder als ganze Serie löschbar.
     „Löschen“ = in Jellyfin als nicht gesehen markieren (Datum, Stand und Haken weg); vorher wird der Stand gemerkt, „Rückgängig“ setzt ihn exakt zurück.
     PC und Fernseher: eigene Ebene #bf-ve. Handy: Seite #bf-ms (mobil.js ruft veSeite). ═══ */
  var veAlt = null, veAkt = null, veDlg = null, veGeist = 0, veRueck = 10000, VE_SCHRITT = 50;
  var VE_ARTEN = [['alle', 'Alles', 'Movie,Episode,Video'], ['filme', 'Filme', 'Movie,Video'], ['serien', 'Serien', 'Episode']];
  function veHier(h) { return /^#\/search(\.html)?\?(?:.*&)?bf=verlauf(&|$)/.test(h); }
  /* Jellyfin liefert UTC mit bis zu sieben Nachkommastellen: selbst lesen (alte Fernseher stolpern darüber) */
  function veMs(s) { var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0; }
  function veTagNr(ms) { var d = new Date(ms); d.setHours(12, 0, 0, 0); return Math.round(d.getTime() / 864e5); }
  function veTag(ms) {
    var d = new Date(ms), h = new Date(), n = veTagNr(h.getTime()) - veTagNr(ms);
    if (n <= 0) { return spW('Heute', 'Oggi', 'Today'); } if (n === 1) { return spW('Gestern', 'Ieri', 'Yesterday'); }
    if (n < 7) { return spW(['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])[d.getDay()]; }
    return d.getDate() + (spAn ? ' ' : '. ') + spW(['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'])[d.getMonth()] + (d.getFullYear() === h.getFullYear() ? '' : ' ' + d.getFullYear());
  }
  function veUhr(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  /* ── Server ── */
  function veAdr(weg, id) { var A = api(); return A.getUrl(weg + id + (weg === 'UserItems/' ? '/UserData' : ''), { userId: A.getCurrentUserId() }); }
  function veStand(id) { return api().getJSON(veAdr('UserItems/', id)); }
  function veAus(id) { return api().ajax({ type: 'DELETE', url: veAdr('UserPlayedItems/', id) }); }
  function veSetze(id, u) {
    var d = { Played: !!u.Played, PlaybackPositionTicks: u.PlaybackPositionTicks || 0, PlayCount: u.PlayCount || 0 }; if (u.LastPlayedDate) { d.LastPlayedDate = u.LastPlayedDate; }
    return api().ajax({ type: 'POST', url: veAdr('UserItems/', id), data: JSON.stringify(d), contentType: 'application/json' });
  }
  function veHat(u) { return !!(u && (u.LastPlayedDate || u.Played || u.PlaybackPositionTicks || u.PlayCount)); }
  /* Ein Schritt der Liste: neueste zuerst; Titel ohne Datum stehen am Ende, dort ist der Verlauf zu Ende */
  function veHole(art, ab, zahl) {
    var typ = VE_ARTEN.filter(function (a) { return a[0] === art; })[0][2];
    return hole({ IncludeItemTypes: typ, SortBy: 'DatePlayed,SortName', SortOrder: 'Descending', StartIndex: ab, Limit: zahl }).then(function (l) {
      var mit = l.filter(function (i) { return i.UserData && i.UserData.LastPlayedDate; });
      return { l: mit.filter(function (i) { return !vsIst(i); }), ende: l.length < zahl || mit.length < l.length };
    });
  }

  /* ── Seite ── */
  function veSeite(ort) {
    var w = el('<div class="ve"><header class="ve-k"><button type="button" class="ve-zk" aria-label="Zurück">' + icon('arrow_back') + '</button><h1>Mein Verlauf</h1></header><div class="ve-cs">' +
      VE_ARTEN.map(function (a) { return '<button type="button" class="ve-c bf-f" data-art="' + a[0] + '" aria-pressed="false">' + a[1] + '</button>'; }).join('') + '</div><div class="ve-l"></div><div class="ve-ende"></div></div>');
    var S = { w: w, ort: ort, uid: api().getCurrentUserId(), liste: w.querySelector('.ve-l'), ende: w.querySelector('.ve-ende'), art: 'alle', fokus: '', sichtbar: true };
    w.veS = S; veAkt = S; veLeeren(S);
    w.querySelector('.ve-zk').onclick = function () { if (history.length > 1) { history.back(); } else { location.hash = '#/home'; } };
    w.addEventListener('click', function (e) { veKlick(S, e); });
    w.addEventListener('focusin', function (e) { var k = veKey(e.target); if (k) { S.fokus = k; if (tv()) { veSicht(S, e.target); } } });
    w.addEventListener('mousemove', function (e) { if (!tv() || (!e.movementX && !e.movementY)) { return; } var f = e.target.closest && e.target.closest('.bf-f'); if (f && f !== document.activeElement) { f.focus({ preventScroll: true }); } });
    ort.addEventListener('scroll', function () { if (w.parentNode === ort) { if (ort.offsetHeight) { ort.veY = ort.scrollTop; } veMehr(S); } }, { passive: true });
    ort.appendChild(w); veFilter(S); veLade(S);
  }
  function veLeeren(S) { veUhrAus(S); S.roh = []; S.geister = []; S.weg = {}; S.auf = {}; S.ueber = 0; S.fertig = false; S.laedt = false; S.fehler = false; S.lauf = (S.lauf || 0) + 1; S.knoten = {}; S.liste.innerHTML = ''; }
  function veUhrAus(S) { (S.geister || []).forEach(function (g) { clearTimeout(g.uhr); }); }
  function veFilter(S) { Array.prototype.forEach.call(S.w.querySelectorAll('.ve-c'), function (b) { var an = b.getAttribute('data-art') === S.art; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an ? 'true' : 'false'); }); }
  function veLade(S) {
    var lauf = S.lauf; if (S.laedt || S.fertig || S.fehler || S.arbeit) { return; } S.laedt = true; veFuss(S);
    veHole(S.art, S.roh.length + S.ueber, VE_SCHRITT).then(function (r) {
      var da = {}; if (lauf !== S.lauf) { return; } S.laedt = false; S.roh.forEach(function (i) { da[i.Id] = 1; });
      var neue = r.l.filter(function (i) { return !da[i.Id] && !S.weg[i.Id]; }); S.ueber += r.l.length - neue.length; S.roh = S.roh.concat(neue); S.fertig = r.ende;
      veZeichne(S); veMehr(S);
      /* Fernseher: beim ersten Laden gleich auf die oberste Zeile */
      if (!S.begonnen && S.roh.length) { S.begonnen = true; var f = veFelder(S)[0]; if (tv() && S.sichtbar && !veDlg && !tsOffen() && f && (!S.fokus || S.fokus === 'calle')) { f.focus({ preventScroll: true }); } }
    }, function () { if (lauf === S.lauf) { S.laedt = false; S.fehler = true; veFuss(S); } });
  }
  /* nachladen, solange unten weniger als eine Bildschirmhöhe Vorrat ist */
  function veMehr(S) { var o = S.ort; if (S.w.parentNode === o && o.clientHeight && o.scrollTop + o.clientHeight * 2 > o.scrollHeight) { veLade(S); } }
  /* nach der Rückkehr (Titelfenster, Wiedergabe): leise neu holen und nur Geändertes neu zeichnen */
  function veFrisch(S) {
    var lauf = S.lauf, n = Math.max(VE_SCHRITT, S.roh.length + S.ueber); if (S.laedt || S.arbeit) { return; }
    veHole(S.art, 0, n).then(function (r) {
      if (lauf !== S.lauf || S.laedt || S.arbeit) { return; } var l = r.l.filter(function (i) { return !S.weg[i.Id]; });
      S.roh = l; S.ueber = r.l.length - l.length; S.fertig = r.ende; S.fehler = false; veZeichne(S); veMehr(S);
    }, function () {});
  }
  function veFuss(S) {
    var leer = !S.roh.length && !S.geister.length, h = '';
    if (S.fehler) { h = '<div class="ve-nix"><p>Dein Verlauf konnte nicht geladen werden.</p><button type="button" class="ve-kn bf-f" data-a="nochmal">Erneut versuchen</button></div>'; }
    else if (S.laedt) { h = leer ? '<div class="ve-warte">' + '1234'.split('').map(function () { return '<span></span>'; }).join('') + '</div>' : '<p class="ve-leise">Wird geladen …</p>'; }
    else if (leer && S.fertig) {
      h = '<div class="ve-nix">' + icon('history') + '<b>' + (S.art === 'filme' ? 'Noch keine Filme in deinem Verlauf' : S.art === 'serien' ? 'Noch keine Serien in deinem Verlauf' : 'Dein Verlauf ist noch leer') + '</b><p>Alles, was du anschaust, findest du hier wieder.</p><a class="ve-kn bf-f" href="#/home">Titel entdecken</a></div>';
    }
    if (S.ende.veH !== h) { S.ende.veH = h; S.ende.innerHTML = h; }
  }

  /* ── Zeilen ── */
  function veEp(i) { var s = i.ParentIndexNumber, f = i.IndexNumber, n = ttFn(i), t = s === 0 ? spW('Special', 'Speciale', 'Special') : f == null ? '' : (s == null ? spW('Folge ', 'Episodio ', 'Episode ') + f : spW('Staffel ', 'Stagione ', 'Season ') + s + spW(', Folge ', ', episodio ', ', episode ') + f); return t && n ? t + ': ' + n : t || n || i.Name; }
  function veRest(i) { var u = i.UserData || {}; return u.PlaybackPositionTicks && i.RunTimeTicks > u.PlaybackPositionTicks ? { p: Math.max(3, Math.min(100, 100 * u.PlaybackPositionTicks / i.RunTimeTicks)), t: 'noch ' + kurzDauer(i.RunTimeTicks - u.PlaybackPositionTicks) } : null; }
  function veSerienBild(i) { var p = i.ParentBackdropImageTags || []; return i.ParentBackdropItemId && p.length ? bild(i.ParentBackdropItemId, 'Backdrop', p[0], 320) : quer(i, 320); }
  /* Liste aus Titeln, Seriengruppen (zwei oder mehr Folgen am selben Tag) und gerade Gelöschtem, neueste zuerst */
  function veEintraege(S) {
    var tage = {}, l = [], grp = {};
    S.roh.forEach(function (i) { var ms = veMs(i.UserData.LastPlayedDate), tg = veTagNr(ms); if (i.Type === 'Episode' && i.SeriesId) { var k = tg + '|' + i.SeriesId; (grp[k] = grp[k] || []).push(i); } });
    S.roh.forEach(function (i, n) {
      var ms = veMs(i.UserData.LastPlayedDate), tg = veTagNr(ms), k = tg + '|' + i.SeriesId, g = i.Type === 'Episode' && i.SeriesId ? grp[k] : null;
      if (g && g.length > 1) { if (g[0] === i) { l.push({ k: 'g' + k, gk: k, ms: ms, n: n, g: g }); } } else { l.push({ k: 'e' + i.Id, ms: ms, n: n, i: i }); }
    });
    S.geister.forEach(function (x) { l.push({ k: 'x' + x.nr, ms: x.ms, n: x.n - .5, x: x }); });
    l.sort(function (a, b) { return veTagNr(b.ms) - veTagNr(a.ms) || b.ms - a.ms || a.n - b.n; });
    var raus = [], alt = null;
    l.forEach(function (e) {
      var t = veTag(e.ms); if (t !== alt) { alt = t; raus.push({ k: 't' + veTagNr(e.ms), t: t }); }
      raus.push(e); if (e.g && S.auf[e.gk]) { e.g.forEach(function (i) { raus.push({ k: 'e' + i.Id, ms: veMs(i.UserData.LastPlayedDate), i: i, kind: true }); }); }
    });
    return raus;
  }
  function veSig(S, e) {
    if (e.t) { return e.t; } if (e.x) { return e.x.text + e.x.kn; }
    var u = e.i && e.i.UserData; return e.g ? e.g.map(function (i) { return i.Id; }).join() + e.ms + !!S.auf[e.gk] : e.ms + '|' + u.PlaybackPositionTicks + '|' + u.Played + '|' + !!e.kind;
  }
  function veZeile(S, e) {
    var z, i, r, innen, bildUrl, fern = tv();
    if (e.t) { z = el('<h2 class="ve-tag"></h2>'); z.textContent = e.t; return z; }
    if (e.x) {
      z = el('<div class="ve-z ve-weg" role="status"><span class="ve-t"><b></b><span></span></span>' + (e.x.kn ? '<button type="button" class="ve-kn ve-a bf-f" data-a="zurueck">Rückgängig</button>' : '<span class="ve-a bf-f" tabindex="-1"></span>') + '</div>');
      z.querySelector('b').textContent = e.x.titel; z.querySelector('.ve-t span').textContent = e.x.text; z.veE = e; return z;
    }
    i = e.g ? e.g[0] : e.i; r = e.g ? null : veRest(i); bildUrl = e.g ? veSerienBild(i) : quer(i, 320);
    innen = '<span class="ve-b" style="' + css(bildUrl) + '">' + (r ? '<i class="ve-p"><u style="width:' + r.p + '%"></u></i>' : '') + '</span><span class="ve-t"><b>' + esc(e.g || i.Type === 'Episode' ? i.SeriesName || i.Name : i.Name) + '</b>' +
      (e.g ? '<span class="ve-u ve-auf"><span>' + e.g.length + ' Folgen</span>' + icon(S.auf[e.gk] ? 'expand_less' : 'expand_more') + '</span>' : i.Type === 'Episode' ? '<span class="ve-u">' + esc(veEp(i)) + '</span>' : '') +
      (r ? '<span class="ve-r">' + r.t + '</span>' : '') + '</span><span class="ve-h">' + veUhr(e.ms) + '</span>';
    z = el('<div class="ve-z' + (e.kind ? ' ve-kind' : '') + (e.g ? ' ve-grp' : '') + '">' +
      (fern ? '<div class="ve-a bf-f" tabindex="-1" role="button">' + innen + '</div>'
        : (e.g ? '<button type="button" class="ve-a bf-f" aria-expanded="' + !!S.auf[e.gk] + '">' + innen + '</button>' : '<a class="ve-a bf-f" data-type="' + esc(i.Type) + '" href="' + esc(link(i)) + '">' + innen + '</a>') +
          '<button type="button" class="ve-x" data-a="x" title="Aus dem Verlauf löschen" aria-label="Aus dem Verlauf löschen">' + icon('close') + '</button>') + '</div>');
    z.veE = e; return z;
  }
  /* nur Geändertes neu bauen: Fokus und Rollstand bleiben stehen */
  function veZeichne(S) {
    var l = veEintraege(S), da = {}, ref = S.liste.firstChild, akt = document.activeElement, hatte = !!akt && S.liste.contains(akt), stelle = hatte ? veIndex(S, akt) : 0;
    l.forEach(function (e) {
      var sig = veSig(S, e), z = S.knoten[e.k];
      if (!z || z.veSig !== sig) { var neu = veZeile(S, e); neu.veSig = sig; neu.veK = e.k; if (z && z.parentNode) { if (ref === z) { ref = neu; } S.liste.replaceChild(neu, z); } z = neu; } else if (z.veE) { z.veE = e; }
      S.knoten[e.k] = z; da[e.k] = 1;
      if (z !== ref) { S.liste.insertBefore(z, ref); } else { ref = z.nextSibling; }
    });
    while (ref) { var w = ref.nextSibling; S.liste.removeChild(ref); ref = w; }
    Object.keys(S.knoten).forEach(function (k) { if (!da[k]) { delete S.knoten[k]; } });
    veFuss(S);
    if (hatte && (!akt.parentNode || !S.liste.contains(akt))) { veFokus(S, stelle); }
  }
  function veKey(f) { if (!f || !f.classList || !f.classList.contains('bf-f')) { return ''; } if (f.classList.contains('ve-c')) { return 'c' + f.getAttribute('data-art'); } var z = f.closest('.ve-z'); return z ? z.veK : 'ende'; }
  function veFelder(S) { return Array.prototype.slice.call(S.w.querySelectorAll('.ve-l .ve-a.bf-f, .ve-ende .bf-f')); }
  function veIndex(S, f) { return Math.max(0, veFelder(S).indexOf(f)); }
  /* Fokus auf die gemerkte Zeile, sonst auf die an derselben Stelle, sonst auf den Filter */
  function veFokus(S, stelle) {
    var z = S.knoten[S.fokus], f = z && z.querySelector('.ve-a.bf-f'), l = veFelder(S), c = /^c(.+)$/.exec(S.fokus);
    if (c) { f = S.w.querySelector('.ve-c[data-art="' + c[1] + '"]'); }
    if (!f && stelle != null) { f = l[Math.min(stelle, l.length - 1)]; }
    if (!f) { f = S.fokus ? l[0] : null; } if (!f) { f = l[0] || S.w.querySelector('.ve-c.an'); }
    if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} if (tv()) { veSicht(S, f); } }
  }
  function veSicht(S, f) { /* Fernseher: Auswahl im sichtbaren Bereich halten */
    var o = S.ort, r = f.getBoundingClientRect(), h = window.innerHeight;
    if (f.classList.contains('ve-c')) { o.scrollTop = 0; return; }
    if (r.bottom > h * .9) { o.scrollTop += r.bottom - h * .9; } else if (r.top < h * .26) { o.scrollTop = Math.max(0, o.scrollTop - (h * .26 - r.top)); }
  }
  function veKlick(S, e) {
    var t = e.target.closest ? e.target : e.target.parentNode, c = t.closest('.ve-c'), z = t.closest('.ve-z'), a = t.closest('[data-a]'), x = z && z.veE;
    if (c) { if (c.getAttribute('data-art') !== S.art && !S.arbeit) { S.art = c.getAttribute('data-art'); veLeeren(S); veFilter(S); S.ort.scrollTop = 0; veLade(S); } return; }
    if (a && a.getAttribute('data-a') === 'nochmal') { S.fehler = false; veLade(S); return; }
    if (!x) { return; }
    if (x.x) { if (a && x.x.kn) { e.preventDefault(); veZurueck(S, x.x); } return; }
    if (a && a.getAttribute('data-a') === 'x') { e.preventDefault(); e.stopPropagation(); if (!x.g && x.i.Type !== 'Episode') { veLoesche(S, [x.i]); } else { veMenue(S, x); } return; }
    if (!t.closest('.ve-a')) { return; }
    if (tv()) { e.preventDefault(); veMenue(S, x); return; }
    if (x.g) { veKlapp(S, x); }
  }
  function veKlapp(S, x) { S.auf[x.gk] = !S.auf[x.gk]; veZeichne(S); var k = S.knoten[x.k]; if (k && tv()) { k.querySelector('.ve-a').focus({ preventScroll: true }); } veMehr(S); }
  function veOeffne(i) { ttStub[i.Id] = i; location.hash = link(i); }

  /* ── Menü und Nachfrage ── */
  function veDlgZu(ohneFokus) {
    var d = veDlg; if (!d) { return; } veDlg = null; if (d.w.parentNode) { d.w.parentNode.removeChild(d.w); }
    if (!ohneFokus && d.S.sichtbar) { if (tv()) { veFokus(d.S, d.stelle); } else if (d.vor && d.vor.isConnected) { try { d.vor.focus({ preventScroll: true }); } catch (e) {} } }
  }
  function veFenster(S, titel, unter, punkte, leise) {
    var d = veDlg;
    if (!d) {
      d = veDlg = { S: S, vor: document.activeElement, stelle: veIndex(S, document.activeElement), w: el('<div id="bf-ve-d" role="dialog" aria-modal="true" data-scroll-mode-y="custom"><div class="ve-db"></div></div>') };
      d.w.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b.veTun) { b.veTun(); } else if (e.target === d.w && !d.fest) { veDlgZu(); } });
      document.body.appendChild(d.w);
    }
    d.fest = !!leise; var k = d.w.firstChild; k.innerHTML = '<b></b>' + (unter ? '<p></p>' : '');
    k.querySelector('b').textContent = titel; if (unter) { k.querySelector('p').textContent = unter; }
    punkte.forEach(function (p) { var b = el('<button type="button" class="ve-dk' + (p[2] ? ' ' + p[2] : '') + '" tabindex="0">' + (p[3] ? icon(p[3]) : '') + '<span class="ve-dt"></span></button>'); b.querySelector('.ve-dt').textContent = p[0]; b.veTun = p[1]; k.appendChild(b); });
    var f = k.querySelector('button'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  function veMenue(S, x) {
    var i = x.g ? x.g[0] : x.i, serie = i.Type === 'Episode' && i.SeriesId, p = [], zu = ['Abbrechen', function () { veDlgZu(); }, '', 'close'];
    if (tv()) {
      if (x.g) { p.push([S.auf[x.gk] ? 'Folgen ausblenden' : 'Folgen anzeigen', function () { veDlgZu(true); veKlapp(S, x); }, '', S.auf[x.gk] ? 'expand_less' : 'expand_more']); p.push(['Serie öffnen', function () { veDlgZu(true); veOeffne({ Id: i.SeriesId, ServerId: i.ServerId, Name: i.SeriesName, Type: 'Series' }); }, '', 'play_arrow']); }
      else { p.push(['Öffnen', function () { veDlgZu(true); veOeffne(i); }, '', 'play_arrow']); }
    }
    p.push([x.g ? (spW('Diese ' + x.g.length + ' Folgen löschen', 'Elimina questi ' + x.g.length + ' episodi', 'Remove these ' + x.g.length + ' episodes')) : 'Aus dem Verlauf löschen', function () { veDlgZu(true); veLoesche(S, x.g || [i]); }, '', 'delete']);
    if (serie) { p.push(['Ganze Serie aus dem Verlauf löschen', function () { veSerie(S, x); }, '', 'delete_sweep']); }
    p.push(zu); veFenster(S, x.g || serie ? i.SeriesName || i.Name : i.Name, x.g ? x.g.length + ' Folgen' : serie ? veEp(i) : '', p);
  }
  function veSerie(S, x) {
    var i = x.g ? x.g[0] : x.i, name = i.SeriesName || i.Name, d;
    if (S.arbeit) { hinweis('Bitte kurz warten'); return; }
    veFenster(S, name, 'Wird geladen …', [['Abbrechen', function () { veDlgZu(); }, '', 'close']]); d = veDlg;
    hole({ ParentId: i.SeriesId, IncludeItemTypes: 'Episode', Limit: 3000 }).then(function (l) {
      if (veDlg !== d) { return; } l = l.filter(function (f) { return veHat(f.UserData); });
      if (!l.length) { veDlgZu(); veFrisch(S); return; }
      veFenster(S, name, l.length === 1 ? 'Die Folge gilt dann als nicht gesehen.' : 'Alle ' + l.length + ' Folgen gelten dann als nicht gesehen.', [['Löschen', function () { veLoesche(S, l, name, true); }, 'rot', 'delete'], ['Abbrechen', function () { veDlgZu(); }, '', 'close']]);
    }, function () { if (veDlg === d) { veDlgZu(); } hinweis('Das hat nicht geklappt'); });
  }

  /* ── Löschen und Rückgängig: immer eine Anfrage nach der anderen ── */
  function veReihe(l, tun, stand) {
    var n = 0;
    return new Promise(function (ja, nein) { (function weiter() { if (n >= l.length) { ja(); return; } stand(n + 1); tun(l[n]).then(function () { n++; weiter(); }, nein); })(); });
  }
  /* items = Titel aus der Liste bzw. (frisch = true) gerade geladene Folgen einer Serie */
  function veLoesche(S, items, serienName, frisch) {
    var viele = items.length > 1, gemacht = [], halt = false, lauf = S.lauf, erste = items[0];
    if (S.arbeit) { hinweis('Bitte kurz warten'); return; }
    if (items.some(function (i) { return S.weg[i.Id]; })) { return; }
    if (viele) { S.arbeit = true; }
    items.forEach(function (i) { S.weg[i.Id] = 1; });
    var z = !viele && S.knoten['e' + erste.Id]; if (z) { z.classList.add('ve-laeuft'); }
    function stand(n) { if (!viele) { return; } veFenster(S, serienName || erste.SeriesName || erste.Name, 'Wird gelöscht … ' + n + ' von ' + items.length, [['Anhalten', function () { halt = true; }, '', 'stop']], true); }
    veReihe(items, function (i) {
      if (halt) { return Promise.reject('halt'); }
      return (frisch ? Promise.resolve(i.UserData) : veStand(i.Id)).then(function (u) { return veAus(i.Id).then(function () { gemacht.push({ id: i.Id, alt: u, i: i }); }); });
    }, stand).then(function () { fertig(''); }, function (f) { fertig(f === 'halt' ? 'halt' : 'fehler'); });
    function fertig(wie) {
      if (viele) { S.arbeit = false; veDlgZu(true); }
      if (wie === 'fehler') { hinweis('Das hat nicht geklappt'); }
      var ok = {}; gemacht.forEach(function (g) { ok[g.id] = 1; }); items.forEach(function (i) { if (!ok[i.Id]) { delete S.weg[i.Id]; } });
      if (z) { z.classList.remove('ve-laeuft'); }
      ttGespielt = Date.now(); /* Fernseher-Startseite holt „Weiterschauen“ neu */
      if (!gemacht.length || lauf !== S.lauf) { return; }
      var raus = [], n = 0;
      S.roh = S.roh.filter(function (i, m) { if (!ok[i.Id]) { return true; } if (!raus.length) { n = m; } raus.push(i); return false; });
      if (serienName) { gemacht.forEach(function (g) { S.weg[g.id] = 1; }); }
      var ms = raus.length ? veMs(raus[0].UserData.LastPlayedDate) : veMs(gemacht[0].alt.LastPlayedDate) || Date.now();
      var g = { nr: ++veGeist, n: n, ms: ms, gemacht: gemacht, raus: raus, serie: !!serienName, kn: true, titel: serienName || (erste.Type === 'Episode' ? erste.SeriesName || erste.Name : erste.Name),
        text: gemacht.length > 1 ? gemacht.length + ' Folgen aus dem Verlauf gelöscht' : serienName || erste.Type === 'Episode' ? 'Folge aus dem Verlauf gelöscht' : 'Aus dem Verlauf gelöscht' };
      S.geister.push(g); S.fokus = 'x' + g.nr; veUhrAn(S, g); veZeichne(S);
      if (S.sichtbar && tv()) { veFokus(S); } else if (S.sichtbar && viele) { var k = S.knoten[S.fokus]; if (k) { k.querySelector('.ve-a').focus({ preventScroll: true }); } }
      veMehr(S);
    }
  }
  function veUhrAn(S, g) { clearTimeout(g.uhr); g.uhr = setTimeout(function () { var n = S.geister.indexOf(g); if (n < 0) { return; } S.geister.splice(n, 1); veZeichne(S); veMehr(S); }, veRueck); }
  function veZurueck(S, g) {
    var lauf = S.lauf, offen = g.gemacht.slice(), n = 0, alle = offen.length;
    if (S.arbeit) { hinweis('Bitte kurz warten'); return; } S.arbeit = true; clearTimeout(g.uhr);
    g.kn = false; g.text = 'Wird wiederhergestellt …'; veZeichne(S);
    veReihe(offen, function (x) { return veSetze(x.id, x.alt).then(function () { n++; delete S.weg[x.id]; }); }, function (m) { if (alle > 1 && lauf === S.lauf) { g.text = 'Wird wiederhergestellt … ' + m + ' von ' + alle; veZeichne(S); } }).then(function () {
      S.arbeit = false; ttGespielt = Date.now(); if (lauf !== S.lauf) { return; }
      var m = S.geister.indexOf(g); if (m >= 0) { S.geister.splice(m, 1); }
      var da = {}; S.roh.forEach(function (i) { da[i.Id] = 1; });
      S.roh = S.roh.concat(g.raus.filter(function (i) { return !da[i.Id]; })).map(function (i, k) { return [veMs(i.UserData.LastPlayedDate), k, i]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
      S.fokus = g.raus.length ? 'e' + g.raus[0].Id : ''; veZeichne(S);
      /* in einer Seriengruppe verschwunden: dann die Gruppe wählen */
      if (g.raus.length && !S.knoten[S.fokus]) { S.fokus = 'g' + veTagNr(veMs(g.raus[0].UserData.LastPlayedDate)) + '|' + g.raus[0].SeriesId; }
      if (S.sichtbar && tv()) { veFokus(S); }
      hinweis('Wieder in deinem Verlauf'); veFrisch(S);
    }, function () {
      S.arbeit = false; if (lauf !== S.lauf) { return; }
      g.gemacht = offen.slice(n); g.kn = true; g.text = 'Wiederherstellen hat nicht geklappt'; veUhrAn(S, g); veZeichne(S); hinweis('Das hat nicht geklappt');
    });
  }

  /* ── Takt: Ebene auf- und abbauen ── */
  function veTakt() {
    var A = api(), h = adr(), hier = !!A && veHier(h) && !H.classList.contains('transparentDocument'), uid = hier ? A.getCurrentUserId() : '', eigen = hier && (tv() || !mob());
    var e = document.getElementById('bf-ve'), w, S;
    H.classList.toggle('bf-ve', eigen);
    if (e && (!eigen || e.veUid !== uid)) { e.veT = Date.now(); veAlt = e; e.parentNode.removeChild(e); e = null; }
    if (eigen && !e && document.body) {
      if (veAlt && veAlt.veUid === uid && Date.now() - veAlt.veT < 6e5) { e = veAlt; document.body.appendChild(e); e.scrollTop = e.veY || 0; }
      else { if (veAlt && veAlt.firstChild) { veUhrAus(veAlt.firstChild.veS); } e = el('<div id="bf-ve" data-scroll-mode-x="custom" data-scroll-mode-y="custom"></div>'); e.veUid = uid; document.body.appendChild(e); veSeite(e); }
      veAlt = null;
    }
    w = hier ? document.querySelector('#bf-ve > .ve, #bf-ms > .ve') : null;
    if (!w) { if (veAkt) { veAkt.sichtbar = false; } veDlgZu(true); return; }
    S = veAkt = w.veS;
    if (S.uid !== uid) { S.uid = uid; veLeeren(S); veLade(S); }
    if (!S.sichtbar) { S.sichtbar = true; veFrisch(S); if (tv()) { veFokus(S); } }
    if (S.fenster && !fe) { veFrisch(S); } S.fenster = !!fe;
    if (tv() && !veDlg && !tsOffen() && !S.w.contains(document.activeElement)) { veFokus(S); }
    if (!S.fertig && !S.laedt) { veMehr(S); }
  }
  /* ── Tasten: Menü (alle Geräte) und Fernsteuerung der Seite ── */
  function veTaste(e) {
    var S, r, a = document.activeElement, l, n, z = null;
    if (e.ctrlKey || e.altKey || e.metaKey) { return; }
    function halt() { e.preventDefault(); e.stopImmediatePropagation(); }
    if (veDlg) {
      r = ttTasteL(e); if (e.key === 'Tab') { r = e.shiftKey ? 'h' : 'u'; }
      if (!r) { if (e.key === ' ') { e.stopImmediatePropagation(); } return; } halt();
      l = Array.prototype.slice.call(veDlg.w.querySelectorAll('button')); n = l.indexOf(a);
      if (r === 'z' || r === 'rueck') { if (!veDlg.fest) { veDlgZu(); } } else if (r === 'ok') { if (!e.repeat && l[n]) { l[n].click(); } }
      else if (l.length) { z = l[r === 'h' || r === 'l' ? Math.max(0, n - 1) : Math.min(l.length - 1, n + 1)]; z.focus({ preventScroll: true }); }
      return;
    }
    S = veAkt; if (!tv() || !S || !S.sichtbar || !veHier(location.hash) || tsOffen()) { return; }
    r = ttTasteL(e); if (!r) { return; } halt();
    if (r === 'z' || r === 'rueck') { history.back(); return; }
    if (!S.w.contains(a) || !a.classList.contains('bf-f')) { veFokus(S); return; }
    if (r === 'ok') { if (!e.repeat) { a.click(); } return; }
    l = veFelder(S);
    if (a.classList.contains('ve-c')) {
      if (r === 'l') { z = a.previousElementSibling; } else if (r === 'r') { z = a.nextElementSibling; } else if (r === 'u') { z = l[0]; } else if (!e.repeat) { tvAuf(); }
    } else {
      n = l.indexOf(a);
      if (r === 'u') { z = l[n + 1]; if (n > l.length - 9) { veLade(S); } } else if (r === 'h') { z = n > 0 ? l[n - 1] : S.w.querySelector('.ve-c.an'); }
    }
    if (z) { z.focus({ preventScroll: true }); }
  }
  window.addEventListener('keydown', veTaste, true);
  /* Zeile in den Einstellungen (einst.js) */
  function veEinst(k) {
    var T = { de: ['Mein Verlauf', 'Was du geschaut hast, ansehen und löschen'], en: ['Viewing history', 'See and delete what you have watched'], it: ['La mia cronologia', 'Vedi ed elimina ciò che hai guardato'] }, t = T[eiSprache()] || T.en;
    if (k) { k.appendChild(el('<a class="z emby-button" data-ei="verlauf" href="#/search?bf=verlauf">' + icon('history') + '<span class="t"><b>' + t[0] + '</b><i>' + t[1] + '</i></span>' + icon('chevron_right') + '</a>')); }
  }
