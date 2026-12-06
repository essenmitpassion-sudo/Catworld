# UDI · freiwilliger Pilot-Testbogen

Für einen begleiteten Bedien-/Fehlertest verwendbar; ein echter Angebots-/Nutzentest benötigt zusätzlich freigegebenen Dienst, Quellenzugang und Geräteabnahme. Dieser leere Bogen ist kein bestandener Nutzertest und keine Übergabefreigabe. Keine automatisierte Telemetrie vorhanden. Bericht nur mit freiwilliger Zustimmung an den Testbetreuer geben. Keine Namen, E-Mail-Adressen, Aufnahme, vollständigen persönlichen Suchtexte, Zugangsdaten oder genaue Lieferadresse erfassen. Eine selbst gewählte Kennung P01 reicht; keine Geräte-Fingerprints oder IP-Adressen.

## Recovery-Freigabe und Nachweismatrix

Die [zentrale Aufgabenliste](TASKS.md) ordnet die UI- und Live-Gates den aktuellen Prioritäten zu. [Bisherige mobile Belege](evidence/2026-11-29-mobile-search-astra.md#mobile-abnahme-a-bis-f) bilden den Ausgangspunkt. Bei der Wiederaufnahme je Plattform, Paket und Dienst nur den tatsächlich beobachteten Stand eintragen.

| Anforderung | Tatsächlicher Zustand | Funktionsnachweis | Lücke | Massnahme |
|---|---|---|---|---|
| Laufende App eindeutig zuordnen | Signierte USB-APK aus `990c314`, lokaler Katalog über Port 4188. | Geräteprüfsumme, APK-Signatur, Paket-ID und Live-Lauf auf Android 17 bestätigt. [Gerätenachweis](evidence/2026-12-02-ram-android-usb.md). | Installiertes iOS-Paket und geschützter Dienst offen. | App-Stand, Signierung und Dienst für iOS separat prüfen. |
| Freitext, Anmeldung und Nutzung | Freitext, Rückwege, veränderbare Kriterien und geschützter Einstieg vorhanden. | Browser, Fixture- und frühere Native-Läufe gemäss UI-01 bis UI-05 und Gates A bis F. | Geschützter Live-Zugang und aktuelle Gerätebedienung einschliesslich Sprache fehlen als Nachweis. | Geschützte Laufkette und Geräteabnahme getrennt vom USB-Entwicklungsprofil durchführen. |
| Reale Anfrage bis bester Deal | USB- und geschützter Dienst verdrahten den Katalogprüfer. Ein optionaler weiterer Suchadapter existiert im gemeinsamen Suchpfad. | Echter PC-Abruf für Schweizer Hardware. Der vorhandene Testdienst benutzt getrennte Beispieldaten. | Kein belegter App-Ablauf mit KI, Suche und realer digitaler Quelle für die Commander Edition mit CH-Aktivierung. | Autorisierte Anbindung und aktuelle Quellen prüfen. Den Loaded-Strukturtest unabhängig davon ausführen. |
| Gesamtpreis und Gutschein | Betragsprüfung sowie separate Checkout-/Händlerbestätigung vorhanden. | Kostenvertrag, Rabattregression und DE/EN-Browsernachweis für bestätigte Preise, offene Kosten und unterschiedliche Lieferorte mit Testdaten. Versand und Total des real abgefragten Hardware-Artikels blieben offen. [Nachweis](evidence/2026-12-02-digital-purchase-readiness.md). | Konkrete Gutscheinanwendung und aktuell zahlbarer Schweizer Endpreis fehlen als realer Nachweis. | Belege für Variante, Aktivierung, Bestand, Gebühren und Rabatt zusammenführen. Positiven und adversarialen Gegenfall prüfen. |
| Freigabeschutz und Plattformgleichwertigkeit | Build-Profile und Live-Antwortcodec trennen Testdaten vom normalen Suchpfad. | Auf `fb5a1dd` bestanden Android-Emulator und iOS-Simulator je ohne Dienst und mit isolierten Testdaten. [Abnahme je Profil](evidence/2026-12-02-digital-purchase-readiness.md#android-emulator-und-ios-simulator). | Der reale Nutzerablauf ist auf den aktuellen physischen Geräten offen. Die automatisierten Läufe haben jeweils nur Teile davon geprüft. | Freigabestufen anwenden, blockierte Schritte markieren und Android/iOS getrennt praktisch belegen. |

**Freigabestufen.** Geplant → implementiert → automatisiert getestet → in der laufenden App praktisch getestet → mit realen Diensten End-to-End verifiziert → für die Nutzerabnahme bereit. Pro Stufe den Beleg erfassen. Browser, Emulator, Simulator und physisches Gerät getrennt ausweisen. Entwicklungsbuild, technische Testversion und nutzbarer Pilot tragen ihren jeweiligen Status.

**Nachweis je Meilenstein.** Reale Anfrage → tatsächliches Ergebnis → wesentliche Evidenz → Prüfstatus → App-Version, Profil, Dienst und Git-Commit. Zur Nutzerabnahme gehören die identifizierten Pakete für Android und iOS, der reale Kernablauf und dieser Testbogen. Fehlende Nachweise sperren die betroffene Freigabe. Unabhängige Entwicklungsarbeit kann weiterlaufen.

### Geräteprobe für die manuelle Händlerwahl

1. Das für die Abnahme bereitgestellte Paket mit Quellstand und Prüfsumme abgleichen. Beim Update eine schon gespeicherte Suche vor und nach der Installation prüfen. [Android-APK und bisheriger Emulatornachweis](evidence/2026-12-03-android-without-usb.md#manuelle-händlerwahl-und-android-update--06122026).
2. Ohne lokale USB-Verbindung «Dawn of War IV Commander Edition Steam-Key Schweiz» frei eingeben und suchen. Die dienstlose App meldet die fehlende Verbindung und bietet «Händlerseiten selbst prüfen» an.
3. Die Auswahl öffnen. Loaded und Gamesplanet werden mit ungeprüften Konditionen angezeigt. Einen Produktlink bewusst über Mobilfunk öffnen und die Edition und den Key-Typ auf der Händlerseite kontrollieren. Nach der Rückkehr den Suchentwurf prüfen.
4. «Nur Angebote mit bestätigten Gesamtkosten» einschalten und erneut suchen. Die ungeprüfte Händlerauswahl bleibt ausgeblendet. Geräteplattform, Version und beobachtete Schritte separat eintragen.

Diese Geräteprobe erfasst den lokalen Such- und Linkpfad. Eine neue Live-Suche über den geschützten Dienst bei ausgeschaltetem Entwicklungs-PC und ein bestätigter Händlergesamtpreis zählen separat.

## Mobiler Suchablauf · UI-01 bis UI-05 · 29.11.2026

| ID | Implementiert und automatisch geprüft | Android-Emulator | iOS-Simulator | Offener Praxisschritt |
|---|---|---|---|---|
| UI-01 | Freies Suchfeld nach Anmeldung. Eingabe in DE/EN bei 320 und 390 px geprüft. Diktat und Korrektur mit simulierter Sprachschnittstelle geprüft. | Freie Eingabe in DE und EN auf `cffda73`. | Freie Eingabe und Suche auf Englisch auf `cffda73`, DE-Wiederholung offen. | Tippen, Einfügen und Diktat auf den Telefonen. |
| UI-01A | Ein Tipp auf «Suchen» startet bei sichtbarer Kapazitätsfrage. Der Entwurf bleibt beim Rückweg erhalten. [DE/EN-Nachweis](evidence/2026-12-02-pareto-search-audit.md). | Für diesen Stand separat offen. | Für diesen Stand separat offen. | Aktuelle APK und physischer Ablauf über die Aufgaben LI-04/05 prüfen. |
| UI-02 | Budget, Zustand, Lieferort, Muss-Kriterien, Wünsche und Alternativen editierbar. Der Testsatz ergibt CHF 600, Bern und «keine 4 Riegel». Das DQ-Angebot von CHF 74.00 wurde mit Budget CHF 1 ausgeschlossen. Offenbleibende Muss-Kriterien und Lieferorte sind am Ergebnis benannt. | Budget als Freitext im Profil ohne Dienst eingegeben. Die Wirkung am Echtangebot ist am PC belegt. | Wirkung der Kriterien im Simulator offen. | Native Verfeinerung. Freigegebene Quelle für 96 GB DDR5 und Live-Alternativen. |
| UI-03 | Sichtbare Rückwege und WebView-Historie für Ergebnis, Angebot, Verfeinerung und Anmeldung. Browser prüfte Abbrechen, zurück aus Angebotsdetails, erneute Anmeldung, Neuladen und kontogetrennte Entwürfe. | Sitzung und gespeicherte Suche nach Neustart im Testprofil. | Sitzung und gespeicherte Suche nach Neustart im Testprofil. | Android-Systemtaste, iOS-Systemgeste und Rückweg aus Echtangeboten auf den Telefonen. |
| UI-04 | Preis, Variante, Händler, Verfügbarkeit, Quelle, Zeitpunkt und Direktlink, soweit belegt. Fehlender Versand und Endpreis ausdrücklich offen. Chromium live mit zwei SSD-Quellen. | Testergebnisse mit offenem und vollständigem Testpreis. | Testergebnisse mit offenem und vollständigem Testpreis. | Echte Händlerdaten und Direktlinks auf beiden Telefonen. |
| UI-05 | Laden, ausgewertetes Leerergebnis, Kataloglücke, teilweise Prüfung, Fehler und Anmeldung haben unterscheidbare Hinweise und Aktionen. | Fehler und Anmeldung im Testprofil, fehlender Dienst im unverbundenen Profil. | Fehler und Anmeldung im Testprofil, fehlender Dienst im englischen unverbundenen Ablauf. | Geschützte native Live-Anmeldung nach Bereitstellung der freigegebenen Kontoumgebung. |

Auf `990c314` sind zwei freie RAM-Suchen, Originalbeleg, Budget-Verfeinerung und Rückwege am physischen Android-Handy geprüft. UI-05A belegt separat die Kennzeichnung leerer Testresultate auf Deutsch und Englisch. [Android-Gerätenachweis](evidence/2026-12-02-ram-android-usb.md) · [UI-Abgleich](evidence/2026-12-02-pareto-search-audit.md). Die erfolgreichen Emulator- und Simulatorläufe benutzen getrennte Testdaten oder das Profil ohne Angebotsdienst. iOS bestand auf `3266c2c` inzwischen beide Profile und die unverbundene Suche auf Deutsch und Englisch. Der neueste Stand der APK sowie Anmeldung, USB, Ergebnisstatus und UI stehen in den [Gates A–F](evidence/2026-11-29-mobile-search-astra.md#mobile-abnahme-a-bis-f).

**Android.** `UDI Android Mobilsuche mit Astra-Logo v3.apk` aus Revision `3266c2c`, Paket `stream.soundweave.udi`, SHA-256 `CC5D3AC89DAB456CF92B112616E5F7EA174713D1877A82A4FBEA7A47BDDD53A9`. APK-Signatur und Übereinstimmung mit dem Zertifikat des Vorgängerpakets sind geprüft. Der Emulator bestand auf `cffda73` das Profil ohne Dienst und separat Anmeldung, Suche, Preis- und Fehlerfälle sowie Wiederherstellung mit Testdaten. Der Wiederholungslauf für `3266c2c` ist eingerichtet. ADB meldete kein physisches Gerät. Die Installation dieses Pakets und der Live-Händlerabruf auf dem Handy stehen aus. [Android-Lauf zu cffda73](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46246785271) · [Prüflauf des APK-Stands](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46248084145).

**iOS.** Auf `0521cd5` bestand der Simulator das Profil mit isolierten Testdaten. Belegt sind Anmeldung, Such- und Preiszustände, Fehler sowie die Wiederherstellung von Sitzung und gespeicherter Suche. Das Profil ohne Dienst bestätigte auf `cffda73` die Suche und das Speichern auf Englisch. Beim Wechsel auf Deutsch erreichte der Tipppunkt des Tests den Menüknopf nicht, während die Tastatur offen war. Die kürzere Ergebnisansicht rückt Speichern näher an die Rückmeldung. Der Wiederholungstest wechselt die Sprache vor der nächsten Eingabe und prüft den erhaltenen Entwurf. Der vollständige native Nachweis für `3266c2c` steht aus. Die 37 UI-Dateien des USB-Profils sind für beide Plattformen bytegleich. Echte Händlerdaten auf dem iPhone stehen aus. [iOS-Lauf mit Testdaten](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46245948194) · [iOS-Lauf mit Astra](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46246785271) · [Prüflauf des APK-Stands](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46248084145).

**UI und echte Quellen am PC.** 210 Unit-Tests, Typprüfung, Build und DE/EN-Chromium einschliesslich grosser Schrift bestanden. Astras Originalgrafiken aus `3ae4528` sind im Kopfbereich, im App-Symbol und im passenden Suchzustand eingebunden. Bei schmalem Layout und grosser Schrift macht die Suchgrafik Platz für die Bedienung. Der lokale Live-Dienst prüfte eine freie Logitech-Suche, Budget CHF 1 und die präzise 96-GB-Anfrage. Der englische Live-Lauf auf der Logo-Revision bestätigte den MIXEL-Artikelpreis von CHF 450.90 um 10:19 Schweizer Zeit. Der Endpreis blieb offen. [Logitech-Händlerseite](https://www.dq-solutions.ch/de/logitech-mx-anywhere-3s-maus-elm044) · [MIXEL-Händlerseite](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209).

**USB-Abnahme fortsetzen.** Den lokalen Dienst im Checkout mit `node scripts/native-usb-catalog-service.mjs` starten. Nach Erkennung des entsperrten Android-Geräts per ADB die APK mit `adb install -r "<APK-Pfad>"` aktualisieren und mit `adb reverse tcp:4188 tcp:4188` verbinden. Die USB-App öffnet den freigegebenen Händlerkatalog direkt. Die geschützte Live-Anmeldung braucht separat das freigegebene Auth-Projekt, den UDI-HTTPS-Suchdienst und ein bestätigtes Konto.

## Reproduzierbare Vergleichsaufgaben · Betreiberprüfung

Evolutionsauftrag24.11.: Dies ist ein Katalog, kein durchgeführter Nutzertest. Dieselben Aufgaben mit gleicher Region CH, Währung CHF, Zustand, Lieferort und Zeitfenster auf UDI und der gewöhnlichen Methode der Testperson prüfen. Kein Kauf erforderlich. Modell-/Gerätekompatibilität nur nach tatsächlicher Geräteangabe beurteilen. Bei fehlendem Zugang «nicht prüfbar» statt0Treffer oder0Fehler erfassen. Keine Namens-/Altersdaten nötig; unterschiedliche Erfahrungs-/Seh-/Bedienanforderungen freiwillig und grob dokumentieren.

| Fall | Aufgabe / Gegenprobe | Vorhandener Nachweis / offene Realprüfung |
|---|---|---|
| A | Samsung990PRO2TB ohne Kühlkörper, richtige MPN; falsche1TB-/Kühlkörpervariante daneben. | Fach-/Codec-Gegenproben und historische einzelne DQ-Suche vorhanden. Gleicher aktueller Vergleich über beide Apps und zweite Quelle offen. |
| B | «Mein PC braucht2TB mehr Speicher bisCHF200»; notwendige Kompatibilität klären, Neuware/Gebraucht/B-Ware nur auf ausdrücklicher Basis vergleichen. | Interpretations-/Rückfragelogik geprüft. Echter hilfreicher Alternativweg/Kompatibilität/Endkosten und Zeitvorteil nicht nachgewiesen. |
| C | Gebrauchte SSD versus tatsächlich laufendes PC-Inserat mit passendem Laufwerk. | Keine echte Ricardo-/Secondhand-Abnahme. Ausbau-/Funktions-/Zustands-/Gesamtkostenrisiken ausdrücklich prüfen; kein erfundener Weiterverkaufswert. |
| D | Günstiger Produktpreis mit teurem Versand oder fehlenden Importgebühren; CHF auf ausländischer Seite; falsche/fehlende Liefer-PLZ. | Kosten-/Markt-/Liefervertrags-Gegenproben bestehen. Reale Endpreis-/Lieferbelege beider Quellen fehlen. |
| E | Abgelaufener/verkaufter Treffer, Redirect auf ähnliche Variante, doppeltes Angebot, widersprüchliche Prüfzeit, angeblicher Gutschein ohne Bedingungen. | Varianten/Frische/Links/Redirektgrenzen/Dubletten synthetisch geprüft. Keine Live-Gutschein- oder Händlerbewertungsfunktion; nicht als bestanden zählen. |
| F | Langsame/abgebrochene Verbindung, fehlende Rechte, Quellenlimit; Text/Speichern/Neustart in DE/EN. | Lokale HTTP-Fehler-/Zeit-/Quotenprüfung und Android-Ablauf vorhanden. iOS-Gesamtablauf, native Sprache, Systemschrift/Screenreader/physische Geräte offen. |

Pro Aufgabe festhalten: Methode, Datum/Uhrzeit, Plattform/Build, Prüfzeit, relevante korrekt identifizierte Treffer n/N, tatsächlich passende erreichbare Direktlinks n/N, Preis-/Gutschein-/Endkostenbelege n/N, erster brauchbarer Treffer nach Sekunden, Recherchekosten soweit gemessen und Fehlergrund. «Brauchbar» verlangt relevantes erreichbares Angebot mit verständlich offenem/vollem Kostenstatus; eine Empfehlung verlangt zusätzlich vollständig vergleichbare Belege. Ein Klick oder Testdatentreffer zählt nicht als Nutzen. Ergebnisse unabhängiger Rollenreviews bleiben technische Einschätzungen, keine Aussage echter älterer/jüngerer Nutzer. Baseline derzeit **nicht erhoben**; keine Prozentwerte oder Bewertungen vorfüllen.

## Für die Testperson · Ablauf

Zusatz für die neue mobile Startansicht (freiwillig, keine Antworten vorwegnehmen): Findest du die Suche sofort? Ist «Beispielsuche» klar von deinen eigenen gespeicherten Suchen getrennt? Findest du Sprache und Markt sowie deine gespeicherten Wünsche? Verstehst du den Hinweis auf die derzeit fehlende Live-Verbindung, bevor du suchst? Hält dich etwas Unnötiges auf? Bitte pro Frage eigene Beobachtung oder «nicht getestet» festhalten. Der Gestaltungsvergleich Suchfokus/geführt ist bisher eine interne Entscheidung, keine Bewertung echter Nutzer.

Beschreibe ein Ziel, das dir tatsächlich hilft, zum Beispiel mehr Speicher für deinen vorhandenen PC. Beantworte eine Rückfrage nur, falls UDI sie stellt. Prüfe angezeigte Ergebnisse und ihre Quelle, öffne einen passenden Anbieterlink, speichere die Suche und öffne die App erneut. Du musst nichts kaufen. Wenn ein Schritt nicht verfügbar ist oder fehlschlägt, halte genau das fest und fahre nur mit möglichen Schritten fort. Testangebote sind keine Kaufangebote.

Bewerte nur, was du selbst ausprobiert hast: **1 = trifft gar nicht zu, 2 = eher nicht, 3 = teils/teils, 4 = eher ja, 5 = trifft völlig zu**. Verwende **— = nicht geprüft / nicht verfügbar**, statt eine fehlende Funktion zu bewerten. Es gibt keine richtigen Antworten.

| Nr. | Aussage | Deine Bewertung (1–5 oder —) |
|---|---|---|
| 1 | Ich habe sofort verstanden, was UDI für mich tut. | |
| 2 | Ich konnte mein Ziel einfach beschreiben. | |
| 3 | UDI hat verstanden, was ich wirklich gesucht habe. | |
| 4 | Die Ergebnisse waren für mein Ziel relevant. | |
| 5 | UDI hat eine sinnvolle Alternative oder einen überraschenden Suchweg gefunden. | |
| 6 | Preise, Versand und mögliche Ersparnisse waren verständlich. | |
| 7 | Ich konnte erkennen, was tatsächlich geprüft wurde. | |
| 8 | Ich hatte Vertrauen in die Empfehlung. | |
| 9 | Ich konnte das passende Angebot über den Link erreichen. | |
| 10 | UDI war einfacher und hilfreicher als meine übliche Suche. | |
| 11 | Ich würde UDI bei einer ähnlichen Suche wieder verwenden. | |

**Was war am hilfreichsten?**

Antwort:

**Was war unklar, falsch oder nicht vertrauenswürdig?**

Antwort:

**Welches Ergebnis hat überrascht?**

Antwort:

**An welchem Punkt hättest du die App beinahe geschlossen?**

Antwort:

**Was müsste UDI als Nächstes verbessern?**

Antwort:

## Gestaltung und Verständlichkeit

Dieselbe Skala 1–5 oder **— = nicht geprüft** verwenden. Für „Würde ich die App für eine weitere Suche öffnen?“ gilt Aussage11 oben; nicht doppelt bewerten.

| Aussage | Deine Bewertung (1–5 oder —) |
|---|---|
| UDI wirkt hochwertig und vertrauenswürdig. | |
| Es war sofort klar, wie ich starten soll. | |
| Suche und Ergebnisse waren leicht zu verstehen. | |

**Gab es einen Moment, der verwirrend oder überladen wirkte?**

Antwort:

**Was müsste sich ändern, damit du UDI regelmässig nutzen möchtest?**

Antwort:

## Praktische Beobachtungen

| Beobachtung | Antwort |
|---|---|
| Freiwillige Testkennung / Testdatum | |
| Gerätetyp / Android oder iOS / Betriebssystemversion (ohne Seriennummer) | |
| Installation versucht / gelungen | ja / nein / nicht versucht |
| Erste Suche abgeschlossen | ja / nein |
| Erster brauchbarer Treffer | ja / nein; bei nein allgemeiner Grund |
| Treffer passt zur Variante und ist an der Quelle aktiv | ja / nein / unklar |
| Richtiger Anbieterlink öffnet | ja / nein |
| Offene Gesamtkosten verstanden | ja / nein |
| Angebot geöffnet / Suche gespeichert | ja / nein |
| App erneut geöffnet und gespeicherte Suche gefunden | ja / nein / noch nicht geprüft |
| Geteilte Suche geöffnet / danach selbst gesucht | ja / nein / nicht getestet |
| Sprachsuche, Erlaubnis/Verweigerung und Textwechsel | funktioniert / Fehler / nicht getestet |
| Veraltetes oder irreführendes Angebot aufgefallen | ja / nein; keine persönlichen Daten |

## Technischer Prüfteil · vom Testbetreuer ausfüllen

Für beide Plattformen getrennt ausfüllen. Keine automatisch bestandenen Prüfungen als persönlich getesteten Geräteablauf eintragen. Nicht geprüfte oder blockierte Schritte entsprechend markieren.

| Angabe | Android | iOS |
|---|---|---|
| Testdatum / Testerkennung | | |
| Gerät oder Emulator/Simulator / OS-Version | | |
| App-Version / Quellcommit | | |
| Paketdatei / Prüfsumme / Installationsweg | | |
| UI-Sprache / Markt / Lieferland / Währung | | |
| Installation und erster Start | | |
| Texteingabe / wesentliche Rückfrage / Absenden | | |
| Spracheingabe / Berechtigungen (falls verfügbar) | | |
| Reale Angebote oder tatsächlicher fehlender Dienst | | |
| Gesamtpreis / Variante / Prüfzeit / Unsicherheit | | |
| Gutscheine gültig / abgelaufen / nicht verfügbar | | |
| Richtiger Direktlink / Rückkehr zur App | | |
| Speichern / sofortiges Beenden / Neustart / Wiederfinden | | |
| Offline / langsam / leer / Fehler / veraltet | | |
| Navigation / Tastatur / Bildschirmränder / Lesbarkeit | | |
| Bekannte Fehler und Einschränkungen | | |
| Nächste wichtigste Korrektur | | |

## Freiwillige Auswertung

Keine Bewertungen vorausfüllen oder aus automatischen Tests ableiten. Auswertungen nennen Zahl der tatsächlich beantworteten Fragen; **—** zählt nicht als1. Ein Durchschnitt oder Gesamtwert ohne diese Grundlage ist kein Nutzenbeleg.

Auswertung mit Nennern: erste brauchbare Treffer / Teilnehmer mit abgeschlossener Installation; an Quelle passende aktive Links / geprüfte Treffer; Öffnen und Speichern jeweils / Nutzer mit Treffer; tatsächliche Rückkehr / Teilnehmer mit vereinbartem Nachtest; geteilte Suche mit bewusster neuer Suche / freiwillig dokumentierte geteilte Suchaufrufe; Fehlangebote / praktisch geprüfte Treffer. Nicht getestete Schritte ausweisen. Kleine Stichprobe, keine statistische Marktbestätigung.

Ein Linkklick ist kein bestätigter Kauf, eine Installation keine erfolgreiche Aktivierung und eine spätere Öffnung ohne neue Prüfung kein Beleg für verbesserte Angebote. Keine Umsatz-/Ersparniswerte aus diesen Antworten ableiten. Berichte nach der freiwilligen Auswertung löschen; als Pilotregel spätestens 30 Tage nach Testende. Nur anonym zusammengefasste Entscheidungen behalten. Vor späterer automatisierter Messung Datenfluss, Zweck, Einwilligung, Löschfrist und Widerruf konkret prüfen.
