# Pixel 1.3 · HTTPS-Suchstörung vom 06.12.2026

## Anfrage und Ursache

- Auslieferungsdatei `UDI Android 1.3 - HTTPS-Pilot.apk` aus `da5d0bd`, Paket `stream.soundweave.udi`, Version 1.3 (Code 4). SHA-256 `b8255e9c2a3f709ea8eb130e76ee5de9c6710d9e6b3ff088ebb1b54b60383dce`. Im Profil steht `https://udi.soundweave.stream`. [Datei- und Updatebeleg](2026-12-06-android-https-update.md).
- Das Pixel war für die Diagnose nicht per ADB erreichbar. Build auf dem Gerät, ursprünglicher Suchtext und Anfrage-ID vom Pixel wurden in dieser Sitzung nicht ausgelesen.
- `POST /api/v1/search` am echten HTTPS-Worker mit Ursprung `https://localhost`, leerem JSON und dem absichtlich ungültigen dreiteiligen Bearer-Wert `udi-diagnostic.invalid.session` ergab **HTTP 503, `unavailable`**, etwa 107 ms, Ray `a65d352add3fb8e0-ZRH`. Derselbe Wert an Supabase `/auth/v1/user` ergab HTTP 403. Ein falsches Autorisierungsschema am Worker ergab HTTP 401. Die frühe Abweisung deckte die Sitzungsprüfung im Worker bisher nicht ab.
- In `src/deal-client.mjs` wird HTTP 503 zu `unavailable`; `src/app.mjs` zeigt dazu «Die Websuche ist vorübergehend nicht erreichbar». `scripts/cloudflare/protected-worker.mjs` authentifiziert vor dem Suchauftrag. In der Probe wurden weder Suchanbieter noch Händler aufgerufen.
- Lokaler Cloudflare-Laufzeitvergleich mit gleicher Konfiguration und echter Supabase-Gegenstelle. Vor der Änderung HTTP 503 und `TypeError Invalid redirect value` mit Hinweis auf `fetch_redirect_error`. Der Auth-Fetch in `scripts/pilot-auth.mjs` verweigert Weiterleitungen mit `redirect: 'error'`.

## Korrektur und Abnahmegrenzen

- `scripts/cloudflare/wrangler.pilot.jsonc` aktiviert `fetch_redirect_error`. `OFFER_BUDGET` und der Schutz gegen Weiterleitungen bleiben erhalten. Gleiche Probe in Workerd nach der Änderung. Supabase HTTP 403, Worker **HTTP 401, `authentication-required`**. Der tatsächliche Worker hatte beim Vergleich noch HTTP 503. [Cloudflare-Kompatibilitätsflags](https://developers.cloudflare.com/workers/configuration/compatibility-flags/).
- Cloudflare Workers Builds meldet Erfolg für `3a651f3`, Version `25ef2f03-4235-4a73-beeb-539dd332c9a8`. Die erweiterte Vorprüfung gegen den öffentlichen HTTPS-Dienst ergibt `authProjectReady`, `authCors`, `searchCors`, `protectedSearch` und `authRoundTrip` je `true` für die Android- und iOS-Ursprünge. Der Prüflauf versendet keinen Anmeldelink und nutzt keinen Händler. APK 1.3 bleibt verwendbar. [Deployment](https://github.com/essenmitpassion-sudo/Catworld/runs/146188047726).
- Die Vorprüfung unterscheidet HTTP 401 vor der Sitzungsprüfung von HTTP 401 nach Zurückweisung des ungültigen Testwerts im Auth-Dienst. Der Regressionstest erzeugt einen Auth-Fehler bei funktionierender früher Sperre und erwartet `authRoundTrip: false`. Sechs gezielte Tests, 255 Gesamttests, Typprüfung und Build bestanden.

## Katalog und freie Suche

Workerd lokal mit demselben korrigierten Worker samt Durable Object, simulierter erfolgreicher Auth-Antwort und echten Händlerseiten. Am 06.12.2026 um 18:06 UTC lieferte «Samsung 990 PRO 2 TB», CH/3000, HTTP 200 mit zweimal `MZ-V9P2T0BW`. Die beiden Detailsseiten antworteten HTTP 200. Bestand laut zurückgegebenen Händlerfakten aktiv.

| Händler | Artikelpreis | Versand und Gesamtpreis |
|---|---:|---|
| [DQ Solutions](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) | CHF 439.00 | Offen |
| [MIXEL](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209) | CHF 450.90 | Offen |

«Yamaha P-145B Digitalpiano» lieferte über denselben Worker HTTP 422, `outside-catalog`. In diesem Lauf gab es keinen Suchanbieter- oder Händlerabruf für das Digitalpiano. Der HTTPS-Worker nutzt allein die katalogisierten Händler-URLs. Die echte Pixel-Anmeldung, die Händleranzeige auf dem Pixel und ein neuer über einen Suchanbieter gefundener Treffer bleiben offen.

## Echte Kandidatensuche ausserhalb des Katalogs

- Über den offiziellen kostenlosen Exa-MCP-Endpunkt mit einer öffentlichen Beispielanfrage und DQ-Domainfilter geprüft. Bei «Samsung T7 Shield 4 TB schwarz MU-PE4T0S/EU» lieferte Exa selbst den händlerseitigen Produktlink. UDI nahm nur zulässige Links an und prüfte den ersten Kandidaten direkt beim Händler. DQ HTTP 200, `MU-PE4T0S/EU`, verfügbar, CHF 699.00, Gesamtpreis CH/3000 offen. Die Antwort durchlief den gemeinsamen Suchdienst-Vertrag und den App-Client. Prüfzeit 18:09:02 UTC am 06.12.2026. Der lokale Vertragslauf verwendet keinen echten App-Login oder Cloudflare-Anbieteraufruf. [Exa MCP](https://exa.ai/mcp) · [DQ-Produktseite](https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-schwarz-hs4010).
- Die Suchquelle fand beim Apple Magic Trackpad USB-C andere DQ-Pfade. Die bestehende Pfadfreigabe deckt diese Seiten nicht ab. Der Test rief sie nicht ab und erweitert keine Händlerberechtigung. Damit bleibt die Abdeckung über weitere Produktarten offen.
- Der lokale Exa-Weg kostet CHF 0 und benötigt keinen Betreiberaccount. Exa dokumentiert direktes IPv4 für den anonymen Abruf. Dieser Zugang ist für den gehosteten Pilot bisher nicht belegt. Brave hat bereits einen lokalen UDI-Adapter, verlangt zur Aktivierung eine Karte und bietet beim Search-Tarif USD 5 Monatsguthaben. Tavily Researcher bietet als nächster gehosteter Prüfkandidat 1’000 Credits pro Monat ohne Karte mit Stopp bei Erschöpfung, sofern Pay-as-you-go deaktiviert bleibt. Eine Basic-Abfrage kostet einen Credit. Die Betreiberumgebung hat dafür keinen freigegebenen Projekt-Key. Nächster Probeauftrag: aus dem geschützten Worker einmal denselben öffentlichen Produkttest mit zugelassener Domain, fester Abfragegrenze und abgeschaltetem Pay-as-you-go ausführen. [Exa-Verbindungsanforderung](https://exa.ai/docs/get-started/exa-mcp) · [Brave-Tarif](https://brave.com/search/api/) · [Tavily-Limits](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits) · [Tavily-Nutzung im Backend](https://help.tavily.com/articles/5880393096-permitted-use-customer-applications).

## Android · signierte APK am echten HTTPS-Worker

- Android-36-AVD `udi-private-update` mit der exakten signierten Auslieferungsdatei, SHA-256 wie oben geprüft. Update mit unverändertem Installationszeitpunkt von Code 3 auf Code 4, normaler Start über `MainActivity`, HTTPS-Profil und Erhalt der Merkliste verifiziert. Der Magic-Link-Rücksprung verwendete einen synthetischen Auth-Dienst.
- Der Testdienst simulierte einmal HTTP 503. Die App zeigte die gemeldete Meldung und speicherte «Samsung 990 PRO 2 TB» mit Liefer-PLZ 3000. Der anschliessende Tipp auf «Erneut versuchen» sandte beides unverändert an den **echten** HTTPS-Worker. Der absichtlich ungültige Token führte zu HTTP 401 mit `authentication-required`. Die App zeigte «Erneut anmelden» und öffnete den Anmeldedialog. Login mit einem echten Pilotkonto und dessen Händlerergebnis bleiben offen.
- Chromium-Smoke in DE/EN und simulierte native Übergänge bestanden. Ein vollständiger iOS-Gerätelauf wurde in dieser Sitzung nicht ausgeführt. Der Pixel war über ADB nicht erreichbar. Die Originalanfrage des Pixel-Fehlers liegt nicht vor.
