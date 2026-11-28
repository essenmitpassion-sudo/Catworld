# USB-Gerätetest und Händlerprüfung · 28.11.2026

Erster USB-Build auf `35c088fd3309d000f33938b8a40a6dfc5b321c67`. Android-Update auf `34f16ba7ba684d1d31657289799336f6d253863f` einschliesslich der RAM-Korrektur `8e05816`. Beide Builds entstanden aus einem isolierten Arbeitsordner mit JDK 21, SDK 36 und demselben Android-Debug-Zertifikat. Der Nutzer hatte der Einrichtung des SDK zugestimmt.

| Abnahme | Aktueller Nachweis | Offen |
|---|---|---|
| P0 · Ausgangsstand | Branch vor Änderungen sauber. Erste APK kompiliert, signiert, per ADB auf physischem Android 17 installiert und gestartet. Nutzer meldete eine abgelehnte Codeanfrage, früh endendes Diktat, ungenaue RAM-Auswahl und zu viel Text. Der lokale Dienst lief, seine Zähler enthielten keinen akzeptierten OTP-Aufruf. | Ursache der ursprünglichen Ablehnung am Gerät nicht reproduziert. ADB meldete danach kein erreichbares USB-Gerät. |
| P1 · Sprache | Negativprobe für den fehlenden Fortsetzungsbutton. DE/EN-Chromium-Prüfung bestätigt Teiltext, Weiterdiktieren in derselben Sprache, spätes Ergebnis nach Abbruch und Texteingabe. Android kompiliert die segmentierte Anfrage mit Rückfall auf Einzelergebnis. | Ob die installierte Android-Erkennung längere Pausen akzeptiert, muss ein Diktat am Gerät zeigen. Physisches iOS-Diktat offen. |
| P2 · Suche und Preis | 199 Unit-Tests, Typprüfung, Build, Chromium-Standard und der persönliche DE/EN-Ablauf über den lokalen Dienst bestanden. RAM-Regression prüft 128 GB, DDR5-Kits und unveränderten Text bei «2x38 oder 128gb». Zwei aktuelle direkte Händlerprüfungen siehe unten. | Für Arbeitsspeicher fehlt eine belegte Händlerquelle im aktuellen Katalog. |
| P3 · Persönlicher Einstieg | Ein Tipp öffnet das Testkonto, erst danach erscheint das Suchfeld. DE und EN prüfen echte Aufrufe an den isolierten Dienst, separate Code-Eingabe, abgelaufene Sitzung, offenen und bestätigten Testpreis, Fehler und Speichern. Auf dem physischen Android-17-Gerät ist das Update installiert und per SHA-256 bestätigt. Die installierte App erreichte den Testdienst über USB mit HTTP 200 und öffnete nach einem Tipp das Suchfeld. | Eine Suche und längeres Diktat auf dem physischen Gerät praktisch prüfen. |
| P4 · Weitere Blocker | Geschützter Live-Einstieg beginnt mit Anmeldung. Öffentliche Vorbereitung des Entwurfs bleibt als Nebenaktion verfügbar. Verkürzter Testeinstieg, Entwurf bei abgelaufener Sitzung und getrennte Testmarkierung geprüft. | Der geschützte native Live-Pfad braucht einen getrennt freigegebenen UDI-HTTPS-Suchdienst, ein dafür vorgesehenes Auth-Projekt mit öffentlichem Client-Schlüssel und ein freigeschaltetes Konto. |

APK-Datei `UDI Android Test v2.apk`, 4’215’453 Bytes. SHA-256 `D025A330AA32442FE0C9C93F29A279CE7D028F8448522B2E9CBAF6B5D145C919`. Die APK liegt lokal im Ausgabeordner des Arbeitsauftrags. Das Update verwendet Paket `stream.soundweave.udi` und kann über die erste Testinstallation installiert werden. Der Testdienst bleibt für den nativen Zugriff auf Loopback und ADB-USB-Rückleitung angewiesen.

Auf `34f16ba` waren Android-Emulator und iOS-Simulator je im Standard- und Testprofil erfolgreich. Auf `ffc1718` waren Android-Standard und beide iOS-Profile erfolgreich. Dieser ältere Android-Testprofillauf wurde abgebrochen. [Älterer Plattformlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46131573691) · [Plattformlauf für das Update](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46134703350).

## Echte Händlerprüfung am PC

Die normale Quellprüfung rief in DE und EN die bereits zugelassenen Händlerseiten auf. Produkt und Hersteller-ID `MZ-V9P2T0BW` entsprachen der Samsung 990 PRO 2 TB. Beide Seiten waren erreichbar und meldeten ein aktives Angebot. Der Browser öffnete jeweils die passende Produktseite.

| Quelle | Prüfzeit UTC | Artikelpreis | Lieferkosten und Endpreis |
|---|---|---|---|
| [DQ Solutions](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) | 10:21:20 | CHF 439.00 | Schweizer Lieferziel, Versand und vollständiger Gesamtbetrag blieben im Beleg offen. |
| [MIXEL Shop](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209) | 10:21:58 | CHF 450.90 | Schweizer Lieferziel, Versand, Zustand und vollständiger Gesamtbetrag blieben im Beleg offen. |

Beide Angebote blieben Teilbelege. Daraus folgt keine Endpreis-Empfehlung. Der PC-Lauf verwendete den bestehenden direkten Katalogweg ohne KI-Modellaufruf. Auf dem physischen Android-Handy sind Update und Ein-Tipp-Anmeldung bestätigt. Die Suche und ein längeres Diktat mit Pausen stehen für den persönlichen Gerätetest bereit. Der getrennte Testdienst und die Live-Anbindung haben eigene Abnahmen.

## Mobile Abnahme mit echten Angeboten

APK-Quellstand `b58ca58549b48598c1569580c54a79f328e98d53`. Das USB-Entwicklungsprofil prüft ausschliesslich den bereits zugelassenen öffentlichen Schweizer Katalog. Es hat keine Konto-Endpunkte, veröffentlicht keinen Dienst und verwendet keinen KI-Anbieter. Die App nutzt den bestehenden Live-Vertrag und lehnt Testantworten ab. Sie sendet den Suchwunsch nur an den lokalen PC. Der Händlerabruf verwendet feste zugelassene Produktseiten. Das geschützte Profil behält seine E-Mail-Code-Prüfung vor der Suche.

| Gate | Aktueller Nachweis und offene Abhängigkeit |
|---|---|
| A · Anmeldung | Der alte Fixture-Dienst verweigert eine Codeanfrage ausserhalb seiner synthetischen Zulassungsliste mit HTTP 403. Das wurde mit einer Wegwerf-Anfrage reproduziert. Der einzelne historische Nutzerrequest wurde nicht protokolliert. Der aktuelle geschützte Dienst startet ohne Betreiberkonfiguration nicht. Es fehlen das freigegebene Auth-Projekt mit öffentlichem Projektschlüssel, der getrennte UDI-HTTPS-Suchursprung und ein bestätigtes, freigeschaltetes Konto. |
| B · Suche | Die alte Benutzer-App nutzte den Fixture-Dienst. Dieser lieferte für «RAM 128 GB» HTTP 200 mit leerer Testliste, ohne Händlerabruf. Der neue USB-Dienst lieferte für die Samsung 990 PRO 2 TB echte Preise, Anbieterlinks und Prüfzeitpunkte. Die verpackte UI renderte beide Angebote in Chromium. Der native Abruf am physischen Gerät bleibt bis zur USB-Verbindung offen. |
| C · Ergebnisstatus | Echter Replay mit Gesamtbudget CHF 1 ergab HTTP 200 und zwei ausgefilterte Angebote. «Arbeitsspeicher DDR5 128 GB» ergab HTTP 422. Die automatisierte Gegenprobe trennt partielle Prüfung und HTTP 503 bei Quellenausfall. DE/EN unterscheiden diese Zustände vom Ausfall der lokalen Verbindung. |
| D · Oberfläche | Die verpackten UI-Dateien bei 320 px auf Deutsch und 390 px auf Englisch in Chromium geprüft. Kurzer USB-Hinweis, direktes Suchfeld, Preisdetails und Händlerlinks. Diktat- und RAM-Regressionen bestanden. Tatsächlicher Gerätescreen, Bildschirmtastatur und Mikrofonnutzung für diesen APK-Stand offen. |
| E · APK | Android-Debug-APK gebaut. V2 und identisches Zertifikat zur früheren Installation bestätigt. Die APK enthält keine Fixture-Dateien oder synthetischen Zugangsdaten. Die USB-Installation brach vor dem Gerätezugriff ab, weil ADB kein Gerät meldete. Android- und iOS-Assets wurden in Standard-, Fixture- und USB-Profilen geprüft. iOS-USB wurde hier nicht kompiliert oder installiert. |
| F · Sicherung | Der Code ist in `b58ca58` festgehalten. Der APK-Download liegt im lokalen Ausgabeordner. 201 Tests, Typprüfung, Build, normaler Chromium-Smoke und DE/EN-Gegenprobe für den isolierten Testdienst waren erfolgreich. |

APK `UDI Android Händlerangebote USB.apk`, 4’216’007 Bytes, SHA-256 `A0225C3996F7CDFA7AEF46C29A8F55376A940DD3C58B71056A8D4E7A280D779D`.

Der laufende lokale USB-Dienst lieferte am 28.11.2026 um 15:27:47 Schweizer Zeit für `MZ-V9P2T0BW` bei DQ Solutions CHF 439.00 und bei MIXEL Shop CHF 450.90. Versand und Endpreis blieben bei beiden offen. [DQ Solutions](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) · [MIXEL Shop](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209).
