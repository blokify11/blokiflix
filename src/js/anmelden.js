  /* ═══ Anmeldeseite: nur Gestaltung, die Anmeldung selbst bleibt die von Jellyfin ═══ */
  var AM_TEXT = {
    de: ['Melde dich an', 'Mit deinem Blokiflix-Konto', 'Anmelden', 'Hilfe', 'Passwort anzeigen', 'Passwort verbergen'],
    en: ['Enter your info to sign in', 'With your Blokiflix account', 'Sign in', 'Get help', 'Show password', 'Hide password'],
    it: ['Accedi', 'Con il tuo account Blokiflix', 'Accedi', 'Aiuto', 'Mostra password', 'Nascondi password']
  };
  var amKopf = -1;
  function amHilfe(p, an) { var b = p.querySelector('.bf-hilfe'); p.classList.toggle('bf-hilfe-auf', an); if (b) { b.setAttribute('aria-expanded', an ? 'true' : 'false'); } }
  function amFelder(p) {
    Array.prototype.forEach.call(p.querySelectorAll('form .inputContainer'), function (c) {
      var i = c.querySelector('input'), auto = false; if (!i) { return; }
      try { auto = i.matches(':-webkit-autofill'); } catch (e) {} c.classList.toggle('bf-leer', !i.value && !auto && document.activeElement !== i);
    });
  }
  function anmelden() {
    var p = null, m = /^#\/(login|forgotpasswordpin|forgotpassword)(\?|$)/.exec(location.hash), art = m && m[1];
    if (art !== 'forgotpassword') { amMailWeg(); }
    if (m) { Array.prototype.forEach.call(document.querySelectorAll(art === 'login' ? '#loginPage' : art === 'forgotpassword' ? '#forgotPasswordPage' : '.forgotPasswordPinPage'), function (x) { if (!x.classList.contains('hide')) { p = x; } }); }
    var f = p && p.querySelector(art === 'login' ? '.manualLoginForm' : 'form'); H.classList.toggle('bf-login', !!f); if (!f) { return; }
    if (art === 'login') { if (!f.querySelector('.bf-hilfe')) { amBau(p, f); } p.classList.add('bf-vg'); } else if (art === 'forgotpassword' && amPerMail(p)) { amMailBau(p); } else if (!f.querySelector('.bf-wege')) { amVergessen(p, f, art === 'forgotpassword'); }
    /* Leerraum, den Jellyfin ueber der Seite fuer seine Kopfzeile laesst, und Zurueck-Knopf (nur mit Benutzerauswahl) */
    var o = p.offsetParent, z = art === 'login' && f.querySelector('.btnCancel'), k = o ? Math.round(o.getBoundingClientRect().top + (window.pageYOffset || 0)) : 68; if (k !== amKopf) { amKopf = k; H.style.setProperty('--bf-kopf', k + 'px'); }
    H.classList.toggle('bf-lzur', !!z && !z.classList.contains('hide')); amFelder(p);
  }
  function amSprache(x) { return x[(document.documentElement.lang || navigator.language || 'de').slice(0, 2).toLowerCase()] || x.en; }
  function amBau(p, f) {
    var t = amSprache(AM_TEXT), h = f.querySelector('h1'), s = f.querySelector('button[type="submit"]'), pw = f.querySelector('input[type="password"]'), hi;
    if (!s) { return; } if (h) { h.textContent = t[0]; h.parentNode.parentNode.insertBefore(el('<p class="bf-unter">' + t[1] + '</p>'), h.parentNode.nextSibling); }
    if (s.querySelector('span')) { s.querySelector('span').textContent = t[2]; }
    hi = el('<button type="button" class="bf-hilfe" aria-expanded="false"><span>' + t[3] + '</span>' + icon('expand_more') + '</button>'); f.insertBefore(hi, s.nextSibling);
    hi.onclick = function () { amHilfe(p, !p.classList.contains('bf-hilfe-auf')); };
    if (pw) {
      var a = el('<button type="button" class="bf-auge" tabindex="-1" aria-label="' + t[4] + '">' + icon('visibility') + '</button>'); pw.parentNode.appendChild(a);
      a.onmousedown = function (e) { e.preventDefault(); };
      a.onclick = function () { var z = pw.type === 'password'; pw.type = z ? 'text' : 'password'; a.setAttribute('aria-label', z ? t[5] : t[4]); a.firstChild.className = 'material-icons ' + (z ? 'visibility_off' : 'visibility'); };
      /* vor dem Absenden wieder verdecken, damit der Passwort-Manager es als Passwort erkennt */
      f.addEventListener('submit', function () { if (pw.type !== 'password') { a.onclick(); } }, true);
    }
    ['input', 'change', 'focusin', 'focusout', 'animationstart'].forEach(function (e) { f.addEventListener(e, function () { setTimeout(function () { amFelder(p); }, 0); }); });
    /* klappt die Anmeldung nicht, stehen Zwei-Faktor, Quick Connect usw. gleich offen da */
    f.addEventListener('submit', function () { setTimeout(function () { if (H.classList.contains('bf-login') && p.isConnected && !p.classList.contains('hide')) { amHilfe(p, true); } }, 2500); });
  }

  /* ═══ Passwort vergessen: Jellyfin legt nur im Heimnetz einen Code (30 Min. gueltig) als Datei auf dem Server ab und meldet
     auch bei unbekanntem Namen Erfolg; der eingegebene Code wird danach selbst das neue Passwort (Jellyfin 12.1, DefaultPasswordResetProvider) ═══ */
  var AM_PW = {
    de: { h: 'Passwort vergessen', t: ['Gib deinen Benutzernamen ein. Dann wird auf dem Server ein Code für dich hinterlegt. Sag danach dem Admin Bescheid, er gibt dir den Code.'], k: 'Das geht nur zu Hause im Heimnetz. Unterwegs fragst du am besten direkt den Admin.', b: 'Code anfordern', w: 'Ich habe schon einen Code', z: 'Zurück zur Anmeldung',
      h2: 'Code eingeben', t2: 'Gib den Code genau so ein, wie du ihn vom Admin bekommen hast. Danach ist dieser Code dein neues Passwort.', k2: 'Du kannst es nach dem Anmelden in deinem Profil ändern.', b2: 'Passwort zurücksetzen', w2: 'Neuen Code anfordern', l2: 'Code',
      dh: 'Sag jetzt dem Admin Bescheid', dt: 'Wenn es den Benutzernamen „%“ gibt und du im Heimnetz bist, liegt jetzt ein Code auf dem Server. Er gilt 30 Minuten.', dt2: 'Der Admin gibt dir den Code. Auf der nächsten Seite trägst du ihn ein.', da: 'Für den Admin: ', db: 'Weiter zur Code-Eingabe',
      fh: 'Dein Passwort ist zurückgesetzt', ft: 'Dein Code ist jetzt das Passwort für %. Melde dich damit an und ändere es danach in deinem Profil.', fb: 'Zur Anmeldung',
      e1: 'Das hat gerade nicht geklappt. Versuche es gleich noch einmal oder frag direkt den Admin.', e2: 'Der Code stimmt nicht oder ist abgelaufen. Prüfe ihn oder fordere einen neuen an.' },
    en: { h: 'Forgot password', t: ['Enter your username. A code will then be stored for you on the server. Tell the admin afterwards, they will give you the code.'], k: 'This only works at home on the local network. When you are away, ask the admin directly.', b: 'Request code', w: 'I already have a code', z: 'Back to sign in',
      h2: 'Enter your code', t2: 'Enter the code exactly as the admin gave it to you. It then becomes your new password.', k2: 'You can change it in your profile after signing in.', b2: 'Reset password', w2: 'Request a new code', l2: 'Code',
      dh: 'Now tell the admin', dt: 'If the username “%” exists and you are on the home network, a code is now on the server. It is valid for 30 minutes.', dt2: 'The admin will give you the code. Enter it on the next page.', da: 'For the admin: ', db: 'Continue to enter code',
      fh: 'Your password has been reset', ft: 'Your code is now the password for %. Sign in with it and change it in your profile afterwards.', fb: 'Go to sign in',
      e1: 'That did not work. Try again in a moment or ask the admin directly.', e2: 'The code is wrong or has expired. Check it or request a new one.' },
    it: { h: 'Password dimenticata', t: ['Inserisci il tuo nome utente. Sul server verrà salvato un codice per te. Poi avvisa l\'amministratore: ti darà il codice.'], k: 'Funziona solo a casa, nella rete domestica. Se sei fuori, chiedi direttamente all\'amministratore.', b: 'Richiedi codice', w: 'Ho già un codice', z: 'Torna all\'accesso',
      h2: 'Inserisci il codice', t2: 'Inserisci il codice esattamente come te l\'ha dato l\'amministratore. Diventerà la tua nuova password.', k2: 'Dopo l\'accesso puoi cambiarla nel tuo profilo.', b2: 'Reimposta password', w2: 'Richiedi un nuovo codice', l2: 'Codice',
      dh: 'Ora avvisa l\'amministratore', dt: 'Se il nome utente «%» esiste e sei nella rete domestica, ora sul server c\'è un codice. Vale 30 minuti.', dt2: 'L\'amministratore ti darà il codice. Inseriscilo nella pagina seguente.', da: 'Per l\'amministratore: ', db: 'Continua con il codice',
      fh: 'La password è stata reimpostata', ft: 'Il codice è ora la password di %. Accedi e poi cambiala nel tuo profilo.', fb: 'Vai all\'accesso',
      e1: 'Non ha funzionato. Riprova tra poco o chiedi direttamente all\'amministratore.', e2: 'Il codice è sbagliato o scaduto. Controllalo o richiedine uno nuovo.' }
  };
  var amErgebnis = null;
  function amFehler(f, text) {
    var a = f.querySelector('.bf-fehl'), c = f.querySelector('.inputContainer'); if (a) { a.parentNode.removeChild(a); } if (!text || !c) { return; }
    c.parentNode.insertBefore(el('<div class="bf-fehl" role="alert">' + icon('error_outline') + '<span>' + esc(text) + '</span></div>'), c.nextSibling);
  }
  function amVergessen(p, f, eins) {
    var t = amSprache(AM_PW), h = f.querySelector('h1, h2'), s = f.querySelector('button[type="submit"]'), i = f.querySelector('input'), c = f.querySelector('.inputContainer'); if (!h || !s || !i || !c) { return; }
    h.textContent = eins ? t.h : t.h2; s.querySelector('span').textContent = eins ? t.b : t.b2; i.required = true;
    c.parentNode.insertBefore(el('<p class="bf-text">' + esc(eins ? t.t[0] : t.t2) + '</p>'), c); c.parentNode.insertBefore(el('<p class="bf-text klein">' + esc(eins ? t.k : t.k2) + '</p>'), c);
    if (eins) { i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.setAttribute('spellcheck', 'false'); } else { c.querySelector('label').textContent = t.l2; i.setAttribute('autocapitalize', 'characters'); i.setAttribute('autocorrect', 'off'); i.setAttribute('spellcheck', 'false'); amCodeHaken(); }
    f.appendChild(el('<div class="bf-wege"><a href="#/' + (eins ? 'forgotpasswordpin' : 'forgotpassword') + '">' + esc(eins ? t.w : t.w2) + '</a><a href="#/login">' + esc(t.z) + '</a></div>'));
    ['input', 'focusin', 'focusout'].forEach(function (e) { f.addEventListener(e, function () { if (e === 'input') { amFehler(f); } setTimeout(function () { amFelder(p); }, 0); }); });
    /* Jellyfin sagt bei einem Fehler auf diesen Seiten gar nichts */
    f.addEventListener('submit', function () { amErgebnis = null; amFehler(f); setTimeout(function () { if (H.classList.contains('bf-login') && f.isConnected && !p.classList.contains('hide') && !document.querySelector('.dialog.opened') && !f.querySelector('.bf-fehl') && !amErgebnis) { amFehler(f, t.e1); } }, 9000); }, true);
    amBeob();
  }
  function amCodeHaken() {
    var A = window.ApiClient, alt = A && A.ajax; if (!alt || alt.bfAm) { return; }
    A.ajax = function (o) {
      var r = alt.apply(this, arguments); if (!o || !/\/Users\/ForgotPassword\/Pin/i.test(o.url || '')) { return r; }
      return r.then(function (x) { amErgebnis = x; return x; }, function (e) { var q = document.querySelector('.forgotPasswordPinPage:not(.hide) form'), t = amSprache(AM_PW); amErgebnis = {}; if (q) { amFehler(q, e && e.status === 404 ? t.e2 : t.e1); } throw e; });
    }; A.ajax.bfAm = true;
  }
  /* Hinweisfenster von Jellyfin: gleiche Knöpfe und Abläufe, verständlicher Text */
  function amBeob() {
    if (amBeob.an || !window.MutationObserver) { return; } amBeob.an = true;
    new MutationObserver(function () { if (H.classList.contains('bf-login') && /^#\/forgotpassword/.test(location.hash)) { Array.prototype.forEach.call(document.querySelectorAll('.dialogContainer .dialog:not(.bf-amd)'), amDialog); } }).observe(document.body, { childList: true, subtree: true });
  }
  function amDialog(d) {
    var x = d.querySelector('.text'), h = d.querySelector('.formDialogHeaderTitle'), b = d.querySelector('.btnOption'), t = amSprache(AM_PW), n = document.querySelector('#forgotPasswordPage #txtName'), pf = x && /\S*passwordreset\S*\.json/i.exec(x.innerText || x.textContent); if (!x) { return; } d.classList.add('bf-amd');
    if (pf) { if (h) { h.textContent = t.dh; } x.innerHTML = '<p class="bf-text">' + esc(t.dt.replace('%', n ? n.value.trim() : '')) + '</p><p class="bf-text">' + esc(t.dt2) + '</p><p class="bf-text klein">' + esc(t.da) + '<code>' + esc(pf[0]) + '</code></p>'; if (b) { b.textContent = t.db; } }
    else if (amErgebnis && amErgebnis.Success) { if (h) { h.textContent = t.fh; } x.innerHTML = '<p class="bf-text">' + t.ft.split('%').map(esc).join('<b>' + esc((amErgebnis.UsersReset || []).join(', ')) + '</b>') + '</p>'; if (b) { b.textContent = t.fb; } }
  }

  /* ═══ Passwort vergessen per E-Mail: Plugin Jellyfin Security (ab Wiederherstellung = an). Es verschickt KEINEN kurzen Code,
     sondern einen Link (30 Min., einmal gueltig) mit 64 Zeichen; die Antwort auf die Anforderung ist immer gleich und
     hoechstens 3 E-Mails je Eingabe in 15 Min. (darueber hinaus still verworfen). Ist sie aus, bleibt der Weg ueber den Admin ═══ */
  var AM_MAIL = {
    de: { h: 'Passwort vergessen', t: 'Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link zum Zurücksetzen.', k: 'Statt der Adresse geht auch dein Benutzername.', l: 'E-Mail-Adresse', b: 'E-Mail senden', z: 'Zurück zur Anmeldung',
      h2: 'Schau in dein Postfach', b2: 'E-Mail-App öffnen',
      nm: 'E-Mail nochmal senden', nw: 'Nochmal senden in % s',
      ev: 'Zu viele Versuche. Warte 15 Minuten und probiere es dann noch einmal.', e: 'Das hat gerade nicht geklappt. Versuche es gleich noch einmal oder frag den Admin.', em: 'Du hast schon 3 E-Mails angefordert. Warte 15 Minuten, dann geht es wieder.' },
    en: { h: 'Forgot password', t: 'Enter your email address. We will email you a link to reset your password.', k: 'Your username works too.', l: 'Email address', b: 'Send email', z: 'Back to sign in',
      h2: 'Check your inbox', b2: 'Open email app',
      nm: 'Send email again', nw: 'Send again in % s',
      ev: 'Too many attempts. Wait 15 minutes and try again.', e: 'That did not work. Try again in a moment or ask the admin.', em: 'You have already requested 3 emails. Wait 15 minutes and try again.' },
    it: { h: 'Password dimenticata', t: 'Inserisci il tuo indirizzo e-mail. Ti mandiamo un link per reimpostare la password.', k: 'Va bene anche il nome utente.', l: 'Indirizzo e-mail', b: 'Invia e-mail', z: 'Torna all\'accesso',
      h2: 'Controlla la posta', b2: 'Apri l\'app e-mail',
      nm: 'Invia di nuovo l\'e-mail', nw: 'Invia di nuovo tra % s',
      ev: 'Troppi tentativi. Aspetta 15 minuti e riprova.', e: 'Non ha funzionato. Riprova tra poco o chiedi all\'amministratore.', em: 'Hai già richiesto 3 e-mail. Aspetta 15 minuti e riprova.' }
  };
  var amCfg = null, amCfgLaeuft = false, amWann = [], amUhr = 0;
  function amHttp(pfad, daten, fertig) {
    var x = new XMLHttpRequest(), A = api(), u = 'TwoFactorAuth/' + pfad;
    x.open(daten ? 'POST' : 'GET', A && A.getUrl ? A.getUrl(u) : '../' + u, true); x.timeout = daten ? 30000 : 5000;
    if (daten) { x.setRequestHeader('Content-Type', 'application/json'); }
    x.onloadend = function () { var j = null; try { j = JSON.parse(x.responseText); } catch (e) {} fertig(x.status, j || {}); };
    x.send(daten ? JSON.stringify(daten) : null);
  }
  /* true = per E-Mail; solange die Antwort fehlt, bleibt das Formular unsichtbar */
  function amPerMail(p) {
    if (amCfg !== null) { p.classList.remove('bf-warte'); return amCfg; }
    p.classList.add('bf-warte');
    if (!amCfgLaeuft) { amCfgLaeuft = true; amHttp('public-config', null, function (s, j) { amCfgLaeuft = false; amCfg = s === 200 && j.passwordRecoveryEnabled === true; anmelden(); }); }
    /* bis dahin auch nicht den anderen Weg aufbauen */
    return true;
  }
  function amMailWeg() {
    amCfg = null;
    Array.prototype.forEach.call(document.querySelectorAll('form.bf-mail'), function (x) { x.parentNode.classList.remove('bf-mf'); x.parentNode.removeChild(x); });
    clearInterval(amUhr);
  }
  function amMailBau(p) {
    if (amCfg !== true || p.querySelector('form.bf-mail')) { return; }
    var alt = p.querySelector('form'), n = el('<form class="forgotPasswordForm bf-mail" novalidate></form>');
    alt.parentNode.classList.add('bf-mf'); alt.parentNode.appendChild(n);
    ['input', 'change', 'focusin', 'focusout', 'animationstart'].forEach(function (e) { n.addEventListener(e, function () { if (e === 'input') { amMailFehler(n); } setTimeout(function () { amFelder(p); }, 0); }); });
    n.onsubmit = function (ev) { ev.preventDefault(); if (n.bfAb && !n.querySelector('button[type="submit"]').disabled) { n.bfAb(); } return false; };
    amMail1(p, n, '');
  }
  function amFeld(id, text, art, voll) {
    var t = amSprache(AM_MAIL);
    return '<div class="inputContainer"><label class="inputLabel" for="' + id + '">' + esc(text) + '</label><input class="emby-input" id="' + id + '" type="' + art + '" autocomplete="' + voll + '" autocapitalize="off" autocorrect="off" spellcheck="false">' +
      (art === 'password' ? '<button type="button" class="bf-auge" tabindex="-1" aria-label="' + esc(t.auge) + '">' + icon('visibility') + '</button>' : '') + '</div>';
  }
  function amKnopf(text) { return '<button type="submit" class="raised button-submit block emby-button"><span>' + esc(text) + '</span></button>'; }
  function amMailFehler(n, text, vor) {
    var a = n.querySelector('.bf-fehl'), b = n.querySelector('button[type="submit"]'); if (a) { a.parentNode.removeChild(a); }
    if (text && b) { b.parentNode.insertBefore(el('<div class="bf-fehl" role="alert">' + icon('error_outline') + '<span>' + esc(text) + '</span></div>'), b); }
  }
  /* wie das Plugin: hoechstens 3 Anforderungen in 15 Min., sonst verwirft es sie, ohne etwas zu sagen */
  function amDarf() { var j = Date.now(); amWann = amWann.filter(function (z) { return j - z < 9e5; }); return amWann.length < 3; }
  function amSenden(n, wer, gut) {
    var t = amSprache(AM_MAIL), b = n.querySelector('button[type="submit"]'); amMailFehler(n);
    if (!amDarf()) { amMailFehler(n, t.em); return; }
    if (b) { b.disabled = true; }
    amHttp('PasswordReset/Request', { Identifier: wer }, function (s) {
      if (!n.isConnected) { return; } if (b) { b.disabled = false; }
      if (s !== 200) { amMailFehler(n, s === 429 ? t.ev : t.e); return; }
      amWann.push(Date.now()); gut();
    });
  }
  function amMail1(p, n, wer) {
    var t = amSprache(AM_MAIL), i;
    clearInterval(amUhr);
    n.innerHTML = '<h1>' + esc(t.h) + '</h1><p class="bf-text">' + esc(t.t) + '</p><p class="bf-text klein">' + esc(t.k) + '</p>' + amFeld('bfMailWer', t.l, 'text', 'email') + amKnopf(t.b) +
      '<div class="bf-wege"><a href="#/login">' + esc(t.z) + '</a></div>';
    i = n.querySelector('input'); i.setAttribute('inputmode', 'email'); i.value = wer;
    n.bfAb = function () { var v = i.value.trim(); if (!v) { i.focus(); return; } amSenden(n, v, function () { amMail2(p, n, v); }); };
    amFelder(p);
  }
  /* Öffnet das Postfach: am Handy die E-Mail-App, am PC die Seite des Anbieters (einen Link, der überall die App öffnet, gibt es nicht) */
  function amPostfach(wer) {
    var u = navigator.userAgent, d = (/@([^@\s]+)$/.exec(wer) || [])[1] || '', w = '', l = [[/^(gmail|googlemail)\./, 'https://mail.google.com/mail/'], [/^(outlook|hotmail|live|msn)\./, 'https://outlook.live.com/mail/'], [/^gmx\./, 'https://www.gmx.net/'], [/^web\.de$/, 'https://web.de/'], [/^(icloud|me|mac)\.com$/, 'https://www.icloud.com/mail'], [/^(yahoo|ymail)\./, 'https://mail.yahoo.com/'], [/^t-online\.de$/, 'https://email.t-online.de/'], [/^(proton|protonmail|pm)\./, 'https://mail.proton.me/'], [/^libero\.it$/, 'https://mail.libero.it/']];
    d = d.toLowerCase(); l.forEach(function (x) { if (x[0].test(d)) { w = x[1]; } });
    if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) { location.href = 'message://'; return; }
    if (window.NativeShell && window.NativeShell.openUrl) { window.NativeShell.openUrl(w || 'mailto:'); return; }
    if (/Android/.test(u) && /mail\.google/.test(w)) { location.href = 'intent://mail.google.com/mail/#Intent;scheme=https;package=com.google.android.gm;S.browser_fallback_url=' + encodeURIComponent(w) + ';end'; return; }
    if (w) { window.open(w, '_blank', 'noopener'); } else { location.href = 'mailto:'; }
  }
  function amMail2(p, n, wer) {
    var t = amSprache(AM_MAIL), nm;
    n.innerHTML = '<div class="bf-post">' + icon('mark_email_unread') + '</div><h1 role="status">' + esc(t.h2) + '</h1>' + amKnopf(t.b2) + '<div class="bf-wege"><button type="button" class="bf-nochmal"></button><a href="#/login">' + esc(t.z) + '</a></div>';
    nm = n.querySelector('.bf-nochmal'); clearInterval(amUhr);
    function warte() {
      var letzte = amWann[amWann.length - 1] || 0, s = Math.ceil((letzte + 60000 - Date.now()) / 1000);
      nm.disabled = s > 0; nm.textContent = s > 0 ? t.nw.replace('%', s) : t.nm; if (s <= 0 || !n.isConnected) { clearInterval(amUhr); }
    }
    function los() { clearInterval(amUhr); warte(); if (nm.disabled) { amUhr = setInterval(warte, 1000); } }
    nm.onclick = function () { amSenden(n, wer, los); }; los();
    n.bfAb = function () { amPostfach(wer); };
    amFelder(p); window.scrollTo(0, 0);
  }
