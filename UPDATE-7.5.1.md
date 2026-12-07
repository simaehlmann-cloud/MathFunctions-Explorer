# Update 7.5.1 – TestFlight

Nur die enthaltenen Dateien unter ihrem jeweiligen Pfad im Repository ersetzen. Keine Dateien löschen. GitHub wurde nicht geändert.

- Quizimport und Quizlöschung: App-eigene Dialoge, Fehler bei ungültigen Codes und Speicherfehlern.
- Lernpfad-Reset: eigener Bestätigungsdialog.
- Doppelklick-Zoom im Explorer entfernt; CSS unterbindet Doppeltipp-Zoom, Graphgesten bleiben.
- Version 7.5.1, Basis-Buildnummer 70501 (iOS-Workflow ergänzt Laufnummer).
- Smoke-Tests um Import und Löschen erweitert und Reset angepasst.

Geprüft: JavaScript-Syntax, check, billing, qr, codec (400 Zufallsquizze), diagnose, build erfolgreich. paths, audit, smoke und smoke:locked nicht ausführbar: jsdom fehlt; npm-Installation nicht möglich. Kein nativer iOS-Build/StoreKit-Test.

Vor Veröffentlichung: GitHub Actions JavaScript tests prüfen; TestFlight auf iPhone/iPad: gültiger Code, alter Link, ungültiger Code, Abbruch, Löschen, Lernpfad-Reset, Doppeltipp, Graph-Pinch, Plus/Minus, Sprachwechsel, Kauf und Wiederherstellung testen.
