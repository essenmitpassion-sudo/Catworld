# Kaufentscheidung für digitale Angebote · 02.12.2026

Funktionscheckpoint `b49b89148b57e82efe69b0a4a5f72ce358bb8b7f`. Geprüfte Eingabe im gemeinsamen App-Client «Dawn of War IV Commander Edition – Steam-Key, Schweiz».

- Die Browser-Gegenprobe zeigte zuerst drei gleichrangige Angebote, darunter eines mit nur CHF 40 Artikelpreis. Nach der Korrektur steht in der Standardansicht CHF 89 als niedrigster bestätigter Endpreis für dieselbe Postleitzahl. Der teurere bestätigte Treffer und der mit offenen Gebühren sind aufklappbar. Bei vollständigen Kosten ohne Händlerbestätigung bleibt die Empfehlung aus. Die Beträge stammen aus isolierten, ausdrücklich gekennzeichneten Testdaten. Anbieterlinks sind dort deaktiviert.
- Bestätigen Angebote unterschiedliche Postleitzahlen, fordert UDI den Lieferort an. Die Browserprüfung bei 390 Pixeln deckt auf Deutsch und Englisch auch Rückwege von den Angebotsdetails sowie den erhaltenen Suchentwurf ab. Typprüfung, Build, Browser-Smoke und 212 automatisierte Tests bestanden. Die vorbereiteten Android- und iOS-Pakete enthalten identische UI-Dateien. Die native Abnahme ist unten separat belegt.
- Der unabhängige Hardware-Live-Abruf bestätigte am 02.12.2026 um 21:05 Schweizer Zeit bei MIXEL für die Samsung 990 PRO 2 TB (MZ-V9P2T0BW) CHF 450.90 Artikelpreis und Verfügbarkeit. Versand und Gesamtbetrag blieben offen. Der englische Browserlauf öffnete den konkreten Produktlink. [MIXEL-Produktseite](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209).
- Für die Commander Edition bleiben der ausdrücklich zugelassene Händlerabruf und ein aktueller Beleg für Verfügbarkeit, Schweizer Aktivierung und CHF-Endpreis offen. Für die Live-Abnahme denselben Suchwunsch mit freigegebenem Dienst aus beiden nativen Apps ausführen. [Quellenprüfung und Zugang](2026-12-02-digital-key-evidence.md#öffentliche-quellenprüfung).

## Android-USB-APK

Lokaler Quellstand `fb5a1dd76645f6a567c9bdc5bd8bfd73525a0274`. `UDI Android USB fb5a1dd.apk`, 4’196’306 Bytes, SHA-256 `71DA69248912E5CD1D225015272E3304EAE4A13E23554A19E164BA384F0F568F`. Paket-ID `stream.soundweave.udi`, APK-Signatur V2 und dasselbe Entwicklungszertifikat wie bei der USB-APK vom 29.11. verifiziert. Die 38 UDI-Dateien entsprechen byteweise dem vorbereiteten USB-Profil. Die zusätzlichen leeren Cordova-Dateien stammen aus der nativen Verpackung. Das Paket ist lokal im Ausgabeordner des Auftrags gesichert.

Der isolierte Offline-Build verwendete das bereits vorhandene JDK 21 und Android SDK 36. Zur Wiederherstellung aus dem Quellstand das [USB-Buildprofil](../UDI-TESTEN.md) mit dem vorhandenen Entwicklungszertifikat nutzen. ADB meldete zweimal kein erreichbares Android-Telefon und einen Offline-Emulator. Die Windows-Geräteliste enthielt keine Android-, ADB- oder MTP-Schnittstelle. Die Installation und der USB-Live-Abruf am Telefon stehen für diese APK aus.

## Live-Suchdienst für das USB-Profil am PC

Zwei Freitextanfragen auf Deutsch und Englisch erreichten denselben isoliert gestarteten USB-Dienst und lieferten die aktuellen Schweizer Belege für die Samsung 990 PRO 2 TB (MZ-V9P2T0BW). Um 21:15 Schweizer Zeit meldete DQ Solutions CHF 439.00 und MIXEL CHF 450.90, jeweils als Artikelpreis bei verfügbarer Ware. Die englische Anfrage erhielt dieselben geprüften Beobachtungen. Beide Gesamtbeträge blieben offen. Die digitale Anfrage lag ausserhalb des USB-Katalogs. [DQ Solutions](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) · [MIXEL](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209).

## Android-Emulator und iOS-Simulator

| Plattform und Profil | Ergebnis auf `fb5a1dd` |
|---|---|
| Android ohne Dienst | Emulator installiert und gestartet. Freie Suche, Meldung zum fehlenden Dienst, Speichern, Watchlist und Wiederherstellung bestanden. Deutsch und Englisch geprüft. [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46959719461/job/143743975902). |
| Android mit Testdienst | Emulator installiert und gestartet. Anmeldung, abgelehnter Code, offene und bestätigte Testpreise, deaktivierter Händlerlink, Plus-Kontingent und Wiederherstellung von Sitzung und Suche bestanden. [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46959719461/job/143743976042). |
| iOS ohne Dienst | Simulator-App kompiliert. Freie Suche, Meldung zum fehlenden Dienst und Speichern auf Deutsch und Englisch bestanden. Der XCTest-Bildbeleg wurde exportiert. [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46959719461/job/143743975971). |
| iOS mit Testdienst | Simulator-App installiert und gestartet. Anmeldung und abgelehnter Code, offene und bestätigte Testpreise, Zeitlimit, widersprüchliches Angebot sowie Dienstfehler bestanden. Entwurf blieb beim Fehler erhalten. Sitzung, Plus-Kontingent und gespeicherte Suche waren nach dem Neustart wieder verfügbar. [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46959719461/job/143743975084). |

Der Live-Ablauf mit Anmeldung und echten Angeboten bleibt für beide physischen Plattformen offen.
