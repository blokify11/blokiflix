  /* ═══ Meine Liste (#/home?tab=1): eigene Seite statt Jellyfins Favoriten (Filter wie in der App) ═══ */
  var ml = null, mlZeit = 0, mlNeu = 0, mlPos = 0, mlF = {}, mlS = 'neu';
  try { mlS = localStorage.getItem('bf-ml-sort') || 'neu'; } catch (e) {}
  function mlBau() {
    var w = el('<div id="bf-ml"><div class="kopfz"><h1>Meine Liste</h1><span class="sw"><select aria-label="Sortieren"><option value="neu">Neu auf Blokiflix</option><option value="az">A–Z</option><option value="jahr">Erscheinungsjahr</option></select>' + icon('expand_more') + '</span></div><div class="bf-chips"></div><div class="inhalt"></div></div>');
    var z = w.querySelector('.inhalt'), c = w.querySelector('.bf-chips'), s = w.querySelector('select'), alle = [];
    var ARTEN = [['Filme', function (i) { return i.Type === 'Movie'; }, 'a'], ['Serien', function (i) { return i.Type !== 'Movie'; }, 'a'], ['Nicht angefangen', function (i) { return !mlAn(i); }, 'b'], ['Angefangen', mlAn, 'b']];
    function mlAn(i) { var u = i.UserData || {}; return !!(u.Played || u.PlaybackPositionTicks || (i.Type !== 'Movie' && u.PlayedPercentage)); }
    function gitter3(l) { var g = el('<div is="emby-itemscontainer" class="bf-gitter itemsContainer"></div>'); l.forEach(function (i) { g.appendChild(kachel(i)); }); return g; }
    function zeig() {
      var l = alle.filter(function (i) { return ARTEN.every(function (a) { return mlF[a[2]] !== a[0] || a[1](i); }); }), t, f;
      l.sort(function (a, b) { return mlS === 'az' ? String(a.SeriesName || a.Name).localeCompare(String(b.SeriesName || b.Name), 'de') : mlS === 'jahr' ? (b.ProductionYear || 0) - (a.ProductionYear || 0) : String(b.DateCreated || '').localeCompare(String(a.DateCreated || '')); });
      t = l.filter(function (i) { return i.Type === 'Movie' || i.Type === 'Series'; }); f = l.filter(function (i) { return i.Type === 'Season' || i.Type === 'Episode'; });
      z.innerHTML = ''; if (t.length) { z.appendChild(gitter3(t)); } if (f.length) { z.appendChild(abschnitt('Staffeln und Folgen', gitter3(f))); }
      if (!alle.length) { z.appendChild(el('<div class="nix"><b>Deine Liste ist noch leer</b><p>Tippe bei einem Film oder einer Serie auf ' + icon('add') + ', dann findest du den Titel hier wieder.</p><a href="#/home">Titel entdecken</a></div>')); }
      else if (!l.length) { z.appendChild(el('<div class="nix"><p>Kein Titel in deiner Liste passt zu dieser Auswahl.</p></div>')); }
    }
    function knoepfe() {
      c.innerHTML = ''; ARTEN.forEach(function (a) {
        var n = alle.filter(a[1]).length, b, an = mlF[a[2]] === a[0]; if (!an && (!n || n === alle.length)) { return; }
        b = el('<button' + (an ? ' class="an" aria-pressed="true"' : ' aria-pressed="false"') + '>' + a[0] + (an ? icon('close') : '') + '</button>'); b.onclick = function () { mlF[a[2]] = an ? '' : a[0]; knoepfe(); zeig(); }; c.appendChild(b);
      });
    }
    s.value = mlS; s.onchange = function () { mlS = s.value; try { localStorage.setItem('bf-ml-sort', mlS); } catch (e) {} zeig(); };
    hole({ IncludeItemTypes: 'Movie,Series,Season,Episode', Filters: 'IsFavorite', Limit: 500 }).then(function (l) { alle = l; w.classList.toggle('leer', !l.length); knoepfe(); zeig(); },
      function () { z.innerHTML = ''; z.appendChild(el('<div class="nix"><p>Deine Liste konnte nicht geladen werden.</p></div>')); mlZeit = 0; });
    return w;
  }
  function meineListe() {
    var da = !!(api() && /^#\/home(\.html)?\?(.*&)?tab=1(&|$)/.test(adr())), s = null, kam; kam = da && !H.classList.contains('bf-ml'); H.classList.toggle('bf-ml', da); if (!da) { return; }
    if (H.classList.contains('bf-m') && mKopf) { H.classList.add('bf-mkopf'); mKopf.querySelector('h1').textContent = 'Meine Liste'; }
    Array.prototype.forEach.call(document.querySelectorAll('#indexPage'), function (x) { if (!x.classList.contains('hide') && x.offsetParent) { s = x; } }); if (!s) { H.classList.remove('bf-ml'); return; }
    if (ml && ml.parentNode === s && !kam && (mlNeu < mlZeit || fe)) { return; }
    if (ml && ml.parentNode === s && mlNeu < mlZeit && Date.now() - mlZeit < 6e4) { smStelle(adr(), mlPos); return; }
    if (mlNeu >= mlZeit && Date.now() - mlNeu < 600) { if (kam) { H.classList.remove('bf-ml'); } return; } /* der Server soll die Änderung erst gespeichert haben */
    var y = kam ? 0 : window.pageYOffset || 0; Array.prototype.forEach.call(document.querySelectorAll('#bf-ml'), function (x) { x.parentNode.removeChild(x); });
    mlZeit = Date.now(); ml = mlBau(); s.appendChild(ml); if (y) { smStelle(adr(), y); }
  }
  window.addEventListener('scroll', function () { if (ml && ml.offsetParent && !fe && !H.classList.contains('transparentDocument')) { mlPos = window.pageYOffset || 0; } }, { passive: true });
  /* Kacheln auf der Seite: abgewählter Titel bleibt stehen (nochmal tippen = zurück); Vorschaukarte und Titelfenster laden die Liste neu */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.liste, .k-liste2'); if (b && !b.closest('#bf-ml')) { mlNeu = Date.now(); } }, true);
