# UDI-01 · Android-Suche ausserhalb des Katalogs · 03.12.2026

## Ausgangsstand

`development/udi` auf `b976c63`, sauberer Arbeitsbaum. Android 36 im lokalen AVD `udi-private-update`. Installierte und vor dem Kontrolllauf nochmals mit Datenerhalt installierte Entwicklungs-APK 1.2, Versionscode 3, App-ID `stream.soundweave.udi`, Build-Stand `7f961e7`. SHA-256 der APK und des zu Beginn installierten Pakets `50EE870F05C03856AEFC637B2B4DC4E566B884D7FD21421320B18F3CDD49BF6D`. Der Client blieb bytegleich, weil die Änderung auf dem Suchdienst liegt. [Build und bisheriger Live-Katalogtreffer](2026-12-03-udi-01-coverage.md#angebotsdetails-und-separater-android-testbuild).

Im normalen Android-Ablauf führte «Ich suche eine externe SSD 4 TB USB-C» zur Kataloglücke. Es gab keinen Händlerlink. «Suchwunsch bearbeiten» erhielt den Entwurf. Dieselbe Anfrage am laufenden lokalen Dienst lieferte HTTP 422 mit `outside-catalog`. Eingabe und Transport funktionierten. Die Auswahl der Angebotsquelle stoppte vor dem Händlerabruf.

## Korrektur und automatisierter Nachweis

Dienststand `a98af25`. Der lokale Dienst nimmt einen ausdrücklich vom Betreiber eingebundenen Suchadapter an. Der Katalog behält Vorrang. Der Adapter darf in der vorhandenen Schweizer Quellenliste eine Hersteller-ID zur Kandidaten-URL liefern. Der Dienst übernimmt den Treffer nur bei übereinstimmender Hersteller-ID auf der Händlerseite. MPN aus der Anfrage oder aus bekannten Katalogdaten behalten Vorrang. Der Standardstart bindet weiterhin keinen Suchanbieter ein.

Der HTTP-Test in `tests/native-usb-catalog.test.mjs` verwendet Beispieldaten. Er prüft zwei Formulierungen, die URL-Begrenzung, den Variantenvertrag und den Ausschluss bei aktivem Endpreisfilter. Alle 219 Tests, Typprüfung, Build und Chromium-Smoke DE/EN bestanden auf dem Dienststand.

## Kontrollierter Emulatorlauf mit echten Händlerdaten

Die lokale Prüfinstanz bekam zwei vorab ausgewählte Produkt-URLs und Hersteller-IDs. Beide Angebote fehlen im Katalog. Für beide Anfragen lief derselbe Suchanschluss. HTTP-Status, Artikelpreis, Hersteller-ID, Händler und Verfügbarkeit stammten aus frischen Abrufen der konkreten DQ-Detailseiten. Die Prüfinstanz lieferte selbst keine Angebotswerte. Die Seitenprüfung hielt über zehn Sekunden Abstand je Abruf ein. Die Kandidatenauswahl war kontrolliertes Testmaterial. Die automatische Auswahl aus einer autorisierten freien Suche bleibt unbelegt.

| Eingabe im Emulator | Echter Treffer in der App | Schweizer Prüfzeit | Preis und Bestand |
|---|---|---|---|
| Ich suche eine externe SSD 4 TB USB-C | [Samsung T7 Shield Portable SSD 4 TB](https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-schwarz-hs4010) · MU-PE4T0S/EU | 14:27:54 | CHF 699.00 Artikelpreis · verfügbar · Endpreis offen |
| Find me a portable Samsung T9 SSD with 2 TB | [Samsung T9 Portable SSD 2 TB](https://www.dq-solutions.ch/de/samsung-2-tb-t9-portable-ssd-schwarz-hs2118) · MU-PG2T0B/EU | 14:28:07 | CHF 439.00 Artikelpreis · verfügbar · Endpreis offen |

Beide Male zeigte die englische App-Ansicht DQ Solutions, Variante, Bestandsmeldung, Prüfzeit und den konkreten Händlerlink. Android-Zurück erhielt jeweils den eingetippten Suchwunsch. Die Prüfungen liefen im lokalen USB-Entwicklungsprofil über den Emulator. Anmeldung im geschützten Pilot, iOS, APK-Übergabe und physisches Handy sind separate Abnahmen.

## UDI-09 · Nachweis für PLZ 3000

Die T7 Shield erschien beim Abruf um 14:28:22 mit aktivem Endpreisfilter in keiner Angebotskarte. Die App meldete «No total price confirmed» und führte PLZ 3000 als unbelegtes Lieferziel. Der Prüfskript-Textvergleich suchte zunächst eine andere englische Formulierung. Der separate Abruf der unveränderten angezeigten Ansicht bestätigte die richtige Meldung, den aktiven Filter und null Angebotskarten.

Nach Rückkehr zum Standarddienst lieferten DQ und MIXEL für die bekannte 990 PRO 2 TB um 14:36:52 echte Artikelpreise von CHF 439.00 und CHF 450.90. Beide Gesamtbeträge waren offen. Der Folgeabruf mit demselben Lieferziel und dem Endpreisfilter ergab null Treffer und zwei Ausschlüsse wegen unvollständiger Gesamtkosten. Die DQ-Versandregeln nennen portofreie Inlandslieferung oberhalb der Kleinmengengrenze. Die AGB führen mögliche Nebenkosten separat auf. Für eine verbindliche Empfehlung fehlen auftragsbezogener Gesamtbetrag und Pflichtkostenbeleg für PLZ 3000. [DQ-Versandregeln](https://www.dq-solutions.ch/de/wissenswert/versandinformationen) · [DQ-Bedingungen, Abschnitt 4](https://www.dq-solutions.ch/de/wissenswert/agb) · [Zwei-Händler-Nachweis](2026-12-03-udi-09-multi-merchant.md).

## Verbleibender Zugang und Wiederaufnahme

Der befristete lokale Testdienst ist beendet. Beide freien Anfragen geben im wiederhergestellten Standarddienst HTTP 422 mit `outside-catalog` zurück. Der echte Katalogabruf beider Händler blieb erreichbar.

UDI-01 bleibt offen. Vorhanden sind einzelne öffentliche DQ-Detailseiten und ein begrenzter MIXEL-Detailpfad. Es fehlt ein für UDI und die Schweizer App-Nutzung freigegebener Produkt-Suchzugang, Feed oder Such-API mit konkreter URL und eindeutiger Hersteller-ID. Der Schweizer Conrad-Partnerfeed über Awin ist ein konkreter Kandidat. Händler- und Netzwerkfreigabe sowie Feedzugang für UDI sind offen. Der bestehende Digitec-Partnerzugang beschreibt die Anlieferung von Marktplatzdaten durch Händler. Ein UDI-Lesezugang ist daraus nicht belegt. [Conrad CH/Awin](https://ui.awin.com/merchant-profile/11467) · [Digitec-Händleranbindung](https://www.digitec.ch/de/page/werden-sie-haendler-12462) · [Quellenumfang](../SOURCES.md).

Sobald der Suchzugang vorliegt, den Betreiberadapter anschliessen und die beiden freien Anfragen ohne vorab ausgewählte Kandidaten im Emulator wiederholen. Der nächste positive UDI-09-Test nutzt einen freigegebenen Händler- oder Checkout-Lesebeleg für exakte Variante, PLZ 3000 und sämtliche Pflichtkosten. Die unabhängige Fortsetzung im Bestand ist OP-02 mit dem gespeicherten iOS-Startnachweis.
