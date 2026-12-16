# App Store: normale App und Schulversion

Zwei Apps aus demselben Quelltext (Muster: Zirkelwerk):

| | Normale App | Schulversion |
|---|---|---|
| Name DE / EN | MathFunctions Explorer | MathFunctions Explorer Schule / … School |
| Bundle-ID | `de.wisdompeak.mathfunctions` | `de.wisdompeak.mathfunctions.schule` |
| Preis | kostenlos | **7,99 €** einmalig, mit Bildungsrabatt (siehe unten) |
| In-App-Kauf | `de.wisdompeak.mathfunctions.pro`, nicht verbrauchbar, **3,99 €** | keiner, kein StoreKit im Build |
| Build | Actions → *Build MathFunctions Explorer (iOS)* → Edition `normal` | dasselbe mit Edition `schule` |
| Provisioning-Secret | `IOS_PROVISIONING_PROFILE` | `IOS_PROVISIONING_PROFILE_SCHULE` |

Die Schulversion gibt es, weil Apple School Manager keine In-App-Käufe kann: Schulen
könnten Pro auf verwalteten iPads sonst nicht freischalten. Sie entsteht nur im
Workflow (`tools/make-schule.mjs`); im Repo steht immer die normale App.
`npm test` baut sie auf einer Kopie um und prüft sie (`npm run schule`).

## Gemeinsame Angaben (beide Apps)

| Feld | Wert |
|---|---|
| Datenschutz-URL | `https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/datenschutz.html` |
| Support-URL | `https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/` |
| Marketing-URL | leer lassen |
| Kategorie | Bildung (primär), keine zweite nötig |
| Kids-Kategorie | **nein** (sonst Elternschranke vor jedem Kauf und Link) |
| Altersfreigabe | alle Fragen „Nein/Keine“ → 4+ |
| App-Datenschutz | **„Keine Daten erfasst“** |
| Copyright | `2026 Simon Mählmann (Wisdompeak Apps)` |
| Sprachen | Deutsch (primär), Englisch (U.K.) **und** Englisch (U.S.) mit denselben Texten |
| Verschlüsselung | keine (steht schon als `ITSAppUsesNonExemptEncryption = false` im Build) |

Texte: [TEXTE.md](TEXTE.md) (Quelle `texte.json`, `npm run store:texte`).

## In-App-Kauf „Pro“ (nur normale App)

1. App → Monetarisierung → In-App-Käufe → **+** → *Nicht verbrauchbar*
2. Referenzname `Pro`, Produkt-ID exakt **`de.wisdompeak.mathfunctions.pro`**
3. Preis: **3,99 €** (Preisstufe in Euro wählen; Apple rechnet die anderen Länder um –
   die App zeigt immer den Store-Preis, nie einen eingebauten)
4. Lokalisierung DE und EN: Anzeigename/Beschreibung aus TEXTE.md
5. Familienfreigabe: empfehlenswert einschalten (wie bei Zirkelwerk). Achtung: lässt sich
   danach nicht mehr ausschalten.
6. Prüfungs-Screenshot: Kauf-Dialog der App (in TestFlight: ein Pro-Abzeichen antippen)
7. Den Kauf **zusammen mit der App-Version** zur Prüfung einreichen.

## Schulversion: Preis und Apple School Manager

- Neue App in App Store Connect mit Bundle-ID `de.wisdompeak.mathfunctions.schule`
  (vorher unter developer.apple.com als Identifier anlegen; die Capability *In-App Purchase*
  ist dort Standard und stört nicht – entscheidend ist, dass kein Kaufcode im Build steckt,
  und das prüft der Workflow).
- Preis unter *Preise und Verfügbarkeit*: **7,99 €**. Für Apple School Manager den Haken **„Für
  Bildungseinrichtungen zum reduzierten Preis verfügbar“** setzen: Schulen zahlen ab 20
  Lizenzen 50 % des Listenpreises (also 3,99 € je Lizenz). **Das geht nur, bevor die App zum ersten Mal genehmigt
  ist** – also vor dem ersten Einreichen erledigen.
- Die App ist automatisch auch in Apple School Manager erhältlich (Verteilung „Öffentlich“).
- Eigenes App-Store-Profil → Secret `IOS_PROVISIONING_PROFILE_SCHULE` anlegen.

## Prüfnotizen (App Review Information → Notes)

Normale App:

```
MathFunctions Explorer is free with one non-consumable in-app purchase "Pro"
(de.wisdompeak.mathfunctions.pro). Locked features show a green "PRO" badge; tapping one
opens the purchase dialog with "Restore purchases". The app works fully offline, has no
account, no ads, no tracking and no server. A separate app, "MathFunctions Explorer
School" (de.wisdompeak.mathfunctions.schule), offers the same features for a fixed price
without in-app purchase for schools using Apple School Manager.
```

Schulversion:

```
School edition of MathFunctions Explorer for Apple School Manager: every feature is
included for a fixed price; there is no in-app purchase and no StoreKit code. The app
works fully offline, has no account, no ads, no tracking and no server. The regular app
(de.wisdompeak.mathfunctions) is free with an optional in-app purchase; schools cannot
use in-app purchases on managed devices, which is why this edition exists.
```

## Screenshots und Vorschauvideos

Erzeugt mit `tools/store-medien/` aus der echten App (Chrome, Playwright, ffmpeg). Ergebnis
in `store/medien/` (nicht im Repo, zu groß):

| Gerät (App Store Connect) | Screenshots | Vorschauvideo |
|---|---|---|
| iPhone 6,3" („Dynamic Island, mittel“, Pflicht) | 7 × 1206 × 2622 PNG | 886 × 1920, 28,6 s |
| iPad 13" (Pflicht, App ist universell) | 7 × 2064 × 2752 PNG | 1200 × 1600, 27,9 s |

Je Gerät gibt es Sätze für Normal/Schule × DE/EN. Reihenfolge: 01 Startseite, 02 Lernpfad,
03 Ableitung, 04 Wertetabelle, 05 Fehlersuche, 06 Ergebniscode, 07 Trigonometrie (dunkel).
In der normalen App tragen Szenen mit Pro-Inhalten das Schild „Mit Pro“ (Richtlinie 2.3.2:
Kaufinhalte kenntlich machen); die Startseite zeigt die PRO-Abzeichen wie beim ersten Start.

Videos: H.264 High@4.0, 30 fps, stummes Stereo-AAC 48 kHz (manche Hochladewege verlangen eine
Tonspur), Länge 15–30 s. Das Startbild (Poster Frame) in App Store Connect auf etwa 0:01
setzen (Startseite). Die tatsächliche Bitrate liegt unter Apples Richtwert 10–12 Mbit/s,
weil die ruhigen Bilder sich gut komprimieren lassen; das ist ein Richtwert, keine Grenze.

Neu erzeugen (nach Änderungen an der Oberfläche):

```bash
npm ci
python3 -m http.server 8000 &                          # normale App
mkdir -p /tmp/schule && git ls-files -z | xargs -0 -I{} cp --parents {} /tmp/schule/ \
  && cp -r tools docs /tmp/schule/ && node tools/make-schule.mjs /tmp/schule \
  && (cd /tmp/schule && python3 -m http.server 8001 &) # Schulversion
npm i -g playwright@1.63.0 && npx playwright install chromium   # einmalig
node tools/store-medien/shots.mjs                      # 56 Screenshots
node tools/store-medien/video.mjs                      # 8 Videos
```

Statusleiste (9:41) und Schrift (Inter statt SF Pro) werden nachgestellt, sonst ist alles
die echte App im iOS-Modus (`window.cordova.platformId = 'ios'`).

## Reihenfolge bis zur Veröffentlichung

1. Branch `appstore-8.2.0` mergen.
2. Im Repo **simaehlmann-cloud.github.io** den Branch `mathfunctions-rechtliches` mergen,
   dann prüfen: `https://simaehlmann-cloud.github.io/rechtliches/mathfunctions/datenschutz.html`
   zeigt die Erklärung (Stand Dezember 2026, mit Schulversion).
3. App Store Connect (normale App): Version 8.2.0 anlegen, Datenschutz- und Support-URL auf
   die neuen Adressen umstellen, Texte, Screenshots, Videos, Kauf „Pro“ (3,99 €).
4. Workflow iOS mit Edition `normal` starten → TestFlight → zur Prüfung einreichen.
5. Schulversion: App anlegen, Preis 7,99 € + Bildungsrabatt (vor der ersten Genehmigung!), Workflow mit Edition `schule`.
6. **Erst danach** das Repo MathFunctions-Explorer auf privat stellen (Settings → General →
   Danger Zone → Change visibility). Damit verschwindet die alte Web-Fassung unter
   `simaehlmann-cloud.github.io/MathFunctions-Explorer/` – die App braucht sie seit 8.2.0
   nicht mehr. Vorher eine Web-Adresse, die jemand im Unterricht verteilt hat, ggf.
   ankündigen.
7. Nach dem Umstellen: Secrets bleiben erhalten; Actions laufen weiter (privat: Minuten
   zählen vom Freikontingent, macOS zehnfach). Der iOS-Workflow startet deshalb nur noch
   von Hand.
