#!/bin/sh
# Puts Blokiflix into Jellyfin Web (safe to run again) or removes it.
#   sh install.sh [folder of Jellyfin Web]
#   sh install.sh --uninstall [folder of Jellyfin Web]
set -e
HIER=$(cd "$(dirname "$0")" && pwd); WEG=0
if [ "$1" = "--entfernen" ] || [ "$1" = "--uninstall" ]; then WEG=1; shift; fi
WEB=$1
if [ -z "$WEB" ]; then for d in "$JELLYFIN_WEB_DIR" /usr/share/jellyfin/web /jellyfin/jellyfin-web /usr/share/jellyfin-web; do if [ -n "$d" ] && [ -f "$d/index.html" ]; then WEB=$d; break; fi; done; fi
F=$WEB/index.html
if [ ! -f "$F" ]; then echo "Jellyfin Web not found. Usage: sh install.sh /path/to/jellyfin/web" >&2; exit 1; fi
sed -i -e 's#<link id="blokiflix-css"[^>]*>##' -e 's#<script id="blokiflix-js"[^>]*></script>##' "$F"
if [ "$WEG" = 1 ]; then rm -f "$WEB/blokiflix.js" "$WEB/blokiflix.css" "$WEB/blokiflix-2fa.css" "$WEB/blokiflix-logo.png"; echo "Blokiflix removed: $WEB"; exit 0; fi
cp "$HIER/dist/blokiflix.js" "$HIER/dist/blokiflix.css" "$HIER/dist/blokiflix-2fa.css" "$HIER/dist/blokiflix-logo.png" "$WEB/"
for f in blokiflix-top10.json blokiflix-trailer.json; do if [ -f "$HIER/$f" ]; then cp "$HIER/$f" "$WEB/"; fi; done
V=$(cat "$WEB/blokiflix.js" "$WEB/blokiflix.css" | cksum | cut -d' ' -f1)
sed -i "s#</body>#<link id=\"blokiflix-css\" rel=\"stylesheet\" href=\"blokiflix.css?v=$V\"><script id=\"blokiflix-js\" src=\"blokiflix.js?v=$V\" defer></script></body>#" "$F"
grep -q 'id="blokiflix-js"' "$F" || { echo "Could not change $F" >&2; exit 1; }
echo "Blokiflix installed: $WEB"
