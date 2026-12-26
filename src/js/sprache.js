  /* ═══ Italienische Oberfläche ═══
     Greift nur, wenn die Sprache des Kontos (Jellyfin: <Benutzer-ID>-language im Browser, sonst die Browsersprache) Italienisch ist.
     Ein Beobachter ersetzt unsere deutschen Texte beim Einfügen (Wörterbuch src/sprachen/it.json, beim Bauen eingesetzt), vor dem Zeichnen. ═══ */
  var SP = @@ITALIENISCH@@;
  var spAn = false, spMerk = Object.create(null), spMerkN = 0, spZahl = 0, SP_ATTR = ['title', 'aria-label', 'placeholder', 'alt'];
  SP.m = SP.m.map(function (x) { return [new RegExp(x[0]), x[1]]; });
  function spKonto() { try { var s = (JSON.parse(localStorage.getItem('jellyfin_credentials')) || {}).Servers || [], i; for (i = 0; i < s.length; i++) { if (s[i].UserId && s[i].AccessToken) { return s[i]; } } } catch (e) {} return null; }
  function spSprache() { var k = spKonto(), s = ''; try { s = k ? localStorage.getItem(k.UserId + '-language') || '' : ''; } catch (e) {} return (s || navigator.language || 'de').slice(0, 2).toLowerCase(); }
  function spOrt() { return spAn ? 'it' : 'de'; }
  /* ── Texte ── */
  function spUe(k, tief) {
    var v, i, m, t; if (k.indexOf('\u00a0') >= 0) { k = k.replace(/\u00a0/g, ' '); } v = spMerk[k]; if (v !== undefined) { return v; } tief = tief || 0; v = k;
    if (Object.prototype.hasOwnProperty.call(SP.w, k)) { v = SP.w[k]; } else {
      for (i = 0; i < SP.m.length; i++) {
        m = SP.m[i][0].exec(k); if (!m) { continue; }
        v = SP.m[i][1].replace(/\$(\d)|\{(\d)\}/g, function (x, a, b) { return a ? m[a] || '' : tief < 12 ? spUe((m[b] || '').trim(), tief + 1) : m[b] || ''; }); break;
      }
      if (i === SP.m.length) { [' · ', ' • '].some(function (s) { if (k.indexOf(s) < 0) { return false; } v = k.split(s).map(function (x) { return spUe(x, tief + 1); }).join(s); return true; }); }
      if (v === k && k.indexOf(', ') > 0) { t = k.split(', '); if (t.every(function (x) { return Object.prototype.hasOwnProperty.call(SP.w, x); })) { v = t.map(function (x) { return SP.w[x]; }).join(', '); } } /* Genre-Listen */
    }
    if (++spMerkN > 5000) { spMerk = Object.create(null); spMerkN = 0; } spMerk[k] = v; if (v !== k && spMerk[v] === undefined) { spMerk[v] = v; } return v;
  }
  function spKnoten(n) {
    var t = n.nodeValue, k, u, p; if (!t || t.length < 2 || t.length > 500) { return; } k = t.trim(); if (k.length < 2) { return; }
    p = n.parentNode && n.parentNode.nodeName; if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA' || (p === 'SPAN' && n.parentNode.parentNode && n.parentNode.parentNode.className === 'tx' && !/(^| )lv-k( |$)/.test((n.parentNode.parentNode.parentNode || {}).className || ''))) { return; } /* .tx = getippter Suchtext am Fernseher, fremde Titel und Sätze; Live-TV-Kacheln (.lv-k) werden übersetzt */
    u = spUe(k); if (u !== k) { spZahl++; n.nodeValue = t.replace(k, function () { return u; }); }
  }
  function spAttr(e, a) { var t = e.getAttribute && e.getAttribute(a), u; if (!t) { return; } u = spUe(t.trim()); if (u !== t.trim()) { spZahl++; e.setAttribute(a, u); } }
  function spBaum(w) {
    if (w.nodeName === 'SCRIPT' || w.nodeName === 'STYLE') { return; }
    var l = document.createTreeWalker(w, 5, null, false), n = w; do { if (n.nodeType === 3) { spKnoten(n); } else if (n.nodeType === 1 && n.attributes.length) { for (var i = 0; i < 4; i++) { if (n.hasAttribute(SP_ATTR[i])) { spAttr(n, SP_ATTR[i]); } } } } while ((n = l.nextNode()));
  }
  function spNeu(l) {
    for (var i = 0, j, x; i < l.length; i++) {
      x = l[i]; if (x.type === 'characterData') { spKnoten(x.target); } else if (x.type === 'attributes') { spAttr(x.target, x.attributeName); }
      else { for (j = 0; j < x.addedNodes.length; j++) { if (x.addedNodes[j].nodeType === 3) { spKnoten(x.addedNodes[j]); } else if (x.addedNodes[j].nodeType === 1) { spBaum(x.addedNodes[j]); } } }
    }
  }
  /* ── Ein und aus ── */
  function spStart() {
    spAn = true; H.setAttribute('data-bfl', 'it');
    new MutationObserver(spNeu).observe(H, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: SP_ATTR }); if (document.body) { spBaum(document.body); }
  }
  function spTakt() {
    var it; if (spTakt.neu) { return; }
    it = spSprache() === 'it'; if (it && !spAn) { spStart(); } else if (!it && spAn) { spTakt.neu = true; location.reload(); return; }
  }
  function spGen(n) { return spAn ? spUe(n) : n; }
  spTakt();
