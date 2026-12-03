# Android-Abnahme ohne USB-Handy · 03.12.2026

## Build, Installation und Start

Die Windows-Umgebung meldete keinen erreichbaren Android-Emulator. In den vorhandenen SDK-Verzeichnissen fehlten Emulatorprogramm und AVD. Die autorisierte GitHub-Umgebung verwendete Ubuntu 24.04 und den vorbereiteten Android-36-Emulator `udi-smoke`.

Der Android-Job mit isoliertem Testdienst baute `app-debug.apk` aus `c2b5dac`, Paket `stream.soundweave.udi`, Versionsname `1.0`, Versionscode `1`. SHA-256 `c7699c22e1c072646da3b327d780f3dce467b74e86df003bde593fcc94543c2d`. Der Job installierte die APK und startete UDI. Die deutschsprachige Testanmeldung war sichtbar. Mit falschem Testcode blieb die Eingabe gesperrt. Nach erfolgreicher Testanmeldung öffnete sich das Suchfeld. Der Lauf belegte ausserdem isolierte Testangebote, Fehleranzeigen und Wiederherstellung nach Neustart. [Android-Emulatorprotokoll](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47043586522/job/144037728356).

Die gebaute USB-APK `660f252` hat einen getrennten Zweck. Ihr früherer physischer Live-Nachweis ist separat nach Revision dokumentiert. [UDI-09-Geräte- und APK-Nachweis](2026-12-03-udi-09-multi-merchant.md).

## Wiederholbarer Start ohne physisches Handy

Auf einem Runner mit JDK 21, Android SDK 36 und vorbereitetem Emulator `udi-smoke` im Repository ausführen. Das AVD-Profil und dessen SDK-Installation stehen im [bestehenden Workflow](../../.github/workflows/native.yml).

```sh
npm ci --ignore-scripts --no-audit --no-fund
UDI_NATIVE_FIXTURE=1 npm run native:prepare
UDI_NATIVE_FIXTURE=1 npm run native:check
(cd android && ./gradlew --no-daemon assembleDebug -PudiNativeFixture=1)
```

`node scripts/native-fixture-service.mjs` im ersten Terminal starten. Danach `node scripts/native-start.mjs android fixture` im zweiten Terminal starten. Das vorhandene Skript bootet den Emulator, installiert und startet die gebaute App, verbindet den isolierten Dienst und prüft die UI.

## Suchstrecke nach Station

| Station | Beobachteter Nachweis |
|---|---|
| Anmeldung | Der Emulator auf `c2b5dac` zeigte die Testanmeldung und nach dem Testcode das Suchfeld. Für den geschützten Live-Ablauf fehlen ein eingerichteter UDI-Testdienst mit freigegebenen HTTPS-Endpunkten und ein Pilot-Testkonto. |
| Eigene Anfrage ausserhalb des Katalogs | Die freie Intenso-Anfrage an den lokalen echten USB-Suchdienst meldete HTTP 422 für fehlende Quellenabdeckung. Vor `9bab228` lieferte der isolierte Testdienst dagegen HTTP 200 mit einer leeren Liste und belastete das Testkontingent. Die Korrektur unterscheidet diese Fälle im Testvertrag und prüft den Erhalt des Entwurfs. |
| Erreichbarer Suchdienst | Der Emulator erreichte den isolierten Dienst. Die isolierten Vertragsprüfungen unterscheiden definierte Test-Nulltreffer, teilweise geprüfte Quellen, den Dienstausfall und die echte Kataloggrenze. Eine nicht abgedeckte Anfrage belastet dabei das Testkontingent nicht. |
| Echte Händlerantwort | Auf dem Windows-PC rief der lokale USB-Dienst die exakte Samsung-Variante für PLZ 3000 erneut bei DQ und MIXEL ab. Beide Direktlinks lieferten HTTP 200 und Bestand. Der letzte reale Abruf in der installierten App bleibt der physische Lauf `c7b5791`. |
| Ergebnisanzeige | Android zeigte im isolierten Lauf Testangebote mit offenem bzw. bestätigtem Test-Gesamtbetrag. Die aktuellen Händlerantworten passieren den App-Vertrag mit offenen Beträgen. Der strenge Endpreisfilter schliesst beide Angebote aus. |

Auf `9bab228` bestanden 218 automatisierte Tests, Typprüfung, Build und Browser-Smoke in DE und EN. Aktualisierte native Abnahme mit separater Testfallfolge im [gehosteten Emulatorlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47046001737). [Aktuelles UDI-09-Protokoll](2026-12-03-udi-09-multi-merchant.md#feldprüfung-mit-schweizer-plz--03122026).

## Getrennte Freigaben

| Abnahme | Status und nächste Aktion |
|---|---|
| Android ohne USB | Verifiziert auf Android 36 im CI-Emulator mit Testdienst auf `c2b5dac`. Lauf auf `9bab228` separat auswerten. |
| Echter Händlerabruf | Verifiziert für bekannte Angebote im Schweizer Katalog am 03.12. am PC und für `c7b5791` am 02.12. in der physischen App. Für eine freie Anfrage ausserhalb des Katalogs fehlt die freigegebene Quellanbindung. |
| Echte Kaufempfehlung | Blockiert. Beide Angebote lassen Pflichtkosten offen. Der nächste positive Test braucht einen freigegebenen Händlerbeleg für den konkreten Lieferort und Artikel. |
| Konkretes Handy | Der frühere reale Händlerabruf auf `c7b5791` ist beobachtet. Die erneute Installation und Prüfung warten auf ein für ADB erreichbares Gerät. |
| Betrieb bei ausgeschaltetem PC | Blockiert bis zum eingerichteten geschützten HTTPS-Dienst und Testkonto. Der gehostete Emulatorlauf prüft einen isolierten Testdienst. |
