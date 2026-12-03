# UDI · Pilotentscheidung und Kosten · 03.12.2026

## P0 · Ausgangsstand verifiziert

Ausgangsstand `be8c333` auf `development/udi` im bestehenden Catworld-Checkout. Der Arbeitsbaum war sauber. Das reguläre Android-36-Emulatorprofil startete APK 1.2, Code 3. Der eigene 4-TB-USB-C-Wunsch führte zur erwarteten Kataloggrenze. Zurück erhielt die Eingabe. Das physische Android-Handy hat einen getrennten, früheren USB-Startnachweis. Die Reaktion nach Abstecken belegte die Abhängigkeit vom Entwicklungs-PC. [Handy und Paket](evidence/2026-12-03-android-update-without-usb.md#update-auf-dem-physischen-android-handy-per-usb--03122026).

| Teil | Implementiert und automatisiert geprüft | Praktisch belegt |
|---|---|---|
| Anmeldung | Geschützter Dienst, E-Mail-Code, Kontentrennung und Kontingent. Separater Testtransport. | Android-Emulator und iOS-Simulator mit Testkonten. iOS-Prüflauf zu `6d3e5d9` bestand Start und Codeanmeldung, stoppte bei gekürzter XCTest-Texteingabe vor der ersten Suche. Reales Pilotkonto offen. |
| Sprache | Native Sprachbrücken, Berechtigung und editierbares Suchfeld. Sprachbrücken-Simulationen auf beiden Plattformzweigen. | Android-Erklärung am Emulator geprüft. Reales längeres Diktat und Wiederaufnahme auf beiden Telefontypen offen. |
| Suche | Gemeinsamer Scan, CH-Preisvertrag, Katalog, optionaler Suchadapter, geschützter HTTPS-Client. | Reale DQ/MIXEL-Detaildaten im lokalen Betriebsprofil und dokumentierte Android-Abläufe. Breite Suche und Mobilfunk bei ausgeschaltetem PC offen. |
| iOS/Android | Gemeinsame Oberfläche und getrennte Profile. | Beide Android-Profile auf `6d3e5d9` bestanden. iOS-Testprofil im selben Lauf teilweise bestanden. [Nativer Prüflauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47160951216). |

Wichtigster Engpass ist ein unterwegs nutzbarer Ablauf mit überprüfbarer Händlerentscheidung. Ein geschützter, separat autorisierter Dauerhost samt Testkonto fehlt. Ein lokaler Ablauf kann bereits ohne diesen Zugang geprüft werden. Die Grundlogik für Preise, Quellen und Suchentwürfe bleibt die gemeinsame Grundlage.

Weitere Status, Belege und nächste Aktion folgen unter P1 bis P4 in diesem Dokument.
