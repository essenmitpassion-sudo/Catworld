# UDI · freiwilliger Pilot-Testbogen

Für einen begleiteten Bedien-/Fehlertest verwendbar; ein echter Angebots-/Nutzentest benötigt zusätzlich freigegebenen Dienst, Quellenzugang und Geräteabnahme. Dieser leere Bogen ist kein bestandener Nutzertest und keine Übergabefreigabe. Keine automatisierte Telemetrie vorhanden. Bericht nur mit freiwilliger Zustimmung an den Testbetreuer geben. Keine Namen, E-Mail-Adressen, Aufnahme, vollständigen persönlichen Suchtexte, Zugangsdaten oder genaue Lieferadresse erfassen. Eine selbst gewählte Kennung P01 reicht; keine Geräte-Fingerprints oder IP-Adressen.

## Mobiler Suchablauf · UI-01 bis UI-05 · 29.11.2026

| ID | Status und konkreter Nachweis | Offener Praxisschritt |
|---|---|---|
| UI-01 | Sichtbares Freitextfeld und «Suchen» im Einstieg nach Anmeldung. Freie Eingabe in DE/EN bei 320 und 390 px geprüft. Diktat und Korrektur im Browser mit simulierten Sprachschnittstellen geprüft. | Tippen, Einfügen und Diktat am physischen Gerät prüfen. |
| UI-02 | Verfeinerung beim Suchfeld mit Budget, Zustand, Lieferort, Muss-Kriterien, Wünschen und Alternativen. Der 96-GB-Satz ergibt CHF 600, Bern und «keine 4 Riegel». Der lokale Dienst antwortete dafür mit 422 ohne passenden Katalogeintrag. Ein reales Logitech-Angebot erschien offen für CHF 74.00 und wurde mit Budget CHF 1 ausgeschlossen. Offenbleibende Muss-Kriterien und Lieferorte sind am Ergebnis benannt. | Passende 96-GB-DDR5-Quelle und Live-Alternativen fehlen. Eingabe mit nativer Tastatur prüfen. |
| UI-03 | Verfeinerung, Ergebnis, Angebotsdetails und Anmeldung haben nachvollziehbare Schritte in der Browser-Historie. Sichtbarer Rückweg. Browser-Abnahme prüfte Abbrechen, Zurück aus Angebotsdetails, erneute Anmeldung, Neuladen und getrennte Entwürfe für zwei Konten. Android-Systemtaste und iOS-Wischgeste verwenden die WebView-Historie. | Physische Systemnavigation auf Android und iOS separat durchspielen. |
| UI-04 | Detailansicht greift auf den Angebotsbeleg des Treffers zu. Händler, Variante, Preis, Quelle, Prüfzeit und Link sind vorhanden, wenn belegt. Versand und Endpreis werden bei fehlendem Beleg ausdrücklich offen angezeigt. Technische Platzhalter entfallen. Der englische Chromium-Live-Lauf zeigte zwei echte SSD-Angebote. MIXEL meldete CHF 450.90 und offenen Endpreis. | Anbieterlink und Preisdetails auf dem installierten neuen APK-Stand prüfen. |
| UI-05 | Ladezustand, ausgewertetes Leerergebnis, fehlende Katalogabdeckung, teilweise Prüfung, Fehler und Anmeldung erhalten eigene Hinweise und nächste Aktionen. Bei der App ohne Dienst bleiben Bearbeiten und Speichern erreichbar. Testdaten belegen die Fehler- und Anmeldeabläufe im Browser und in den beiden nativen Testprofilen von `0521cd5`. | Geschützte native Live-Anmeldung nach Bereitstellung der freigegebenen Kontoumgebung abnehmen. |

**Android.** `UDI Android Mobilsuche mit Astra-Logo v2.apk` aus Revision `24aebd5`, Paket `stream.soundweave.udi`, SHA-256 `0D7853A12F9CD1B9C52DE032683F1FC3C0C28CF696CC180819CDAFD5877B4137`. APK-Signatur und Übereinstimmung mit dem Zertifikat des Vorgängerpakets sind geprüft. Der Emulator bestand auf `cffda73` das Profil ohne Dienst und separat Anmeldung, Suche, Preis- und Fehlerfälle sowie Wiederherstellung mit Testdaten. Der Wiederholungslauf für `24aebd5` ist gestartet. ADB meldete kein physisches Gerät. Die Installation dieses Pakets und der Live-Händlerabruf auf dem Handy stehen aus. [Android-Lauf zu cffda73](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46246785271) · [Prüflauf zu 24aebd5](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46247499053).

**iOS.** Auf `0521cd5` bestand der Simulator das Profil mit isolierten Testdaten. Belegt sind Anmeldung, Such- und Preiszustände, Fehler sowie die Wiederherstellung von Sitzung und gespeicherter Suche. Im Profil ohne Dienst erschien nach «Save search» die Bestätigung nicht. Die kompaktere Fehleransicht rückt die Speicheraktion näher an die Rückmeldung und spart die ungeprüfte Produktkarte. Der Test prüft vor dem Tippen zusätzlich den Platz über der Tastatur. Der native Nachweis der Korrektur steht für `24aebd5` aus. Die 37 UI-Dateien des USB-Profils sind für beide Plattformen bytegleich. Echte Händlerdaten auf dem iPhone stehen aus. [iOS-Lauf zu 0521cd5](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46245948194) · [Prüflauf zu 24aebd5](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/46247499053).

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
