# Aufgabenabgleich und freier Suchstart · 02.12.2026

Ausgangsstand `476ef62`. Die [zentrale Aufgabenliste](../TASKS.md) führt die konsolidierten Anforderungen, ihre Herkunft und die nächsten Schritte. Zwei Lücken wurden in der bestehenden Suchoberfläche reproduziert.

| Aufgabe | Vorher | Nachher |
|---|---|---|
| UI-01A · Einstieg | Mit «RAM für meinen PC» zeigte UDI eine Kapazitätsfrage. «Suchen» setzte den Fokus auf die Frage. Der Suchdienst erhielt keinen Auftrag. Der bisherige Browsertest rechnete mit diesem Verhalten. | Ein Tipp sendet den unveränderten Wunsch. Die Kapazitätsvorschläge stehen nach der Hauptaktion. Eine Auswahl ändert den Entwurf und startet keine Suche. Rückweg und erneut editierbarer Entwurf bestanden. DE/EN bei 390 px mit «RAM für meinen PC» und «SSD for my photo library». Checkpoint `b104e56`. |
| UI-05A · Leere Testresultate | Die Hinweise für Testdaten wurden erst bei vorhandenen Angebotskarten gerendert. Ein leeres Testergebnis sah wie ein aktueller Nulltreffer aus. | Allgemeines leeres Testergebnis und leerer Kostenfilter tragen den Hinweis auf Testdaten. Die passende nächste Aktion bleibt sichtbar. Separater Browserlauf DE/EN mit gezielt eingespeisten isolierten Antworten. Checkpoint `2d59ccc`. |

## Prüfung

- Typprüfung, Build, 212 automatisierte Tests und vollständiger Chromium-Smoke bis 360/390 px sowie DE/EN bestanden. Die isolierte Sprach- und Plattformbrücke im Browser prüft UI-Verhalten.
- Echte Desktop-Browsersuche vor und nach der Änderung. «Ich suche eine externe SSD 1 TB USB-C bis CHF 350.» und «I need a 1 TB portable SSD USB-C up to CHF 350.» erreichten DQ Solutions. Der Händler meldete um 21:26 beziehungsweise 21:35 Schweizer Zeit die Samsung T7 Shield 1 TB in Schwarz (MU-PE1T0S/EU) als verfügbar mit CHF 239.00 Artikelpreis. Versand und Endpreis blieben offen. Die Browserprüfung öffnete den konkreten Händlerlink. [DQ-Produktseite](https://www.dq-solutions.ch/de/samsung-1-tb-t7-shield-portable-ssd-schwarz-hs1114).
- Die nativen Profile auf `fb5a1dd` sind getrennt historisch verifiziert. Für `2d59ccc` ist die gemeinsame native Paketvorbereitung geprüft. Aktuelle Android-Emulator- und iOS-Simulatorergebnisse stehen im zugehörigen Lauf. Ein physisches Android-Gerät war in ADB wiederholt nicht erreichbar. Physische iOS-Prüfung und geschützter Live-Pilot sind getrennte Gates. [Aktuelle Native CI](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46964826402) · [Letzter abgeschlossener Plattformnachweis](2026-12-02-digital-purchase-readiness.md#android-emulator-und-ios-simulator).

## Aktuelle Android-USB-Test-APK

`UDI Android USB 2d59ccc.apk`, Quellstand `2d59ccc309afd386daf28478a557b028692f41c9`, 4’196’358 Bytes. SHA-256 `09084E2529EE352B16FF235D823E677DDB8AF0E2C38D9BA967894FD4AD8EE69E`. Android-APK lokal aus diesem Git-Stand mit JDK 21 und SDK 36 gebaut. Paket-ID `stream.soundweave.udi`, V2-Signatur, Zertifikat der vorherigen Test-APK und alle 38 UDI-Dateien byteweise geprüft. Das Paket liegt im lokalen Ausgabeordner des Auftrags. [USB-Start und Wiederherstellung](../UDI-TESTEN.md).

## Nächste offene Gegenprobe

«DDR5 RAM für einen PC mit 96 GB» und «Ich möchte RAM, am liebsten 2 × 48 GB oder 128 GB DDR5» lösen trotz genannter Kapazität noch die Kapazitätsfrage aus. Die Suche startet bereits direkt. Für UI-02B als Nächstes die erkannten Angaben beider Sprachvarianten prüfen und widersprüchliche Vorschläge unterbinden. Beim präzisen Wunsch «96 GB DDR5, maximal CHF 600, Versand nach Bern, keine 4 Riegel» übernimmt der gemeinsame Kriterienpfad CHF 600, Bern und das Modul-Muss-Kriterium. Der laufende Katalog meldet für DDR5 ausserhalb seiner Abdeckung. UI-02C verbindet anschliessend präzise Kriterien und ehrliche Quellenabdeckung.
