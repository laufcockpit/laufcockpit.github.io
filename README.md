# Lauf-Cockpit

Persönliche Trainings-App für den Halbmarathon. Installierbare Web-App (PWA), läuft offline.

- **Daten** liegen nur auf dem Gerät (localStorage). Nichts davon ist in diesem Repo.
- **Von Claude einfügen:** Import-Codes (`LC1.…`) aus dem Chat übernehmen, auch als Link `#import=LC1.…`.
- **Woche an Claude:** Zusammenfassung der aktuellen und der Vorwoche in die Zwischenablage.
- **Backup:** Export und Import als JSON-Datei.
- **Himmel über der Bahn:** Der Kopf von Heute folgt der Tageszeit (`js/ui/himmel.js`), ohne Standortabfrage, abschaltbar unter Daten.
- **Weg zum Rennen:** Streifen auf Heute mit den Wochenkilometern bis zum Wettkampf (`js/ui/weg.js`), Richtwerte für ungeplante Wochen kommen per Import-Code (`wochenziele`).
- **Laufmodus fürs Band:** Vollbild mit Restzeit, Tempo, Steigung und nächstem Block für Einheiten mit `ablauf` (Format in `js/ablauf.js`), mit Signaltönen und auf Wunsch gesprochenen Ansagen (`js/ui/ansage.js`, Aufnahmen in `ton/`, computererzeugte Stimme von ElevenLabs).
- **Schuhe:** Kilometer, Zeit und Läufe je Paar (`js/schuhe.js`, Ansicht `js/ui/schuhe.js`), Vorschlag nach Laufart beim Eintragen, Auswahl am Lauf, Sammelzuordnung alter Läufe. Import-Code: `schuhe: [{name, fuer, start_km, richt_km, seit}]`, am Lauf `schuh: "Name"`.

Aufbau (native ES-Module, kein Build): `js/datum.js` Grundlagen, `js/store.js` Speicher, `js/modell.js` Datenmodell (Beschreibung am Dateianfang), `js/planung.js` Plan und Läufe zusammenführen, `js/rechnen.js` Auswertung, `js/import.js` Import und Backup, `js/abgleich.js` Verschlüsselung und Zusammenführen, `js/ui/` Oberfläche, `js/app.js` Start. Schriften liegen in `fonts/` (SIL Open Font License).

**Vor jedem Push:** Versionsnummer in `js/datum.js` erhöhen, dann `python3 werkzeug/stand.py`. Das Skript schreibt Version und Prüfsummen aller Dateien in `sw.js`. Der Service Worker übernimmt eine neue Version nur vollständig, ein abgebrochenes Update lässt die alte stehen.

Tests mit erfundenen Daten (brauchen python-playwright mit Chromium). `BREITE=1280` davor prüft mit Detailspalte statt Dialogen:
- `python3 tests/test_sicherheit.py`: Import, Plan-Editor, Dialoge, Speicher.
- `python3 tests/test_modell.py`: Datenmodell, Abgleich zwischen Geräten und mit den Versionen 15 und 16, Backup.
- `python3 tests/test_kalender.py`: Kalender, Verschieben, Anlegen, Ausfall, Eintragen aus dem Plan, Backup und Abgleich mit verschobenen Einheiten.
- `python3 tests/test_auswertung.py`: Tempo bei gleichem Puls, Beschwerden nach Stelle, Wochenbericht, Läufe-Tabelle, Heute, Ziel.
- `python3 tests/test_bedienung.py`: Dunkelmodus, Kontrast in beiden Darstellungen, Tastaturkürzel, Bedienung ohne Maus.
- `python3 tests/test_laufmodus.py`: Blöcke prüfen und rechnen, Lauf am Band, Pause, Neuladen, Ton, Übernahme als Lauf.
- `python3 tests/test_schuhe.py`: Schuhe anlegen, Vorschlag, Kilometer, Sammelzuordnung, Import, Backup, Abgleich mit Version 25.
