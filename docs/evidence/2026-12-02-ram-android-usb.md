# RAM-Suche und Android-USB-Abnahme · 02.12.2026

Ausgangsstand `8af9996`. Abnahme auf einem physischen Android-17-Handy über den lokalen USB-Dienst. Die Oberfläche am Handy war Englisch. Deutsch und Englisch wurden separat im Browser geprüft.

## Korrekturen

| Aufgabe | Beobachtung und Nachweis |
|---|---|
| UI-02B · RAM-Suchwunsch | «DDR5 RAM für einen PC mit 96 GB» und «2 × 48 GB oder 128 GB DDR5» lösten zuvor eine unnötige Kapazitätsfrage aus. UDI lässt die Eingabe jetzt unverändert und verzichtet auf widersprüchliche Vorschläge. Kapazitäten, die ausdrücklich zu SSD oder Grafikspeicher gehören, zählen separat. Die Gegenprobe bestand im Fachtest und über die Suche mit Rückweg im DE/EN-Browser. Checkpoint `f7c1ae9`. |
| UI-02C · DDR-Generation | Ein zugelassener Suchadapter konnte zuvor im synthetischen Test eine bekannte DDR4-Variante für einen DDR5-Wunsch liefern. Der Suchkern verwirft diese Variante jetzt vor dem Händlerabruf. Der gemeinsame Antwortvertrag filtert sie auch dann, wenn sie bereits in der Antwort steht. Ausdrücklich erlaubte DDR4-Varianten bleiben prüfbar. Ein fehlender Beleg zur Modulzahl bleibt sichtbar. Checkpoint `591ba1b`. |
| LI-04A · Uhrabweichung | Im ersten Gerätelauf kam die echte DDR4-Antwort über USB mit HTTP 200 an. Der Antwortvertrag meldete `Future response`. Die Handyuhr lag bei der Messung 385 ms hinter der PC-Uhr, bei 22 ms Messfenster. Im USB-Profil wartet UDI bei einer kleinen Abweichung bis zu einer Sekunde, bevor dieselbe strikte Zeitprüfung läuft. Die ursprünglichen Prüf- und Ablaufzeiten bleiben erhalten. Abgelaufene, widersprüchliche und deutlich zukünftige Antworten bleiben verworfen. Regression und erneuter echter Gerätelauf bestanden. Checkpoint `990c314`. |

## Auf dem physischen Android-Handy geprüft

1. Signierte APK als Update installiert, SHA-256 der installierten Datei mit dem lokalen Paket verglichen und UDI gestartet. Die USB-Rückleitung auf Port 4188 war aktiv.
2. «96 GB DDR5, maximal CHF 600, Versand nach Bern, keine 4 Riegel» frei eingegeben. Die App fragte nicht erneut nach Kapazität. Sie zeigte die Kataloglücke, Bern als nicht bestätigten Lieferort und «keine 4 Riegel» als ungeprüftes Muss-Kriterium. Der Android-Systemrückweg erhielt den vollständigen Entwurf.
3. «Ich suche Kingston DDR4 ECC RDIMM 16 GB» frei eingegeben. DQ Solutions meldete am 02.12.2026 um 21:58 Schweizer Zeit die Variante KSM29RD8/16MEI als verfügbar für CHF 169.00. Versand und Endpreis blieben offen. Die App zeigte Prüfzeit, Angebotsdetails und den konkreten Händlerlink. Der sichtbare Rückweg führte bis zum erhaltenen Entwurf. [DQ-Produktseite](https://www.dq-solutions.ch/de/kingston-ddr4-ecc-r-dimm-16gb-ddr4-ecc-memory-r01648).
4. Das Budget auf CHF 100 geändert. Die App zeigte bei derselben Anfrage keine Angebotskarte. Eine unabhängige Anfrage an denselben USB-Dienst lieferte HTTP 200, ein ausgefiltertes Angebot und null ungeprüfte Treffer.
5. Ursprünglichen Entwurf und Kriterien wiederhergestellt. Den temporären WebView-Prüfkanal geschlossen. UDI blieb geöffnet, der lokale USB-Dienst und die Rückleitung blieben für die Nutzung aktiv.

## Paket und Prüfgrenzen

`UDI Android USB 990c314.apk`, Quellstand `990c3140ce79345a7a5712364dfdc4870877d369`, 4’197’242 Bytes. SHA-256 `80B2001DFF79870A49A3AF31FBBF2C1496A7076D5C089997D8A6A4874807F488`. Lokal offline mit JDK 21 und SDK 36 gebaut. Paket-ID `stream.soundweave.udi`, V2-Signatur, gleiches Entwicklungszertifikat und 38 UI-Dateien verifiziert. [USB-Start und APK-Wiederherstellung](../UDI-TESTEN.md).

Typprüfung, Build, 215 automatisierte Tests und der vollständige DE/EN-Chromium-Smoke bestanden. Die native Vorbereitung prüfte identische UI-Dateien für Android und iOS. iOS-Simulator und Android-Emulator haben für diese Revision separate CI-Läufe. Beim vorherigen Android-Standardlauf brach Gradle beim Maven-Abruf mit HTTP 429 ab. Der lokale Build aus vorhandenen SDK- und Gradle-Dateien war die verfügbare Alternative. [UDI CI auf 990c314](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46968970332) · [Native CI auf 990c314](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46968970973) · [Früherer Android-Buildabbruch](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46964826402/job/143766794025).

Die Android-Abnahme belegt den lokalen USB-Suchablauf. Echte iPhone-Abnahme, geschützter Live-Pilot und PC-unabhängiger Betrieb bleiben offen. Für DDR5 sind ein zugelassener Händlerbeleg und eine belegte Modulanzahl weiterhin erforderlich, bevor UDI einen passenden Kit-Treffer bestätigen kann.
