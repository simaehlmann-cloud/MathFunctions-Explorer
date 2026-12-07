# Testversion 7.6.0
Basis: 7.5.2, geänderte Dateien mit GitHub main abgeglichen. Nur Update-Dateien übernehmen; insbesondere js/paths.js nicht ersetzen.

Unter Eigene Quizze: Lehrermodus, benannte Zufallsquizze, pro gespeichertem Quiz getrennte HTML-Arbeitsblätter und Lösungsblätter. Graphen werden als PNG eingebettet. HTML ist offline und im Browser druckbar. Auf iOS über das vorhandene Teilen-Menü exportieren; native PDF-Erzeugung ist nicht enthalten. Pro-Berechtigungen bleiben erhalten.

TestFlight: eigenes Quiz und Zufallsquiz erstellen, Titel speichern, beide Dateien exportieren, in Dateien sichern und öffnen, drucken, Graphen und Lösungen vergleichen, Deutsch/Englisch, kostenlose Version und bestehende Lernpfade prüfen. Kein Schülerkonto, keine Server, keine neue Datenerfassung.

Lokale Tests: check, billing, qr, codec (inkl. Exportstruktur), diagnose, build erfolgreich. paths, audit, smoke und smoke:locked wegen fehlendem jsdom nicht ausführbar. iOS-Export noch nicht auf Gerät geprüft. Sicherheitsprüfung der npm-Abhängigkeiten bleibt offen.
