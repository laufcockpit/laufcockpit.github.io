# Lauf-Cockpit

Persönliche Trainings-App für den Halbmarathon. Installierbare Web-App (PWA), läuft offline.

- **Daten** liegen nur auf dem Gerät (localStorage). Nichts davon ist in diesem Repo.
- **Von Claude einfügen:** Import-Codes (`LC1.…`) aus dem Chat übernehmen, auch als Link `#import=LC1.…`.
- **Woche an Claude:** Zusammenfassung der aktuellen und der Vorwoche in die Zwischenablage.
- **Backup:** Export und Import als JSON-Datei.

Aufbau (native ES-Module, kein Build): `js/datum.js` Grundlagen, `js/store.js` Speicher, `js/modell.js` Datenmodell (Beschreibung am Dateianfang), `js/rechnen.js` Auswertung, `js/import.js` Import und Backup, `js/abgleich.js` Verschlüsselung und Zusammenführen, `js/ui/` Oberfläche, `js/app.js` Start. Neue Dateien unter `js/` gehören in `sw.js` (SHELL) und als `modulepreload` in `index.html`.

Tests mit erfundenen Daten (brauchen python-playwright mit Chromium):
- `python3 tests/test_sicherheit.py`: Import, Plan-Editor, Dialoge, Speicher.
- `python3 tests/test_modell.py`: Datenmodell, Abgleich zwischen Geräten und mit Version 15, Backup, gleiche Anzeige wie Version 15.
