# 7.5.1 – Bedienbarkeit (Testkandidat)

- Explorer und Nebengraphen: Doppelklick-Zoom entfernt. Zoomknöpfe, Tastatur, Mausrad und Zweifingergeste bleiben erhalten. CSS touch-action: manipulation unterbindet den üblichen Seiten-Doppeltipp-Zoom, ohne den Pinch-Zoom global abzuschalten.
- Eigene Quizze: Import über app-eigenen Dialog statt window.prompt. Codes und Links werden wie zuvor dekodiert; Leerzeichen am Rand werden entfernt. Ungültige Eingaben bleiben zur Korrektur stehen.
- Zufallsquiz: Beim Öffnen wird zum Anfang des Einstellungsbereichs gescrollt.
- Neue Regressionstests für Doppelklick, Aufgabenprofil und Quizimport in tools/smoke.mjs.

## Prüfung
Lokal bestanden: check, billing, qr, codec (400 Zufallsquizze), diagnose, build. Smoke-Testdatei syntaktisch geprüft. paths, audit, smoke und smoke:locked sind wegen nicht installierbarem jsdom lokal nicht verifiziert. GitHub Actions muss diese ausführen. npm-Sicherheitsmeldungen sind noch nicht bewertet; keine unkontrollierten Dependency-Upgrades vorgenommen.

## TestFlight
1. Im Explorer und in Nebengraphen doppeltippen; Ausschnitt darf sich nicht ändern. Pinch und Zoomknöpfe weiterhin prüfen.
2. Eigene Quizze öffnen (Pro), Zufallsquiz erzeugen, Profile wechseln und Quiz speichern.
3. Quiz aus Link laden: ungültigen Code, gültigen Code, Link, Abbrechen und Zurück testen.
4. Kauf, Wiederherstellung, Neustart und Offline-Nutzung mit Sandbox-Konto prüfen.

Pädagogische Erweiterungen (Lehrermodus, Arbeitsblattgenerator usw.) sind nicht Teil dieses Stabilitätsupdates.
