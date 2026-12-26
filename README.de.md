[English](README.md) | **Deutsch**

# Blokiflix

**Ein von Netflix inspiriertes Design für [Jellyfin](https://jellyfin.org) Web, für PC, Handy und Fernseher.**

Nicht nur andere Farben: Startseite, Titelfenster, Player, Suche und Einstellungen sind neu gebaut. Ein Skript und eine Design-Datei, kein Tracking.

**Webseite mit allen Funktionen und Anleitung Schritt für Schritt: [blokiflix.blokify.net](https://blokiflix.blokify.net/)**

Gemacht von **[blokify11](https://github.com/blokify11)**.

![Startseite von Blokiflix am PC mit großem Banner und Titelreihen](docs/pc-home.jpg)

## Das Wichtigste

- Startseite mit wechselndem Banner, Hochkant-Reihen und Top-10-Reihen
- Titelfenster, das sich über der Seite öffnet und seine Farbe aus dem Bild nimmt
- Eigener Player mit Vorschaubildern beim Spulen, Pausenbild, Schlaf-Timer und Vorschlägen nach dem Film
- „Was bisher geschah“, wenn du nach einer Pause zu einer Serie zurückkommst
- Drei Daumen, „Nach deinem Geschmack“ und Seiten für Schauspieler
- Zusammen schauen und Fernbedienung für andere Geräte in neu gestalteten Fenstern
- Meine Liste, Mein Verlauf, Sammlungen und eine neue Suche
- Live TV mit Programm, Senderwechsel und Aufnahmen
- Eigene Fernseher-Ansicht für die Fernbedienung und eine Handy-Ansicht wie eine App
- Englisch, Deutsch und Italienisch

## Funktionen

### 🏠 Startseite und Stöbern

- **Banner:** Neu hinzugekommene Titel und die besten noch nicht gesehenen wechseln sich ab, mit Abspielen, Mehr Infos und Meine Liste. Am Handy ist es eine große Plakatkarte zum Wischen.
- **Reihen:** Hochkant-Kacheln, die beim Überfahren aufklappen, mit Kennzeichen für Neues und neue Folgen und einem Fortschrittsbalken. Der Hintergrund der Seite übernimmt die Farben des Banners.
- **Top 10:** Reihen mit großen Ziffern für Filme und Serien. Dafür braucht es die optionale Datei `blokiflix-top10.json`.
- **Vorschaukarte:** Maus auf einem Titel in einer Bibliothek oder im Raster ruhen lassen, dann abspielen, auf die Liste setzen, bewerten oder mehr ansehen.
- **Weiterschauen:** Einen Titel mit einem Klick entfernen („Aus dieser Reihe entfernen“), mit Rückgängig. Dabei wird sein Fortschritt zurückgesetzt.
- **Seiten für Filme und Serien:** eigenes Banner, Reihen je Genre, Genre-Auswahl und „Alle von A bis Z“.
- **Nach deinem Geschmack:** eine Reihe, die erscheint, sobald du ein paar Titel bewertet oder gemerkt hast.
- **Am Handy und Fernseher:** „Überrasch mich“ sucht etwas Ungesehenes aus, und „Neu und beliebt“ zeigt, was in deiner Bibliothek neu ist.

| ![Top-10-Reihe mit großen Platzziffern](docs/pc-top10.jpg) | ![Vorschaukarte, die sich öffnet, wenn die Maus auf einem Titel ruht](docs/pc-card.jpg) |
|---|---|
| Weiterschauen und Top 10 | Vorschaukarte beim Überfahren |

### 🎬 Titelfenster

- Öffnet sich über der Seite, auf der du warst. Die Scrollposition bleibt, „Zurück“ schließt es.
- Die Karte ist in einer Farbe aus dem Bild getönt.
- Bewertung, Jahr, Altersfreigabe, Länge und Bildqualität auf einen Blick.
- Eigene Staffelauswahl und Folgenliste, Trailer, „Ähnliche Titel“, Besetzung und Mitwirkende.
- **Drei Daumen:** „Nichts für mich“, „Gefällt mir“ und „Liebe ich“, gespeichert in deinem Jellyfin-Konto.
- **Personenseiten** (PC und Handy): Foto, Biografie und alle Titel der Person in deiner Bibliothek.

| ![Titelfenster eines Films über der Seite](docs/pc-title.jpg) | ![Folgenliste einer Serie mit Staffelauswahl](docs/pc-series.jpg) |
|---|---|
| Titelfenster | Folgen |

### ▶️ Player

- Eigene Bedienleiste: von vorn, 10 Sekunden zurück und vor, nächste Folge, Folgenliste, Audio und Untertitel, Einstellungen.
- **Vorschaubilder beim Spulen** größer und im neuen Stil (dafür müssen in Jellyfin die Trickplay-Bilder eingeschaltet sein).
- **Pausenbild** mit Titel und Beschreibung nach 30 Sekunden Pause.
- **Nächste Folge:** Aus Jellyfins „Nächstes“-Fenster werden zwei Knöpfe, „Abspann ansehen“ und „Nächste Folge“, der sich bis zum Start füllt.
- **Schlaf-Timer:** 15 bis 90 Minuten oder bis zum Ende der Folge bzw. des Films.
- **Vorschläge nach dem Film** oder nach der letzten Folge einer Serie. Mit Abspann-Erkennung (z. B. Intro Skipper) werden sie beim Abspann angeboten, sonst am Ende. Ein Film startet nie von selbst. Abschaltbar.
- **Was bisher geschah:** Hast du eine Serie länger als zwei Wochen nicht geschaut, siehst du zuerst die Beschreibungen deiner letzten Folgen. Abschaltbar.
- **Vorspann, der zum Film gehört** (braucht das Plugin Local Intros): Der Film lädt unter dem Vorspann.
- **Am Handy und Tablet:** Helligkeitsregler, der das Bild abdunkelt, Bildschirmsperre und Aufziehen mit zwei Fingern, damit das Bild den Bildschirm füllt.

| ![Bedienleiste mit Vorschaubild über der Zeitleiste](docs/pc-player.jpg) | ![Auswahl des Schlaf-Timers im Player-Menü](docs/pc-sleep.jpg) |
|---|---|
| Player mit Vorschaubild beim Spulen | Schlaf-Timer |

| ![Pausenbild mit Titel und Folgenbeschreibung](docs/pc-pause.jpg) | ![Knöpfe für Abspann ansehen und nächste Folge](docs/pc-next.jpg) |
|---|---|
| Pausenbild | Nächste Folge |

| ![Seite mit Vorschlägen nach einem Film](docs/pc-suggestions.jpg) | ![Seite mit den letzten Folgen, bevor eine Serie weiterläuft](docs/pc-recap.jpg) |
|---|---|
| Vorschläge nach dem Film | Was bisher geschah |

### 👥 Zusammen schauen

Ein neu gestaltetes Fenster ersetzt Jellyfins SyncPlay-Menü: offene Gruppen sehen, eine starten, Titel aussuchen und beitreten. Eine Leiste zeigt, dass du in einer Gruppe bist, und die Startseite sagt Bescheid, wenn andere gemeinsam schauen. Das Synchronisieren macht Jellyfins SyncPlay, dein Konto braucht also dieses Recht. PC und Handy.

### 📺 Auf Gerät übertragen

Ein anderes Gerät wählen, dann einen Film oder eine Folge. Sie startet dort, ohne dass du selbst abspielst. PC oder Handy werden zur Fernbedienung: Pause, Springen, nächste Folge, Lautstärke, Ton und Untertitel, Stopp und bei Live TV Sender hoch und runter. Das andere Gerät muss geöffnet sein und sich fernsteuern lassen.

| ![Fenster zum gemeinsamen Schauen](docs/pc-together.jpg) | ![Fenster, das die Wiedergabe auf einem anderen Gerät steuert](docs/pc-device.jpg) |
|---|---|
| Zusammen schauen | Auf Gerät übertragen: die Fernbedienung |

### 📚 Meine Liste, Mein Verlauf und Sammlungen

- **Meine Liste:** deine Favoriten auf einer eigenen Seite, mit Sortierung und Filtern wie „Nicht angefangen“.
- **Mein Verlauf:** alles Geschaute nach Tagen. Einzelne Titel oder eine ganze Serie löschen (sie gelten dann wieder als nicht gesehen), mit Rückgängig. Auch am Fernseher.
- **Sammlungen:** Filmreihen mit eigener Seite und Plakatwand.

<img src="docs/pc-history.jpg" width="50%" alt="Verlauf, nach Tagen geordnet">

### 🔍 Suche

Am PC als Kacheln, am Handy als Liste, mit Genre-Abkürzungen. Findet Filme, Serien, Folgen, Personen, Sammlungen und TV-Sendungen und ist bei Umlauten und Akzenten nachsichtig. Gesucht wird in deiner Bibliothek.

| ![Suchergebnisse als Kachelraster](docs/pc-search.jpg) | ![Seite „Meine Liste“ mit Sortierung und Filtern](docs/pc-mylist.jpg) |
|---|---|
| Suche | Meine Liste |

### 📡 Live TV

Braucht einen in Jellyfin eingerichteten TV-Tuner und ein Programm.

- Seiten für „Für dich“, das Programm als Zeitleiste, Sender, Aufnahmen und geplante Aufnahmen.
- Sender- und Sendungsseiten mit „Aufnehmen“ und „Serie aufnehmen“ (wenn dein Konto Live TV verwalten darf).
- Player mit Sendernummer, Logo, laufender und nächster Sendung und Senderliste. Umschalten am Fernseher mit Pfeil- oder Sendertasten, am PC mit Bild auf/ab oder Ziffern, am Handy durch Wischen.

| ![Live-TV-Programm mit Zeitleiste](docs/pc-guide.jpg) | ![Live-TV-Player mit Sender und Sendung](docs/pc-livetv.jpg) |
|---|---|
| TV-Programm | Live-TV-Player |

### 🛋️ Fernseher-Ansicht

- Menü oben, das beim Runterscrollen wegfährt.
- Eigene Start-, Film- und Serienseiten, Kategorien und eine Suche mit Bildschirmtastatur.
- Titelseite im Vollbild mit Folgen, Trailer, „Ähnliche Titel“ und Auswahl von Ton und Untertiteln vor dem Abspielen.
- Für die Fernbedienung gemacht.

| ![Startseite am Fernseher mit Menü oben](docs/tv-home.jpg) | ![Titelseite im Vollbild am Fernseher](docs/tv-title.jpg) |
|---|---|
| Startseite am Fernseher | Titelseite am Fernseher |

| ![Folgenliste am Fernseher](docs/tv-episodes.jpg) | ![Suche am Fernseher mit Bildschirmtastatur](docs/tv-search.jpg) |
|---|---|
| Folgen am Fernseher | Suche am Fernseher |

<img src="docs/tv-categories.jpg" width="50%" alt="Kategorienseite am Fernseher">

### 📱 Handy-Ansicht

Kopfzeile mit „Auf Gerät übertragen“, „Überrasch mich“ und Benachrichtigungen über neue Titel, Abkürzungen zu Serien, Filmen und Kategorien und unten eine Leiste mit Startseite, Suche und **Mein Blokiflix**.

<p>
  <img src="docs/phone-home.jpg" width="160" alt="Startseite am Handy">
  <img src="docs/phone-title.jpg" width="160" alt="Titelfenster am Handy">
  <img src="docs/phone-search.jpg" width="160" alt="Suche am Handy">
  <img src="docs/phone-my.jpg" width="160" alt="Seite „Mein Blokiflix“ am Handy">
  <img src="docs/phone-together.jpg" width="160" alt="Zusammen schauen am Handy">
</p>

<img src="docs/phone-player.jpg" width="70%" alt="Player am Handy">

### ⚙️ Einstellungen, Anmeldung und Profilmenü

- **Einstellungen** auf einer aufgeräumten Seite mit nur dem, was man beim Schauen braucht: Profilbild und Passwort, Gerät mit Code anmelden, Sprache, Wiedergabe und Aussehen der Untertitel mit Vorschau. Die übrigen Jellyfin-Einstellungen sind ausgeblendet.
- **Anmeldeseite** im neuen Stil, mit „Passwort vergessen“ (Jellyfins PIN-Verfahren oder E-Mail mit Jellyfin Security) und einer kurzen Begrüßung nach dem Anmelden.
- **Profilmenü** mit Verlauf, Zusammen schauen, Übertragen, Einstellungen und Abmelden.
- Eigene Auswahllisten, Menüs für Rechtsklick und langes Drücken und eine freundlichere Fehlerseite.
- In Jellyfin für Android laufen Videos im Web-Player, damit du dieselbe Bedienung hast.

| ![Einstellungsseite im Blokiflix-Design](docs/pc-settings.jpg) | ![Geöffnetes Profilmenü](docs/pc-menu.jpg) |
|---|---|
| Einstellungen | Profilmenü |

<img src="docs/pc-login.jpg" width="50%" alt="Neu gestaltete Anmeldeseite">

### 🌍 Sprachen

Englisch, Deutsch und Italienisch. Blokiflix folgt der Anzeigesprache des Jellyfin-Kontos; alle anderen Sprachen bekommen Englisch. Weitere sind willkommen (siehe [Übersetzen](#übersetzen)).

## Wie nah ist es an Netflix?

Aufbau und Verhalten sind von Netflix inspiriert, deshalb finden sich die meisten sofort zurecht. Es ist keine Kopie und nicht das Original: Es enthält kein Material von Netflix, hat keine Verbindung zu Netflix und zeigt nur, was in deiner eigenen Jellyfin-Bibliothek liegt.

## Voraussetzungen

- Jellyfin **12.1 bis 12.4** (getestet mit 12.1.0 und 12.4.0). Andere Versionen gehen vielleicht, sind aber nicht getestet.
- Schreibzugriff auf den Ordner von Jellyfin Web auf dem Server.
- Fernseher-Browser ab etwa 2018. Ältere behalten einfach das normale Jellyfin-Aussehen.

## Installation

Soll eine KI das für dich machen? Zeig ihr die Datei [AGENTS.md](AGENTS.md).

### Docker (linuxserver/jellyfin)

```sh
git clone https://github.com/blokify11/blokiflix.git /opt/blokiflix
```

```yaml
services:
  jellyfin:
    image: lscr.io/linuxserver/jellyfin:latest
    volumes:
      - /opt/blokiflix:/blokiflix:ro
      - /opt/blokiflix/docker/99-blokiflix.sh:/custom-cont-init.d/99-blokiflix.sh:ro
```

Container neu erstellen. Blokiflix wird bei jedem Start eingesetzt, auch nach einem Update des Images.

### Jede andere Installation

```sh
git clone https://github.com/blokify11/blokiflix.git
cd blokiflix
sudo sh install.sh                 # oder: sudo sh install.sh /pfad/zu/jellyfin/web
```

Nach jedem Jellyfin-Update erneut ausführen. Danach die Seite mit Strg+F5 neu laden.

**Entfernen:** `sudo sh install.sh --entfernen`

## Optional: Plugins, mit denen es zusammenarbeitet

Keines davon ist nötig. Ist eines installiert, passt sich Blokiflix von selbst an, wenn nichts anderes dasteht.

| Plugin | Was du bekommst |
|---|---|
| **Jellyfin Security** (Zwei-Faktor-Anmeldung, Passkeys, Passwort per E-Mail) | In den Einstellungen erscheint „Zwei-Faktor-Anmeldung“, und „Passwort vergessen“ läuft per E-Mail. Für das Design der Plugin-Seiten siehe unten. |
| **Home Screen Sections** | Die Reihen erscheinen im Blokiflix-Design, in der dort eingestellten Reihenfolge. |
| **Local Intros** | Der Vorspann läuft als Teil des Films, der darunter schon lädt. Höchstens 30 Sekunden; „intro“ muss im Dateinamen stehen (z. B. `Mein Intro.mp4`). |
| **Intro Skipper** | Läuft problemlos daneben; der Knopf zum Überspringen gehört zu Jellyfin. |

**Design für die Zwei-Faktor-Seiten** (Code-Anmeldung, Einrichtung, neues Passwort):

1. Dashboard → Branding → Benutzerdefiniertes CSS: `@import url("../web/blokiflix-2fa.css");`
2. In den Einstellungen von Jellyfin Security die Option einschalten, die dein eigenes CSS auf die Plugin-Seiten anwendet.

**Weglassen:** das Plugin *Media Bar*. Blokiflix hat ein eigenes Banner und schaltet dieses ab.

### Optionale Dateien

Neben `install.sh` legen und erneut ausführen. Ohne sie erscheinen zwei harmlose 404-Meldungen in der Browser-Konsole.

`blokiflix-top10.json` ergänzt „Top 10“-Reihen (je mindestens 5 Einträge):

```json
{"Movie": ["<Jellyfin-Item-ID>", "…"], "Series": ["…"]}
```

`blokiflix-trailer.json` ergänzt fehlende Trailer nach TMDB-Nummer (Serien: `tv/<Nummer>`):

```json
{"movie/10378": [{"Url": "https://www.youtube.com/watch?v=…", "Name": "Trailer"}]}
```

## Gut zu wissen

- Die Schrift *Inter* wird von Google Fonts geladen. Wer das nicht möchte, löscht die `@import`-Zeile oben in `src/css/00-basis.css` und baut neu.
- Apps mit eigener Oberfläche (z. B. Jellyfin for Android TV oder Swiftfin) ändern sich nicht. Apps, die die Oberfläche vom Server laden, schon.
- Blokiflix ist nur eine Oberfläche. Es ergänzt nichts auf dem Server, also zum Beispiel keine Anfragen neuer Titel und keine Verwalter-Übersicht.
- Ein Vorspann-Video, Filme oder Serien sind nicht enthalten.

## Bauen

Die Dateien in `src/` bearbeiten, dann `python3 build.py` ausführen. Es fügt sie in `dist/` zusammen. Die Skripte sind reines ES5, weil Fernseher-Browser alt sind.

### Übersetzen

Im Code stehen die deutschen Texte. Jede Datei in `src/sprachen/` übersetzt sie in eine Sprache: `w` enthält ganze Texte, `m` Muster mit Platzhaltern.

1. `en.json` nach `<Sprachkürzel>.json` kopieren, z. B. `fr.json`, und die rechte Seite übersetzen. `$1` und `{1}` beibehalten.
2. `python3 build.py` ausführen. Die neue Sprache wird von selbst erkannt.
3. Einige Texte liegen woanders: `AM_TEXT` in `src/js/anmelden.js`, `EI_TEXT` in `src/js/einst.js`, `GR_TEXT` in `src/js/gruss.js`, die Aufrufe von `spW(…)` und die `data-bfl`-Regeln in den Stylesheets. Ohne Übersetzung erscheinen sie auf Englisch.

## Urheber und Lizenz

Blokiflix ist von **[blokify11](https://github.com/blokify11)**. Copyright © 2026 blokify11.

Lizenz: [GPL-2.0-or-later](LICENSE), wie Jellyfin Web. Kurz gesagt:

- Benutzen, ändern und weitergeben ist erlaubt und kostenlos.
- Wer es weitergibt, geändert oder nicht, lässt die Hinweise auf blokify11 stehen, nennt seine Änderungen und gibt den vollständigen Quelltext unter derselben Lizenz weiter.
- Es gibt keine Garantie.

Die Zeile „entwickelt von blokify11“ in den Einstellungen und Menüs ist der Urheberhinweis der Oberfläche. Bitte lass sie drin, auch in deiner eigenen Fassung.

Blokiflix ist ein unabhängiges Fan-Projekt. Es ist nicht mit Netflix oder Jellyfin verbunden und wird von ihnen nicht unterstützt; Netflix ist eine Marke der Netflix, Inc. Blokiflix enthält kein Material von Netflix, keine Filme, keine Serien und keinen Zugang dazu.

Die Bildschirmfotos zeigen die [offenen Filme von Blender](https://studio.blender.org/films/) (© Blender Foundation, [CC BY](https://creativecommons.org/licenses/by/4.0/)); ihre Bilder und Texte hat Jellyfin von TMDB geladen.
