# Quellenrealität · UDI-Pilot

## Weitere Kategorien · 28. November 2026

Drei öffentliche DQ-Detailseiten lieferten beim lesenden Abruf HTTP 200, strukturierte Hersteller-ID, Preis in CHF, Zustand «Neu» und Lagerstatus `InStock`. Die Abrufregeln antworteten mit HTTP 200 und zehn Sekunden Crawl-delay. Die Detailseiten wurden mit mindestens diesem Abstand aufgerufen. Die Prüfung betrifft diese konkreten Produktseiten im lokalen Entwicklungsumfang. Versand und Gesamtbetrag sind offen. [Abrufregeln](https://www.dq-solutions.ch/de/robots.txt) · [Händlerbedingungen](https://www.dq-solutions.ch/de/wissenswert/agb).

| Kategorie und Variante | Hersteller-ID | Artikelpreis beim Abruf |
|---|---|---|
| [Kingston 16 GB DDR4 ECC RDIMM](https://www.dq-solutions.ch/de/kingston-ddr4-ecc-r-dimm-16gb-ddr4-ecc-memory-r01648) | KSM29RD8/16MEI | CHF 169.00 |
| [Kingston 8 GB DDR3L SO-DIMM](https://www.dq-solutions.ch/de/kingston-ddr3l-so-dimm-8gb-ddr3l-sodimm-r00861) | KF318LS11IB/8 | CHF 99.00 |
| [Logitech MX Anywhere 3S Graphit](https://www.dq-solutions.ch/de/logitech-mx-anywhere-3s-maus-elm044) | 910-006929 | CHF 74.00 |

Für 128 GB DDR5 ist in dieser Quelle kein konkretes Angebot belegt. Die belegten Kingston-Module haben DDR3L bzw. DDR4 ECC. Die Kompatibilität muss zum konkreten Gerät passen. [Kingston-Datenblatt zum 16-GB-Modul](https://www.kingston.com/dataSheets/KSM29RD8_16MEI.pdf).

Die öffentlich dokumentierten Digitec-/Galaxus-Integrationen beschreiben Datenlieferungen von Partnern an den Marktplatz. Ein für UDI freigegebener allgemeiner Abruf von Angeboten ist daraus nicht belegt. [Technische Integration für Händler](https://www.digitec.ch/de/page/werden-sie-haendler-12462).

## MIXEL Shop · begrenzte zweite Quelle · 27.11.2026

Die fest eingetragene öffentliche [MIXEL-Produktseite](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209) belegt die konkrete 990 PRO 2 TB. MPN in der Produktansicht und GTIN im Angebot müssen übereinstimmen. Der Händler erlaubt den Abruf öffentlicher Produktseiten in [robots.txt](https://shop.mixel.ch/robots.txt). Preis, aktiver Status und Direktlink wurden gemeinsam mit DQ Solutions erneut geprüft. Der konkrete Versandpreis, der Zustand und der vollständige Endpreis bleiben offen. Das Quellenprofil schaltet weder den Checkout noch die MIXEL-API frei. [Nachweis](evidence/2026-11-27-mixel-second-source.md).

## Erneute Einzelprüfung · 24.11.2026

Erneut um14:43:04 Uhr Schweiz am Stand70fece9 geprüft: [Quellenbeleg](evidence/2026-11-24-source-dq-70fece9.json). Englischer tatsächlicher Chromium-Ablauf öffnet wieder den passenden Passport und die konkrete DQ-Seite mit MZ-V9P2T0BW; Artikelpreis unverändert CHF439.– gegenüber der Morgenprobe. Versand/Endpreis/Lieferziel weiterhin unbekannt. Keine native Live-Suche oder automatische Preisverlauf-/Meldungsfunktion daraus ableiten; fünfminütige Frischegrenze gilt auch hier, historisch speichern statt als dauerhaft aktuell ausliefern.

[Unveränderter Nachweis](evidence/2026-11-24-source-dq-f35b20c.json): laufender englischer Chromium-Prüfstand → echte DQ-Produktprüfung → Deal Passport → tatsächliche Händlerseite mit passender MPN. Beobachtung um09:07:58 Uhr Schweiz: MZ-V9P2T0BW, Neu, Quelle meldet aktiv, Artikelpreis CHF439.–. Versand/Gebühren/Gesamtkosten und Lieferziel bleiben unbekannt; keine Ersparnis oder Empfehlung. Das ist ein zeitgebundener historischer Quellenbeleg, kein dauerhaft aktuelles Angebot und keine native Dienstanbindung.

Robots und öffentliche AGB am selben Tag erneut gelesen, jeweils HTTP200; Produktpfad nicht ausgeschlossen, Crawl-delay10s eingehalten. Minimaler bestehender Pilot, keine Datenlizenz oder Freigabe zur Ausweitung daraus ableiten. Keine KI-Aufrufe, Käufe oder Schutzumgehung. Zweite unabhängige Quelle und vollständige Kosten bleiben offen. Die folgenden Tabellen halten den früheren Recherchestand fest.

## Kostenregeln als nächster Belegschritt · 24.11.2026

Die am24.11. erneut gelesene [kanonische DQ-Versandseite](https://www.dq-solutions.ch/de/wissenswert/versandinformationen) nennt portofreie Schweizer Lieferung und einen Mindermengenzuschlag von CHF8 bei Warenwert unter CHF49. Die [Retail-AGB](https://www.dq-solutions.ch/de/wissenswert/agb) beschreiben Preise inklusive MwSt./gesetzlicher Produktgebühren, führen aber separat mögliche Neben-/Zahlungsmittelkosten auf. Das sind **bedingte Händlerregeln**, kein individuell bestätigter Checkout-Endpreis. Die Live-Belege oben bleiben unverändert mit offenen Kosten; keine automatische Nullsetzung oder Steuer-Doppelzählung aus Recherchetext.

Vor operativer Übernahme: feste zulässige Policy-URLs/Prüfzeit/Ablauf, CH-Lieferung und Warenkorb-/Zahlungsbedingungen mit konkretem Angebot verknüpfen; Regelwidersprüche stoppen eine Bestätigung. Versand0 ist nicht dasselbe wie sämtliche Gebühren0. Das bisherige Modell kennt kein gewünschtes Zahlungsmittel und nur das Lieferland; ein exaktes belegtes Lieferziel darf nicht aus der Sprache oder allgemeinen Schweizer Versandregeln erfunden werden. Eigene Regel-/Grenzfalltests und reale Probe nötig. Keine neue Quellenfreigabe, Garantie, Kostenfreigabe oder Bestellung vorgenommen.

## Zweiter Zugangskandidat · Conrad CH / Awin, 24.11.2026

Conrad nennt auf seiner [offiziellen Schweizer Partnerseite](https://www.conrad.ch/de/ueber-conrad/affiliate-partnerprogramm.html) Produktdaten und verlinkt Awin. Das [Schweizer Programm11467](https://ui.awin.com/merchant-profile/11467) nennt Produktdaten und Preisvergleichs-/Dealportale als mögliche Partner. Es ist damit ein konkreter Prüfweg für den bereits registrierten Händler, keine erteilte UDI-Partnerschaft oder funktionierende Quelle. Netzwerk- und Händlerzulassung gehen einem tatsächlichen Datenzugriff voraus; [Awin beschreibt](https://www.awin.com/ch/faq) Publisher-Prüfung, Programmbewerbung und Feedzugang.

Offen vor Implementierung: ausdrückliche Erlaubnis für native App/Preisvergleich, tatsächlicher Schweizer Datenzugang, Produktidentität/MPN, CHF-Bruttopreis für Privatkunden, Verkäufer, Bestand, aktualisierter Zeitstempel, Direktlink und Versand-/Gebührenregeln. Aktualisierungsrhythmus und Bedingungen nicht aus dem deutschen Programm11354 auf die Schweiz übertragen. Die öffentlichen Cookieangaben sind innerhalb des CH-Profils uneinheitlich; keine Vertrags-/Provisionsannahme daraus im Produkt hinterlegen. Cashback-Publisher sind laut Profil eingeschränkt oder ausgeschlossen; kein Cashbackversprechen.

Kein Konto angelegt, keine Bewerbung/Nachricht versendet, keine Bedingungen akzeptiert und kein Feed importiert. Direkter Abrufschutz bleibt unverändert. Nächster Test erst mit genehmigtem CH-Zugang und realen Daten; eine Mitgliedschaft oder ein Feed allein bestätigt keinen aktuellen Bestand oder Endpreis. Neue Adapter erst nach Quellenabnahme, Provisionen unabhängig von der Sortierung.

Stand: 20.11.2026. Ein vorhandener URL-Parser ist keine funktionierende Quellenanbindung. Die App zeigt ausschliesslich frische, ausreichend eindeutige Detailseitenprüfungen; vollständig bestätigte Gesamtkosten und Kaufempfehlungen haben strengere Voraussetzungen.

| Quelle / Angebotsart | Tatsächlich erreichbar und getestet | Aktualisierung / Anbindung | Einschränkung |
|---|---|---|---|
| DQ Solutions / neues Produkt, Privatkunden | Am 20.11.2026 10.19 Uhr CH: [Samsung 990 PRO 2 TB](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011), HTTP 200, MPN MZ-V9P2T0BW, CHF 439.–, Neu und InStock aus derselben Produktseite. Der Browser öffnete die konkrete Seite mit passender MPN im Titel. | Bekannter Katalogauftrag → zugelassener HTTPS-Prüfer → eindeutige strukturierte Angebotsdaten. Mindestens zehn Sekunden Quellenpause; fünf Minuten Frischegrenze. Prüfjournal mit Zeit und URL. | Teilweise geprüft: Gesamtkosten bleiben offen. Die gelesenen öffentlichen Versand-/Zahlungsregeln müssen als nachvollziehbare Kostenregeln umgesetzt werden. Kein marktweiter oder automatisierter Dauerscan. |
| Digitec / neues Produkt | Konkrete Katalogseite zugeordnet. Live-Zugriff am 18.11. scheiterte durch Zeitüberschreitung. | Zulässiger Parser und konkreter Kataloglink vorhanden; derzeit keine bestätigte Angebotsbeobachtung. | Nicht als aktuell oder als bestätigtes Vergleichsangebot ausgeben. |
| Conrad, Interdiscount / neue Produkte | Abrufversuche am 18.11. lieferten HTTP 403. | Nur zugelassene konkrete Seiten; keine Umgehung der Zugriffssperre. | Keine Live-Anbindung behaupten. Vertraglich erlaubten Feed oder API prüfen. |
| Ricardo / gebrauchte Produkte, Sofortkauf, Auktion | Abruf am 18.11. HTTP 403; ein Suchtreffer war auf der Quelle bereits verkauft. Aktuelle Gebote und Ablaufzeiten nicht als zugänglich belegt. | URL-Registrierung und konservativer Parser vorhanden. Produktiv nicht freigeschaltet; Websuche allein bestätigt keinen Status. | Keine funktionierende Live-Anbindung. Offiziellen erlaubten Partnerzugang prüfen. Aktuelle Gebote sind keine bestätigten Kauf-Endpreise. |
| tutti / lokale Gebrauchtinserate | Geprüfte Beispieldirektlinks am 18.11. entfernt (HTTP 404). | URL-Registrierung und Parser vorhanden, produktiv nicht freigeschaltet. | Neue erlaubte Datenquelle und aktive Inserate separat belegen. Keine Suchergebnisseite als Kaufangebot verwenden. |
| Gutscheine / Rabattcodes | Noch keine Quelle praktisch abgenommen. | Eigene Angebotsart mit Gültigkeit, Mindestwert, betroffenen Produkten, Ausschlüssen und Quelle geplant. | Keine geprüften Codes, Rabatte oder Ersparnisse behaupten. |
| Tickets, Events, Reisen, Dienstleistungen | Noch keine Quelle angebunden. | Erweiterung nach nachgewiesenem Nutzen des Produktpilots. | Keine vorgetäuschten Suchbereiche in der Oberfläche. |

Für DQ wurden am 18.11. die [Robots-Regeln](https://www.dq-solutions.ch/de/robots.txt), [AGB](https://www.dq-solutions.ch/de/wissenswert/agb) und [Versandinformationen](https://www.dq-solutions.ch/de/wissenswert/versandinformationen) gelesen. Der öffentliche Produktpfad war nicht ausgeschlossen, Crawl-delay war zehn Sekunden. Der Pilot liest Identitäts-, Preis- und Statusfakten und übernimmt keine Bilder, Beschreibungen oder Bewertungen. robots.txt ersetzt keine Datenlizenz; eine Ausweitung des Betriebs erfordert eine erneute Prüfung der geltenden Bedingungen und des zulässigen Nutzungsumfangs.

Bechtle lieferte am 18.11. strukturierte Preisdaten, war wegen seiner Geschäftskunden-/öffentlichen Beschaffungsausrichtung keine passende Privatkundenalternative. Weitere Versuche mit Schutzseiten, entfernten URLs oder Rate Limits wurden nicht umgangen.

Nächste Abnahme: DQ-Gesamtkosten unter eindeutig bestimmter Versand- und Zahlungsart belegen, eine zweite unabhängige Privatkundenquelle praktisch prüfen und den echten Vergleich im Browser durchführen. Ricardo und Gutscheine folgen mit eigener Status- und Kostenlogik, sobald ein zulässiger, belastbarer Zugang vorliegt.

## Kostenabnahme DQ · Recherche vom 20.11.2026

Die öffentlichen Bedingungen wurden erneut eingesehen. Dies ist keine bestätigte Checkout-Kostenberechnung; die Recherche wurde nicht als Kostenbeobachtung in die App importiert.

| Bestandteil | Öffentlicher Nachweis | Offener Geltungsbereich |
|---|---|---|
| MwSt. / gesetzliche Abgaben | [Retail-AGB, Ziffer 4](https://www.dq-solutions.ch/de/wissenswert/agb): inklusive MwSt. und gesetzlicher Gebühren. | Der Adapter muss Privatkundenpreis und Variante binden. |
| Versand / Mindermenge | [Versandinformationen](https://www.dq-solutions.ch/de/wissenswert/versandinformationen): portofrei innerhalb der Schweiz; CHF 8 unter CHF 49 Warenwert. | Lieferland und Warenkorbgrenze prüfen; nicht auf Ausland übertragen. |
| Zahlungsgebühr | [Zahlungsinformationen](https://www.dq-solutions.ch/de/wissenswert/zahlungsinformationen): Kreditkarte, PostFinance, TWINT und Vorauskasse kostenlos. | Keine Aussage für beliebige Zahlungsarten, Rechnung oder Finanzierung. Eine konkret gewählte, verfügbare Zahlungsart ist noch nicht im UDI-Pilot abgenommen. |
| Verpackung / weitere Pflichtkosten | Retail-AGB nennen Verpackung unter möglicherweise separat verrechneten Nebenkosten. | Betrag oder belegter Entfall für diese SSD nicht eindeutig quantifiziert; verhindert weiterhin den bestätigten Gesamtpreis. |

Sicherer Fortsetzungspunkt: vollständige Kostengrundlage mit konkreter Liefer-/Zahlungsart samt Verpackung belegen. Dafür keine Bestellung, Bonitätsprüfung, Finanzierung oder Eingabe persönlicher Liefer-/Zahlungsdaten auslösen. Ist die Restangabe öffentlich nicht belegbar, DQ teilweise geprüft lassen und eine zweite zulässige Privatkundenquelle mit klaren Gesamtkosten priorisieren. Die Zahlungsseite beseitigt eine Quellenlücke, keine gesamte Kostenunsicherheit.
