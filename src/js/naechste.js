  /* ── Naechste Folge am Ende: nur zwei Knoepfe, der weisse fuellt sich bis zum Start ── */
  var nfUhr = 0;
  function naechsteKnopf() {
    var c = document.querySelector('.upNextContainer.upNextDialog'), k = c && c.querySelector('.btnStartNow'), h = c && c.querySelector('.btnHide'); if (!k || !h || k.bfNf) { return; }
    k.bfNf = true; c.firstElementChild.addEventListener('transitionend', function (e) { e.stopPropagation(); }); /* sonst haelt Jellyfin Knopf-Uebergaenge fuer das eigene Ausblenden */
    var t = c.querySelector('.upNextDialog-title'), name = t ? t.textContent : '', v = vid(), von = v && v.duration ? Math.max(1, v.duration - v.currentTime) : 30;
    k.innerHTML = '<span class="fu"><i></i></span><span class="tx">' + icon('play_arrow') + 'Nächste Folge</span>'; if (name) { k.setAttribute('aria-label', 'Nächste Folge: ' + name); k.title = name; }
    h.innerHTML = '<span class="tx">Abspann ansehen</span>'; h.parentNode.insertBefore(h, k); /*: Abspann links, weiter rechts */
    var i = k.querySelector('.fu i'); clearInterval(nfUhr);
    function lauf() {
      if (!k.isConnected || c.classList.contains('hide')) { clearInterval(nfUhr); return; } var w = vid(); if (!w || !w.duration) { return; }
      i.style.transform = 'scaleX(' + Math.max(0, Math.min(1, 1 - (w.duration - w.currentTime - .3) / von)) + ')';
    }
    lauf(); nfUhr = setInterval(lauf, 250);
  }
  function naechsteFenster() { /* sofort umbauen, sobald Jellyfin das Fenster fuellt (sonst blitzt der alte Text auf) */
    Array.prototype.forEach.call(document.querySelectorAll('.upNextContainer'), function (c) {
      if (!c.bfNf) { c.bfNf = true; new MutationObserver(naechsteKnopf).observe(c, { childList: true, subtree: true }); }
    }); naechsteKnopf();
  }
