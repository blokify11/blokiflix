  /* ═══ Eine Gerätenummer in den Apps ═══
     In den Apps (iPad, Android, LG) hat das Gerät zwei Nummern: die der App (NativeShell.AppHost.deviceId) und „_deviceId2“, die das Plugin Jellyfin Security
     bei der Anmeldung in den Kopf schreibt. Der Server ordnet die Nachrichten-Verbindung (/socket) der zweiten zu, alle Aufrufe der ersten: „Gruppe beigetreten“,
     Gruppenbefehle und „Auf Gerät übertragen“ kamen deshalb in den Apps nie an. Hier: überall die Nummer der Anmeldung; bei neuen Geräten gleich die der App. */
  function nuNummer(eigene) { var x = ''; try { x = localStorage.getItem('_deviceId2') || ''; if (!x && eigene) { x = String(eigene); localStorage.setItem('_deviceId2', x); } } catch (e) {} return x; }
  function nuApp() {
    var h = window.NativeShell && window.NativeShell.AppHost, alt; if (!h || typeof h.deviceId !== 'function') { return null; }
    if (!h.bfNummer) { alt = h.deviceId; h.deviceId = function () { var e = alt.apply(h, arguments); return e ? nuNummer(e) || e : e; }; h.bfNummer = true; }
    return h;
  }
  /* true = fertig. War Jellyfin schneller als wir, die schon vergebene Nummer nachtragen und dem Server noch einmal sagen, was das Gerät kann */
  function nummer() {
    var h = nuApp(), A = window.ApiClient, x; if (!A) { return false; } if (!h) { return true; }
    x = h.deviceId(); if (!x) { return false; } if (A._deviceId === x) { return true; } if (!A._deviceId) { return false; }
    A._deviceId = x; try { if (A._sdk && A._sdk.update) { A._sdk.update({ deviceInfo: { name: A.deviceName(), id: x } }); } } catch (e) {}
    return true;
  }
  (function () { var n = 0, uhr; if (nummer()) { return; } uhr = setInterval(function () { if (nummer() || ++n > 300) { clearInterval(uhr); } }, 60); })();
