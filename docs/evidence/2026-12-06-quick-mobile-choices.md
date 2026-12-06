# Schnellwahl auf dem Pixel · 06.12.2026

## P0 · Anmeldung und Update

Das Android-36-Prüfgerät nutzte die signierte APK 1.4, Versionscode 5, aus `5285c3c`. APK SHA-256 `15726022daed1d0c0e1fe1c6aa6b5bca5ce2d5b6c2c1d5970da095e6b22df79d`. Paket `stream.soundweave.udi`, Zertifikat SHA-256 `85fbadf4d12878099728da6914241977259a8c07f4c0416bf16a09d22d55e256`. Die APK installierte sich über die signierte 1.3. Das ursprüngliche Installationsdatum und die über die UI gespeicherte Suche blieben erhalten.

Der vollständig beendete Prozess zeigte nach Neustart direkt die Suche. Nach simuliertem Ablauf und Netzverlust blieb die Suche mit PLZ 3000 erhalten. Der nächste Versuch rotierte das Token. Nach bewusstem Abmelden forderte ein neuer Kaltstart wieder zur Anmeldung auf. Der Emulator verwendete synthetische Authentifizierung und einen kontrollierten Netzausfall. Der reguläre HTTPS-Endpunkt bestand die Vorprüfung. Echter Magic-Link-Login, Mobilfunk und iOS-Sitzung im Feld benötigen separate Abnahme.

## P1 · Direktsuche mit echten Quellen

| Wunsch | Ergebnis des lokalen App-Vertragslaufs mit den echten Quellantworten | Gemessene Dauer |
|---|---|---|
| 65 Zoll TV | TCL 65P7K bei MIXEL, CHF 860.90, verfügbar. Schweizer Versandtarif CHF 46.50, Endpreis offen. | Händler HTTP 264 ms, getrennter lokaler App-Vertragslauf 30 ms. |
| 65 Zoll Mini LED TV | Sharp 65JP7465E bei MIXEL, CHF 745.90, verfügbar. Schweizer Versandtarif CHF 3.25, Endpreis offen. | Händler HTTP 172 ms, getrennter lokaler App-Vertragslauf 5 ms. |
| Ticket Konzert Zürich Oper | 4. Kammerkonzert am 07.12., 19:00, Spiegelsaal. Der offizielle Spielplan zeigte einen aktiven Ticketlink. Preis und Gebühren offen. | Spielplan HTTP 118 ms, getrennter lokaler App-Vertragslauf 32 ms. |
| Opernaufführungen Zürich Opernhaus | Elektra, Manon Lescaut und Das Rheingold auf der Hauptbühne. Spielplanlink zum jeweiligen Termin. | Derselbe gespeicherte Spielplan, lokaler App-Vertragslauf 5 ms. |

Die Waren- und Konzertsuche verwendet bereits registrierte beziehungsweise ausdrücklich eingegrenzte öffentliche Seiten. Die zwei TV-Links erweitern nur den konkreten Produktpfad beim bestehenden MIXEL-Händler. Der Kalender stammt ausschliesslich vom Opernhaus und nutzt einen Abruf innerhalb des bestehenden Tagesbudgets. Der gefundene Konzerttermin liegt im ersten verfügbaren Spielplanausschnitt. Die Tonhalle-Option ist ein offizieller externer Link. Marktweite TV-Abdeckung und vollständige Saisonabdeckung sind offen. [TCL bei MIXEL](https://shop.mixel.ch/product/tcl-tv-65p7k-65-3840-x-2160-ultra-hd-4k-qled-1965139) · [Sharp bei MIXEL](https://shop.mixel.ch/product/sharp-tv-65jp7465e-65-3840-x-2160-ultra-hd-4k-mini-led-2028988) · [Opernhaus](https://www.opernhaus.ch/spielplan/kalendarium/) · [Tonhalle](https://tonhalle-orchester.ch/konzerte/kalender/).

## P2 · Vergleich und Chat-Import

Die beiden Suchwünsche gingen gemeinsam als ein Auftrag in einen öffentlichen ChatGPT-Gastchat. Nach rund 16 s war noch keine brauchbare Karte sichtbar. Beim nächsten abgelesenen Ergebnis nach rund 25 s waren beide Abschnitte vollständig. Der Chat fand den Samsung 65-Zoll-Mini-LED M70H bei MediaMarkt für CHF 499.95. Die Händlerseite bestätigte Artikelpreis inkl. MwSt., Online-Bestand und Gratisversand. Der vorgeschlagene TV war hier preisgünstiger als beide MIXEL-Karten. Der Gastchat fand zudem zwei spätere Konzerte, La Scintilla am 21.12. und den Liederabend Bryn Terfel am 14.12. Der Veranstalter bestätigte beide Termine. Sitzplatzbestand und Gebühren wurden separat als offen ausgewiesen. Der Kopierknopf lieferte in der Browserumgebung 0 lesbare Zeichen. Die sichtbaren Direktlinks wurden deshalb für den Import-Test benutzt. [MediaMarkt](https://www.mediamarkt.ch/de/product/_samsung-65-mini-led-m70h-4k-mini-led-prozessor-4k-vision-ai-smart-tv-2026-2290388.html) · [La Scintilla](https://www.opernhaus.ch/spielplan/kalendarium/scintilla-konzert-2/2026-2027/) · [Bryn Terfel](https://www.opernhaus.ch/spielplan/kalendarium/liederabend-bryn-terfel-1/2026-2027/).

Die Direktsuche braucht Eingabe und Suchaktion. Der Browser-Gastchat brauchte einen vorbereiteten Text und eine Sendeaktion für beide Fälle zusammen. Die Einfüge-Variante in UDI braucht den Wechsel in die App, Antwort einfügen, Vorschau anzeigen und Quellen prüfen. Der Android-Teilen-Einstieg startet mit Teilen, UDI-Auswahl und Quellenprüfung bei schon vorliegender Antwort. Die Handgriffe sind aus den Flows abgeleitet. Echte Laufzeiten pro App und pro Suchfall über Mobilfunk wurden noch nicht gemessen.

Der Import erhält den von ChatGPT gefundenen MediaMarkt-Link zur manuellen Prüfung. Die offiziellen Opernhaus-Detail- und Sitzplatzlinks bleiben nach Entfernen der Trackingparameter erhalten. UDI verarbeitet Anbietertexte lokal, fasst doppelte Kandidaten zusammen und kennzeichnet abweichende CHF-Beträge für denselben Link. In-App-Prüfung startet erst nach der Vorschau. Die Ticketprüfung öffnet den offiziellen Spielplanausschnitt, einzelne importierte Termine ausserhalb dieses Ausschnitts bleiben direkte Veranstalterlinks. Reine Freigabelinks werden weder angefragt noch publiziert. Die Betriebssystem-Ausgabe der installierten ChatGPT-, Claude- und Gemini-Apps bleibt auf Tims Pixel zu prüfen.

## Signierte APK 1.4.1 und gehosteter Stand

Die signierte APK 1.4.1, Code 6, stammt aus `5d825093fa05203ac89cdcefef829440dc437eea`. Dateiname `UDI Android 1.4.1 - HTTPS-Pilot.apk`. Datei-SHA-256 `f5be7ca125f358d6b00c03f615a6b35ba6286b3fd73a8a8a5ea7650154a08cc6`. Paket-ID und Zertifikat stimmen mit der bereits verteilten APK 1.3 überein. Das Android-36-Update übernahm die in 1.3 über die normale Oberfläche gespeicherte Suche und behielt das ursprüngliche Installationsdatum. Zwei anschliessende Prozessneustarts erhielten die synthetische Pilotsitzung.

| In der installierten APK 1.4.1 | Sichtbare Reaktion ab Suchen | Erste brauchbare Karte |
|---|---:|---:|
| TV-Direktsuche | 25 ms | 88 ms |
| Konzert-Direktsuche | 20 ms | 69 ms |
| TV aus Chat-Vorschau | separat nicht gemessen | 91 ms nach «Quellen prüfen» |
| Konzert aus Chat-Vorschau | separat nicht gemessen | 303 ms nach «Quellen prüfen» |

Die Messung betrifft den Android-Emulator mit synthetischer Authentifizierung und Quellantworten aus dem vorherigen echten Produkt- beziehungsweise Kalenderabruf. Sie endet an der ersten sichtbaren Karte mit direktem Quellenlink. Einfügen und Vorschau der Chat-Antwort verursachten in diesem Lauf keinen Backendaufruf. Die Importzeiten beginnen nach dem Einfügen und Auswählen, beim Klick auf «Quellen prüfen». Die Messwerte sind keine Mobilfunk-Latenzen.

Workers Builds bestätigte `5d82509` mit Build-ID `18325dea-7827-4c37-9e02-1729db7c4b86`. Die HTTPS-Vorprüfung bestand für Android und iOS. Die letzte echte Abweisung ungültiger Sitzungen erfolgte um 21:26:15 UTC mit HTTP 401, Ray Android `a65e5e287c03e46e-ZRH`, Ray iOS `a65e5e2989a5608c-ZRH`. Der authentifizierte gehostete Suchlauf steht separat aus. iOS-Standard lief auf `50f0a88` durch. Der iOS-Fixture-Build kompilierte und stoppte mit `xcrun simctl shutdown ETIMEDOUT`; er belegt keinen iOS-Kaltstart mit sicher gespeicherter Sitzung. Android-Fixture war auch auf `5d82509` grün. Im jüngsten Android-Standard-CI blockierte HTTP 429 von Maven Central die Abhängigkeitsauflösung. Lokal signierter Build und installierter Lauf waren erfolgreich. [Cloudflare](https://github.com/essenmitpassion-sudo/Catworld/runs/146253520853) · [iOS-Standard](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47702997986/job/146251080732) · [iOS-Fixture](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47702997986/job/146251081077) · [Aktuelle native Matrix](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47703695295).

## Gezielter Veranstaltungskalender

Die Filter «Konzert» und «Oper» wurden im offiziellen Kalender angeklickt und ihre Direktadressen anschliessend separat abgerufen. Der Worker nutzt pro Auftrag eine feste Kalenderadresse mit einer Reservierung im bestehenden `OFFER_BUDGET`. Der direkte Vergleich mit der bisherigen, ungefilterten Seite ergab für die allgemeine Konzertsuche drei Karten statt einer. Das separat geführte Kammerkonzert war im offiziellen Konzertfilter nicht enthalten und blieb über «Kammerkonzerte Opernhaus Zürich» erreichbar. [Konzertfilter](https://www.opernhaus.ch/spielplan/kalendarium/?filter=3) · [Opernfilter](https://www.opernhaus.ch/spielplan/kalendarium/?filter=1) · [Allgemeiner Kalender](https://www.opernhaus.ch/spielplan/kalendarium/).

| Eingabe | Beobachtete Termine und Ticketstatus im lokalen App-Vertrag |
|---|---|
| Ticket Konzert Zürich Oper | Liederabend Bryn Terfel, 14.12.2026 um 19:30 Uhr, und 2. La Scintilla Konzert, 21.12.2026 um 19:00 Uhr, mit offiziellen Ticketlinks. Familienkonzert «Klanghotel der Gefühle», 13.03.2027 um 15:00 Uhr, ausverkauft. |
| Opernaufführungen Zürich Opernhaus | Elektra, Manon Lescaut und Das Rheingold auf der Hauptbühne, je mit Ticketlink. |
| Kammerkonzerte Opernhaus Zürich | 4. Kammerkonzert, 07.12.2026 um 19:00 Uhr, Spiegelsaal, mit Ticketlink. |

Die Uhrzeiten entsprechen Zürich. Der App-Client erhielt die echten gespeicherten HTML-Antworten über den lokalen Worker mit synthetischer Sitzung. Das Kalendarium belegt den Ticketstatus. Sitzplatzbestand, Preise und Gebühren im Ticketshop bleiben offen. Der Regressionstest belegt die feste Quellenwahl, genau einen Abruf pro Suche und den bisherigen Antwortvertrag. 270 Tests, Typprüfung, Build, Chromium-Smoke und Wrangler-Dry-Run mit `OFFER_BUDGET` bestanden. Das Worker-Update erfordert keine neue APK. Der authentifizierte Suchlauf am gehosteten Dienst und am Pixel bleibt offen.

Commit `8b4874f` wurde auf `origin/development/udi` zurückgelesen. Cloudflare Workers Builds meldete Erfolg für Build `aa150fa4-f05b-4076-ada8-d0d69a119362`, Version `c4e3887f-b3ee-466a-a0db-7814e41a4bca`. `npm run pilot:remote-check` bestand für Android und iOS. Am 06.12. um 21:44 UTC wies der echte Endpunkt ungültige Sitzungen per HTTP 401 ab. Ray Android `a65e78454eefbb16-ZRH`, Ray iOS `a65e78463ecff79f-ZRH`. [Cloudflare-Build](https://github.com/essenmitpassion-sudo/Catworld/runs/146259204186).

## iOS-Sitzung im isolierten Testprofil

Der frühere XCTest speicherte das Testkonto in Capacitor Preferences. Das neue iOS-Profil durchläuft `PilotVault` und damit dieselben Keychain-Operationen wie die reguläre App. Ein eigener Keychain-Service und Installationsmarker trennen die Testdaten. Das Plugin weist einen Aufruf fürs falsche Profil ab. Der XCTest prüft den Zugriff auf eine geschützte gespeicherte Suche nach Prozessende und anschliessend den ausgeloggten Zustand nach einem weiteren Kaltstart. Der lokale Node-Test prüft die Bridge-Aufrufe mit kontrolliertem Speicher. Die Paketprüfung bestätigt die Markierung im Testprofil und deren Abwesenheit im Standardprofil. Die praktische Ausführung der Keychain im iOS-Simulator, echte Magic-Link-Sitzung und das physische Gerät bleiben getrennt zu belegen.

Mit bewusst verzögertem Löschvorgang bestätigte der bisherige Ablauf das Abmelden, obwohl die Testsitzung noch gespeichert war. `signOut()` wartet nun auf die Löschbestätigung. Der kontrollierte Test belegt, dass der Abschluss bis zur Speicherbestätigung offen bleibt und ein Neustart danach keine Sitzung wiederherstellt. Der signierte Android-Build braucht für diese Änderung am Testablauf kein Update. [iOS-Standardlauf auf `5d82509`](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47703695295/job/146253250882) · [Erster Keychain-Test auf `5392542`](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47706032415/job/146260674628).

## Erster Such-Tipp unter iOS

Der geschützte iOS-Simulatorlauf auf `5d82509` erreichte Anmeldung und Texteingabe. Der erste Tipp auf «Search» schloss die Tastatur und verschob die Schaltfläche von y=332 auf y=438. Der zweite Tipp öffnete die Ergebnisansicht. Die Korrektur behandelt zusätzlich zum Pointer-Ereignis den Kompatibilitäts-Mausdruck, damit der Fokus bis zum Klick auf dem Suchfeld bleibt. Der Browser-Test war vor der Änderung rot und bestand danach im 320-Pixel-Profil. Der unveränderte XCTest verlangt weiterhin eine Ergebnisansicht beim ersten Such-Tipp. Native Gegenprobe offen. [Fixture-Protokoll](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47703695295/job/146253250933) · [WebKit-Befund](https://www2.webkit.org/show_bug.cgi?id=322721).
