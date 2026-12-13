# MathFunctions Explorer 8.1.0 – Release-Kandidat (App Store)

Grundlage: GitHub `main`, Commit e2ca5ce692330c08639d941ec271cf94c17ff654 (8.0.0, TestFlight positiv).

## Einspielen

Dateien aus update.zip mit gleichem relativem Pfad ersetzen (inkl. `tools/`). Danach `npm ci && npm test`.
Version 8.1.0 / Build 80100.<Laufnummer>. In App Store Connect die noch nicht eingereichte Version auf **8.1.0** umbenennen
(oder neue Version 8.1.0 anlegen) und den In-App-Kauf mit dieser Version einreichen.

## Änderungen

**Fehler**
- iPhone quer: Die Zoom-/Vollbild-Knöpfe des Explorers rutschten aus dem Koordinatensystem an den rechten Bildschirmrand
  und lagen über der Seitenleiste (CSS `position:static` im Querformat-Block). Jetzt wieder im Graphen.
- Arbeitsstand des Explorers wurde erst 1,4 s nach der letzten Änderung gesichert. Wer die App sofort wegwischte, verlor die
  letzte Eingabe. Jetzt sofortiges Sichern bei `visibilitychange`/`pagehide`.
- `npm run smoke:locked` schlug in 8.0.0 an genau dieser Stelle fehl (2 von 359); der Test prüft jetzt das Sichern beim Wegschalten.
- Lernpfad-Übung: Ein im ersten Versuch falscher, im zweiten Versuch korrekt gelöster Auftrag erzeugte trotzdem eine
  Wiederholungsempfehlung am Ende. Jetzt nur bei endgültig falscher Antwort.

**Lernpfade als Schwerpunkt**
- Startseite: Lernpfade stehen ganz oben – große Karte „Lernpfad starten“ bzw. „Weiterlernen: … / Als Nächstes: Schritt n“
  und je Funktionsklasse ein Knopf mit Fortschritt. Darunter „Frei erkunden“ mit den Funktionskarten.
- Übersicht: Klassenwahl als Kacheln mit Fortschritt (z. B. 2/6), „Lernpfad beginnen/Weiterlernen“ steht über der Schrittliste,
  „Fortschritt zurücksetzen“ erscheint erst, wenn es Fortschritt gibt.
- Entdecken: Der aktuelle Auftrag samt Tipp, Rückmeldung und Knöpfen steht in einem Kasten **über** dem Graphen. Am Telefon
  lagen Auftrag und „Erledigt!“ bisher unterhalb von Graph und Reglern außerhalb des Bildes.
- Entdecken: Nach dem Tipp lässt sich ein Auftrag überspringen (keine Punkte im Entdecken; beim Alleinlernen soll niemand
  hängenbleiben). Übersprungene Aufträge sind markiert, werden beim Fortsetzen mitgesichert und streng geprüft.
- Phasenleiste am Telefon in einer Zeile; Textantworten (Wahr/Falsch, Beschreibungen) in der Oberflächenschrift.

**Zweite Prüfrunde (Quiz, Lehrermodus, Prüfung, PDF, Englisch, Dunkelmodus)**
- PDF-Arbeitsblatt, Lösungsblatt, Prüfungsauswertung, Ergebnis kopieren: „3^x“ (Taschenrechner-Schreibweise) jetzt als 3ˣ.
- Lösungsblatt: gerundete Werte mit höchstens zwei Nachkommastellen und „≈“ (vorher z. B. „2,333333“).
- PDF: Ankreuzfelder einer Aufgabe rutschen nicht mehr auf die nächste Seite.
- Tangens-Gleichungen: π-Schreibweise und eine Klammer – „tan(x − π/4)“ statt „tan((x − 0,79))“, „tan(x)“ statt „tan((x − 0))“.
- Lineare Gleichung mit m = 0 (kommt als Ablenker vor): „f(x) = 4“ statt „f(x) = 0·x + 4“.
- Fehlersuche Sinus: Periode in π (4π statt 12,57), Verschiebung c in π.
- Prüfung: gewählte Antwort bleibt sichtbar markiert (neutral, ohne Richtig/Falsch). Auswertung liest sich klar:
  „Falsch · Lösung: …“ statt „Nicht ganz. Richtig ist: — Lösung: …“, Lösung wird nicht mehr abgeschnitten.
- Wahr/Falsch-Aussagen mit Hochzahlen werden hochgestellt angezeigt; Wahr/Falsch in Oberflächenschrift.
- Punkt verfolgen auf der π-Achse (Lernpfad Sinus, Explorer): Beschriftung „(π/6 | 0,5)“ statt „(0,52 | 0,5)“.
- Kopfzeile auf iPhone SE/mini (375 pt) und SE 1. Gen. (320 pt) wieder einzeilig (vorher zweizeilig, bei 320 pt 2 px
  seitlich verschiebbar). Beamer-Knopf am Telefon ausgeblendet.
- PDF: Die erste Antwortzeile unter einem Graphen überlappte den unteren Bildrand (Text wird auf der Grundlinie gesetzt).
- Ablenker mit Streckfaktor 0 („0·3ˣ + 1“) werden nicht mehr erzeugt (entstand bei a = −1 durch „knapp daneben“).
- Englisch: alle Schlüssel vorhanden, keine deutschen Reste; eine missverständliche Erklärung (negatives a) präzisiert.
- Dunkelmodus: Startseite, Lernpfad, Lehrermodus, Üben geprüft – ohne Befund.

## Prüfungen (ausgeführt)
- `npm test` vollständig: check, billing, qr, codec, diagnose, paths, audit, smoke (779/779), smoke:locked (359/359). `npm run build`.
- PDFs (linear EN, quadratisch, exponentiell, trigonometrisch DE) erzeugt, mit pdfinfo (A4) geprüft und als Bild angesehen.
- Breiten 320/360/375/390 px: Kopfzeile einzeilig, kein seitliches Verschieben.
- Chrome-Screenshots 390×844, 844×390, 1024×1366: Startseite, Übersicht, Entdecken mit Tipp, Explorer – keine Konsolenfehler.
- Nicht ausgeführt: nativer Xcode-Build, StoreKit-Kauf. Bitte im TestFlight-Build prüfen.

## TestFlight-Kurzcheck 8.1.0
1. Startseite: Lernpfad-Bereich oben, Fortschritt je Klasse stimmt nach einem bestandenen Schritt.
2. Lernpfad Schritt 1: Auftrag über dem Graphen, „Erledigt!“ sichtbar ohne Scrollen, Tipp → Überspringen.
3. iPhone quer im Explorer: Zoomknöpfe im Graphen.
4. App mitten im Explorer wegwischen und neu starten: Parameter und Ausschnitt bleiben.
5. Ohne Kauf: Pro-Abzeichen wie bisher; Kauf/Wiederherstellen.
