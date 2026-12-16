# MathFunctions Explorer v8

Interaktiver Funktionenplotter für den Mathematikunterricht, Klasse 7 bis 13.
Läuft vollständig im Browser oder als App für iPhone, iPad und Android —
ohne Server, ohne Konto, ohne einen einzigen Netzwerkzugriff im laufenden
Betrieb (außer dem freiwilligen In-App-Kauf über Apple).

---

## Schnellstart

```bash
python3 -m http.server 8000     # oder: npm run serve
```

Dann `http://localhost:8000` öffnen. Ein Doppelklick auf `index.html`
funktioniert auch (`file://`), nur ohne Service Worker.

---

## 8.2.0 – App Store: Schulversion, privates Repo

- **Schulversion** als eigene App `de.wisdompeak.mathfunctions.schule` (Muster Zirkelwerk):
  fester Kaufpreis, alles frei, kein In-App-Kauf, kein StoreKit. Grund: Apple School Manager
  kann keine In-App-Käufe. `js/licence.js` hat dafür `EDITION` ('standard' im Repo);
  `tools/make-schule.mjs` stellt im iOS-Workflow (Eingabe *edition* = `schule`) um.
  `npm run schule` baut eine Kopie um und prüft sie (Selbsttest, Klickdurchlauf, Build).
- **Repo wird privat.** Rechtstexte liegen deshalb im öffentlichen Repo
  `simaehlmann-cloud.github.io` unter `rechtliches/mathfunctions/`
  (`npm run legal` → `docs/rechtliches/mathfunctions/`, `check.mjs` prüft den Gleichstand).
  `pages.yml` ist entfallen; die Web-Fassung der App gibt es nicht mehr.
- In der App entfällt „Code oder Link kopieren“ (ein Link führte auf die Web-Fassung).
  Quizze gehen wie bisher per Code oder QR-Code weiter.
- iOS-Workflow nur noch von Hand (private Repos: macOS-Minuten zählen zehnfach).
- **Store:** Texte DE/EN für beide Apps in `store/` (`npm run store:texte`), Screenshots
  und Vorschauvideos mit `tools/store-medien/`. Ablauf in [store/README.md](store/README.md).

## 8.1.0 – Lernpfade als Schwerpunkt

Lernpfade stehen ganz oben auf der Startseite (Weiterlernen-Karte, Fortschritt je
Klasse), der aktuelle Auftrag steht über dem Graphen, Aufträge lassen sich nach dem
Tipp überspringen. Fehlerbehebungen: Zoomknöpfe im iPhone-Querformat, sofortiges
Sichern des Arbeitsstands beim Wegschalten. Siehe [TESTVERSION-8.1.0.md](TESTVERSION-8.1.0.md).

## 8.0.0 – Release-Kandidat

Kompaktere Bedienung auf kleinen Displays, adaptives Training und lokale
Kompetenzübersicht, Aufgabenprofile mit drei Schwierigkeitsstufen,
Prüfungstraining mit optionaler Zeitbegrenzung und Lösungen erst am Ende,
separate A4-PDF-Arbeitsblätter und Lösungsblätter. Xcode 27 und Cordova iOS
8.2.0 sind im iOS-Workflow vorgesehen. Freigabe erst nach den Prüfungen in
[TESTVERSION-8.0.0.md](TESTVERSION-8.0.0.md).

## 7.5.1 – Bedienbarkeit

Doppeltipp-Zoom entfernt; Quizimport über einen app-eigenen Dialog.

## 7.5.0 – Testkandidat

Aufgabenprofile, Lernstandsbalken, native Quizcodes und eigenständiger Testworkflow. Siehe [Testhinweise](TESTVERSION-7.5.0.md).

## 7.4.0 – Vor dem App Store: Schnupperpfad, Fortsetzen, Ergebniscode

- **Kostenlos ausprobieren:** Der Lernpfad zu linearen Funktionen ist ganz frei,
  von jedem anderen Pfad der erste Schritt (`FREE_PATHS`, `FREE_FIRST_STEP` in
  `js/paths.js`). Gesperrte Schritte tragen das PRO-Abzeichen und öffnen den
  Kauf-Dialog.
- **Fortsetzen:** Ein unterbrochener Schritt (Phase, Reglerwerte, Aufträge,
  Übungsrunde samt Punkten) wird unter `mfe:lesson` gesichert, beim Öffnen
  streng geprüft (`sanitizeLesson`) und bis zu 14 Tage angeboten.
- **Ergebnis für die Lehrkraft:** Knopf in der Übersicht zeigt einen Code wie
  `Q-0G7S-C954-0` samt QR-Code (Pfad, geschaffte und übersprungene Schritte,
  Punkte, Datum; Luhn-mod-36-Prüfziffer gegen Tippfehler). Unter „Für
  Lehrkräfte: Ergebniscode prüfen“ entschlüsselt die App ihn wieder. Kein
  Server – und bewusst kein Fälschungsschutz, es ist ein Lernnachweis.
- **π-Einrasten:** Verschiebung c bei Sinus und Tangens rastet auf π/4-Vielfachen
  ein, das Zahlenfeld zeigt dann π/2 statt 1,5708. Sinus-Steckbrief: `T = π`.
- **CSP:** `frame-ancestors` aus dem meta-Tag entfernt (wird dort ignoriert und
  erzeugte eine Konsolenwarnung).
- Tests: `paths-test` prüft alle 3ⁿ Kombinationen je Pfad im Roundtrip und
  jeden einzelnen Tippfehler; `smoke` spielt Code-Dialog und Prüffeld durch.

## 7.3.0 – Lernpfade für alle vier Hauptklassen

Neben den quadratischen Funktionen gibt es jetzt Lernpfade für
**lineare Funktionen** (6 Schritte: proportionale Funktion und Steigung,
y-Achsenabschnitt, m·x + b, Gleichung aus zwei Punkten, Nullstellen, zwei
Geraden), **Exponentialfunktionen** (4 Schritte: bˣ, Anfangswert, Wachstum und
Abnahme in Prozent, Verschiebung und Asymptote) und **trigonometrische
Funktionen** (6 Schritte: sin(x), Amplitude, Periode, Verschiebung in x und y,
alles zusammen; Achse und x-Regler in π).

Die Übersicht öffnet mit der Klasse, die zuletzt im Explorer offen war.
Neu in der Engine: π-Schreibweise in Aufgaben, g(x) als zweite Gerade,
Hilfslinien im Entdecken (Steigungsdreieck, Asymptote, Mittellinie).

`npm run paths` prüft jetzt alle vier Pfade: 24 Schritte, 73 Aufträge (bei vier
freien Reglern über 14 Mio. Rasterstellen), 48 000 erzeugte Aufgaben, jede
Aufgabenart unabhängig nachgerechnet. `smoke.mjs` spielt alle 24 Schritte über
die Oberfläche durch.

---

## 7.2.0 – Lernpfade zum selbstständigen Lernen (Pro)

Neue Karte „Lernpfade“ auf der Startseite. Ein Lernpfad führt Schritt für
Schritt durch eine Funktionsklasse, in der Reihenfolge der Westermann-Lehrwerke.
Jeder Schritt hat vier Phasen:

1. **Vermuten** – Frage vor dem Ausprobieren, ohne Punkte (Predict-Observe-Explain).
2. **Entdecken** – nur der neue Parameter ist frei; Aufträge („Scheitelpunkt
   S(0 | 3)“) werden beim *Loslassen* des Reglers geprüft, nicht beim
   Vorbeiziehen. Am Ende wird die Vermutung aufgelöst.
3. **Merken** – Merkkasten.
4. **Üben** – fünf gemischte Aufgaben, bestanden ab 4 Punkten; zweiter Versuch
   halber Punkt. Fehlvorstellungen (über `diagnose.js`) verweisen auf den
   Schritt, der den Parameter eingeführt hat.

Gesperrte Schritte lassen sich „direkt testen“ (Einstufung): Wer besteht,
überspringt die Schritte davor. Fortschritt nur lokal (`mfe:paths`).

Pilot: **Quadratische Funktionen**, 8 Schritte – Normalparabel, x² + e,
(x − d)², (x − d)² + e, a·x², Scheitelpunktform, Normalform/quadratische
Ergänzung, Nullstellen. Die Reihenfolge steht ganz unten in
`js/paths-quadratic.js` und lässt sich dort umstellen.

Aufbau: `js/paths.js` ist die Engine (ohne Inhalte), jede Klasse bekommt eine
eigene Inhaltsdatei, die sich mit `MFE.paths.register()` anmeldet. Texte unter
`lp.*` in `js/i18n.js`; Parameter stehen dort als `{a}`, `{d}`, `{e}` und
übernehmen die selbst gewählten Buchstaben.

`tools/paths-test.mjs` (`npm run paths`) prüft erschöpfend: jeder Auftrag ist
auf dem Reglerraster erreichbar, 16 000 erzeugte Aufgaben werden unabhängig
nachgerechnet, beide Sprachen ohne Platzhalterreste, Fortschritt und fremde
Speicherdaten. `tools/smoke.mjs` spielt alle acht Schritte über die Oberfläche
durch.

---

## 7.1.1 – Dunkles Farbschema

Rückmeldung vom iPad im Dunkelmodus: alles sehr blau und düster. Der Grund ist
jetzt Graphit statt Nachtblau, damit die Klassenfarben nicht im Blau
untergehen. Karten und Flächen tragen im Dunkeln deutlich mehr Klassenfarbe
(`--tint-pct`, `--soft-pct`, `--line-pct`), die Karten haben einen Verlauf.
Hauptknöpfe wie „Tabelle berechnen“ stehen auf der Funktionsseite in der
Klassenfarbe statt im festen Hellblau.

---

## 7.1.0 – Farbe, Graph im Mittelpunkt, Vollbild

**Startseite.** Vier große Karten für die Klassen der Mittelstufe (linear,
quadratisch, exponentiell, trigonometrisch), jede in eigener Farbe, dazu die
Karte „Weitere Funktionen“. Sie klappt auf derselben Seite Ganzrational,
Logarithmus, Wurzel, Betrag und Gebrochenrational auf. Die Reihenfolge ist
fest; gesperrte Klassen tragen in der iOS-App ohne Kauf nur das
Pro-Abzeichen und rutschen nicht mehr ans Ende. Das Auswahlmenü ist entfallen.
Neu ist die Karte „Üben“. Zielgruppe jetzt „Klasse 7 bis 13“.

**Klassenfarben.** Sie färben nur den Rahmen: Karten, Reiterleiste,
Abzeichen, Überschriften, Knöpfe (`--c-*`, `--ink-*` in `style.css`). Kurve und
Parameter behalten ihre festen, auf Farbfehlsichtigkeit geprüften Farben.

**Voreinstellungen.** Zu Beginn ist alles aus außer „Gleichung mit Zahlen“
(vorher „Term mit Zahlen zeigen“), auch die Wertetabelle daneben und die
Hilfslinien. Eine Klasse, die auf der Startseite gewählt wird, beginnt immer
mit diesen Voreinstellungen; wer die App nur kurz verlässt, behält seinen
Stand. Bestehende Installationen werden einmalig umgestellt (`SETTINGS_REV`
in `app.js`); Sprache, Farbschema, Beamer-Modus und eigene Buchstaben bleiben.

**Wertetabelle.** Ein farbiger, beschrifteter Knopf unter dem Graphen. Mit
Platz (ab 860 px, quer ab 700 px) blendet er die Tabelle daneben ein und aus,
am Telefon im Hochformat öffnet er den Reiter. Steht die Tabelle daneben,
rücken die Einstellungen unter den Graphen und der doppelte Reiter verschwindet.

**Vollbild.** Knopf „Vollbild“ unter dem Graphen und als Symbol am Graphen.
Der Graph legt sich über den ganzen Bildschirm, Gleichung und Regler daneben
(quer) oder darunter (hoch), wegklappbar. Beenden mit Knopf, Esc oder Zurück
(`MFE.nav.openLayer`). Im Browser kommt das echte Vollbild dazu; in den
App-Hüllen und am iPhone trägt die Überlagerung allein. Das frühere Symbol ⤢
für „Ausschnitt anpassen“ sah wie Vollbild aus und ist jetzt eine Lupe.

**Berichtigt.** Karten für Exponential- und Logarithmusfunktionen liefen am
Telefon über den Rand. Hochzahlen erscheinen in Gleichung, Antwortkacheln und
Rückmeldungen hochgestellt statt als „^“ (`MFE.ui.setMath`, Screenreader
lesen weiter „2^x“). Achsenzahlen am Rand werden weggelassen statt
angeschnitten (aus „−10“ wurde „10“). Die Leiste der Übungsmodi machte die
Seite am Telefon 511 px breit. Die Schalter stehen in vier Gruppen;
„Ableitung (Oberstufe)“ zuletzt. Am Tablet steht der Graph links.

---

## 7.0.0 – eine App, In-App-Kauf, iOS

Aufbau wie bei FairSeat:

- **Keine Lite- und Pro-Ausgabe mehr.** Es gibt eine App
  (`de.wisdompeak.mathfunctions`). Kostenlos sind lineare und exponentielle
  Funktionen mit den fertigen Quizzen, Wettkampf und Fehlersuche. Ein
  einmaliger In-App-Kauf **„Pro“** (`de.wisdompeak.mathfunctions.pro`, nicht
  verbrauchbar) schaltet den Rest frei.
- **Gesperrt wird nur in der iOS-App.** Im Browser und unter Android gibt es
  vorerst keinen Kauf; dort steht alles frei. Vor einer Android-Version mit
  Kauf braucht das Plugin eine Play-Billing-Seite.
- **Kein Server.** StoreKit 2 prüft die von Apple signierte Transaktion auf
  dem Gerät (`plugins-src/cordova-plugin-mfe-store`). Die App merkt sich nur
  ja/nein, damit Pro offline erhalten bleibt.
- **Cordova statt Capacitor**, damit Workflow und Kauf-Plugin aus FairSeat
  unverändert laufen. `nav.js` hört auf Cordovas `backbutton`.
- **Links und QR-Codes aus der App** zeigen auf die Web-Fassung
  (`MFE.ui.publicBase()`), nicht auf `app://localhost`.
- **Bildexport und Quiz-Sicherung** laufen in der App über das Teilen-Menü
  (`MFE.ui.saveFile()`); WKWebView kennt kein `<a download>`.
- **Arbeitsblatt drucken** ist in der App vorerst verborgen: WKWebView
  ignoriert `window.print()`.
- **Notch:** Die Kopfzeile rechnet `env(safe-area-inset-top)` ein.

---

## Was in v7 neu ist

Drei Dinge, die ein Funktionenplotter strukturell nicht leisten kann — er
zeigt, was man eingibt, und beurteilt nichts. Diese App weiß jetzt, **welchen
Denkfehler** jemand gemacht hat.

### Modus „Typische Fallen"

Ein dritter Modus im Übungsteil. Die falschen Antworten sind nicht zufällig,
sondern entsprechen jeweils einem bekannten Denkfehler. Wer danebengreift,
bekommt nicht „falsch", sondern die Erklärung, was er sich vermutlich gedacht
hat:

> *„Du hast b für den y-Achsenabschnitt gehalten. Setze x = 0 ein:
> a·0² + b·0 + c ergibt c. Der y-Achsenabschnitt ist immer c."*

Der Katalog (`js/diagnose.js`) umfasst 11 Fehlvorstellungen über 9
Darstellungsformen: b als y-Achsenabschnitt, Vorzeichen von d in der
Scheitelpunktform, m und b vertauscht, „steiler" bei negativer Steigung,
c beim Exponentialstartwert vergessen, exponentiell linear gedacht, Periode
mit b verwechselt, Verschieberichtung bei (x − c), Definitionsbereich bei
Wurzel und Logarithmus, Polstelle als Nullstelle, Knickstelle beim Betrag.

### Fehleranalyse statt richtig/falsch

Der Nachbau-Modus sagte bisher „c zu niedrig". Das sagt, *dass* etwas falsch
ist, nicht *was gedacht wurde*. `analyseBuild()` erkennt jetzt:

| Befund | Beispieltext |
|---|---|
| vertauscht | „m und b sind vertauscht. Prüfe, welcher Buchstabe wofür steht." |
| Verschieberichtung | „In (x − d) verschiebt ein positiver Wert nach rechts, nicht nach links." |
| Vorzeichen | „Bei m stimmt das Vorzeichen nicht – du hast −2 statt 2." |
| verdoppelt / halbiert / Kehrwert | „a ist doppelt so groß wie nötig." |
| daneben | „b ist um 1,5 zu hoch." |

Denkfehler werden hervorgehoben, rein numerische Abweichungen zurückgenommen.
Übungsteil und Quiz-Baukasten nutzen **dieselbe** Auswertung.

### Darstellungswechsel

Drei neue Aufgabentypen — Gleichung ↔ Graph ↔ Tabelle ist Kernkompetenz der
Sekundarstufe I:

- **Tabelle zur Gleichung** – Wertetabelle gegeben, welche Gleichung passt?
- **Graph zur Tabelle** – Werte am Graphen ablesen und eintragen
- **Punkte zur Gleichung** – zwei Punkte gegeben, Parameter bestimmen

Alle drei stehen im Quiz-Baukasten, im Zufallsquiz und im Binärformat für
Links.

---

## Was in v6.5.1 berichtigt wurde

**Verborgene Elemente waren nicht verborgen.** Die Browser-Regel
`[hidden] { display: none }` steht im UA-Stylesheet und verliert gegen *jede*
Autoren-Regel, die `display` setzt — unabhängig von der Spezifität. Drei
Elemente waren dadurch dauerhaft sichtbar:

| Element | Regel | Folge |
|---|---|---|
| `.update-bar` | `display: flex` | „Eine neue Fassung steht bereit" stand **immer** da — auch in der App, auch ohne Service Worker |
| `.pro-box` | `display: grid` | der Lite-Hinweis samt Kaufknopf erschien auch in der **Pro**-Ausgabe |
| `.chip` | `display: inline-flex` | der Schalter „Wertetabelle daneben" erschien auch auf schmalen Geräten |

Behoben durch eine einzige Regel am Ende des Stylesheets:
`[hidden] { display: none !important; }`. Das ist die einzige Stelle, an der
`!important` gerechtfertigt ist — „verborgen" darf von nichts übersteuert
werden.

**Der Klickdurchlauf lädt jetzt das Stylesheet.** Bisher prüfte er nur die
Eigenschaft `.hidden` und meldete „verborgen", während das Element im Bild
stand. Mit geladenem Stylesheet wird die tatsächliche Darstellung über
`getComputedStyle` geprüft; entfernt man die Regel, schlagen genau die drei
betroffenen Elemente an.

---

## Was in v6.5 neu ist

**Die Startseite lief seitlich aus dem Bild.** Die Kopfzeile war breiter als
ein Telefon: Logo, vier Symbolknöpfe und zwei Sprachschalter passten bei
360–412 px nicht nebeneinander, und nichts durfte umbrechen — links fehlten
Zeichen. Drei Maßnahmen: die Kopfzeile darf jetzt umbrechen (die Rückfallebene,
die garantiert, dass nie etwas herausläuft), auf der Startseite verschwinden
Rückgängig und Wiederherstellen (dort gibt es nichts zurückzunehmen), und
unter 460 px entfallen die Sprachkürzel — die Flaggen tragen die Information.
Dazu `min-width: 0` und `max-width: 100%` auf allen Behältern.

**Die Karten sind kompakter.** Ab etwa 350 px stehen zwei nebeneinander, die
Miniaturgraphen skalieren mit (`clamp(58px, 17vw, 96px)`). Statt neunmal
scrollen sieht man jetzt vier bis sechs Klassen auf einen Blick.

**Schnellwahl auf der Startseite.** Über den Karten stand eine Liste mit allen
neun Klassen (in 7.1 entfallen).

**Wertetabelle neben dem Graphen.** Ab 860 px Breite oder im Querformat ab
700 px stehen Graph und Tabelle nebeneinander; die Tabelle klebt beim Scrollen
und rollt eigenständig. Am Telefon im Hochformat bleibt es bei den Reitern —
dort wäre eine zweite Spalte unlesbar schmal. Seit 7.1 über den Knopf
*Wertetabelle* unter dem Graphen, zu Beginn aus.

---

## Was in v6.4 berichtigt wurde

**Ein bereits registrierter Service Worker verschwindet nicht dadurch, dass
man ihn nicht mehr registriert.** In v6.1 hatte ich die Registrierung auf
nativen Plattformen mit einem `return` übersprungen — der zuvor installierte
Worker lief aber weiter und meldete weiter „Eine neue Fassung steht bereit".
Er wird jetzt aktiv abgemeldet und sein Zwischenspeicher gelöscht.

**Die App zeigt ihre Fassungsnummer.** Auf der Info-Seite steht jetzt
`Fassung 6.4.0 · Pro · installierte App`. Bisher ließ sich nur raten, welcher
Stand tatsächlich auf einem Gerät läuft — und Fehlersuche, die mit einer
falschen Annahme beginnt, kostet eine Runde. Die Nummer setzt
`tools/build-www.mjs` aus `package.json`; `npm run check` prüft, dass
`package.json`, `js/app.js` und `sw.js` dieselbe tragen.

**Ein Fehler im Build-Skript:** Es prüfte mit „hat sich der Text geändert?",
ob eine Ersetzung geglückt ist. Unverändert heißt aber auch „stand schon
richtig drin" — der Build brach ab, sobald die Fassungsnummer bereits
stimmte. Geprüft wird jetzt auf Vorkommen des Musters.

---

## Was in v6.3 berichtigt wurde

**Das empfohlene Billing-Plugin existiert nicht.** In `billing.js` und in
dieser Datei stand `npm install @capacitor-community/in-app-purchases` — dieses
Paket gibt es auf npm nicht, der Befehl endet in einem 404. Der Adapter ist auf
**`cordova-plugin-purchase`** umgebaut, das es wirklich gibt, gepflegt wird und
unter Capacitor läuft. Die API (`CdvPurchase.store`) ist eine andere, deshalb
ist die Datei neu geschrieben statt umbenannt.

**Der Store-Verweis führte auf eine Fehlerseite.** Solange die Pro-Ausgabe
nicht veröffentlicht ist, landete jeder Klick auf „Pro-Ausgabe ansehen" bei
Google im Nichts — und die App wirkte kaputt. Neu: `STORE_LIVE` in
`licence.js` und `BILLING_READY` in `billing.js`. Beide stehen auf `false`;
die App sagt dann ehrlich, dass es die Pro-Ausgabe noch nicht gibt.

> **Vor der Veröffentlichung beide auf `true` setzen.** Sonst kann niemand
> kaufen, obwohl alles andere bereit ist.

**In Lite stand Gesperrtes vor Nutzbarem.** Sieben von neun Klassen sind dort
gesperrt; man scrollte an lauter PRO-Karten vorbei, bevor etwas Anklickbares
kam. Die Startseite sortiert jetzt Freigeschaltetes nach oben, getrennt durch
eine Zeile „In der Pro-Ausgabe enthalten". Die fachliche Reihenfolge innerhalb
beider Gruppen bleibt erhalten.

**Fachjargon in den Parametertexten.** „Formfaktor", „Linearer Koeffizient",
„Frequenz" sind meine Wörter, nicht die eines Schulbuchs. Ersetzt durch
Formulierungen, die sagen, was passiert. Nebenbei Minuszeichen und π
vereinheitlicht.

**Beamer-Modus:** Gitter und Achsen sind jetzt deutlich stärker (Gitter von
1,2:1 auf 1,8:1 im hellen, 2,2:1 im dunklen Modus; Achse von 10,4:1 auf
18,7:1). Ein Gitter mit 1,2:1 ist am Bildschirm angenehm zurückhaltend und auf
einer Leinwand schlicht nicht vorhanden.

**Die Farbprüfung lief auf einer halben Palette.** `tools/check.mjs` suchte
nach dem Selektor `:root` — das Stylesheet schreibt aber
`:root, :root[data-theme="light"]`, und der davorstehende Kommentarblock wurde
mit in den Selektor gezogen. Der Prüfer sah die hellen Kurvenfarben nie. Jetzt
werden Kommentare entfernt, zusammengesetzte Selektoren aufgelöst und **alle
vier Kombinationen** geprüft (hell/dunkel × normal/Beamer), zusätzlich der
Kontrast jeder Linie gegen den Zeichenuntergrund.

---

## Was in v6.2 berichtigt wurde

**Die deutschen Texte hatten keine Umlaute.** Auf dem Telefon stand „Ueber
MathFunctions Explorer", „fuer wen sie gedacht ist", „Spaeter", „Laeuft". Die
Ursache lag nicht im Code, sondern in meinen Bearbeitungsskripten: ich hatte
die Texte ASCII-sicher eingefügt und nie zurückgewandelt. 94 Zeilen berichtigt
— über eine geprüfte Wortliste, nicht per pauschalem Suchen-und-Ersetzen, denn
„Klasse", „dass", „muss", „Fassung" und vor allem „Koeffizient" werden im
Deutschen wirklich so geschrieben. Das Englische blieb unberührt.

`npm run check` prüft das jetzt dauerhaft: jedes Wort im deutschen Wörterbuch,
das nach umschriebenem Umlaut aussieht und nicht in der Ausnahmeliste steht,
lässt den Selbsttest fehlschlagen.

---

## Was in v6.1 berichtigt wurde

Vier Befunde aus dem Test auf einem echten Gerät:

**Der Zurück-Knopf beendete die App weiterhin.** `js/nav.js` war fertig, aber
`@capacitor/app` fehlte in den Abhängigkeiten — ohne dieses Plugin gibt es gar
kein `backButton`-Ereignis, und die WebView beendet die App beim ersten Druck.
Plugin ergänzt; die Entscheidung hängt jetzt an der selbst gezählten
Verlaufstiefe statt an `canGoBack` der WebView, denn dort zählen auch fremde
Einträge mit. Fehlt das Plugin, steht künftig eine Warnung in der Konsole.

**Die installierte App trug das Capacitor-Logo.** Die PNGs in `icons/` landen
ausschließlich im Web-Manifest; das Launcher-Icon kommt aus
`android/app/src/main/res/mipmap-*`, und diesen Ordner legt `npx cap add
android` mit den Standardicons an. `tools/make_android_icons.py` erzeugt
vollständige Sätze (fünf Dichten, rund, adaptiv mit Vordergrund und
Hintergrundfarbe) nach `android-res/pro` und `android-res/lite`; der Workflow
kopiert sie nach dem Anlegen des Projekts darüber. Bewusst vorab erzeugt und
mitgeliefert — so braucht der Server kein Bildwerkzeug.

**„Eine neue Fassung steht bereit" erschien in der installierten App.** Der
Service Worker ist dort sinnlos, weil die Dateien ohnehin im Paket liegen —
und jede App-Aktualisierung brachte eine neue `sw.js` mit, die wartete. Auf
nativen Plattformen wird er nicht mehr registriert.

**Die Auswahlliste führt jetzt alle neun Funktionsklassen**, nach Klasse
gruppiert. Vorher zeigte sie nur die Darstellungsformen der aktuellen Klasse;
um von einer Parabel zu einer Sinuskurve zu kommen, musste man zurück zur
Startseite. Gesperrte Klassen bleiben sichtbar, tragen `– PRO` und führen bei
Auswahl zum Hinweis, statt stillschweigend verschluckt zu werden.

---

## Was in v6 neu ist

**Der Zurück-Knopf beendet nicht mehr die App.** Das war ein echter Fehler:
es gab überhaupt keine Verlaufsverwaltung, nur `replaceState()` für den
Zustand im Hash. Auf Android schloss Zurück die App — aus dem Quiz-Abspieler,
aus dem Editor, aus dem Impressum. Jetzt liegt jeder Bildschirm als eigener
Eintrag im Verlauf (`js/nav.js`), ein offener Dialog wird zuerst geschlossen,
und erst auf der Startseite beendet Zurück die App — nativ nach zweimaligem
Drücken.

> Wer später an `syncHash()` arbeitet: `history.replaceState()` **muss**
> `history.state` weiterreichen. Darin liegt die Wegmarke von `nav.js`.

**Der Arbeitsstand überlebt einen Neustart.** Kurve, Parameter, Ausschnitt,
Anzeigeoptionen und der zuletzt offene Reiter liegen in einem eigenen
Speicherschlüssel (30 Tage). Ein Deep Link schlägt den gespeicherten Stand —
wer einen Link öffnet, will das Verlinkte sehen.

**Quiz-Sicherung als Datei.** Selbst gebaute Quizze lagen ausschließlich im
`localStorage`. Jetzt: *Alle Quizze sichern* schreibt eine JSON-Datei,
*Sicherung einlesen* holt sie zurück — jedes Quiz einzeln geprüft, neue
Kennungen, Bestehendes bleibt.

**QR-Codes sind ein Drittel so groß.** Statt JSON → UTF-8 → Base64 jetzt ein
festes Binärformat mit Zickzack-Varints. Gemessen an 400 Zufallsquizzen: 69 %
kürzer. In QR-Versionen:

| Aufgaben | vorher | jetzt |
|---|---|---|
| 3 | v17 | **v8** |
| 10 | v26 | **v13** |
| 20 | v36 | **v17** |
| 30 | passte nicht | **v22** |

Links im alten Format bleiben lesbar (Kennbyte `{` gegen `0x4D`).

**Tangens** als zweite trigonometrische Form, mit Polstellen im sichtbaren
Bereich — der Renderer setzt dort den Stift ab, statt eine senkrechte Linie
zu ziehen.

**Der Graph ist bedienbar ohne Zeiger und beschreibbar ohne Augen.**
Pfeiltasten verschieben, `+`/`−` zoomen, `F` passt an, `Pos1` setzt zurück,
`Alt`+Pfeil bewegt die Tangente. Dazu eine mitlaufende Textbeschreibung für
Screenreader: Gleichung, Verlauf, Nullstellen, y-Achsenabschnitt,
Scheitelpunkt, Ausschnitt.

**Arbeitsblatt drucken**: Graph als Bild, Wertetabelle, Namensfeld und
Linien für den Rechenweg. Eigenes Druck-Stylesheet, alles andere wird
ausgeblendet.

**Falsche Aufgaben wiederholen** nach der Auswertung, und der Ergebnistext
nennt jede Aufgabe mit ✓ oder ✗.

**Aktualisierungen übernehmen nicht mehr mitten in der Sitzung.** Der Service
Worker wartet auf Zustimmung, statt `skipWaiting()` sofort auszuführen.

**Toleranz beim Prüfen** von 2 % auf 1 % relativ, an einer Stelle
(`MFE.math.tolerance`) statt in drei Kopien. Bei einer Wachstumsaufgabe mit
y = 1000 hieß 2 % eine erlaubte Abweichung von 20.

**Die Wertetabelle wird nur noch gerechnet, wenn ihr Reiter sichtbar ist.**
Bei 500 Zeilen und gedrücktem Strg+Z war sie der Flaschenhals.

---

## Was in v5 neu war

**Der Ausschnitt ist frei einstellbar.** Vorher gab es nur ±a auf beiden
Achsen, y höchstens ±50. Damit war das Beispiel, das die App selbst erklärt —
*„a = 100 bei einer Bakterienkultur"* — schlicht nicht darstellbar. Jetzt ist
der Ausschnitt ein Rechteck aus vier Zahlen, dazu:

- Zwei Finger zum Zoomen, Ziehen zum Verschieben, Mausrad
  (mit `Shift` nur waagerecht, mit `Alt` nur senkrecht), `+` und `−`
- **Passend zoomen** rechnet den y-Bereich aus den tatsächlichen Werten aus.
  Ausreißer an Polstellen fallen über Quantile heraus, damit eine Hyperbel
  den Bereich nicht sprengt.
- Voreinstellungen: Standard, Trigonometrie (−2π…2π), Wachstum (0…1000),
  Nur positiv, Feinbereich
- Achsenpfeile und die Beschriftungen *x* und *y*, Nachkommastellen der
  Achsenteilung passen sich dem Zoom an

**Fünf neue Funktionsklassen**: ganzrational dritten Grades, Wurzel, Betrag,
Logarithmus, gebrochenrational. Neun statt vier. Der Renderer setzt an
Polstellen und Definitionslücken den Stift ab, statt eine senkrechte Linie zu
ziehen; die Nullstellensuche unterscheidet einen Vorzeichenwechsel *durch*
null von einem Sprung *über* null.

**Ableitung und Tangente.** f′ als gestrichelte Kurve, dazu ein verschiebbarer
Tangentenpunkt, der die Steigung anzeigt. Numerischer zentraler
Differenzenquotient — analytische Ableitungen für jede Form zu pflegen liefe
über kurz oder lang auseinander.

**Trace**: mit dem Finger am Graphen entlang, Koordinaten werden angezeigt.

**Wertetabelle mit Δy und Quotienten.** Konstante Differenz heißt linear,
konstanter Quotient heißt exponentiell — das sieht man jetzt in der Tabelle,
statt es glauben zu müssen.

**Quiz**: Zufallsquiz auf Knopfdruck (Klasse, Anzahl, Aufgabentypen wählbar),
**QR-Code** zum Weitergeben im Klassenraum, Auswertung mit ✓/✗ je Aufgabe und
als kopierbarer Text.

**Optik**: Die Startseitenkarten zeichnen echte Miniaturgraphen mit derselben
Routine wie der Explorer. **Beamer-Modus** (▣ in der Kopfzeile) vergrößert
Linien, Schrift und Bedienelemente. Regler rasten leicht auf glatten Werten
ein, mit kurzem Vibrationsimpuls, wo das Gerät es kann.

---

## Was in v4 neu war

**Bedienung am Telefon.** Das war der Auslöser: Wer am Regler zog, sah den
Graphen nicht mehr. Drei Änderungen zusammen lösen das.

1. Koordinatensystem, Gleichung und Regler stehen jetzt in *einem* Block
   (`.canvas-panel`) direkt untereinander.
2. Das Koordinatensystem bleibt beim Scrollen unter der Reiterleiste kleben
   (`position: sticky`). Die Höhe von Kopfzeile und Reitern wird zur Laufzeit
   gemessen und als CSS-Variable gesetzt — feste Pixelwerte gehen bei anderer
   Schriftgröße daneben.
3. Eine Reglerzeile braucht nur noch eine Zeile statt zwei: Buchstabe,
   Regler, Zahlenfeld und Abspielknopf liegen nebeneinander im Raster.
   Auch bei vier Parametern (Sinus) passt alles gleichzeitig ins Bild.

Selten Gebrauchtes — Anzeigeoptionen, Achsen, Export — liegt darunter in
aufklappbaren Abschnitten.

**Quiz-Baukasten** (`js/quiz.js`, eigenes Feld auf der Startseite). Sechs
Aufgabentypen, damit ein Quiz nicht nach der dritten Frage vorhersehbar wird:

| Typ | Aufgabe |
|---|---|
| Zuordnen | Graph gegeben, welche Gleichung passt? |
| Nachbauen | Graph gegeben, Regler passend einstellen |
| Wert berechnen | f(x₀) ausrechnen |
| Ablesen | Nullstelle, y-Achsenabschnitt oder Scheitelpunkt |
| Wahr oder falsch | Aussage über den Graphen beurteilen |
| Freie Frage | eigene Frage mit eigenen Antwortmöglichkeiten |

Quizze liegen im `localStorage` und lassen sich als Link weitergeben (das Quiz
steht im Fragment, geht also nicht an einen Server). Alles, was über einen
Link hereinkommt, läuft durch `sanitizeQuiz()` — Typ, Wertebereich und Länge
werden geprüft, bevor irgendetwas übernommen wird.

**Impressum, Datenschutz und „Über die App"** liegen als eigene Seiten bei
(`impressum.html`, `datenschutz.html`, `ueber.html`, gemeinsames `recht.css`).
Sie werden mit in die App gepackt und funktionieren offline. Zusätzlich gibt
es einen Info-Bildschirm in der App selbst, der die Sprache mitmacht und
anzeigt, welche Ausgabe gerade läuft.

**Lite und Pro** sind jetzt auch bei den Funktionsklassen getrennt.

**Selbsttests** (`npm test`) prüfen ohne Browser, ob Element-IDs,
Übersetzungsschlüssel und Dateilisten zusammenpassen, und klicken die App in
jsdom durch.

---

## Aufbau

```
index.html               Gerüst aller Bildschirme
style.css                sämtliche Farben und das gesamte Layout
recht.css                Stylesheet der Rechtsseiten (bewusst eigenständig)
impressum.html           Anbieterkennzeichnung nach § 5 DDG
datenschutz.html         Datenschutzerklärung, deutsch und englisch
ueber.html               ausführliche Fassung von „Über die App"
sw.js                    Service Worker für den Offline-Betrieb (nur Web)
manifest.webmanifest     PWA-Manifest
config.xml               Cordova: Kennung, Version, Icons, Plugins (iOS, Android)

js/licence.js            Weiche kostenlos/Pro, Liste der gesperrten Funktionen
js/billing.js            Adapter zum StoreKit-Plugin (Kauf, Wiederherstellen)
js/i18n.js               alle Texte, deutsch und englisch
js/functions.js          Zahleneingabe und Funktionskatalog
js/graph.js              Renderer, Ausschnitt, Ableitung, Nullstellensuche
js/diagnose.js           Fehlvorstellungen und Fehleranalyse
js/nav.js                Bildschirmverlauf und Zurück-Knopf
js/qr.js                 QR-Erzeugung, gegen eine Referenzbibliothek geprüft
js/ui.js                 DOM-Helfer, Kurzmeldung, Reglergruppe, Teilen, Web-Adresse
js/quiz.js               Quiz-Baukasten: Speicher, Editor, Abspieler
js/app.js                Zustand, Explorer, Wertetabelle, Navigation

plugins-src/cordova-plugin-mfe-store   In-App-Kauf (StoreKit 2, Swift), nur iOS
res/ios/PrivacyInfo.xcprivacy          Datenschutz-Manifest für Apple
res/android/                           Launcher-Icons (tools/make_android_icons.py)

tools/build-www.mjs      erzeugt dist/ für die App (bindet cordova.js ein)
tools/check.mjs          statischer Abgleich (IDs, Sprachen, Dateilisten, App-Hülle)
tools/smoke.mjs          Klickdurchlauf in jsdom (Browser und iOS ohne Kauf)
tools/qr-selftest.mjs    QR gegen hinterlegte Referenzcodes
tools/qr-verify.mjs      QR modulweise gegen eine fremde Bibliothek
tools/quiz-codec.mjs     Quiz-Kodierung: verlustfrei, kompakt, robust
tools/diagnose-test.mjs  Fallenkatalog und Fehleranalyse
tools/make_icons.py      Store-Icon icons/icon-1024.png (--web: auch Web-Icons)
tools/make_ios_icons.py  iOS-Icons und Startbild, läuft im Workflow
tools/make_android_icons.py  Launcher-Icons nach res/android/
.github/workflows/       ios.yml (IPA, Upload; Edition normal/schule), android.yml (APK/AAB), tests.yml
tools/make-schule.mjs    baut eine Arbeitskopie zur Schulversion um (nur im Workflow)
tools/schule-test.mjs    prüft die Schulversion auf einer Kopie (npm run schule)
tools/make-legal-pages.mjs  Rechtstexte fürs Web → docs/rechtliches/mathfunctions/
tools/store-texte.mjs    prüft store/texte.json, schreibt store/TEXTE.md
tools/store-medien/      Screenshots und Vorschauvideos (Playwright, ffmpeg)
store/                   Store-Texte und Anleitung App Store Connect
```

Bewusst **ohne ES-Module**: Alle Dateien hängen sich an ein gemeinsames
`window.MFE`. So startet die App auch von einem USB-Stick über `file://`, wo
`import` an der CORS-Regel scheitern würde. Die Reihenfolge der `<script>`-Tags
in `index.html` ist damit die Ladereihenfolge und nicht beliebig.

---

## Kostenlos und Pro

Was Pro freischaltet, steht an genau einer Stelle — `LOCKED` in
`js/licence.js`. Die Oberfläche fragt ausschließlich über `licence.has(...)`:

`cat.quadratic` · `cat.polynomial` · `cat.logarithm` · `cat.trig` ·
`cat.root` · `cat.absolute` · `cat.rational` · `calculus` · `quizBuilder` ·
`randomQuiz` · `ownQuiz` · `practice` · `secondCurve` · `export` · `share` ·
`drag` · `transform`

Gesperrte Bedienelemente tragen ein PRO-Abzeichen; ein Tipp öffnet den
Kauf-Dialog mit Preis aus dem App Store und „Käufe wiederherstellen“
(Apple verlangt diesen Knopf). Beides steht auch unter *Über die App*.

Die iOS-App wird synchron an `window.cordova.platformId === 'ios'` erkannt.
Dafür bindet `tools/build-www.mjs` `cordova.js` **vor** `js/licence.js` ein.
Die Plugins kommen erst mit `deviceready`; bis dahin gilt der zuletzt
gemerkte Kaufstand (`localStorage` `mfe:pro`). Danach gleicht `billing.js` mit
StoreKit ab und hört auf Änderungen (Kaufen anfragen, Erstattung, anderes
Gerät). Ist der App Store nicht erreichbar, bleibt der letzte Stand.

> `licence.js` ist eine Weiche für die Oberfläche, **kein Kopierschutz**. Wer
> an den WebView-Speicher kommt, kann `mfe:pro` setzen; StoreKit setzt es beim
> nächsten Start zurück. Für eine Schul-App angemessen.

Auch ein Deep Link kann die Sperre nicht umgehen: `readHash()` prüft die
Funktionsklasse, bevor es einen Zustand übernimmt.

---

## Tests

```bash
npm ci          # einmalig, zieht jsdom
npm test
```

`tools/check.mjs` findet u. a.: gesuchte Element-IDs, die es nicht gibt;
fehlende Übersetzungen; Dateien im Service Worker, die fehlen; doppelt gesetzte
CSS-Variablen; zu ähnliche Linienfarben. Seit 7.0.0 außerdem die App-Hülle:
Versionsgleichstand mit `config.xml`, Produkt-ID passend zur Bundle-ID,
vollständiges Kauf-Plugin, `ITSAppUsesNonExemptEncryption`, Foto-Hinweis,
Privacy-Manifest mit CA92.1, Store-Icon 1024 px ohne Alphakanal, Capacitor-Reste
und Links aus `location.origin`.

`tools/smoke.mjs` startet die App in jsdom und klickt sie durch. Zweimal:
als Browser (alles frei) und mit `locked` als iOS-App ohne Kauf. Dort mit
nachgebautem StoreKit-Plugin: Sperren greifen, Preis im Kaufknopf, Abbruch,
Wiederherstellen ohne Kauf, Kauf, Startseite danach ohne PRO, Erstattung,
Wiederherstellen mit Kauf, App Store offline.

---

## iOS: TestFlight und App Store

Gebaut wird auf GitHub (`.github/workflows/ios.yml`, macOS-Läufer), wie bei
FairSeat. Ein Mac ist nicht nötig.

### Einmalig bei Apple

1. developer.apple.com → Identifiers: neue App-ID **`de.wisdompeak.mathfunctions`**
   (Capability *In-App Purchase* ist Standard)
2. Profiles: neues **App Store**-Provisioning-Profil für diese App-ID
3. App Store Connect: neue App, Bundle-ID wie oben, SKU frei wählbar
4. App → *App-Datenschutz*: **„Keine Daten erfasst“**;
   Datenschutz-URL: `https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/datenschutz.html`
   (seit 8.2.0; die alte Adresse unter `/MathFunctions-Explorer/` endet mit dem privaten Repo)
5. Kategorie *Bildung*. **Nicht** die Kids-Kategorie (strengere Regeln).

Aus FairSeat/FairMix weiterverwendbar (gleiches Konto): Distribution-Zertifikat,
Team-ID, Signing-Identity und App-Store-Connect-API-Schlüssel. Neu ist nur das
Profil. Secrets gelten **je Repo** — also hier noch einmal anlegen:

| Secret | Inhalt |
|---|---|
| `IOS_CERTIFICATE_P12_BASE64` | Distribution-Zertifikat als .p12, base64 (wie FairSeat) |
| `IOS_CERTIFICATE_PASSWORD` | Passwort der .p12 (wie FairSeat) |
| `IOS_PROVISIONING_PROFILE` | das **neue** .mobileprovision, base64 |
| `IOS_PROVISIONING_PROFILE_SCHULE` | Profil für `de.wisdompeak.mathfunctions.schule`, base64 (nur Schulversion) |
| `IOS_TEAM_ID` | zehnstellige Team-ID (wie FairSeat) |
| `IOS_SIGNING_IDENTITY` | z. B. `Apple Distribution: Simon Mählmann (TEAMID)` |
| `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` | App-Store-Connect-API (wie FairSeat) |

Upload: *Actions → Build MathFunctions Explorer (iOS) → Run workflow*, Edition `normal`
oder `schule` wählen. Der Workflow startet nur von Hand (privates Repo, macOS-Minuten).
Die Verarbeitung dauert 5–30 Minuten; danach steht der Build in TestFlight.
Interne Tester sofort, externe nach einer Beta-Prüfung.

### In-App-Kauf „Pro“

- Voraussetzung: Vertrag **Kostenpflichtige Apps** aktiv (Steuer- und Bankdaten).
  Gilt auch für eine kostenlose App mit Kauf. Kann dauern.
- App → **Monetarisierung → In-App-Käufe → +** → Typ **Nicht verbrauchbar**,
  Produkt-ID **`de.wisdompeak.mathfunctions.pro`** (exakt so), Preis **7,99 €**,
  Anzeigename/Beschreibung DE und EN, Screenshot des Kauf-Dialogs für die Prüfung.
- Den ersten Kauf **zusammen mit einer App-Version** einreichen.
- In TestFlight wird nichts abgebucht. Ohne angelegtes Produkt meldet die App
  „Kauf gerade nicht möglich“ — der Rest der App lässt sich trotzdem testen.
- Empfehlung: *App Store Small Business Program* beantragen (15 % statt 30 %).

### Screenshots

Die App ist universell (iPhone und iPad). Apple verlangt iPhone 6,3" (1206×2622) und
iPad 13" (2064×2752). Fertige Sätze für beide Apps und beide Sprachen samt Vorschauvideos
erzeugt `tools/store-medien/`, siehe [store/README.md](store/README.md).

---

## Android: APK und AAB

`.github/workflows/android.yml` baut mit Cordova (aus FairSeat übernommen):
bei jedem Push eine **Debug-APK**, mit den vier Secrets zusätzlich signierte
APK und AAB als Artefakte.

| Secret | Inhalt |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 mein.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | Passwort des Keystores |
| `ANDROID_KEY_ALIAS` | Alias des Schlüssels |
| `ANDROID_KEY_PASSWORD` | Passwort des Schlüssels |

Ist die App schon in der Play Console angelegt, **denselben Keystore**
weiterverwenden. Die versionCode ist jetzt 70000·1000 + Laufnummer und damit
größer als alle bisherigen.

> Geht der Schlüssel verloren, lässt sich die App im Play Store **nie
> wieder** aktualisieren. `.gitignore` sperrt `*.keystore`, `*.jks`, `*.p12`,
> `*.p8` und `*.mobileprovision`.

---

## Version anheben

Vier Stellen, `tools/check.mjs` prüft den Gleichstand:

1. `package.json` → `version`
2. `config.xml` → `version`, `android-versionCode`, `ios-CFBundleVersion`
   (Code = Haupt·10000 + Neben·100 + Patch, z. B. 7.0.1 → 70001)
3. `js/app.js` → `APP_VERSION`
4. `sw.js` → `const CACHE = 'mfe-v…-__BUILD__'`

---

## Datenschutz in einem Satz

Es gibt keinen Server. Einstellungen, Buchstaben, eigene Quizze und das
Kaufmerkmal liegen im `localStorage` des Geräts. Der einzige Netzwerkzugriff,
den die App auslösen kann, ist der freiwillige Kauf über den App Store.
Einzelheiten in `datenschutz.html`.

## Lizenz

Eigene Inhalte und Code: Simon Mählmann, Wisdompeak Apps.
Fremdbestandteile: Apache Cordova (Apache 2.0), cordova-plugin-statusbar
(Apache 2.0), cordova-plugin-x-socialsharing (MIT).
