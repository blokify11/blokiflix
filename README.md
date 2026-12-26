**English** | [Deutsch](README.de.md)

# Blokiflix

**Netflix-inspired theme for [Jellyfin](https://jellyfin.org) Web, for PC, phone and TV.**

Not just new colours: home page, title windows, player, search and settings are rebuilt. One script and one stylesheet, no tracking.

**Website with all features and a step-by-step installation: [blokiflix.blokify.net](https://blokiflix.blokify.net/)**

Created by **[blokify11](https://github.com/blokify11)**.

![Blokiflix home page on a PC with a large banner and rows of titles](docs/pc-home.jpg)

## Highlights

- Home page with a rotating banner, portrait rows and Top 10 rows
- Title window that opens above the page and takes its colour from the artwork
- Its own player with seek previews, pause screen, sleep timer and suggestions after a film
- "The story so far" when you return to a series after a break
- Three thumbs, "Based on your taste" and pages for actors
- Watch together and remote control of other devices in redesigned windows
- My List, My history, collections and a new search
- Live TV with guide, channel switching and recordings
- A separate TV layout for the remote control and a phone layout that feels like an app
- English, German and Italian

## Features

### 🏠 Home and browsing

- **Banner:** recently added titles and your best unwatched ones take turns, with Play, More info and My List. On the phone it is a large poster card that you can swipe.
- **Rows:** portrait tiles that open up when you point at them, with marks for new titles and new episodes and a progress bar. The page background picks up the colours of the banner.
- **Top 10:** rows with big numbers for films and series. They need the optional file `blokiflix-top10.json`.
- **Preview card:** rest the mouse on a title in a library or grid to play it, add it to My List, rate it or see more.
- **Continue Watching:** remove a title with one click ("Remove from this row"), with Undo. This resets its progress.
- **Movies and Series pages:** their own banner, rows by genre, a genre picker and "All from A to Z".
- **Based on your taste:** a row that appears once you have rated or saved a few titles.
- **On phone and TV:** "Surprise me" picks something you have not watched, and "New & popular" shows what is new in your library.

| ![Top 10 row with large rank numbers](docs/pc-top10.jpg) | ![Preview card that opens when the mouse rests on a title](docs/pc-card.jpg) |
|---|---|
| Continue Watching and Top 10 | Preview card on hover |

### 🎬 Title window

- Opens above the page you were on. Your scroll position stays, and Back closes it.
- The card is tinted with a colour from the artwork.
- Rating, year, age rating, length and picture quality at a glance.
- Own season picker and episode list, trailer, "More like this", cast and crew.
- **Three thumbs:** "Not for me", "I like this" and "Love this", saved in your Jellyfin account.
- **Person pages** (PC and phone): photo, biography and all their titles in your library.

| ![Title window of a film, opened above the page](docs/pc-title.jpg) | ![Episode list of a series with season picker](docs/pc-series.jpg) |
|---|---|
| Title window | Episodes |

### ▶️ Player

- Own controls: start over, 10 seconds back and forward, next episode, episode list, audio and subtitles, settings.
- **Seek previews** larger and in the new style (needs trickplay images to be enabled in Jellyfin).
- **Pause screen** with title and description after 30 seconds of pause.
- **Next episode:** Jellyfin's "Next Up" box becomes two buttons, "Watch credits" and "Next episode", which fills up until it starts.
- **Sleep timer:** 15 to 90 minutes or until the end of the episode or film.
- **Suggestions after a film** or after the last episode of a series. With intro/outro detection (for example Intro Skipper) they are offered at the credits, otherwise at the end. A film never starts by itself. Can be switched off.
- **The story so far:** if you have not watched a series for more than two weeks, you first see the descriptions of your last episodes. Can be switched off.
- **Intro that belongs to the film** (needs the Local Intros plugin): the film loads underneath the intro.
- **On phone and tablet:** a brightness slider that dims the picture, a screen lock, and pinching with two fingers to fill the screen.

| ![Player controls with a preview picture above the time line](docs/pc-player.jpg) | ![Sleep timer choices in the player menu](docs/pc-sleep.jpg) |
|---|---|
| Player with seek preview | Sleep timer |

| ![Pause screen with title and episode description](docs/pc-pause.jpg) | ![Buttons for watching the credits or starting the next episode](docs/pc-next.jpg) |
|---|---|
| Pause screen | Next episode |

| ![Page with suggestions shown after a film](docs/pc-suggestions.jpg) | ![Page that sums up the last episodes before you continue a series](docs/pc-recap.jpg) |
|---|---|
| Suggestions after a film | The story so far |

### 👥 Watch together

A redesigned window replaces Jellyfin's SyncPlay menu: see open groups, start one, pick a title and join. A bar shows that you are in a group, and the home page tells you when others are watching together. Syncing itself is done by Jellyfin's SyncPlay, so your account needs that permission. PC and phone.

### 📺 Play on a device

Pick another device, then a film or episode. It starts there without playing on your own screen. Your PC or phone becomes the remote: pause, skip, next episode, volume, audio and subtitles, stop, and channel up and down for Live TV. The other device has to be open and accept remote control.

| ![Window for watching together](docs/pc-together.jpg) | ![Window that controls playback on another device](docs/pc-device.jpg) |
|---|---|
| Watch together | Play on a device: the remote control |

### 📚 My List, My history and collections

- **My List:** your favourites on their own page, with sorting and filters such as "Not started".
- **My history:** everything you watched, day by day. Delete single titles or a whole series (they become unwatched again), with Undo. Also on TV.
- **Collections:** movie series with their own page and a poster wall.

<img src="docs/pc-history.jpg" width="50%" alt="Watch history grouped by day">

### 🔍 Search

Results as tiles on the PC and as a list on the phone, with genre shortcuts. It finds films, series, episodes, people, collections and TV programmes, and is forgiving with umlauts and accents. It searches what is in your library.

| ![Search results as a grid of titles](docs/pc-search.jpg) | ![My List page with sorting and filters](docs/pc-mylist.jpg) |
|---|---|
| Search | My List |

### 📡 Live TV

Needs a TV tuner and guide set up in Jellyfin.

- Pages for "For you", the guide as a time line, channels, recordings and scheduled recordings.
- Channel and programme pages with "Record" and "Record series" (if your account may manage Live TV).
- Player with channel number, logo, current and next programme and a channel list. Switch channels with arrow or channel keys on the TV, Page Up and Page Down or digits on the PC, and by swiping on the phone.

| ![Live TV guide with a time line](docs/pc-guide.jpg) | ![Live TV player with channel and programme information](docs/pc-livetv.jpg) |
|---|---|
| TV guide | Live TV player |

### 🛋️ TV layout

- Menu at the top, which slides away while you scroll down.
- Own home, film and series pages, categories and a search with an on-screen keyboard.
- Full-screen title page with episodes, trailer, "More like this" and a choice of audio and subtitles before you press play.
- Made for the remote control.

| ![TV home page with the menu at the top](docs/tv-home.jpg) | ![Full-screen title page on a TV](docs/tv-title.jpg) |
|---|---|
| Home page on a TV | Title page on a TV |

| ![Episode list on a TV](docs/tv-episodes.jpg) | ![TV search with an on-screen keyboard](docs/tv-search.jpg) |
|---|---|
| Episodes on a TV | Search on a TV |

<img src="docs/tv-categories.jpg" width="50%" alt="Category page on a TV">

### 📱 Phone layout

A header with "Play on a device", "Surprise me" and notifications for new titles, shortcuts to Series, Movies and Categories, and a bar at the bottom with Home, Search and **My Blokiflix**.

<p>
  <img src="docs/phone-home.jpg" width="160" alt="Home page on a phone">
  <img src="docs/phone-title.jpg" width="160" alt="Title window on a phone">
  <img src="docs/phone-search.jpg" width="160" alt="Search on a phone">
  <img src="docs/phone-my.jpg" width="160" alt="My Blokiflix page on a phone">
  <img src="docs/phone-together.jpg" width="160" alt="Watching together on a phone">
</p>

<img src="docs/phone-player.jpg" width="70%" alt="Player on a phone">

### ⚙️ Settings, sign-in and profile menu

- **Settings** on one tidy page with only what a viewer needs: picture and password, sign in a device with a code, language, playback and subtitle appearance with a preview. The other Jellyfin settings are hidden.
- **Sign-in page** in the new style, with "Forgot password" (Jellyfin's PIN method, or e-mail with Jellyfin Security) and a short welcome after signing in.
- **Profile menu** with history, watch together, play on a device, settings and sign out.
- Own drop-down lists, menus for right-click and long press, and a friendlier error page.
- In Jellyfin for Android, videos play in the web player so that you get the same controls.

| ![Settings page in the Blokiflix style](docs/pc-settings.jpg) | ![Open profile menu](docs/pc-menu.jpg) |
|---|---|
| Settings | Profile menu |

<img src="docs/pc-login.jpg" width="50%" alt="Redesigned sign-in page">

### 🌍 Languages

English, German and Italian. Blokiflix follows the display language of the Jellyfin account; every other language gets English. More are welcome (see [Translating](#translating)).

## How close is it to Netflix?

The layout and the way things behave are inspired by Netflix, so most people will feel at home at once. It is not a copy and not the real thing: it uses no material from Netflix, has no connection to Netflix, and it only shows what is in your own Jellyfin library.

## Requirements

- Jellyfin **12.1 to 12.4** (tested with 12.1.0 and 12.4.0). Other versions may work, but are untested.
- Write access to the folder of Jellyfin Web on the server.
- TV browsers from about 2018 on. Older ones simply keep the normal Jellyfin look.

## Install

Want an AI assistant to do it? Point it to [AGENTS.md](AGENTS.md).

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

| Plugin | What you get |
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

`blokiflix-top10.json` adds "Top 10" rows (at least 5 entries each):

```json
{"Movie": ["<Jellyfin item id>", "…"], "Series": ["…"]}
```

`blokiflix-trailer.json` adds missing trailers by TMDB number (series: `tv/<number>`):

```json
{"movie/10378": [{"Url": "https://www.youtube.com/watch?v=…", "Name": "Trailer"}]}
```

## Good to know

- The font *Inter* is loaded from Google Fonts. To avoid that, delete the `@import` line at the top of `src/css/00-basis.css` and build again.
- Apps that bring their own interface (for example Jellyfin for Android TV or Swiftfin) do not change. Apps that load the interface from the server do.
- Blokiflix is only an interface. It adds nothing to the server, so there is for example no way to request new titles and no admin overview.
- No intro video, films or series are included.

## Building

Edit the files in `src/`, then run `python3 build.py`. It joins them into `dist/`. The scripts are plain ES5 because TV browsers are old.

### Translating

The code contains the German texts. Each file in `src/sprachen/` translates them into one language: `w` holds whole texts, `m` holds patterns with placeholders.

1. Copy `en.json` to `<language code>.json`, for example `fr.json`, and translate the right-hand side. Keep `$1` and `{1}`.
2. Run `python3 build.py`. The new language is picked up by itself.
3. A few texts live elsewhere: `AM_TEXT` in `src/js/anmelden.js`, `EI_TEXT` in `src/js/einst.js`, `GR_TEXT` in `src/js/gruss.js`, the calls of `spW(…)` and the `data-bfl` rules in the stylesheets. Without a translation they appear in English.

## Credits and license

Blokiflix is made by **[blokify11](https://github.com/blokify11)**. Copyright © 2026 blokify11.

License: [GPL-2.0-or-later](LICENSE), like Jellyfin Web. In short:

- You may use, change and share Blokiflix for free.
- If you pass it on, changed or not, keep the copyright notices, say what you changed, and share the complete source code under the same license.
- There is no warranty.

The line "created by blokify11" in the settings and menus is the copyright notice of the interface. Please leave it in, also in your own version.

Blokiflix is an independent fan project. It is not affiliated with or endorsed by Netflix or Jellyfin; Netflix is a trademark of Netflix, Inc. Blokiflix contains no material from Netflix, no films, no series and no access to any.

The screenshots show the [Blender open movies](https://studio.blender.org/films/) (© Blender Foundation, [CC BY](https://creativecommons.org/licenses/by/4.0/)); their pictures and texts were loaded by Jellyfin from TMDB.
