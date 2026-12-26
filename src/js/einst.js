  /* ═══ Einstellungen als eigene Seite: links Navigation (PC), rechts Karten. Die Formulare und das Speichern bleiben die von Jellyfin,
     gezeigt wird nur, was in EI_JA steht. Alles andere ist vom Server bzw. vom Design festgelegt und wird ausgeblendet. ═══ */
  var EI_TEXT = {
    de: { h: 'Einstellungen', zur: 'Zurück zu Blokiflix', mein: 'Mein Blokiflix', konto: 'Konto und Sicherheit', gucken: 'Schauen', profil: 'Profilbild und Passwort', profilu: 'Bild und Passwort ändern', tfa: 'Zwei-Faktor-Anmeldung', tfau: 'Zusätzlicher Code beim Anmelden',
      code: 'Gerät mit Code anmelden', codeu: 'Zum Beispiel einen Fernseher', sprache: 'Sprache', spracheu: 'Sprache der Oberfläche', play: 'Wiedergabe', playu: 'Ton, Bildqualität, nächste Folge und Vorspann', ut: 'Untertitel-Darstellung', utu: 'Größe, Schrift und Farbe',
      ton: 'Ton', tonl: 'Bevorzugte Sprache', bildq: 'Bildqualität', ql: 'Qualität auf diesem Gerät', folge: 'Folgen', auto: 'Nächste Folge automatisch abspielen', vor: 'Vorspann', rueck: 'Rückblick',
      nie: 'Nicht anbieten', knopf: 'Knopf „Überspringen“ zeigen', immer: 'Automatisch überspringen', probe: 'So sehen deine Untertitel aus', geraet: 'Gilt nur auf diesem Gerät.', codeh: 'Wähle auf dem anderen Gerät „Quick Connect“ und gib hier den Code ein, der dort steht.', codel: 'Code', codek: 'Anmelden', pw: 'Passwort ändern' },
    en: { h: 'Settings', zur: 'Back to Blokiflix', mein: 'My Blokiflix', konto: 'Account and security', gucken: 'Watching', profil: 'Profile picture and password', profilu: 'Change your picture and password', tfa: 'Two-factor sign-in', tfau: 'Extra code when signing in',
      code: 'Sign in a device with a code', codeu: 'For example a TV', sprache: 'Language', spracheu: 'Language of the interface', play: 'Playback', playu: 'Audio, picture quality, next episode and intros', ut: 'Subtitle appearance', utu: 'Size, font and colour',
      ton: 'Audio', tonl: 'Preferred language', bildq: 'Picture quality', ql: 'Quality on this device', folge: 'Episodes', auto: 'Play the next episode automatically', vor: 'Intro', rueck: 'Recap',
      nie: 'Do not offer', knopf: 'Show the “Skip” button', immer: 'Skip automatically', probe: 'This is how your subtitles look', geraet: 'Applies to this device only.', codeh: 'Choose “Quick Connect” on the other device and enter the code shown there.', codel: 'Code', codek: 'Sign in', pw: 'Change password' },
    it: { h: 'Impostazioni', zur: 'Torna a Blokiflix', mein: 'Il mio Blokiflix', konto: 'Account e sicurezza', gucken: 'Visione', profil: 'Immagine del profilo e password', profilu: 'Cambia immagine e password', tfa: 'Accesso a due fattori', tfau: 'Codice aggiuntivo per accedere',
      code: 'Accedi su un dispositivo con un codice', codeu: 'Per esempio una TV', sprache: 'Lingua', spracheu: 'Lingua dell\'interfaccia', play: 'Riproduzione', playu: 'Audio, qualità video, episodio successivo e sigla', ut: 'Aspetto dei sottotitoli', utu: 'Dimensione, carattere e colore',
      ton: 'Audio', tonl: 'Lingua preferita', bildq: 'Qualità video', ql: 'Qualità su questo dispositivo', folge: 'Episodi', auto: 'Riproduci automaticamente l\'episodio successivo', vor: 'Sigla', rueck: 'Riassunto',
      nie: 'Non proporre', knopf: 'Mostra il pulsante "Salta"', immer: 'Salta automaticamente', probe: 'Così appaiono i sottotitoli', geraet: 'Vale solo su questo dispositivo.', codeh: 'Scegli "Quick Connect" sull\'altro dispositivo e inserisci qui il codice che vedi.', codel: 'Codice', codek: 'Accedi', pw: 'Cambia password' }
  };
  /* [Schlüssel, Adresse, Symbol, Gruppe, nicht am Fernseher] */
  var EI_SEITEN = [['profil', 'userprofile', 'person', 'konto', 0], ['tfa', '', 'security', 'konto', 1], ['code', 'quickconnect', 'phonelink_lock', 'konto', 1], ['sprache', 'mypreferencesdisplay', 'language', 'gucken', 0], ['play', 'mypreferencesplayback', 'play_circle_outline', 'gucken', 0], ['ut', 'mypreferencessubtitles', 'subtitles', 'gucken', 0]];
  /* sichtbare Felder je Seite: [Element, Beschriftung, Überschrift davor] */
  var EI_JA = {
    play: [['#selectAudioLanguage', 'tonl', 'ton'], ['.fldVideoInNetworkQuality', 'ql', 'bildq'], ['.fldVideoInternetQuality', 'ql', 'bildq'], ['.fldEpisodeAutoPlay', 'auto', 'folge'], ['#segmentTypeAction__Intro', 'vor', ''], ['#segmentTypeAction__Recap', 'rueck', '']],
    ut: [['#selectTextSize', '', ''], ['#selectTextWeight', '', ''], ['#selectFont', '', ''], ['#inputTextColor', '', ''], ['#selectDropShadow', '', '']],
    sprache: [['input[name="language"]', '', '']]
  };
  var eiAlt = '', eiNetz = null, eiNetzLauf = false;
  function eiNetzHolen() { if (eiNetzLauf) { return; } eiNetzLauf = true; api().getEndpointInfo().then(function (r) { eiNetz = !!(r && r.IsInNetwork); }, function () { eiNetz = true; }); }
  /* gewählte Sprache des Kontos (Jellyfin merkt sie sich je Gerät); das lang-Attribut der Seite bleibt nach einem Wechsel manchmal stehen */
  function eiSprache() { var A = api(), s = ''; try { s = localStorage.getItem((A && A.getCurrentUserId()) + '-language') || ''; } catch (e) {} return (s || H.lang || navigator.language || 'de').slice(0, 2).toLowerCase(); }
  function eiT() { return EI_TEXT[eiSprache()] || EI_TEXT.en; }
  function eiAdr(x) { var A = api(); return '#/' + x[1] + '?userId=' + A.getCurrentUserId(); }
  function eiListe() { var s = !!document.querySelector('script[src*="TwoFactorAuth/"]'); return EI_SEITEN.filter(function (x) { return !(x[4] && tv()) && (s || x[0] !== 'tfa'); }); }
  function eiPunkt(x, T, klein) {
    return '<a class="z emby-button" data-ei="' + x[0] + '" href="' + (x[1] ? eiAdr(x) : '#') + '">' + icon(x[2]) + '<span class="t"><b>' + esc(T[x[0]]) + '</b>' + (klein ? '' : '<i>' + esc(T[x[0] + 'u']) + '</i>') + '</span>' + (klein ? '' : icon('chevron_right')) + '</a>';
  }
  /* Zwei-Faktor-Seite: gehört dem Security-Plugin, deshalb über dessen eigenen Eintrag bzw. die feste Adresse öffnen */
  function eiTfa(e) { e.preventDefault(); e.stopPropagation(); var k = document.getElementById('__twofactor_settings_tile'); if (k) { k.click(); } else { location.href = api().getUrl('TwoFactorAuth/Setup'); } }
  function eiNav(akt, T) {
    var n = el('<nav class="bf-eis"><a class="zur" href="#/home">' + icon('arrow_back') + esc(T.zur) + '</a>' + '<a class="z emby-button' + (akt === 'menue' ? ' an' : '') + '" href="#/mypreferencesmenu">' + icon('settings') + '<span class="t"><b>' + esc(T.h) + '</b></span></a>' + eiListe().map(function (x) { return eiPunkt(x, T, 1); }).join('') + '</nav>'), a = n.querySelector('[data-ei="' + akt + '"]');
    if (a) { a.classList.add('an'); } return n;
  }
  function eiUebersicht(T) {
    var u = exNutzer, w = el('<div class="bf-eiu"></div>');
    if (u && !tv()) { w.appendChild(el('<a class="bf-eip" href="' + eiAdr(EI_SEITEN[0]) + '"><span class="bf-pbild">' + mBild(u, 160) + '</span><b>' + esc(u.Name) + '</b></a>')); }
    ['konto', 'gucken'].forEach(function (g) {
      var l = eiListe().filter(function (x) { return x[3] === g; }); if (!l.length) { return; }
      w.appendChild(el('<section><h2>' + esc(T[g]) + '</h2><div class="k">' + l.map(function (x) { return eiPunkt(x, T, 0); }).join('') + '</div></section>'));
      if (g === 'gucken' && typeof veEinst === 'function') { veEinst(w.lastChild.querySelector('.k')); }
    });
    return w;
  }
  function eiFeld(e) { while (e && e.parentNode && !/(^|\s)(selectContainer|checkboxContainer|inputContainer|MuiFormControl-root)(\s|$)/.test(String(e.className))) { e = e.parentNode; } return e && e.classList ? e : null; }
  function eiSetze(e, t) { if (e && t && e.textContent !== t) { e.textContent = t; } }
  function eiFormular(s, art, T) {
    var da = 0, zuletzt = '';
    (EI_JA[art] || []).forEach(function (x) {
      var e = s.querySelector(x[0]), f = eiFeld(e), b, k; if (!f) { return; } da++;
      /* Jellyfin hat zwei Bildqualitäten (zu Hause / unterwegs) und zeigt in der Android-App beide -> nur die zeigen, die gerade gilt */
      if (/NetworkQuality|InternetQuality/.test(x[0]) && eiNetz !== /InNetwork/.test(x[0])) { f.classList.remove('bf-ja'); return; }
      if (!f.classList.contains('bf-ja')) { f.classList.add('bf-ja'); }
      if (x[1]) { b = f.querySelector('.selectLabel') || f.querySelector('.checkboxLabel') || f.querySelector('label span'); eiSetze(b, T[x[1]]); }
      if (x[2] && !f.classList.contains('hide') && x[2] !== zuletzt) { zuletzt = x[2]; k = f.previousElementSibling; if (!k || !k.classList.contains('bf-eih')) { f.parentNode.insertBefore(el('<h2 class="bf-eih">' + esc(T[x[2]]) + '</h2>'), f); } }
      if (/segmentTypeAction/.test(x[0]) && !e.bfText) { e.bfText = 1; [].forEach.call(e.options, function (o) { var t = { None: T.nie, AskToSkip: T.knopf, Skip: T.immer }[o.value]; if (t) { o.textContent = t; } }); }
    });
    if (art === 'ut') { eiProbe(s, T); }
    return da;
  }
  /* Vorschau der Untertitel: Jellyfin rechnet die Darstellung aus, wir übernehmen sie in ein festes Bild über dem Formular */
  function eiProbe(s, T) {
    var q = s.querySelector('.subtitleappearance-fullpreview-text'), f = s.querySelector('form'), p; if (!q || !f) { return; } p = s.querySelector('.bf-eiv');
    if (!p) { p = el('<div class="bf-eiv"><span></span></div>'); p.firstChild.textContent = T.probe; f.insertBefore(p, f.firstChild); f.addEventListener('input', function () { setTimeout(function () { eiProbe(s, T); }, 60); }); f.addEventListener('change', function () { setTimeout(function () { eiProbe(s, T); }, 60); }); }
    if (p.bfStil !== q.getAttribute('style')) { p.bfStil = q.getAttribute('style'); p.firstChild.setAttribute('style', p.bfStil || ''); }
  }
  function einstellungen() {
    var m = /^#\/(mypreferences(?:menu|display|playback|subtitles)|userprofile|quickconnect)\b(.*)$/.exec(adr()), A = api(), id = A && A.getCurrentUserId(), fremd = m && (/userId=([0-9a-f]+)/.exec(m[2]) || [])[1], T, art, s = null, k;
    if (!m || !id || (fremd && fremd !== id)) { H.classList.remove('bf-ein'); eiAlt = ''; return; }
    if (tv() && typeof extrasLaden === 'function') { extrasLaden(); }
    H.classList.add('bf-ein'); T = eiT(); art = m[1] === 'mypreferencesmenu' ? 'menue' : EI_SEITEN.filter(function (x) { return x[1] === m[1]; })[0][0];
    if (H.classList.contains('bf-m') && mKopf) { H.classList.add('bf-mkopf'); mKopf.querySelector('h1').textContent = T.h; }
    [].forEach.call(document.querySelectorAll('.userPreferencesPage'), function (x) { if (!x.classList.contains('hide') && x.offsetParent) { s = x; } }); if (!s) { return; }
    if (s.bfArt !== art + eiSprache()) { /* neue Seite: Navigation und Kopf einsetzen */
      [].forEach.call(s.querySelectorAll('.bf-eis, .bf-eik, .bf-eiu'), function (x) { x.parentNode.removeChild(x); }); s.bfArt = art + eiSprache(); s.bfWer = '';
      k = el('<div class="bf-eik"><a class="zur" href="' + (art === 'menue' ? '#/search?bf=mein' : '#/mypreferencesmenu') + '">' + icon('arrow_back') + esc(art === 'menue' ? T.mein : T.h) + '</a><h1>' + esc(art === 'menue' ? T.h : T[art]) + '</h1></div>');
      s.insertBefore(k, s.firstChild); s.insertBefore(eiNav(art, T), k); s.classList.add('bf-eig'); s.setAttribute('data-ei', art);
      [].forEach.call(s.querySelectorAll('.bf-eis [data-ei="tfa"]'), function (x) { x.addEventListener('click', eiTfa); });
      if (art === 'ut' || art === 'play') { k.appendChild(el('<p>' + esc(art === 'ut' ? T.geraet : '') + '</p>')); }
    }
    if (art === 'menue') {
      if (s.bfWer !== id + !!exNutzer) { s.bfWer = id + !!exNutzer; k = s.querySelector('.bf-eiu'); if (k) { s.removeChild(k); } k = eiUebersicht(T); s.insertBefore(k, s.querySelector('.bf-eik').nextSibling); [].forEach.call(k.querySelectorAll('[data-ei="tfa"]'), function (x) { x.addEventListener('click', eiTfa); }); if (tv()) { k = k.querySelector('a'); if (k) { k.focus(); } } }
      s.classList.add('bf-eif'); return;
    }
    if (art === 'play') { eiNetzHolen(); }
    if (EI_JA[art]) { if (eiFormular(s, art, T)) { s.classList.add('bf-eif'); } return; }
    if (art === 'code') { eiSetze(s.querySelector('.verticalSection > div:not(.inputContainer)'), T.codeh); eiSetze(s.querySelector('.inputLabel'), T.codel); eiSetze(s.querySelector('.button-submit span'), T.codek); }
    if (art === 'profil' && (k = s.querySelector('.updatePasswordForm')) && !k.querySelector('.bf-eih')) { k.insertBefore(el('<h2 class="bf-eih">' + esc(T.pw) + '</h2>'), k.firstChild); }
    s.classList.add('bf-eif');
  }
  /* Sprache gewechselt: nach dem Speichern neu laden, sonst bleibt die halbe Oberfläche in der alten Sprache */
  document.addEventListener('submit', function (e) {
    var s = e.target.closest && e.target.closest('.bf-eig[data-ei="sprache"]'), f = s && s.querySelector('input[name="language"]'), alt = eiSprache(), n = 0; if (!f) { return; }
    var neu = f.value, key = api().getCurrentUserId() + '-language'; if (!neu || neu.slice(0, 2) === alt.slice(0, 2)) { return; }
    (function warte() { if (localStorage.getItem(key) === neu) { setTimeout(function () { location.reload(); }, 500); } else if (n++ < 40) { setTimeout(warte, 100); } })();
  }, true);
