# UDI-01 · Belegte Erweiterung der freien Suche · 03.12.2026

## Vorher und nachher in der installierten App

Die separat aufbewahrte APK 1.1 (Code 2, Quellstand `9f12660`) lief im lokalen Android-36-Emulator. Die freie Anfrage «Ich suche eine externe SSD 2 TB USB-C» wurde über das normale Suchfeld und die Eingabetaste abgeschickt. Der lokale Dienst antwortete vor der Katalogerweiterung mit HTTP 422. Die App zeigte fehlende Katalogabdeckung, und der Entwurf blieb nach «Zurück zur Suche» erhalten. Ein früher Testtipp bei offener Tastatur traf die Navigation. Die Wiederholung über die Suchaktion der Tastatur lieferte den reproduzierbaren Suchnachweis.

Der bestehende DQ-Leseweg akzeptierte die konkrete Produktdetailseite. Händler und Samsung weisen die schwarze 2-TB-Variante `MU-PE2T0S/EU` aus. Der UDI-Prüfer bestätigte beim Live-Abruf HTTP 200, neu, Bestand und CHF 439.00 Artikelpreis. Die Erweiterung registriert genau diese Variante. Händleradresse, Abrufregeln, Zugriffsgrenzen und Suchanbieter bleiben im bestehenden Detailabruf. [DQ-Direktlink](https://www.dq-solutions.ch/de/samsung-2-tb-t7-shield-portable-ssd-schwarz-hs2114) · [Samsung-Variante](https://www.samsung.com/ch/memory-storage/portable-ssd/t7-shield-2tb-black-external-storage-nvme-1050-mbs-mu-pe2t0s-eu/).

Nach Neustart des lokalen UDI-Dienstes zeigte dieselbe installierte App mit exakt derselben freien Anfrage den einzelnen DQ-Treffer. Um 13:09 Uhr Schweizer Zeit waren Artikelnummer, prüfbarer Händlerlink, Bestand und offener Gesamtpreis sichtbar. Für den Nachweis der neu übersetzten Variantenanzeige ist ein separater Folge-Build vorgesehen. Die APK 1.1 für den Handytest blieb bytegleich erhalten.

Die DE/EN-Katalogtests unterscheiden 1 TB, 2 TB, nicht belegte Varianten, Anschluss und regionale Herstellernummer. Das beschriebene Intenso-Modell und beliebige Wünsche ausserhalb der bekannten Detailseiten bleiben vom zugelassenen Händlerfeed bzw. einer geprüften Such-API abhängig.
