# MathFunctions Explorer 7.5.0 – Testkandidat

Vollständiger Quellcode auf Basis des hochgeladenen 7.4.0-Archivs und des technischen Teilupdates. Kein GitHub-Commit wurde vorgenommen.

## Änderungen
- Kaufstatus-Korrekturen und Regressionstests aus dem Teilupdate.
- Zufallsquiz mit Aufgabenprofilen Grundlagen, Gemischt, Darstellungen und Transfer sowie eigener Auswahl. Dies sind Aufgabentypen, keine validierten Schwierigkeitsstufen.
- Lernstand mit Fortschrittsbalken pro Funktionsklasse.
- Native Quizweitergabe als kopierbarer Code ohne öffentliche App-Website; alte Links bleiben importierbar. QR-Import erfordert einen geeigneten externen Scanner, kein eingebauter Scanner.
- Eigenständiger GitHub-Actions-Testworkflow mit Node 22.
- Pages nur für Rechtstexte; Android-Build manuell.

## Installation
1. Sicherung/Branch des bestehenden Repositorys erstellen, Archiv entpacken und Inhalte inklusive .github in den Testbranch übernehmen (nicht die ZIP-Datei selbst committen).
2. GitHub Actions: JavaScript tests prüfen. Alternativ lokal `npm ci --include=dev`, `npm test`, `npm run build`.
3. Erst nach grünen Tests in main übernehmen. Pages-Workflow manuell ausführen, um alte App-Veröffentlichung zu ersetzen. Öffentliches Repository bleibt öffentlich einsehbar.
4. iOS-Workflow und TestFlight: Kauf, Wiederherstellung, Offline-Start, abgebrochene und ausstehende Käufe, Quizcode-Import zwischen Geräten, Sprachwechsel, Fortschrittsanzeige und freie/Pro-Funktionen prüfen.

## Prüfstatus
Bestanden: check, billing, qr, codec (inkl. neuer Profil- und Offline-Code-Tests), diagnose, build. Blockiert: paths, audit, smoke, smoke:locked wegen fehlendem jsdom. Kein nativer iOS-Build und kein realer Kauf getestet. GitHub-Workflow noch nicht ausgeführt.

## Offener Umfang
Kein eigenständiger Lehrermodus, keine klassenstufenbezogenen Inhalte, keine adaptive Schwierigkeit, kein eigenständiges Prüfungstraining und keine neuen Lernpfade oder differenzierten Arbeitsblätter. Bestehende Funktionen bleiben erhalten. Dies ist ein Testkandidat, keine abschließend freigegebene App-Store-Version.
