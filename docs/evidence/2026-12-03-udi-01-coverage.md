# UDI-01 · Belegte Erweiterung der freien Suche · 03.12.2026

## Vorher und nachher in der installierten App

Die separat aufbewahrte APK 1.1 (Code 2, Quellstand `9f12660`) lief im lokalen Android-36-Emulator. Die freie Anfrage «Ich suche eine externe SSD 2 TB USB-C» wurde über das normale Suchfeld und die Eingabetaste abgeschickt. Der lokale Dienst antwortete vor der Katalogerweiterung mit HTTP 422. Die App zeigte fehlende Katalogabdeckung, und der Entwurf blieb nach «Zurück zur Suche» erhalten. Ein früher Testtipp bei offener Tastatur traf die Navigation. Die Wiederholung über die Suchaktion der Tastatur lieferte den reproduzierbaren Suchnachweis.

Der bestehende DQ-Leseweg akzeptierte die konkrete Produktdetailseite. Händler und Samsung weisen die schwarze 2-TB-Variante `MU-PE2T0S/EU` aus. Der UDI-Prüfer bestätigte beim Live-Abruf HTTP 200, neu, Bestand und CHF 439.00 Artikelpreis. Die Erweiterung registriert genau diese Variante. Händleradresse, Abrufregeln, Zugriffsgrenzen und Suchanbieter bleiben im bestehenden Detailabruf. [DQ-Direktlink](https://www.dq-solutions.ch/de/samsung-2-tb-t7-shield-portable-ssd-schwarz-hs2114) · [Samsung-Variante](https://www.samsung.com/ch/memory-storage/portable-ssd/t7-shield-2tb-black-external-storage-nvme-1050-mbs-mu-pe2t0s-eu/).

Nach Neustart des lokalen UDI-Dienstes zeigte dieselbe installierte App mit exakt derselben freien Anfrage den einzelnen DQ-Treffer. Um 13:09 Uhr Schweizer Zeit waren Artikelnummer, prüfbarer Händlerlink, Bestand und offener Gesamtpreis sichtbar. Die neu übersetzte Variantenanzeige wurde anschliessend im getrennten Entwicklungsbuild 1.2 geprüft. Die APK 1.1 für den Handytest blieb bytegleich erhalten.

Die DE/EN-Katalogtests unterscheiden 1 TB, 2 TB, nicht belegte Varianten, Anschluss und regionale Herstellernummer. Die Gegenprobe im Emulator zeigte für «An Intenso 4 TB USB hard drive» weiterhin fehlende Katalogabdeckung und erhielt den Entwurf. Das beschriebene Intenso-Modell und beliebige Wünsche ausserhalb der bekannten Detailseiten benötigen einen zugelassenen Händlerfeed oder eine geprüfte Such-API.

## Angebotsdetails und separater Android-Testbuild

Kompatibilitätshinweise aus dem vorhandenen, exakt zugeordneten Produktdatensatz erscheinen jetzt in «Preisdetails und Quelle». Die DE/EN-Browser-Gegenprobe zeigte zuerst die fehlende Zeile und bestand nach der Ergänzung. Typprüfung, 218 automatisierte Tests, Build und Browser-Smoke auf Deutsch und Englisch bestanden.

Auf dem installierten Entwicklungsbuild 1.2 zeigte dieselbe reale Suche um 13:15 Uhr Schweizer Zeit «Samsung T7 Shield · 2 TB · Black», DQ, CHF 439.00 Artikelpreis und einen offenen Endpreis. In den geöffneten Angebotsdetails stand «External SSD with USB-C. Supports USB 3.2 Gen 2.» Der Test führte keine Änderung am gemeinsamen Preisvertrag ein.

Android 1.2, Versionscode 3, Quellstand `7f961e707e07cc3a60bb9f2034a379a3a2b212ff`, Paket `stream.soundweave.udi`. Datei `C:/Users/TimG/Documents/Codex/2026-11-27/sei-ceo-und-lead-developer-warte/outputs/UDI Android 1.2 - Entwicklungsbuild 7f961e7.apk` mit 4’198’102 Bytes und SHA-256 `50EE870F05C03856AEFC637B2B4DC4E566B884D7FD21421320B18F3CDD49BF6D`. APK-V2-Signatur, dasselbe Zertifikat wie 1.1 und 38 gebündelte UI-Dateien sind verifiziert. Das Update wurde auf dem lokalen Emulator mit der virtuellen Entwicklerverbindung installiert. Der vereinbarte Handytest verwendet die separat reservierte 1.1 und ihren eigenen Update-Nachweis. [Paket und Handytest 1.1](2026-12-03-android-update-without-usb.md).

## Tastatur-Gegenprobe auf Android

Der getrennte Test auf 1.2 verkleinerte die sichtbare App-Höhe mit geöffneter Android-Tastatur von 592 auf 357 Pixel. Das Suchfeld hatte Fokus. Der Tipp wurde auf der primären Suchaktion erfasst. Die freie Intenso-Anfrage zeigte fehlende Katalogabdeckung. Der Rückweg erhielt den exakten Entwurf. Der einmalige ältere Tipp auf die Navigation trat bei dieser Gegenprobe nicht auf. Die lokale Testeinstellung für die Tastatur wurde danach wiederhergestellt.
