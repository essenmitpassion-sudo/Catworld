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

## P1 · Betriebsmodelle und kleinster Versuch

| Modell | Belegtes Potenzial | Entscheidende offene Frage |
|---|---|---|
| Lokal mit vorhandenem Chat | Kopierbarer Text benötigt keinen UDI-Server und keinen API-Vertrag. Die offiziellen Freigabelinks geben Chat-Inhalte nach den Regeln des Anbieters weiter. Ein Chat-Link ist kein stabiler Angebotsdatenvertrag. Die Android-Testinstallation hatte Chrome, aber keine der drei Chat-Apps. Claude Desktop lieferte in dieser Sitzung keine bedienbare Chat-Oberfläche. | Auf Android und iOS sind Kopieren, Ziel-App und Rückweg mit einem tatsächlich nutzbaren Gratis-Konto zu messen. Wie viele Handgriffe spart die Aufbereitung ab dem ursprünglichen Wunsch? |
| Hybrid | Direkte Produktseiten liefern teils Variante, Bestand und Artikelpreis. Der vorhandene Dienst und die Preislogik sind wiederverwendbar. Die Händlerprüfung kann für einzelne vorgelegte Links ohne bezahlte Websuche arbeiten. | Belegt der Händler auch den Endpreis für genau diesen Markt? Kann der freigegebene Dienst den Link von ausserhalb des Entwickler-PCs prüfen? |
| Eigene UDI-Suche | Der vorhandene Brave-Anschluss kann neue Links finden. Offizielle Feeds können lizenzierte Produktdaten liefern. Der Abruf der Händlerseite und die vollständige Preisprüfung bleiben eigene Schritte. | Es fehlen freigegebener Brave-Zugang, belastbare CH-Abdeckung und separat freigegebene Feed-Verträge. Nischenhändler und Gutscheine anhand der zwei konkreten Fälle prüfen. |

[ChatGPT-Freigabe](https://help.openai.com/en/articles/7925741-sharing-conversations-and-scheduled-tasks-in-chatgpt) · [Claude-Freigabe](https://support.claude.com/en/articles/10593882-share-and-unshare-chats) · [Gemini-Freigabe](https://support.google.com/gemini/answer/13743730?co=GENIE.Platform%3DiOS).

Cloudflare Workers Free hat ein Tageskontingent von 100’000 Anfragen und 10 ms CPU pro Aufruf. Die bestehenden Node- und SQLite-Schnittstellen brauchen dort eine Anpassung. Eine verfügbare Oracle Always Free VM könnte den Dienst mit persistentem Speicher für CHF 0 betreiben. Oracle nennt Kapazitätsgrenzen und mögliche Rücknahme inaktiver Instanzen. Der Hetzner CX23 ist der überprüfte preiswerte VPS-Referenzpunkt ab EUR 5.49 monatlich exklusive IPv4 und Steuern. Keine dieser Betriebsformen wurde für UDI provisioniert. [Workers-Limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1-Preise](https://developers.cloudflare.com/d1/platform/pricing/) · [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) · [Hetzner-Preisliste](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/).

Entscheidung für den Versuch. Der lokale Kopierablauf hat die geringste Eintrittshürde. Er kommt für wiederholte Kaufaufträge nur infrage, wenn Kriterien erhalten bleiben und eine konkrete Entscheidung leichter wird. UDI-Anmeldung ist für die lokale Vorbereitung entbehrlich. Für online durch UDI geprüfte Links wird nur der Hybridweg weiter bewertet, bis die Händlerabdeckung des freien Suchwegs belegt ist. Nutzer prüfen eine sichtbare Textvorschau vor einer freiwilligen Weitergabe. Keine automatischen Chat-Imports, Hintergrundaufrufe oder Freigabelinks mit Suchtext.

Nächste Aktion. Zwei identische Aufgaben für direkten Chat und UDI vorbereiten. Händlerbelege getrennt davon erheben und die Kosten je Betriebsmodell rechnen.
