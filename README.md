# Blokiflix

**A Netflix-inspired theme for [Jellyfin](https://jellyfin.org) Web, for PC, phone and TV.** Not just new colours: home page, title windows, player, search and settings are rebuilt in the style of Netflix. One script and one stylesheet, no build tools, no tracking.

Created by **[blokify11](https://github.com/blokify11)**.

**[Deutsche Anleitung weiter unten](#deutsch)**

![Home on a PC](docs/pc-start.jpg)

| Title on a PC | Home on a TV |
|---|---|
| ![Title window](docs/pc-titel.jpg) | ![TV home](docs/tv-start.jpg) |

<img src="docs/handy-start.jpg" width="240" alt="Home on a phone"> <img src="docs/handy-titel.jpg" width="240" alt="Title on a phone"> <img src="docs/handy-filme.jpg" width="240" alt="Movies on a phone">

## What you get

- Home, Movies and Shows with a rotating banner and rows; titles open in a window on top of the page, your scroll position stays
- Its own player controls, pause screen, next-episode button, suggestions after a film, sleep timer, recap after a long break
- Search, My List, watch history, person pages, collections, Live TV with a programme guide
- "Play on device" and "Watch together" with their own windows (they use Jellyfin's remote control and SyncPlay)
- A separate TV layout for remote controls and a phone layout with a bottom bar
- Settings reduced to what viewers actually need

**Languages:** English, German and Italian. Blokiflix follows the display language of the Jellyfin account; every other language gets English. More are welcome, see [Translating](#translating).

## Requirements

- Jellyfin **12.1** (tested with 12.1.0). Other versions may work, but are untested.
- Write access to the folder of Jellyfin Web on the server
- TV browsers from about 2018 on. Older ones simply keep the normal Jellyfin look.

## Install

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

Recreate the container. Blokiflix is put in place on every start, also after an update of the image.

### Any other installation

```sh
git clone https://github.com/blokify11/blokiflix.git
cd blokiflix
sudo sh install.sh                 # or: sudo sh install.sh /path/to/jellyfin/web
```

Run it again after every Jellyfin update. Then reload the page with Ctrl+F5.

**Remove it:** `sudo sh install.sh --uninstall`

## Optional: plugins it works with

None of these are needed. If one is installed, Blokiflix fits in with it by itself, unless noted otherwise.

| Plugin | What happens |
|---|---|
| **Jellyfin Security** (two-factor sign-in, passkeys, password reset by e-mail) | A "two-factor" entry appears in the settings and "Forgot password" works by e-mail. To give the plugin's own pages the same look, see below. |
| **Home Screen Sections** | Its rows appear in the Blokiflix look, in the order you set there. |
| **Local Intros** | The intro runs as part of the film, with the film loading underneath. Up to 30 seconds; put "intro" in the file name (e.g. `My Intro.mp4`). |
| **Intro Skipper** | Installed alongside without problems; its skip button belongs to Jellyfin. |

**Look for the two-factor pages** (sign-in code, setup, new password):

1. Dashboard → Branding → Custom CSS: `@import url("../web/blokiflix-2fa.css");`
2. In the settings of Jellyfin Security, switch on the option that applies your custom CSS to the plugin's pages.

**Leave out:** the plugin *Media Bar*. Blokiflix has its own banner and switches that one off.

### Optional files

Put them next to `install.sh` and run it again. Without them you will see two harmless 404 messages in the browser console.

- `blokiflix-top10.json` adds "Top 10" rows: `{"Movie": ["<Jellyfin item id>", …], "Series": […]}` (at least 5 each)
- `blokiflix-trailer.json` adds missing trailers by TMDB number: `{"movie/10378": [{"Url": "https://www.youtube.com/watch?v=…", "Name": "Trailer"}]}` (series: `tv/<number>`)

## Good to know

- The font *Inter* is loaded from Google Fonts. To avoid that, delete the `@import` line at the top of `src/css/00-basis.css` and build again.
- Apps that bring their own interface (for example Jellyfin for Android TV or Swiftfin) do not change. Apps that load the interface from the server do.

## Building

Edit the files in `src/`, then run `python3 build.py`. It joins them into `dist/`. The scripts are plain ES5 because TV browsers are old.

### Translating

The code contains the German texts. Each file in `src/sprachen/` translates them into one language: `w` holds whole texts, `m` holds patterns with placeholders.

1. Copy `en.json` to `<language code>.json`, for example `fr.json`, and translate the right-hand side. Keep `$1` and `{1}`.
2. Run `python3 build.py`. The new language is picked up by itself.
3. A few texts live elsewhere: `AM_TEXT` in `src/js/anmelden.js`, `EI_TEXT` in `src/js/einst.js`, `GR_TEXT` in `src/js/gruss.js`, the calls of `spW(…)` and the `data-bfl` rules in the stylesheets. Without a translation they appear in English.

---

## Deutsch

**Ein von Netflix inspiriertes Design für Jellyfin Web, für PC, Handy und Fernseher.** Nicht nur andere Farben: Startseite, Titelfenster, Player, Suche und Einstellungen sind im Stil von Netflix neu gebaut. Nur ein Skript und eine Design-Datei. Gemacht von **[blokify11](https://github.com/blokify11)**.

**Sprachen:** Deutsch, Englisch und Italienisch, je nach Anzeigesprache des Jellyfin-Kontos.

**Voraussetzung:** Jellyfin **12.1** (geprüft mit 12.1.0) und Schreibzugriff auf den Ordner von Jellyfin Web.

**Einbauen mit Docker (linuxserver/jellyfin):** Ordner nach `/opt/blokiflix` klonen, die beiden `volumes`-Zeilen von oben eintragen, Container neu erstellen. Blokiflix wird bei jedem Start eingebaut, auch nach Updates.

**Einbauen ohne Docker:** `sudo sh install.sh`, bei Bedarf mit dem Ordner dahinter. Nach jedem Jellyfin-Update wiederholen, danach die Seite mit Strg+F5 neu laden.

**Entfernen:** `sudo sh install.sh --entfernen`

### Optional: passende Plugins

Keines davon ist nötig. Ist eines installiert, stellt sich Blokiflix von selbst darauf ein, falls nichts anderes dabeisteht.

| Plugin | Was passiert |
|---|---|
| **Jellyfin Security** (Zwei-Faktor-Anmeldung, Passkeys, Passwort per E-Mail) | In den Einstellungen erscheint „Zwei-Faktor-Anmeldung“, und „Passwort vergessen“ läuft per E-Mail. Für das Design der Plugin-Seiten siehe unten. |
| **Home Screen Sections** | Die Reihen erscheinen im Blokiflix-Design, in der dort eingestellten Reihenfolge. |
| **Local Intros** | Der Vorspann läuft als Teil des Films, der darunter schon lädt. Höchstens 30 Sekunden; „intro“ muss im Dateinamen stehen (z. B. `Mein Intro.mp4`). |
| **Intro Skipper** | Läuft problemlos daneben; der Knopf zum Überspringen gehört zu Jellyfin. |

**Design für die Zwei-Faktor-Seiten** (Code eingeben, Einrichten, neues Passwort):

1. Dashboard → Branding → Benutzerdefiniertes CSS: `@import url("../web/blokiflix-2fa.css");`
2. In den Einstellungen von Jellyfin Security die Option einschalten, die eigenes CSS auf den Plugin-Seiten anwendet.

**Weglassen:** das Plugin *Media Bar*. Blokiflix hat ein eigenes Banner und schaltet das andere ab.

**Gut zu wissen:** Die Schrift *Inter* kommt von Google Fonts. Wer das nicht möchte, löscht die `@import`-Zeile oben in `src/css/00-basis.css` und baut mit `python3 build.py` neu.

---

## Credits and license

Blokiflix is made by **[blokify11](https://github.com/blokify11)**. Copyright © 2026 blokify11. License: [GPL-2.0-or-later](LICENSE), like Jellyfin Web. In short:

- You may use, change and share Blokiflix for free.
- If you pass it on, changed or not, keep the copyright notices, say what you changed, and share the complete source code under the same license.
- There is no warranty.

The line "created by blokify11" in the settings and menus is the copyright notice of the interface. Please leave it in, also in your own version.

**Kurz auf Deutsch:** Benutzen, ändern und weitergeben ist erlaubt. Wer es weitergibt, lässt die Hinweise auf blokify11 stehen, nennt seine Änderungen und gibt den Quelltext unter derselben Lizenz weiter.

Blokiflix is an independent fan project. It is not affiliated with or endorsed by Netflix or Jellyfin; Netflix is a trademark of Netflix, Inc. Blokiflix contains no material from Netflix, no films, no series and no access to any.

The screenshots show the [Blender open movies](https://studio.blender.org/films/) (© Blender Foundation, [CC BY](https://creativecommons.org/licenses/by/4.0/)); their pictures and texts were loaded by Jellyfin from TMDB.
