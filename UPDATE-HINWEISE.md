# Teilupdate für 7.4.0
Basis: 3ec8a88cbb4fdc4c3a03178fab8f240167ac1a09.
Dateien mit gleicher relativer Pfadangabe ersetzen; tools/billing-test.mjs neu hinzufügen. Diese Hinweise nicht zwingend ins Repo übernehmen. Version bewusst unverändert; vor Release Buildnummer erhöhen.

## Änderungen
- Billing: veraltete Statusantworten können einen gerade bestätigten Kauf nicht mehr überschreiben. Ungültige Antworten ändern die Lizenz nicht. Statusabfragen während Kauf/Wiederherstellung werden nachgeholt. Neuer Regressionstest in npm test.
- Android: nur manueller Workflow, keine automatischen Builds bei Push.
- Pages: nur manueller Workflow; veröffentlicht nur Rechtstexte, Über-Seite und Icons. In GitHub Actions den Pages-Workflow manuell ausführen, um die bisherige Veröffentlichung zu ersetzen. Bei öffentlichem Repository bleibt der Quellcode öffentlich; für echten Schutz Repository privat machen und Pages-Konfiguration prüfen. Alte Browser-Caches können weiter existieren. Browser-App bleibt lokal unverändert. Links und Rechtstexte vor Veröffentlichung prüfen.

## Prüfung
Erfolgreich: npm run check, billing, qr, codec, diagnose, build. Nicht vollständig ausführbar: paths, audit, smoke, smoke:locked, da jsdom nicht installiert werden konnte. Auf eigenem Rechner npm ci und npm test ausführen. Kein nativer iOS-Build oder StoreKit-Test durchgeführt. In TestFlight Kauf, Abbruch, ausstehende Bestätigung, Wiederherstellung, Erstattung und Offline-Neustart testen. Produkt-ID unverändert.

## Noch offen
Didaktische Erweiterungen (Lehrer-Aufgabenpakete, Lernstandsübersicht, weitere Lernpfade), vollständiges Architekturreview, native StoreKit-Prüfung, App-Store-Metadaten und Datenschutzprüfung. Dieses Paket ist ein Teilupdate, keine Releasefreigabe.
