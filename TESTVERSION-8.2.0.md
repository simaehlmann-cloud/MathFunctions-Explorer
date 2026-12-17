# Testversion 8.2.0 – App Store: Schulversion, neue Adresse der Rechtstexte

## Auf dem Gerät prüfen (TestFlight)

### Normale App (Edition `normal`)

- [ ] Startseite: PRO-Abzeichen an quadratischen und trigonometrischen Funktionen (ohne Kauf)
- [ ] Explorer: Knopf „Code oder Link kopieren“ ist **nicht** mehr zu sehen
- [ ] Info-Bildschirm: Abschnitt „Kostenlos und Pro“ sichtbar, Kaufknopf mit Preis 3,99 €
      (sobald das Produkt in App Store Connect angelegt ist)
- [ ] Kauf, Abbruch und „Käufe wiederherstellen“ wie bisher
- [ ] „Was ist neu?“ zeigt den Eintrag 8.2.0
- [ ] Datenschutz/Impressum öffnen sich in der App (mitgelieferte Fassung, Stand Dezember 2026)

### Schulversion (Edition `schule`, eigene App)

- [ ] Kein PRO-Abzeichen, nirgends ein Kaufdialog
- [ ] Info-Bildschirm: „Schulversion: Alle Funktionen …“, kein Abschnitt „Kostenlos und Pro“,
      keine Kauf-/Wiederherstellen-Knöpfe; Versionszeile „8.2.0 · Schulversion · installierte App“
- [ ] Startseite: Karte „Über MathFunctions Explorer“ ohne „was Pro freischaltet“
- [ ] Lernpfade: alle Schritte offen
- [ ] Unter dem App-Icon steht „MathFunctions“ (wie die normale App); beide Apps lassen sich
      nebeneinander installieren

## Automatisch geprüft (`npm test`)

- `check.mjs`: Ausgabe `standard` im Repo, Suchtexte für `make-schule.mjs` genau einmal,
  Web-Rechtstexte in `docs/` aktuell, keine Verweise auf die alte Web-Adresse, Store-Texte
  innerhalb der Längengrenzen
- `smoke.mjs`/`smoke.mjs locked`: „Link kopieren“ nur im Browser
- `schule-test.mjs`: Umbau, zweiter Umbau bricht ab, Selbsttest und Klickdurchlauf der
  Schulversion, Build ohne Kauf-Plugin

## Nachtrag: Vorschau der Gratisversion (für Käufer)

TestFlight-Käufe lassen sich nicht zurücksetzen. Deshalb (wie bei Zirkelwerk):

- Info (ⓘ) → **fünfmal in 3 s auf die Versionszeile** tippen → Rückfrage → Vorschau
- Die App verhält sich wie ohne Kauf: PRO-Abzeichen, Kaufdialog, Kaufen/Wiederherstellen
- Gespeicherter Kauf bleibt; Ende: oranger Knopf unten, „Käufe wiederherstellen“, Kauf oder Neustart
- Nicht in der Schulversion, nicht ohne Kauf
- [ ] Auf dem Gerät: Vorschau starten, Kauf mit Sandbox-Konto ausführen → Vorschau endet, Pro aktiv
