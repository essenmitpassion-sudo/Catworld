# UDI · Skalierbare Produktsuche · 03.12.2026

## Ausgangsstand und erster Engpass

Sauberer Arbeitsstand `5827710` auf `development/udi`. Auf Android 36 im AVD `udi-private-update` war die signierte APK 1.2, Code 3, Build `7f961e7` installiert. Der normale Einstieg erhielt «Ich suche eine externe SSD 4 TB USB-C». Der laufende Standarddienst meldete für denselben Text HTTP 422 `outside-catalog`. Im Emulator blieb der Suchentwurf beim Bearbeiten erhalten. Der Übergang zur Kandidatensuche fehlte. App-Format und Transport waren funktionsfähig. [Paketnachweis](2026-12-03-udi-01-uncatalogued-android.md).

## Was der neue Suchweg belegt

`scripts/brave-search.mjs` liefert bei ausdrücklicher Einrichtung einen getrennten, budgetbegrenzten Suchweg. `scripts/native-usb-catalog-service.mjs` nutzt ihn nur für Kataloglücken. `scripts/discovery.mjs` beschränkt neue Links auf erlaubte Host- und Produktpfade. `scripts/verification.mjs` liest die Artikelidentität und Angebotspreise von der Produktseite. `scripts/scans.mjs` hält fehlende Identitätsbelege intern als `identity-unverified` fest. Ein belegter Variantenwiderspruch oder entfernter Händlerlink zählt als ausgesondertes Angebot. Ein vorübergehender Ausfall bleibt davon unterscheidbar. Die bisherige Browser-Prüfprotokollierung speichert die Prüfgründe ohne Suchtext. Die Preise und Rangregeln werden weiterhin gemeinsam angewendet.

Im Emulator wurde für «Ich suche eine Samsung T7 Shield Portable SSD 4 TB» eine per Testtransport bereitgestellte Brave-Antwort mit genau einem Link verarbeitet. Die Antwort enthielt weder Titel noch Hersteller-ID, Preis oder Bestand. Die unveränderte installierte APK bezog diese Fakten über den Dienst aus der tatsächlichen DQ-Produktseite. Das Angebot erschien um 15:30:42 Schweizer Zeit als «Samsung 4 TB T7 Shield Portable SSD, Schwarz», MU-PE4T0S/EU, verfügbar, CHF 699.00 Artikelpreis. Die App zeigte den Direktlink, die Prüfzeit, offene Versandkosten und den unbestätigten Lieferort 3000. Um 15:30:58 zeigte der aktivierte Endpreisfilter nach erneutem Händlerabruf keine Angebotskarte. Die Sucheingabe blieb beim Zurückgehen erhalten. [DQ-Detailseite](https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-schwarz-hs4010).

Der befristete Testdienst wurde danach beendet. Der reguläre Dienst läuft wieder und zeigte für den unregistrierten Wunsch erneut HTTP 422. Ein echter Suchaufruf an Brave wurde nicht ausgelöst. Die gezielte Händlerprüfung im Emulator ist eine Live-Prüfung. Der Suchanbieter im selben Lauf war ein Testtransport.

## UDI-06 · Erweiterbarkeit und nötige Quellenfreigaben

| Prüfung | Kandidaten | Händlerprüfung | Bestätigter Gesamtpreis |
|---|---|---|---|
| 4-TB-SSD im Android-Emulator | Ein über den Testtransport gelieferter neuer DQ-Link | Ein aktuelles DQ-Angebot mit Händler-MPN | keiner |
| Zurückgehaltene zweite Kategorie, nach Implementierung geprüft | USB-C-Dockingstation im isolierten HTTP-Vertragstest | Test-Produktseite mit DOCK-1313. Dieselben Adapter-, Prüf- und Preisfunktionen. | keiner |
| Zweite Kategorie, externe Gegenprobe | Öffentlicher DQ-Link für LaCie Rugged HDD 4 TB | Stabile Händlerseite gefunden. Ihr `hl`-Pfad liegt ausserhalb des für UDI freigegebenen Prüfmusters. Der Test am Quellenregister verwirft ihn vor dem Abruf. | keiner |
| Weitere Quelle | MIXEL ist für einen bekannten 990-PRO-Link verifiziert. Conrad CH/Awin ist Kandidat für neue Links. | Keine zusätzliche Live-Quelle freigeschaltet. Für Conrad fehlen Netzwerk- und Händlerfreigabe und der konkrete Schweizer Feedzugang. | keiner |

Für den nächsten zugelassenen Händler erfasst `src/sources.mjs` die Angebots-URL-Regeln. In `scripts/verification.mjs` kommt nur ein Parser hinzu, falls die gemeinsame Produkt-/Angebotsstruktur der Quelle nicht ausreicht. Preisberechnung und Ranking bleiben gemeinsam. [LaCie-Händlerseite](https://www.dq-solutions.ch/de/lacie-4-tb-rugged-usb-c-harddisk-weiss-hl4079?m=7090&mobile=off) · [Conrad CH/Awin](https://ui.awin.com/merchant-profile/11467).

Brave Web Search bietet einen offiziellen Produkttext-zu-URL-Weg ohne zusätzlichen Modellaufruf. Es fehlt der aktivierte Betreiberzugang. Die geprüfte Variante kostet laut Anbieter USD 5 pro 1’000 Anfragen. USD 5 Monatsguthaben reichen bei diesem Tarif für bis zu 1’000 Anfragen. Eine Karte ist auch bei USD 0 Vorauszahlung erforderlich. DQ- und MIXEL-Detailzugang erweitern die Suchrechte nicht auf dortige Suchendpunkte. Der vorhandene Gateway-Weg braucht einen eigenen Betreiberzugang, Modell und Budget. [Brave-Tarif](https://brave.com/search/api/#pricing) · [Zugangsvoraussetzungen](https://api-dashboard.search.brave.com/documentation/resources/help-feedback) · [Quellenübersicht](../SOURCES.md).

## UDI-09 · PLZ 3000

Nach Wiederherstellung des Standarddienstes lief dieselbe 990 PRO 2 TB am PC durch beide Händlerpfade. Um 15:32:51 Schweizer Zeit lieferte DQ CHF 439.00 und MIXEL CHF 450.90. Beide lieferten Artikelpreis und Bestand. Der Dienst führte für PLZ 3000 in beiden Antworten keinen lieferzielbezogenen Beleg für Versand, zusätzliche Steuern, Importkosten, Gebühren oder Gesamtsumme. Im strengen Folgeabruf schloss er beide Treffer wegen fehlender Endpreisbelege aus.

DQ veröffentlicht Inlandversandregeln und nennt Mehrwertsteuer als im Artikelpreis enthalten. Daneben nennt DQ gesonderte Nebenkosten. MIXEL verweist auf den Versandtarif der konkreten Sendung. Die öffentlichen Bedingungen ergänzen die Kostenprüfung, liefern aber keinen Händlergesamtbeleg für die konkrete PLZ und Zahlungsart. Eine automatische Nullsetzung würde die Beleglage verfälschen. Keine Bestellung, kein Checkout und keine Auslandsschätzung. [DQ-Versand](https://www.dq-solutions.ch/de/wissenswert/versandinformationen) · [DQ-Bedingungen, Ziff. 4](https://www.dq-solutions.ch/de/wissenswert/agb) · [MIXEL-Lieferkosten](https://shop.mixel.ch/versand).

## Automatisierte Prüfung

222 Tests, Typprüfung, Build und Chromium-Smoke auf Deutsch und Englisch bestanden. Der HTTP-Vertragstest deckt ein fehlendes Identitätsmerkmal, eine abweichende Variante, entfernte Kandidaten, die zweite Produktkategorie und den separaten Endpreisfilter ab. Die Brave-Tests prüfen Länder-/Quellenbegrenzung, Budgetgrenze, Ausfall und echte leere Antwort mit lokaler Testantwort.

## Fortsetzung

Mit ausdrücklich freigegebenem Search-Zugang und eingerichteter Grenze dieselben Android-Schritte mit echten, noch unbekannten Kandidaten wiederholen. Danach eine neue Kategorie und eine weitere Quelle mit dokumentierter Abruffreigabe testen. Für UDI-09 separat einen Händler- oder Checkout-Lesebeleg mit Pflichtelementen und Gesamtbetrag für CH/3000 nutzen.
