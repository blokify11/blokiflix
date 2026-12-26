#!/usr/bin/env python3
"""Baut dist/blokiflix.js, dist/blokiflix.css und dist/blokiflix-2fa.css aus src/. Aufruf: python3 build.py"""
import json, os
HIER = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HIER, 'src'); DIST = os.path.join(HIER, 'dist')
# Reihenfolge ist wichtig: spätere Bausteine ersetzen Funktionen gleichen Namens, auswahl.js muss vor allen mit eigenen Tastatur-Listenern stehen
BAUSTEINE = """sprache nummer auswahl bisher vorspann spulen pause naechste filmende schlaf mobil kopf suche karte liebe person fenster verlauf anmelden
sammlung livetv ltreiter ltseite sender liste laden zahnrad bilder banner aufziehen geraet gruppe einst app gruss rest tv-menue tv-suche tv-seiten tv-live""".split()

def lies(*pfad):
    with open(os.path.join(SRC, *pfad), encoding='utf-8') as f: return f.read()

def main():
    os.makedirs(DIST, exist_ok=True)
    sprachen = {f[:-5]: json.loads(lies('sprachen', f)) for f in sorted(os.listdir(os.path.join(SRC, 'sprachen'))) if f.endswith('.json')}
    js = lies('js', 'kern.js').replace('  /*@@BAUSTEINE@@*/\n', '\n'.join(lies('js', b + '.js') for b in BAUSTEINE)).replace('@@SPRACHEN@@', json.dumps(sprachen, ensure_ascii=False, separators=(',', ':')))
    css = '\n'.join(lies('css', f) for f in sorted(os.listdir(os.path.join(SRC, 'css'))) if f.endswith('.css'))
    for name, text in (('blokiflix.js', js), ('blokiflix.css', css), ('blokiflix-2fa.css', lies('zweifa', 'zweifa.css'))):
        with open(os.path.join(DIST, name), 'w', encoding='utf-8') as f: f.write(text)
        print('dist/%s  %d KB' % (name, len(text.encode()) // 1024))

if __name__ == '__main__': main()
