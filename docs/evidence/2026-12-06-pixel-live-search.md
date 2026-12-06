# Pixel 1.3 · HTTPS-Suchstörung vom 06.12.2026

## Anfrage und Ursache

- Auslieferungsdatei `UDI Android 1.3 - HTTPS-Pilot.apk` aus `da5d0bd`, Paket `stream.soundweave.udi`, Version 1.3 (Code 4). SHA-256 `b8255e9c2a3f709ea8eb130e76ee5de9c6710d9e6b3ff088ebb1b54b60383dce`. Im Profil steht `https://udi.soundweave.stream`. [Datei- und Updatebeleg](2026-12-06-android-https-update.md).
- Das Pixel war für die Diagnose nicht per ADB erreichbar. Build auf dem Gerät, ursprünglicher Suchtext und Anfrage-ID vom Pixel wurden in dieser Sitzung nicht ausgelesen.
- `POST /api/v1/search` am echten HTTPS-Worker mit Ursprung `https://localhost`, leerem JSON und dem absichtlich ungültigen dreiteiligen Bearer-Wert `udi-diagnostic.invalid.session` ergab **HTTP 503, `unavailable`**, etwa 107 ms, Ray `a65d352add3fb8e0-ZRH`. Derselbe Wert an Supabase `/auth/v1/user` ergab HTTP 403. Ein falsches Autorisierungsschema am Worker ergab HTTP 401. Die frühe Abweisung deckte die Sitzungsprüfung im Worker bisher nicht ab.
- In `src/deal-client.mjs` wird HTTP 503 zu `unavailable`; `src/app.mjs` zeigt dazu «Die Websuche ist vorübergehend nicht erreichbar». `scripts/cloudflare/protected-worker.mjs` authentifiziert vor dem Suchauftrag. In der Probe wurden weder Suchanbieter noch Händler aufgerufen.
- Lokaler Cloudflare-Laufzeitvergleich mit gleicher Konfiguration und echter Supabase-Gegenstelle. Vor der Änderung HTTP 503 und `TypeError Invalid redirect value` mit Hinweis auf `fetch_redirect_error`. Der Auth-Fetch in `scripts/pilot-auth.mjs` verweigert Weiterleitungen mit `redirect: 'error'`.

## Korrektur und Abnahmegrenzen

- `scripts/cloudflare/wrangler.pilot.jsonc` aktiviert `fetch_redirect_error`. `OFFER_BUDGET` und der Schutz gegen Weiterleitungen bleiben erhalten. Gleiche Probe in Workerd nach der Änderung. Supabase HTTP 403, Worker **HTTP 401, `authentication-required`**. Der tatsächliche Worker hatte beim Vergleich noch HTTP 503. [Cloudflare-Kompatibilitätsflags](https://developers.cloudflare.com/workers/configuration/compatibility-flags/).
- Die APK muss für die Worker-Korrektur nicht aktualisiert werden. Nach bestätigtem Deployment folgen die Probe am HTTPS-Worker, der echte Händlerabruf der 990 PRO 2 TB nach Anmeldung und separat eine erstmals frei gefundene Händlerseite.
