# Android-HTTPS-Pilot als Update · 06.12.2026

Ausgangsstand `abcc794` auf `development/udi`. Der öffentliche Worker akzeptiert den Android-Origin und weist eine Anfrage ohne gültige Sitzung mit HTTP 401 und `authentication-required` ab. Der Magic-Link-Redirect wurde separat im Supabase-Projekt `udi-pilot` bestätigt. [Einrichtung](../TASKS.md#aktuelle-wiederaufnahme--06122026).

| Nachweis | Bestehende Handy-Basis | Signierte Emulator-Prüfdatei |
|---|---|---|
| Android-Version | 1.2 / Code 3 | 1.3 / Code 4 |
| Paket | `stream.soundweave.udi` | `stream.soundweave.udi` |
| Herkunft | `76667c2`, letzte dokumentierte physische Update-Installation | `abcc794` plus Versionserhöhung und lokale Merkliste für den Worker-Pilot |
| Dateiname | `UDI Android 1.2 - Chat-Import 76667c2.apk` | `udi-1.3-update-qa-only.apk` |
| SHA-256 der Datei | `b28700d52310feb3bfc709a4a67e83279afe98ec52681e09e99dca266c926594` | `06320dbec3380bd930566721a1169a44b1e27151ebd58abe2ed1d0a4a843e04a` |

Das APK-Signaturzertifikat stimmt bytegenau im Fingerabdruck überein. SHA-256 des Zertifikats `85fbadf4d12878099728da6914241977259a8c07f4c0416bf16a09d22d55e256`. Android Build Tools 35.0.0 prüften Paket-ID, Versionscode und Signatur. Build mit JDK 21 und SDK 36, gemeinsamem HTTPS-Profil, `npm run native:prepare`, `npm run native:check` und Gradle. Prüfdatei und Wiederholungsskript liegen im isolierten lokalen Arbeitsordner `C:/Users/TimG/Documents/Codex/2026-11-27/sei-ceo-und-lead-developer-warte/work/udi-android-13-https-update`.

1. Im Android-36-Emulator das bisherige Paket installieren und über seine App-Oberfläche einen Suchwunsch speichern.
2. Darüber die signierte Prüfdatei installieren. Android akzeptierte Code 3 → 4 und behielt das ursprüngliche Installationsdatum. Die MainActivity startete regulär.
3. Die installierte WebView enthielt `https://udi.soundweave.stream` und den Magic-Link-Modus. Von der WebView erreichte eine geschützte Anfrage den echten Cloudflare-Worker und bekam HTTP 401. Die App prüfte anschliessend den nativen Callback und zeigte den gespeicherten Wunsch aus 1.2. Die Anmeldung dafür verwendete ausdrücklich synthetische Providerantworten und löste keine E-Mail und keinen Händlerabruf aus.

Der Worker stellt die Suchroute bereit. Das Buildprofil für diesen Host verwendet deshalb weiterhin die native Merkliste auf dem Gerät. Nach der Anmeldung bleiben die bestehenden lokalen Suchen sichtbar und bearbeitbar. Das isolierte Testprofil und der Node-Pilot behalten die kontogebundene Merkliste. 253 Tests, Typprüfung, Build und Chromium-Smoke bestanden.

## Private Auslieferung und Pixel

Für `906daea` bestanden beide Android-CI-Profile. Die zusätzliche Build-Vorprüfung liest die öffentlichen Auth-Einstellungen genau einmal mit dem Publishable Key. Die Gegenproben belegen falschen Schlüssel und deaktivierte E-Mail-Anmeldung bei ansonsten korrekten CORS-Antworten. Der echte Projektcheck steht mangels lokaler Werte aus. [Plattformlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47677046607).

Die verbundene Google Drive-Ablage gehört dem verifizierten Betreiberkonto und meldet ausschliesslich den Eigentümer als Zugriffsberechtigten. Ein Upload und dessen Downloadprüfung stehen aus. Die Emulator-Prüfdatei bleibt wegen der synthetischen Auth-Konfiguration lokal. Für den tatsächlichen Build fehlen `UDI_AUTH_ORIGIN` und `UDI_AUTH_PUBLISHABLE_KEY` des Projekts `udi-pilot`.

Nach Übernahme der öffentlichen Projektwerte folgt der echte signierte Build mit Versionscode 4. Dieselbe Datei auf Signatur, Buildprofil und Emulator-Update prüfen. Anschliessend in die private Ablage hochladen, deren Berechtigungen zurücklesen und die Originalbytes vom veröffentlichten privaten Dateilink authentifiziert herunterladen. Erst bei gleichem SHA-256 gilt der Download als geprüft.

Auf dem Pixel bei ausgeschaltetem Heim-PC WLAN deaktivieren, den privaten Link im verbundenen Google-Konto öffnen, die APK herunterladen und «Aktualisieren» wählen. UDI öffnen, Anmeldelink anfordern, denselben Link in der Mail-App dieses Pixels öffnen und nach «Samsung 990 PRO 2 TB» suchen. Einen sichtbaren Händlerlink öffnen und die alte gespeicherte Suche prüfen. Das ist eine separate Geräteabnahme. Eine Anfrage ausserhalb des Katalogs braucht weiterhin einen freigegebenen Suchanbieter.
