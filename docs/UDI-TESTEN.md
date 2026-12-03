# UDI selbst testen · 28.11.2026

## Android mit echten Händlerangeboten per USB

1. Im Projekt `node scripts/native-usb-catalog-service.mjs` starten. Der Dienst hört nur auf dem PC unter `127.0.0.1:4188`.
2. Auf dem verbundenen Android-Gerät USB-Debugging für diesen Rechner freigeben. Die aktuell gebaute und signierte APK «UDI Android 1.1 - USB-Test.apk» aus dem lokalen Ausgabeordner über ADB installieren. Ein Update über die vorhandene Test-App ist mit identischem Signaturzertifikat und `adb -s SERIENNUMMER install -r PFAD_ZUR_APK` möglich. `adb -s SERIENNUMMER reverse --no-rebind tcp:4188 tcp:4188` verbindet die App mit dem Dienst.
3. UDI öffnen und nach «Samsung 990 PRO 2 TB» suchen. Die Schweiz-Quellen werden bei Bedarf geprüft. Öffne den Preisbeleg und den Händlerlink. Versand und Endpreis können offen bleiben. «Arbeitsspeicher DDR5 128 GB» zeigt derzeit die Kataloglücke.
4. Für den geschützten Anmeldeablauf gelten die separat freigegebenen HTTPS- und Authentifizierungsziele. Die simulierten Daten dienen den getrennten automatisierten Prüfungen.

Zum lokalen Bauen JDK 21, Android SDK 36 und ADB verwenden. Aus dem Projekt `UDI_NATIVE_USB_CATALOG=1`, `npm run native:prepare` und `npm run native:check` ausführen. Im Ordner `android` anschliessend `.\gradlew.bat :app:assembleDebug -PudiNativeUsbCatalog=1`. Die APK liegt danach in `android/app/build/outputs/apk/debug/app-debug.apk`. [Aktueller APK-Nachweis und getrennte Geräteabnahme](evidence/2026-12-03-android-update-without-usb.md).

Bei «The local offer service is unreachable» zuerst prüfen, ob das entsperrte Handy über ein USB-Datenkabel verbunden und der Rechner für USB-Debugging zugelassen ist. Nach erneutem Einstecken die Weiterleitung prüfen und bei Bedarf neu setzen. Die signierte APK wird separat als Update installiert. Ein Git-Push legt den Quellstand ab. Der automatische Update-Kanal für das Handy ist unter OP-04 offen.

## Android ohne physisches Handy

Das lokale Testupdate von APK 1.0 auf 1.1 ist über Androids Paketinstaller belegt. Die [Update-Abnahme](evidence/2026-12-03-android-update-without-usb.md#wiederholung-und-auslieferung) dokumentiert Version, Signatur, Prüfsumme, Emulatorstart, Update und behaltenen Entwurf.

Build- und Startbefehle für den vorhandenen Emulator stehen beim [Abnahmenachweis ohne USB-Handy](evidence/2026-12-03-android-without-usb.md#wiederholbarer-start-ohne-physisches-handy).

## Native Prüfung

Die gleiche App-Oberfläche und der gleiche lokale Testdienst werden in getrennten Android-Emulator- und iOS-Simulatorläufen geprüft. Der Windows-Start ist die persönliche Browser-Testansicht. Für einen nativen Start benötigt Android einen Emulator oder ein Gerät mit der vorbereiteten Debug-App. Die iOS-Simulator-App braucht einen Mac mit Xcode. Der technische [Aufbau des isolierten nativen Profils](SERVICE.md#lokaler-nativer-testdienst) steht im Dienstprotokoll.

Native Nachweise zu cec80a5 und 28c48ca. Android startete die Standard-App im Emulator. Mikrofon-Erklärung, gespeicherte Suche und Sprachauswahl nach Neustart bestanden. Der Android-Testdienstlauf auf cec80a5 stoppte beim Laden der Gradle-Abhängigkeiten mit HTTP 429 von Maven Central. iOS kompilierte beide Profile. Die Standard-App war im Simulator sichtbar. XCTest erhielt den Accessibility-Baum zu spät für die erste Prüfaktion. Der frühere Diktat-Nachweis auf 703cc82 bleibt separat datiert. Die lokale Paketprüfung bestätigt für den Designstand 34 Standard- und 35 Testdateien pro Plattform mit identischer UI und getrennten Netzwerkprofilen. [Native CI auf cec80a5](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46082564799) · [Native CI auf 28c48ca](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46083728626).

Auf 28c48ca erreichte der Android-Testdienst Anmeldung mit Code, offenen Versand, bestätigten Test-Endpreis und Speichern. Beim nächsten Suchwunsch erreichte das emulierte Mausereignis den Suchknopf mit offener Tastatur nicht. Der erneute Prüfschritt verwendet eine Touch-Geste und zeichnet ihr Ziel beim Fehlschlag auf. Die identische CDP-Geste erreichte den Knopf im DE/EN-Browsertest. Der separate Android-Standardbuild auf 28c48ca erhielt HTTP 429 von Maven Central. [Android-Testdienstlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46083728626/job/140789624521) · [Android-Standardbuild](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46083728626/job/140789624876).

Auf cec80a5 stoppten die iOS-Testdienstaktionen bei der Sprachauswahl, vor dem ersten Dienstaufruf. Der iOS-Test wartet beim Start begrenzt auf die tatsächliche Bedienaktion und öffnet die Sprachauswahl nur bei nötigem Wechsel. Die unabhängige Prüfung beider Sprachen bleibt im Standardprofil erhalten. XCTest-Nachweise nach der Anpassung und die Geräteprüfung stehen aus. [iOS-Testdienstlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46082564799/job/140785976704).

## Aktueller Abnahmestand

| Plattform | Praktischer Nachweis | Offene Stelle |
|---|---|---|
| Android-Emulator | Standard- und Testprofil auf 8493cc2 bestanden. Im Testprofil sind Anmeldung mit Code, beide Preiszustände, Zeitüberschreitung, widersprüchliche Antwort, Dienstfehler, Speichern und Wiederherstellung nach Prozessende belegt. | Start und Ein-Tipp-Anmeldung im Update am physischen Gerät belegt. Suche und längeres Diktat im persönlichen Gerätetest offen. |
| iOS-Simulator | Das Testprofil auf 6bb5ea6 bestand Anmeldung, beide Preiszustände, Fehlerfälle, Speichern und Sitzungswiederherstellung. Das Standardprofil auf 8493cc2 bestand Diktatdialog, Textsuche DE/EN, Speichern und Neustart. | Physisches iOS-Gerät steht aus. |
| Windows-Vorschau | Die ausgelieferte CMD-Datei startete beim kontrollierten Aufruf den markierten lokalen Dienst. Die App antwortete mit HTTP 200. Der DE/EN-Ablauf bis zur Suche wurde separat in Chromium geprüft. | Persönlicher Doppelklick und automatisches Öffnen im Standardbrowser offen. |

Die Android-Codebestätigung bei eingeblendeter Tastatur war der erste gezielte Schritt. Für den nächsten Nachweis ist die gleiche App auf einem physischen Gerät vorgesehen. Der Prüflog auf 65103db meldet das Formular als Klickziel und null Verifikationsaufrufe. Die Gegenprobe auf 8493cc2 zeigte die anschliessend erfolgreiche Codebestätigung. [Aktuelle native Läufe](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46084789235) · [iOS-Designlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46083728626/job/140789624845) · [Standard-CI](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46084789339).

Auf einem iPhone führt «Einsprechen» zur Erklärung und zur Wahl der Erkennungssprache. Tippe bewusst auf «Diktat starten», erlaube gegebenenfalls Mikrofon und Spracherkennung und kontrolliere den bearbeitbaren Text. Falls die lokale Erkennung fehlt oder ein Zugriff abgelehnt ist, gib den Wunsch per Tastatur ein. Beende ein laufendes Diktat vor der Suche. Die praktische Diktatprüfung auf einem physischen iPhone steht aus.
