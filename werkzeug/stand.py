"""Vor jedem Push: Versionsnummer und Prüfsummen aller App-Dateien in sw.js schreiben, modulepreload in index.html nachziehen.
Aufruf im Repo: python3 werkzeug/stand.py            (nur prüfen: python3 werkzeug/stand.py --pruefen)"""
import glob, hashlib, os, re, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
mods = sorted(glob.glob('js/**/*.js', recursive=True))
alt = open('index.html', encoding='utf-8').read(); neu = re.sub(r'(?:<link rel="modulepreload"[^\n]*\n)+', ''.join(f'<link rel="modulepreload" href="{m}">\n' for m in mods), alt)
v = re.search(r"APP_VERSION = '(\d+)", open('js/datum.js', encoding='utf-8').read()).group(1)
pruef = '--pruefen' in sys.argv
if neu != alt and not pruef: open('index.html', 'w', encoding='utf-8').write(neu)
D = ['index.html', 'app.css', 'manifest.webmanifest'] + sorted(glob.glob('fonts/*.woff2')) + sorted(glob.glob('icons/*.png')) + sorted(glob.glob('ton/*.mp3')) + mods
summe = lambda f: hashlib.sha256(neu.encode() if f == 'index.html' else open(f, 'rb').read()).hexdigest()[:16]
s = open('sw.js', encoding='utf-8').read()
t = re.sub(r"const CACHE = '[^']*';\nconst SHELL = \{.*?\n\};", lambda m: f"const CACHE = 'laufcockpit-v{v}';\nconst SHELL = {{\n" + ',\n'.join(f"  '{f}': '{summe(f)}'" for f in D) + '\n};', s, flags=re.S)
if pruef:
    ok = s == t and neu == alt; print('Stand passt' if ok else 'sw.js oder index.html ist nicht auf dem Stand der Dateien: python3 werkzeug/stand.py ausführen'); sys.exit(0 if ok else 1)
open('sw.js', 'w', encoding='utf-8').write(t); print(f'Version {v}, {len(D)} Dateien')
