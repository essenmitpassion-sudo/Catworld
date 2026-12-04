# Cloudflare-Worker · Schweizer Händlerprüfung · 04.12.2026

Ausgangspunkt `0db81dc` auf `development/udi`. Cloudflare Workers lief lokal mit Wrangler 4.171.0 und `nodejs_compat`. Der vorhandene App-Client prüfte den normalen Suchvertrag über einen lokalen Testtransport. Die Produktseite lieferte echte Händlerdaten. Testauthentifizierung und Laufzeit blieben lokal.

| Prüfung | Beobachtung |
|---|---|
| «Samsung T7 Shield 1 TB», CH/3000, 21:52:25 Uhr Schweizer Zeit | HTTP 200. DQ Solutions, MU-PE1T0S/EU, verfügbar, CHF 239.00. Versand und Gesamtbetrag offen. Der App-Client akzeptierte die Antwort. Lokale Antwortzeit inklusive Händlerabruf 722 ms. |
| Gleiche Anfrage mit Endpreisfilter, 21:52:47 | HTTP 200, null Treffer, ein passender Artikel mit offenen Pflichtkosten, PLZ 3000 erhalten. Die Antwort akzeptierte den iOS-App-Origin. |
| Kontrollfälle | Fehlende Anmeldung → 401. Anfrage ausserhalb des Katalogs → 422. Anfrage innerhalb der Händlerpause → 429. |
| Herkunft und Produktlink | [DQ-Produktseite](https://www.dq-solutions.ch/de/samsung-1-tb-t7-shield-portable-ssd-schwarz-hs1114). Die öffentliche Produktseite bestätigte den Händlerartikel. Bestätigter Versand oder Gesamtbetrag für CH/3000 fehlen. |

Der Worker verwendet dieselbe Katalogsuche, Händleridentität, Angebotsprüfung, Schweizer Preislogik und App-Antwort wie der bestehende Dienst. Der lokale Versuch beschränkt den Abruf auf registrierte DQ-Detailseiten, bricht bei Weiterleitungen ab und übergibt weder Suchtext, Liefer-PLZ noch Anmeldedaten an den Händler.

## Wiederholen

1. Im Projekt unter `scripts/cloudflare/.dev.vars` lokal `UDI_LOCAL_PROBE_TOKEN` mit 64 zufälligen Hex-Zeichen setzen. Diese Datei gehört in den ignorierten Entwicklungsbereich.
2. `npx.cmd --yes wrangler@4.171.0 dev --local --config scripts/cloudflare/wrangler.local.jsonc` ausführen. Der Worker lauscht auf `127.0.0.1:44077`. Im Windows-Sandboxbetrieb lässt sich `XDG_CONFIG_HOME` für den Prozess auf einen eigenen beschreibbaren lokalen Ordner setzen.
3. `POST /api/v1/search` mit lokalem Bearer-Token, `Content-Type: application/json` und dem normalen App-Vertrag senden. Beispieltext ist «Samsung T7 Shield 1 TB», Liefer-PLZ 3000. Den Test mit `completeCostsOnly: true` nach der Quellenpause wiederholen. Die lokale Prüfinstanz erlaubt maximal vier Detailabrufe pro Prozess.
4. `node --test tests/cloudflare-pilot.test.mjs` prüft denselben Antwortvertrag mit gekennzeichneten Testdaten, beide App-Origins und abgelehnte Anfragen an den Händler.

## Offene Abnahmen

Für Free-Betrieb wird die tatsächliche CPU-Zeit im Cloudflare-Konto benötigt. Die gemessene lokale Antwortzeit ist keine CPU-Messung. Für den geschützten Pilot folgen die echte Kontoprüfung und die dauerhafte Abrufgrenze. Bereitstellung, Android-/iOS-Geräteablauf über Mobilfunk und freier Suchzugang ausserhalb des Katalogs haben eigene offene Nachweise. Für einen bestätigten Endpreis braucht UDI einen belegten Gesamtbetrag für das konkrete Lieferziel. [Cloudflare-Laufzeit und lokale Entwicklung](https://developers.cloudflare.com/workers/local-development/) · [Workers-Limits](https://developers.cloudflare.com/workers/platform/limits/).

## Geschützter Worker und Persistenz

Fortsetzung ab `6569737`. Die gemeinsame Kontoprüfung wurde aus dem Node-Dienst übernommen. Wrangler 4.171.0 baute das Paket lokal mit dem SQLite-basierten `OfferBudget` (729.18 KiB, gzip 180.79 KiB). Der Vorgang lief mit `--dry-run`.

In der lokalen Cloudflare-Laufzeit antwortete die Produktionskonfiguration ohne Betreiberwerte mit 503. Der isolierte Integrationslauf mit simuliertem Auth-Anbieter und Händler antwortete für eine abgelehnte Identität mit 401. Für das bestätigte Testkonto wurde ein simulierter Händlerausfall als 502 zurückgegeben. Nach Neustart mit demselben SQLite-Speicher blieb die verbrauchte Reservierung erhalten und die zweite Anfrage erhielt 429. Unter eingeschränkten Windows-Prozessrechten scheiterte die SQLite-Bindung. Dieselbe lokale Prüfung mit normalen Windows-Rechten bestand. Der Tageswechsel und parallele Reservierungen sind zusätzlich automatisiert abgedeckt.

237 automatisierte Tests, Typprüfung, Build und Vorbereitung der 36 identischen UI-Assets je Plattform bestanden. Der Browser-Smoke für den Händler-Meilenstein bestand in Deutsch und Englisch. ADB und Windows meldeten bei der aktuellen Geräteprüfung keine Android-Schnittstelle. Physischer Android-Test sowie iOS-Geräteprüfung im geschützten Worker-Profil bleiben offen.

Die Sitzung bestätigte Cloudflare per OAuth mit Leserechten. Eine getrennte Worker-Umgebung mit Schreibfreigabe und ein freigegebenes UDI-Auth-Testprojekt mit bestätigtem Konto fehlen. Es gibt noch keinen HTTPS-Suchdienst für den Betrieb ohne PC. Nächste Aktion nach Bereitstellung des getrennten Ziels ist die HTTPS-Vorprüfung und die Messung des ersten echten Händlerabrufs unter dem Gratislimit. [Betrieb und Konfiguration](../SERVICE.md#cloudflare-worker-für-die-geschützte-katalogsuche--04122026).

## Rechenaufwand der Händlerprüfung

Ausgangsstand `e54eceb`. Der bisherige Parser baute für die DQ-Detailseite den vollständigen DOM. Ein einzelner lesender Abruf um 22:03:48 Uhr Schweizer Zeit lieferte 574’508 Bytes HTML. Der unveränderte alte Parser benötigte lokal 54,59 ms für den ersten Aufruf und 18,05 ms im Median der folgenden 30 Aufrufe. Der Worker verwendet jetzt einen ereignisbasierten Parser und dieselben gemeinsamen Regeln für Artikel-ID, Preis, Bestand und Ausschlüsse.

41 Paarmessungen auf exakt diesen Seitendaten verglichen die beiden aktuellen Parser in wechselnder Reihenfolge. Die Beobachtungen waren jedes Mal identisch. Der DOM-Parser benötigte zuerst 54,53 ms, danach im Median 11,89 ms und am 90. Perzentil 15,47 ms. Der Worker-Parser benötigte zuerst 14,77 ms, danach 2,76 ms und 3,19 ms. Der Wrangler-Trockenlauf baute 254,77 KiB (gzip 83,97 KiB) gegenüber 729,18 KiB (gzip 180,79 KiB). Das sind lokale Node-Messungen der HTML-Prüfung. Die Rechenzeit der ersten echten Anfrage im Cloudflare-Konto bleibt offen. Das kostenlose Kontingent setzt dort 10 ms CPU je Aufruf voraus. [Cloudflare-Limits](https://developers.cloudflare.com/workers/platform/limits/).

Der lokale Worker lieferte anschliessend zwei echte DQ-Angebote durch denselben App-Suchclient. Die Authentifizierung war die isolierte lokale Probe. Android- und iOS-App-Origin bezeichnen den geprüften HTTP-Vertrag.

| Lokaler Abruf · Schweizer Zeit | Produkt | Händlerpreis | Preisstatus CH/3000 |
|---|---|---|---|
| 22:08:19, Android-Origin | Samsung T7 Shield 1 TB · MU-PE1T0S/EU | CHF 239.00, verfügbar | Versand und Gesamtpreis offen |
| 22:08:33, iOS-Origin | [Kingston 16 GB DDR4 ECC RDIMM](https://www.dq-solutions.ch/de/kingston-ddr4-ecc-r-dimm-16gb-ddr4-ecc-memory-r01648) · KSM29RD8/16MEI | CHF 169.00, verfügbar | Versand und Gesamtpreis offen |

239 Tests, Typprüfung, Build, Offline-Lockfile-Trockenlauf und Chromium-Smoke DE/EN sind grün. Die Gegenproben enthalten verschachtelte Verkaufshinweise, HTML-Entities, fehlerhafte und mehrdeutige Produktdaten. Die Geräte- und die Cloudflare-CPU-Abnahme bleiben getrennt. Für die nächste Geräteprobe bleibt ein freigegebenes UDI-HTTPS-Ziel mit Auth-Testprojekt erforderlich. Die Kataloggrenze für freie Produktsuche und der fehlende Gesamtpreisbeleg bleiben offen.

## Zwei Händler für dieselbe Variante · UDI-09

Ausgangsstand `33a1fc1`. Im ersten Live-Vergleich prüfte der Worker DQ, warf aber die MIXEL-Variante als unbelegt aus. Ein direkter Vergleich derselben öffentlichen Seite zwischen dem bisherigen Dienst und dem Worker isolierte die Ursache. Bei MIXEL stehen MPN-Beschriftung und Wert als Nachbarn in einem Container innerhalb der Spezifikationsliste. Nach der Korrektur stimmen beide Prüfpfade auf derselben Seite überein. Der Prüfer verlangt die exakte MPN und die zum Katalog passende GTIN.

| Abruf am 04.12.2026 · Schweizer Zeit | Quelle für MZ-V9P2T0BW | Artikelpreis und Bestand | PLZ 3000 |
|---|---|---|---|
| 22:14:34 | [DQ Solutions](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) | CHF 439.00, verfügbar | Versand und Gesamtpreis offen |
| 22:14:34 | [MIXEL Shop](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209) | CHF 450.90, verfügbar | Versand und Gesamtpreis offen |

Der gemeinsame App-Client erhielt beide Händlerfakten mit Android-Origin über den laufenden lokalen Worker. Die Gegenprobe um 22:14:48 erhielt mit iOS-Origin, PLZ 3000 und dem Endpreisfilter HTTP 200, null Treffer und genau zwei Ausschlüsse wegen unvollständiger Pflichtkosten. MIXEL verweist beim lieferortspezifischen Versand auf den Checkout. Keiner der Abrufe bestätigt einen Gesamtbetrag. Ein weiterer Kauf- oder Checkout-Schritt fand nicht statt.

Automatisiert geprüft sind die fortgesetzte MIXEL-Prüfung bei gestörter DQ-Aufnahme, der Erhalt des früheren Quellenprofils und das Weiterzählen alter Abrufreservierungen. Beide Händler teilen sich das bestehende Tageslimit von 24 Abrufen. Je Händler gilt eine getrennte Pause. 244 Tests, Typprüfung und Build bestanden. Chromium-Smoke DE/EN bestand für den Worker-Integrationsstand. Die Herkunftsnachweise stammen aus echten Händlerseiten, die Anmeldung der Prüfinstanz und die App-Origins waren lokal. UDI-09 bleibt bis zum echten lieferzielbezogenen Gesamtpreis offen. PC-unabhängiger Gerätebetrieb und echte freie Suche ausserhalb des Katalogs bleiben eigene Abnahmen.
