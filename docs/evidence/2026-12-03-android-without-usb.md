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

## Nächste Station

Der isolierte Dienst meldete bisher auch für beliebige freie Anfragen ausserhalb der unterstützten Beispiele einen Nulltreffer. Als nächstes den Dienstvertrag angleichen und eine freie Anfrage, einen definierten leeren Testfall und den technischen Fehler als getrennte Stationen abnehmen. Die geschützte echte Händlerroute bleibt von der freigegebenen Dienstkonfiguration abhängig.
