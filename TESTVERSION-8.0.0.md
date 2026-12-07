# MathFunctions Explorer 8.0.0 – Release-Kandidat

Grundlage: bereitgestelltes vollständiges Repository 7.7.0 (ZIP-Stand 2e121fe78cf02090dd94d321ea64fa3344518a95). Keine Änderungen am entfernten Repository.

## Einspielen

Alle Dateien des Update-ZIP mit ihrem relativen Pfad im bestehenden Repository ersetzen bzw. hinzufügen. Insbesondere **.github/workflows/ios.yml** und **.github/workflows/tests.yml** (versteckter Ordner) nicht vergessen. Die gleichnamige ios.yml im Wurzelverzeichnis ist die synchronisierte Kopie, nicht der aktive Workflow. Die übrigen Dateien, Plugins, Ressourcen und Lernpfade bleiben im Repository. Keine dist/- oder node_modules/-Dateien hochladen. Paketmanifest und Lockdatei gehören zusammen. Erst nach grünen automatischen Tests den iOS-Workflow auf main manuell über Run workflow starten. Der automatische Push-Build lädt wie bisher nicht zu Apple hoch.

## Funktionen

- Kompaktere mobile Oberfläche, aufklappbare Lehrereinstellungen, kurze Wege zu Export und Training, sichtbare Quiz-Aktionsleiste und Querformat-Anpassung. Scrollen bleibt bei langen Aufgaben und kleinen Displays möglich.
- Üben: adaptives Training, Kompetenzübersicht nach Darstellungsform und Aufgabentyp, Empfehlung nach bisherigem Erfolg. Neue lokale Daten unter mfe:skills:v1; bisherige Fortschrittsdaten bleiben bestehen. Die Auswertung lernt erst aus ab 8.0.0 beantworteten Aufgaben. Fortschritts-Reset löscht beide Datensätze.
- Lehrermodus: drei Aufgabenprofile, zusätzlich drei Schwierigkeitsstufen (Parameter- und Zahlenkomplexität; keine empirisch kalibrierte Klassenstufennorm), Aufgaben ohne exakte Wiederholung, 3–30 Aufgaben, Vorschau, speichern und PDF-Export. Bei zu kleiner Aufgabenauswahl kann die Erzeugung fehlschlagen; Profil/Anzahl anpassen.
- Prüfung: direkt unter Üben (10 Minuten) oder im Lehrermodus (ohne Limit, 5, 10, 20, 45 Minuten). Keine zweite Chance, keine Korrekt-/Falsch-Markierung oder Punktzahl währenddessen. Ergebnisse und Lösungen am Ende, Wiederholung falscher oder unbeantworteter Aufgaben. Keine manipulationssichere Prüfung, keine Wiederaufnahme nach vollständigem App-Neustart.
- Arbeitsblätter/Lösungen: separat, A4, offline, Graphen eingebettet; PDF-Dateien entstehen aus hochauflösenden gerasterten Seiten (Text nicht auswählbar oder screenreader-tauglich). iOS verwendet bestehendes Teilen-Plugin.
- Pro-Berechtigungen und Produkt-ID bleiben unverändert. Root-NPM-Entwicklungsabhängigkeiten bereinigt, da die Workflows Cordova in einem separaten Projekt erzeugen; neue Audit-Berichte für Web/Test-Abhängigkeiten und natives Cordova-Projekt. Importprüfung für ungültige Funktionskennungen gehärtet.
- Xcode-Runner xcode-27; Prüfung auf Xcode und iOS-SDK 27; Cordova iOS 8.2.0; Mindest-iOS 15 bleibt eingestellt. Noch kein nativer Build in dieser Umgebung.

## Tatsächlich ausgeführte Prüfungen

- node --check für geänderte JS-Dateien und smoke.mjs; git diff --check.
- npm run check (1220 Übersetzungsschlüssel je Sprache, 275 HTML-IDs), billing, qr (24 Referenzcodes, 8 Grenzfälle), codec (400 Zufallsquizze, neue Kompetenz-, Schwierigkeits-, Import- und PDF-Strukturtests), diagnose und build (27 Dateien): bestanden.
- Chromium bei 390 × 844: Navigation, Lehrermodus, 10 Aufgaben mit hoher Schwierigkeit, Arbeitsblatt/Lösungs-PDF, Prüfung mit versteckter Rückmeldung, Ergebnisliste, adaptives Training und Kompetenzanzeige, Explorer ohne horizontales Überlaufen. Browser und simuliertes iOS mit Pro-Sperre/Freischaltung bestanden. Native Teilen-Schnittstelle simuliert, kein realer StoreKit-Kauf.
- Beide erzeugten PDFs mit pdfinfo geprüft: A4, Beispielaufgabenblatt 4 Seiten und Lösungsblatt 1 Seite.
- Nicht ausgeführt: vollständige jsdom-Tests (paths, audit, smoke, smoke:locked), aktueller npm-Sicherheitsaudit und nativer Xcode-Build. Grund: npm-Registry in der lokalen Umgebung nicht erreichbar, jsdom-Abhängigkeiten nicht vollständig im Cache. Neue Tests in codec und smoke hinzugefügt. GitHub muss die vollständige Kette ausführen. Die Audit-Schritte speichern Berichte und warnen, blockieren aber nicht den TestFlight-Build. Vor App-Store-Freigabe Befunde prüfen und beheben, nicht nur den grünen Build betrachten.

## TestFlight – Freigabecheck

1. Installieren über bisherigen TestFlight-Build, Versionsanzeige 8.0.0; bestehende Quizze, Fortschritte, Einstellungen prüfen.
2. Auf kleinem iPhone und iPad Hoch-/Querformat testen: Explorer, Regler, Graph verschieben und Pinch-Zoom, Doppeltipp ohne Seitenzoom, lange Aufgaben, große Schrift und VoiceOver. Keine vollständige Barrierefreiheitsprüfung erfolgt.
3. Üben: normale Aufgaben korrekt/falsch beantworten, Kompetenzwerte prüfen, adaptives Training starten. Profil und Schwierigkeitsstufe im Lehrermodus variieren.
4. Prüfung: Zeitablauf, normales Ende, Hintergrund/Zurückkehr, richtige/falsche und unbeantwortete Aufgaben, Wiederholung, Lösungen erst am Ende prüfen.
5. Lehrermodus: 3 und 30 Aufgaben, verschiedene Funktionsklassen, deutsche und englische Bezeichnungen. Beide PDFs in Dateien speichern, öffnen, drucken und weitergeben. Inhalt und Ergebnisse kontrollieren.
6. Ohne Kauf: Pro-Sperren. In TestFlight: echter Sandbox-Kauf, Abbruch, Wiederherstellen, Neustart und Offline-Berechtigung, möglichst auch iPad testen. Preis und Produkt-ID in App Store Connect prüfen.
7. GitHub: vollständiges npm test, npm-audit-web und npm-audit-native, Xcode-27/SDK-Prüfung, Cordova-Installation, signierter Build. Erst wenn erfolgreich, manuell hochladen.

## App Store – verbleibende Freigaben (außerhalb des Quellcodes)

- Nicht verbrauchbarer einmaliger In-App-Kauf de.wisdompeak.mathfunctions.pro in App Store Connect, Preise/Verträge/Steuern/Bankverbindung und Review-Informationen. Ersten In-App-Kauf zusammen mit neuer App-Version einreichen, sofern noch nicht freigegeben.
- App-Store-Texte, Screenshots für unterstützte Geräte, Altersfreigabe, Support- und Datenschutzerklärungs-URL, Export-Compliance und Datenschutzangaben anhand der tatsächlichen App-Konfiguration kontrollieren. Keine ungeprüften Accessibility-Angaben machen. Review-Notiz zur Offline-Funktion und zum Pro-Kauf; kein Login erforderlich.
- Kein Android-Release vorgesehen; die Android-Konfiguration bleibt bestehen. Kein öffentlich beworbener Browserlink. Signatur-Secrets nicht verändern oder weitergeben.
- Veröffentlichung erst nach erfolgreicher TestFlight-Prüfung und Auswertung der Sicherheitsberichte. Dieser Stand ist ein Release-Kandidat, keine bestätigte App-Store-Freigabe.
