  /* ═══ Live TV am Fernseher (#/livetv ohne Reiter): eigene Seite im System von tv-seiten.js ═══
     Oben der gewählte Sender (Bild, Titel, Zeit, Kurztext), darunter Reihen und zum Schluss das Programm als Liste (Sender, jetzt, danach).
     Daten aus livetv.js (tlHole/lvHole), Starten über sender.js (tlOeffne). Reihen werden erst gefüllt, wenn sie in die Nähe kommen. */
  var tlvTexte = {}, tlvRecht = null, tlvRechtFuer = '';
  function tlvFilm(p) { return p.min >= 70 && p.min < 260 && (p.IsMovie || (p.bib && p.bib.Type === 'Movie')) && !/doku|show|magazin|konzert/i.test(p.info); }
  function tlvSeite(key) {
    var A = api(), uid = A.getCurrentUserId(), w = el('<div id="bf-tvh" class="bf-tve livetv" tabindex="-1"' + ttEig + '><div class="hb klein"></div><div class="tlv-gl"></div><div class="hv"></div><div class="in"><h1>Live TV</h1><p></p></div>' +
      '<div class="tlv-ch"><button type="button" class="kz bf-f" tabindex="-1" data-tlv="programm">' + icon('view_list') + '<span>Programm</span></button></div><div class="hr"><div class="hz"></div></div></div>');
    var S = { key: key, art: 'livetv', w: w, ch: w.querySelector('.tlv-ch'), info: w.querySelector('.in'), z: w.querySelector('.hz'), gl: w.querySelector('.tlv-gl'), zeile: 0, reihen: [], fokus: null, stand: Date.now(), kn: null, uhr: 0, tuhr: 0, wann: 0 };
    if (tlvRechtFuer !== uid) { tlvRechtFuer = uid; tlvRecht = false; A.getCurrentUser().then(function (u) { var p = (u && u.Policy) || {}; if (tlvRechtFuer === uid) { tlvRecht = !!(p.IsAdministrator || p.EnableLiveTvManagement); } }, function () {}); }
    /* Aufnahmen (Jellyfins Seite) nur anbieten, wenn es welche gibt oder das Konto aufnehmen darf */
    A.getJSON(A.getUrl('LiveTv/Recordings', { UserId: uid, Limit: 1, EnableImages: false, EnableTotalRecordCount: false })).then(function (r) { return !!(r && r.Items && r.Items.length); }, function () { return false; }).then(function (da) {
      if (da || tlvRecht) { S.ch.appendChild(el('<button type="button" class="kz bf-f" tabindex="-1" data-tlv="aufnahmen">' + icon('fiber_manual_record') + '<span>Aufnahmen</span></button>')); }
    });
    S.z.innerHTML = '<div class="hs"><h2>Jetzt live</h2><div class="hl">' + '12345'.split('').map(function () { return '<span class="tk breit leer"><span class="b"></span></span>'; }).join('') + '</div></div>';

    /* ── Reihen ── */
    function bau(d) {
      var n = Date.now(), alt = S.reihen[S.zeile], merk = alt && alt.l[alt.n], r = [], de = d.kan, zu = tlZuletzt().map(tlSender).filter(Boolean), kom, i, j;
      function live(l) { return l.map(function (k) { return { k: k, p: lvJetzt(k) || null }; }).sort(function (a, b) { return (a.p && !a.p.leer ? 0 : 1) - (b.p && !b.p.leer ? 0 : 1) || a.k.nr - b.k.nr; }); }
      function dazu(t, l, o) { if (l.length) { o = o || {}; o.t = t; o.l = l; o.n = 0; r.push(o); } }
      function sendungen(t, f, je) { dazu(t, lvEinmal(kom.filter(f), 18, je).map(function (p) { return { k: p.k, p: p }; })); }
      kom = d.alle.filter(function (p) { return !p.leer && p.e > n + 3e5 && p.s < n + 252e5; });
      dazu('Jetzt live', live(de));
      dazu('Zuletzt gesehen', zu.map(function (k) { return { k: k, p: lvJetzt(k) || null }; }));
        sendungen('Filme', tlvFilm, 3); ['Nachrichten', 'Sport', 'Kinder', 'Serien', 'Dokumentationen'].forEach(function (t) { LV_REIHEN.forEach(function (x) { if (x[0] === t) { sendungen(t, x[1], t === 'Sport' ? 8 : 3); } }); });
      d.kan.forEach(function (k, m) { var p = lvJetzt(k) || null, f = k.prg.filter(function (q) { return q !== p && q.s >= (p ? p.e - 6e4 : n); }).slice(0, 2); dazu(m ? '' : 'Programm', [{ k: k, p: p }].concat(f.map(function (q) { return { k: k, p: q }; })), { prg: true }); });
      S.z.innerHTML = ''; S.reihen = r; S.wann = 0;
      r.forEach(function (x) {
        if (x.prg && x.t) { x.kopf = el('<h2>' + esc(x.t) + '</h2>'); S.z.appendChild(x.kopf); }
        x.d = el(x.prg ? '<div class="tlv-p"></div>' : '<div class="hs"><h2>' + esc(x.t) + '</h2><div class="hl"></div></div>'); x.d.bfR = x; x.hl = x.prg ? null : x.d.lastChild; S.z.appendChild(x.d);
        if (!x.va && (!x.prg || x.l[0].p)) { i = x.l[0].p; if (i && (!S.wann || i.e < S.wann)) { S.wann = i.e; } }
      });
      if (alt) { S.zeile = 0; for (i = 0; i < r.length; i++) { if (alt.prg ? r[i].prg && r[i].l[0].k.Id === alt.l[0].k.Id : r[i].t === alt.t) { S.zeile = i; if (merk) { for (j = 0; j < r[i].l.length; j++) { if (r[i].l[j].k.Id === merk.k.Id && (alt.prg ? j === alt.n : !alt.va || r[i].l[j].p.Id === merk.p.Id)) { r[i].n = j; break; } } } break; } } }
      fuelle(); stellen(true);
    }
    function kachel(o) {
      var k = o.k, p = o.p, n = Date.now(), an = !p || (p.s <= n && !p.va), b = lvBild(p, 480), g = lvLogo(k, 240);
      var e = el('<button type="button" class="tk breit bf-f' + (b ? ' mitbild' : '') + '" tabindex="-1" aria-label="' + esc((p ? p.Name + ', ' : '') + k.Name) + '"><span class="b">' + (b ? '<img class="bi" alt="" data-src="' + esc(b) + '">' : '') + (g ? '<img class="lg2" alt="" data-src="' + esc(g) + '">' : '<b class="lg2">' + esc(k.Name) + '</b>') + (an ? (p ? '<span class="fo"><i></i></span>' : '') : '<span class="um">' + esc(lvTag(p.s) + lvZeit(p.s)) + '</span>') + '</span><span class="tn">' + esc(p ? p.Name : k.Name) + '</span><span class="ts"><i>' + esc(tlNummer(k)) + '</i>' + esc(k.Name) + '</span></button>');
      e.bfO = o; return e;
    }
    function zelle(o, m) {
      var p = o.p, an = !p || p.s <= Date.now(), e = el('<button type="button" class="tz2 bf-f" tabindex="-1"><b>' + esc(p ? p.Name : 'Kein Programm bekannt') + '</b><i>' + (p ? esc(lvZeit(p.s) + ' – ' + lvZeit(p.e)) : '') + '</i>' + (an && p ? '<span class="fo"><i></i></span>' : '') + '</button>'); e.bfO = o; e.bfN = m; return e;
    }
    function fuelleEine(x) {
      if (x.voll) { return; } x.voll = true; var k = x.l[0].k, g;
      if (x.prg) { g = lvLogo(k, 120); x.d.innerHTML = '<span class="ks"><em>' + esc(tlNummer(k)) + '</em><span class="kl">' + (g ? '<img alt="" src="' + esc(g) + '">' : '') + '</span><b>' + esc(k.Name) + '</b></span><div class="zz"></div>'; x.hl = x.d.lastChild; x.l.forEach(function (o, m) { x.hl.appendChild(zelle(o, m)); }); lvFarbe(k, function (f) { x.d.classList.toggle('lweiss', !!f.weiss); }); }
      else { x.l.forEach(function (o) { x.hl.appendChild(kachel(o)); }); x.bis = 0; }
      fort(x);
    }
    function fuelle() { var n = Math.max(0, S.zeile), m, prg; for (m = Math.max(0, n - 3); m < S.reihen.length; m++) { prg = S.reihen[m].prg; if (m > n + (prg ? 9 : 2)) { break; } fuelleEine(S.reihen[m]); } }
    function bilder(x, bis) { /* Bilder einer Reihe bis zur Kachel bis */
      if (x.prg || !x.voll) { return; } var c = x.hl.children, n, l, m; for (n = x.bis || 0; n < c.length && n < bis; n++) { l = c[n].querySelectorAll('img[data-src]'); for (m = 0; m < l.length; m++) { l[m].src = l[m].getAttribute('data-src'); l[m].removeAttribute('data-src'); } farbe(c[n]); } x.bis = Math.max(x.bis || 0, Math.min(n, c.length));
    }
    function farbe(e) { lvFarbe(e.bfO.k, function (f) { e.firstChild.style.backgroundColor = 'hsl(' + f.h + ', ' + f.s + '%, 18%)'; e.classList.toggle('lweiss', !!f.weiss); }); var b = e.querySelector('.bi'); if (b) { b.onerror = function () { e.classList.remove('mitbild'); if (b.parentNode) { b.parentNode.removeChild(b); } }; } }
    function fort(x) { var c = x.hl ? x.hl.children : [], n, f, p; for (n = 0; n < c.length; n++) { f = c[n].querySelector('.fo i'); p = c[n].bfO.p; if (f && p) { f.style.width = anteil(p) + '%'; } } }
    function anteil(p) { return Math.max(1, Math.min(100, (Date.now() - p.s) / (p.e - p.s) * 100)).toFixed(1); }

    /* ── Stellung ── */
    function schieb(e, ax, px, hart) { if (hart) { e.style.transition = 'none'; } e.style.transform = 'translate' + ax + '(' + -Math.round(px) + 'px)'; if (hart) { e.offsetWidth; e.style.transition = ''; } }
    function maxX(x) { var k = x.hl.lastElementChild; return k ? Math.max(0, k.offsetLeft + k.offsetWidth - Math.round(window.innerWidth * .93)) : 0; }
    function stellen(hart) {
      var x = S.reihen[S.zeile], k, y, ende; if (!x) { schieb(S.z, 'Y', 0, hart); if (S.reihen[0]) { bilder(S.reihen[0], 8); } return; }
      ende = S.z.offsetHeight - window.innerHeight * .46; y = (x.kopf || x.d).offsetTop; schieb(S.z, 'Y', Math.max(0, Math.min(y, ende)), hart);
      if (!x.prg && x.hl.children[x.n]) { k = x.hl.children[x.n]; x.x = Math.min(k.offsetLeft, maxX(x)); schieb(x.hl, 'X', x.x, hart); bilder(x, x.n + 7); } [1, 2].forEach(function (m) { if (S.reihen[S.zeile + m]) { bilder(S.reihen[S.zeile + m], 6); } });
    }
    function wo() { var x = S.reihen[S.zeile]; return x && x.hl && x.hl.children[x.n]; }
    function zielen() { var e = S.zeile < 0 ? (S.kn || S.ch.firstChild) : wo(); if (e) { if (e.bfO) { zeigInfo(e.bfO); } ttFokus(e); } }
    function abgleich() { var a = document.activeElement, d = a && a.closest && a.closest('.hs, .tlv-p'); if (!d || !d.bfR) { if (S.ch.contains(a)) { S.zeile = -1; S.kn = a; } return; } S.zeile = S.reihen.indexOf(d.bfR); d.bfR.n = Math.max(0, ttIndex(d.bfR.hl.children, a)); }

    /* ── oberer Teil ── */
    function zeigInfo(o) {
      var k = o.k, p = o.p, n = Date.now(), an = !p || (p.s <= n && !p.va), id = k.Id + (p ? p.Id : ''), b, g, t; if (S.item === id) { return; } S.item = id; S.o = o;
      g = lvLogo(k, 240); t = p ? p.Name : k.Name;
      S.info.innerHTML = '<div class="tlv-s"><b>' + esc(tlNummer(k)) + '</b>' + (g ? '<img alt="" src="' + esc(g) + '">' : '') + '<span>' + esc(k.Name) + '</span></div><h1' + (t.length > 21 ? ' class="lang"' : '') + '>' + esc(t) + '</h1>' + (p ? '<div class="bf-meta">' + (an ? '<span class="live">LIVE</span>' : '') + '<span>' + esc((an ? '' : lvTag(p.s)) + lvZeit(p.s) + ' – ' + lvZeit(p.e)) + '</span><span class="re">' + esc(an ? lvRest(p.e) : dauer((p.e - p.s) * 1e4)) + '</span></div>' + (an ? '<div class="stand"><i><u style="width:' + anteil(p) + '%"></u></i></div>' : '') + (p.unter ? '<h3>' + esc(p.unter) + '</h3>' : '') + '<p></p>' : '<p>Zu diesem Sender gibt es keine Programmangaben.</p>');
      lvFarbe(k, function (f) { if (S.item !== id) { return; } var s = S.info.querySelector('.tlv-s'); if (s) { s.classList.toggle('lweiss', !!f.weiss); } });
      clearTimeout(S.tuhr); S.tuhr = setTimeout(function () {
        if (S.item !== id) { return; } b = p && p.bib ? quer(p.bib, 1280) : lvBild(p, 640); ttBild(w.querySelector('.klein'), b); S.gl.classList.toggle('da', !b);
        if (!b) { S.gl.innerHTML = lvLogo(k, 600) ? '<img alt="" src="' + esc(lvLogo(k, 600)) + '">' : '<b>' + esc(k.Name) + '</b>'; lvFarbe(k, function (f) { if (S.item === id) { S.gl.classList.toggle('lweiss', !!f.weiss); S.gl.style.background = 'radial-gradient(circle at 62% 53%, hsl(' + f.h + ', ' + f.s + '%, 22%) 0%, #141414 62%)'; } }); }
        if (p) { if (tlvTexte[p.Id] != null) { text(tlvTexte[p.Id]); } else { lvText(p, function (x) { tlvTexte[p.Id] = x; if (S.item === id) { text(x); } }); } }
      }, 260);
      function text(x) { var e = S.info.querySelector('p'); if (e) { e.textContent = x; } }
    }

    /* ── Bedienung ── */
    S.erst = function () { return S.zeile < 0 ? S.kn || S.ch.firstChild : wo(); };
    S.geh = function (r, rep) {
      abgleich(); var x = S.reihen[S.zeile], l, n;
      if (S.zeile < 0) { l = S.ch.children; n = ttIndex(l, document.activeElement); if (r === 'l') { if (n > 0) { S.kn = l[n - 1]; } else { return; } } else if (r === 'r') { S.kn = l[Math.min(l.length - 1, n + 1)]; } else if (r === 'u') { if (S.reihen.length) { S.zeile = 0; } } else { if (!rep) { tvAuf(); } return; } }
      else if (!x) { if (r === 'h') { S.zeile = -1; } }
      else if (r === 'l') { if (x.n > 0) { x.n--; } else { return; } } else if (r === 'r') { x.n = Math.min(x.hl.children.length - 1, x.n + 1); }
      else if (r === 'u') { if (S.zeile >= S.reihen.length - 1) { return; } S.zeile++; fuelle(); if (S.reihen[S.zeile].prg && x.prg) { S.reihen[S.zeile].n = Math.min(x.n, S.reihen[S.zeile].l.length - 1); } }
      else { if (S.zeile === 0) { if (rep) { return; } S.zeile = -1; } else { S.zeile--; fuelle(); if (S.reihen[S.zeile].prg && x.prg) { S.reihen[S.zeile].n = Math.min(x.n, S.reihen[S.zeile].l.length - 1); } } }
      stellen(); zielen();
    };
    S.oben = function () { S.zeile = 0; if (S.reihen[0]) { S.reihen[0].n = 0; } fuelle(); stellen(); zielen(); };
    S.zurueck = function () { if (S.zeile <= 0 && !(S.reihen[0] && S.zeile === 0 && S.reihen[0].n > 0)) { return false; } S.oben(); return true; };
    S.rad = function (r) { if (r === 'h' && S.zeile <= 0) { return; } S.geh(r); };
    S.beiMaus = function (f) { abgleich(); if (f.bfO) { zeigInfo(f.bfO); } };
    S.rand = function (e) { var d = e.target.closest('.hs'), x = d && d.bfR, b = window.innerWidth, dx, y; if (!x || !x.voll || Date.now() - (S.randT || 0) < 420) { return; } x.x = x.x || 0; dx = e.clientX > b * .95 ? 1 : e.clientX < b * .06 && x.x > 0 ? -1 : 0; if (!dx) { return; } S.randT = Date.now(); y = Math.max(0, Math.min(x.x + dx * b * .5, maxX(x))); x.x = y; schieb(x.hl, 'X', y); bilder(x, Math.ceil((y + b * 1.6) / x.hl.children[0].offsetWidth)); };
    S.programm = function () { for (var n = 0; n < S.reihen.length; n++) { if (S.reihen[n].prg) { S.zeile = n; fuelle(); stellen(true); zielen(); return; } } };
    w.addEventListener('click', function (e) {
      var b = e.target.closest('.bf-f'), a = b && b.getAttribute('data-tlv'), o = b && b.bfO; if (!b) { return; } e.preventDefault(); e.stopPropagation(); S.fokus = b; abgleich();
      if (a === 'programm') { S.programm(); } else if (a === 'aufnahmen') { location.hash = '#/livetv?collectionType=livetv&tab=3'; }
        else if (o && (!o.p || o.p.s <= Date.now())) { tlOeffne(o.k); }
      else if (o && tlvRecht) { ttNativ[o.p.Id] = 1; location.hash = lvDetail(o.p); } /* Jellyfins Sendungsseite, dort Aufnehmen (wie am PC) */
      else if (o) { hinweis('Beginnt um ' + lvZeit(o.p.s) + ' auf ' + o.k.Name); }
    });

    /* ── Daten und Uhr ── */
    function neu(alt) {
      if (S.laedt) { return; } S.laedt = true;
      tlHole(alt || 18e5).then(function (d) {
        S.laedt = false; if (!d || !d.kan.length) { if (!S.reihen.length) { S.z.innerHTML = ''; S.info.innerHTML = '<h1>Live TV</h1><p>Live TV antwortet gerade nicht. Versuch es gleich noch einmal.</p>'; } return; }
        var war = ttS === S && !tsOffen() && (document.activeElement === S.w || document.activeElement === document.body || S.z.contains(document.activeElement)); S.item = ''; bau(d); if (war) { zielen(); } else if (wo()) { zeigInfo(wo().bfO); }
      }, function () { S.laedt = false; });
    }
    function uhr() {
      if (ttS !== S || !S.w.parentNode) { clearInterval(S.uhr); S.uhr = 0; return; } if (document.hidden) { return; } var n = Date.now(), o = S.o, e;
      if (!S.reihen.length || (S.wann && n > S.wann)) { neu(); return; } /* eine Sendung ist zu Ende */
      S.reihen.forEach(function (x) { if (x.voll) { fort(x); } }); if (o && o.p && o.p.s <= n && !o.p.va) { e = S.info.querySelector('.stand u'); if (e) { e.style.width = anteil(o.p) + '%'; } e = S.info.querySelector('.re'); if (e) { tlText(e, lvRest(o.p.e)); } }
    }
    S.frisch = function () { neu(); };
    S.zeigen = function () { if (!S.uhr) { S.uhr = setInterval(uhr, 20000); } if (S.reihen.length) { fuelle(); stellen(true); if (S.wann && Date.now() > S.wann) { neu(); } } else { neu(); } };
    ttMaus(S); return S;
  }
