# Android-Abnahme ohne USB-Handy · 03.12.2026

## Build, Installation und Start

Die Windows-Umgebung meldete keinen erreichbaren Android-Emulator. In den vorhandenen SDK-Verzeichnissen fehlten Emulatorprogramm und AVD. Die autorisierte GitHub-Umgebung verwendete Ubuntu 24.04 und den vorbereiteten Android-36-Emulator `udi-smoke`.

Der Android-Job mit isoliertem Testdienst baute `app-debug.apk` aus `c2b5dac`, Paket `stream.soundweave.udi`, Versionsname `1.0`, Versionscode `1`. SHA-256 `c7699c22e1c072646da3b327d780f3dce467b74e86df003bde593fcc94543c2d`. Der Job installierte die APK und startete UDI. Die deutschsprachige Testanmeldung war sichtbar. Mit falschem Testcode blieb die Eingabe gesperrt. Nach erfolgreicher Testanmeldung öffnete sich das Suchfeld. Der Lauf belegte ausserdem isolierte Testangebote, Fehleranzeigen und Wiederherstellung nach Neustart. [Android-Emulatorprotokoll](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47043586522/job/144037728356).

Die gebaute USB-APK `660f252` hat einen getrennten Zweck. Ihr früherer physischer Live-Nachweis ist separat nach Revision dokumentiert. [UDI-09-Geräte- und APK-Nachweis](2026-12-03-udi-09-multi-merchant.md).

## Korrigierter Stand im installierten Android-Emulator · 45de816

Beide Android-36-Läufe installierten und starteten die APK über den normalen App-Einstieg. Die App-Dateien entsprechen der Funktionsrevision `46e7688`. Die Änderungen bis `45de816` betreffen Dokumentation und die Prüflauf-Warteschlange.

| Profil | Beobachtete Ansichten und Übergänge | SHA-256 der Emulator-APK |
|---|---|---|
| Standard | Um 07:10 Uhr Schweizer Zeit erschien das englische Freitextfeld mit Search und Saved sowie der Hinweis auf den fehlenden Angebotsdienst. DE/EN-Eingabe, gespeicherte Suchen und Wiederherstellung nach Neustart bestanden. | `c21ef7af8a570b51cd4c5d1d87182e253801f7e315192be668f0f6ff71457192` |
| Isolierter Testdienst | Um 07:10 Uhr erschien zuerst die deutsche Testanmeldung. Nach Anmeldung funktionierten freie Eingabe, getrennte Kataloglücke mit Entwurf, Test-Nulltreffer, Dienstausfall, beide Testpreiszustände und Wiederherstellung nach Neustart. | `40f140dd77599ece83ae45716abe60a47e63f665a8005680badc0240bbfc28ff` |

Beide Pakete haben die ID `stream.soundweave.udi`, Version `1.0` und Code `1`. Der lokale PNG-Nachweis `UDI Android Emulator 45de816.png` zeigt das Standardprofil auf 320 × 640 Pixeln. Seine SHA-256 ist `b38133dba1ed362b8c56b82b062a50f89c4e26ae0a4d4a8c5506c0e32d7ffdcb`. [Android-Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47047704330/job/144051493560) · [Android-Standardprofil](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47047704330/job/144051494016).

Die neue Warteschlange trennt Plattform und Testprofil. Beide Android-Jobs starteten um 07:08 Uhr, während der vorherige iOS-Testdienstlauf noch bis 07:09 Uhr lief. Die Workflow-Prüfung mit actionlint 1.7.12 bestand. [GitHub-Dokumentation zur Ablaufsteuerung](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency).

## Wiederholbarer Start ohne physisches Handy

Auf einem Runner mit JDK 21, Android SDK 36 und vorbereitetem Emulator `udi-smoke` im Repository ausführen. Das AVD-Profil und dessen SDK-Installation stehen im [bestehenden Workflow](../../.github/workflows/native.yml).

```sh
npm ci --ignore-scripts --no-audit --no-fund
UDI_NATIVE_FIXTURE=1 npm run native:prepare
UDI_NATIVE_FIXTURE=1 npm run native:check
(cd android && ./gradlew --no-daemon assembleDebug -PudiNativeFixture=1)
```

`node scripts/native-fixture-service.mjs` im ersten Terminal starten. Danach `node scripts/native-start.mjs android fixture` im zweiten Terminal starten. Das vorhandene Skript bootet den Emulator, installiert und startet die gebaute App, verbindet den isolierten Dienst und prüft die UI.

## Suchstrecke nach Station

| Station | Beobachteter Nachweis |
|---|---|
| Anmeldung | Der Emulator auf `c2b5dac` zeigte die Testanmeldung und nach dem Testcode das Suchfeld. Für den geschützten Live-Ablauf fehlen ein eingerichteter UDI-Testdienst mit freigegebenen HTTPS-Endpunkten und ein Pilot-Testkonto. |
| Eigene Anfrage ausserhalb des Katalogs | Die freie Intenso-Anfrage an den lokalen echten USB-Suchdienst meldete HTTP 422 für fehlende Quellenabdeckung. Vor `9bab228` lieferte der isolierte Testdienst dagegen HTTP 200 mit einer leeren Liste und belastete das Testkontingent. Die Korrektur unterscheidet diese Fälle im Testvertrag und prüft den Erhalt des Entwurfs. |
| Erreichbarer Suchdienst | Der Emulator erreichte den isolierten Dienst. Die isolierten Vertragsprüfungen unterscheiden definierte Test-Nulltreffer, teilweise geprüfte Quellen, den Dienstausfall und die echte Kataloggrenze. Eine nicht abgedeckte Anfrage belastet dabei das Testkontingent nicht. |
| Echte Händlerantwort | Auf dem Windows-PC rief der lokale USB-Dienst die exakte Samsung-Variante für PLZ 3000 erneut bei DQ und MIXEL ab. Beide Direktlinks lieferten HTTP 200 und Bestand. Der letzte reale Abruf in der installierten App bleibt der physische Lauf `c7b5791`. |
| Ergebnisanzeige | Android zeigte im isolierten Lauf Testangebote mit offenem bzw. bestätigtem Test-Gesamtbetrag. Die aktuellen Händlerantworten passieren den App-Vertrag mit offenen Beträgen. Der strenge Endpreisfilter schliesst beide Angebote aus. |

Auf `9bab228` bestanden 218 automatisierte Tests, Typprüfung, Build und Browser-Smoke in DE und EN. Beide Android-36-Profile bestanden im gehosteten Emulator. Die isolierte APK `1.0` (Versionscode 1, Paket `stream.soundweave.udi`) hat SHA-256 `7093009165b1816ff7dea7fcc25a8ab2a9c0455cea03a9ba3e328828920f95be`. Nach der Testanmeldung um 06:57 Uhr Schweizer Zeit zeigte die installierte App die fehlende Abdeckung für die frei eingegebene Intenso-Anfrage. Der Entwurf blieb erhalten und das Kontingent stehen. Der Emulator prüfte getrennt teilweise geprüfte Quellen, Testangebote, Dienstausfall, den expliziten Test-Nulltreffer und die Sitzungswiederherstellung. [Android-Emulatorprotokoll](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47046001737/job/144045805484). [Aktuelles UDI-09-Protokoll](2026-12-03-udi-09-multi-merchant.md#feldprüfung-mit-schweizer-plz--03122026).

## Freie Eingabe mit deutscher Umschrift

Der reale USB-Dienst meldete für «Ich suche eine Samsung 990 PRO 2 TB ohne Kuehlkoerper.» ursprünglich fehlende Quellenabdeckung. Die exakte deutsche Alternativschreibweise ist jetzt für dieselbe Katalogvariante hinterlegt. Der Regressionstest schlug davor fehl. Die erneute Live-Anfrage um 07:00 Uhr Schweizer Zeit lieferte HTTP 200 mit zwei verfügbaren Angeboten für MZ-V9P2T0BW. DQ meldete CHF 439.00 und MIXEL CHF 450.90, beide mit offenem Endpreis. Der Endpreisfilter schloss beide aus. «Mit Kuehlkoerper» und der freie Intenso-Wunsch lieferten weiterhin HTTP 422. Typprüfung, 218 automatisierte Tests, Build und Browser-Smoke DE/EN bestanden nach der Änderung.

## iOS-Simulator · 45de816

Beide Profile wurden für iPhone 17 Pro mit iOS 26.5 gebaut, installiert und ausgeführt. Das Standardprofil bestand auf Deutsch und Englisch mit Texteingabe, korrektem Hinweis zum fehlenden Dienst und gespeicherten Suchen nach Neustart. Im englischen Testprofil war die Anmeldeansicht der Einstieg. XCTest belegte Ablehnung eines falschen Testcodes, erfolgreiche Anmeldung, expliziten Suchstart, offene und bestätigte Testpreise, Timeout, widersprüchliches Angebot und Dienstausfall. Nach Neustart blieben Sitzung, Kontingent und gespeicherte Suche verfügbar. Der isolierte Dienst protokollierte zwei Codeanforderungen und je einen Abruf für die geprüften Angebots- und Fehlerfälle. SHA-256 der Testprofil-Programmdatei `9d9460039e9191a14d91c65d684d595233972dbd9337dc6618540990fc807214`. [iOS-Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47047704330/job/144051493894) · [iOS-Standardprofil](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47047704330/job/144051493838).

## Erweiterte iOS-Suchprüfung · 4f721fb

Der neue Test verlangt eine sichtbare Unterscheidung zwischen fehlender Quellenabdeckung, einem leeren Testabschluss und technischen Fehlern. Er prüft auch Entwurf und Kontingent. Der Simulator installierte die Test-App auf `4f721fb`. XCTest stoppte vor der Anmeldeaktion, als die WebView keine erkennbaren Sprach- und Markt-Bedienelemente meldete. Die Dienstzähler blieben auf null. Der gleiche frühe Abbruch ist auf `46e7688` beobachtet. Der vollständige vorherige Durchlauf auf `45de816` bleibt getrennt belegt. [Erweiterter iOS-Testlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47050009568/job/144059277300) · [Früherer Abbruch](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47046927832/job/144052031855).

Auch der getrennte Standardlauf auf `4f721fb` blieb offen. Xcode erreichte das Zeitlimit ohne vollständigen Testbericht. [iOS-Standardlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47050009568/job/144059277400).

Der [Diagnoselauf auf `80e6722`](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47051767520) hängt bei genau diesem Fehler vor der Anmeldung ein gezielt markiertes App-Bild an. Der Prüflauf übernimmt nur dieses markierte Bild aus dem Testresultat und behält den Fehlerstatus. Damit lässt sich beim nächsten Abbruch unterscheiden, welche Ansicht sichtbar war und ob XCTest die vorhandenen Bedienelemente erkannt hat.

## Getrennte Freigaben

| Abnahme | Status und nächste Aktion |
|---|---|
| Android ohne USB | Verifiziert im Android-36-Emulator für den aktuellen App-Stand, mit isoliertem Testdienst und im Standardprofil auf `45de816`. |
| Echter Händlerabruf | Verifiziert für bekannte Angebote im Schweizer Katalog am 03.12. am PC und für `c7b5791` am 02.12. in der physischen App. Für eine freie Anfrage ausserhalb des Katalogs fehlt die freigegebene Quellanbindung. |
| Echte Kaufempfehlung | Blockiert. Beide Angebote lassen Pflichtkosten offen. Der nächste positive Test braucht einen freigegebenen Händlerbeleg für den konkreten Lieferort und Artikel. |
| Konkretes Handy | Der frühere reale Händlerabruf auf `c7b5791` ist beobachtet. Die erneute Installation und Prüfung warten auf ein für ADB erreichbares Gerät. |
| Betrieb bei ausgeschaltetem PC | Blockiert bis zum eingerichteten geschützten HTTPS-Dienst und Testkonto. Der gehostete Emulatorlauf prüft einen isolierten Testdienst. |
| iOS-Simulator | Beide Profile auf `45de816` bestanden. Der ältere isolierte Lauf auf `9bab228` stoppte in XCTest am E-Mail-Feld vor der ersten Dienstanfrage. [Älterer Testdienstlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47046001737/job/144045805924). |

## iOS-Simulatorstart im erweiterten Prüflauf · 03.12.2026

Auf `a98af25` bestand der iOS-Standardlauf auf iPhone 17 Pro mit iOS 26.5. Der getrennte Testprofillauf baute die App, stoppte jedoch vor Installation und Anmeldung. `simctl bootstatus` erreichte das Acht-Minuten-Limit während der Datenmigration des neu erstellten Simulators. Das Log nennt den Standortdienst-Migrator. Der Fehler belegt einen Abbruch des Testwegs vor der App. [iOS-Standardlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47115793995/job/144286316828) · [Abgebrochener Testprofillauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47115793995/job/144286317289).

Der Testweg startet jetzt bei genau diesem Timeout den eigenen, neu erstellten Simulator einmal neu. Die ursprüngliche Wartefrist bleibt erhalten. Für den zweiten Bereitschaftstest gelten drei Minuten. Andere Fehler und ein zweiter Timeout brechen den Lauf ab. Auch nach dem Neustart müssen Installation, XCTest-Ablauf und Anfragen des isolierten Testdienstes vollständig bestehen. 225 Tests, Typprüfung, Build und Chromium-Smoke DE/EN bestanden lokal. Die Neustartfälle nutzen simulierte Prozessantworten. Der nächste echte iOS-Lauf liefert den Simulatornachweis.

Auf `b07b23d` traf der Android-Standardlauf nach Texteingabe bei «Suchen» die untere Navigation. Der Test erfasste das tatsächliche Klickziel. Ein lokaler Android-Nachweis mit Touch bei geöffneter Tastatur liegt aus einem früheren Lauf vor. Der nächste Schritt reproduziert denselben Ablauf mit dem aktuellen Paket bei kleiner Android-Tastaturfläche. [Android-CI-Abbruch](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47128626925/job/144331855548) · [Frühere lokale Touch-Gegenprobe](2026-12-03-udi-01-coverage.md#tastatur-gegenprobe-auf-android).

## Android-Suchtipp mit geöffneter Tastatur · 03.12.2026

Für die Gegenprobe wurde die Standard-APK aus dem gesicherten Stand `1820aa1` gebaut und signiert. Android 1.2, Versionscode 3, App-ID `stream.soundweave.udi`, SHA-256 `AE87659076132DF800AB3E66095CD5F53F1360565886C087E431AEE4B2899CC8`. Das Paket liegt separat im [lokalen Prüfordner](C:/Users/TimG/Documents/Codex/2026-11-27/sei-ceo-und-lead-developer-warte/work/udi-android-standard-1820aa1/udi-standard-1.2.apk). Der Signaturvergleich mit der gespeicherten USB-APK und die Prüfung aller 36 vorbereiteten UI-Dateien bestanden. Testgerät war ausschliesslich der lokale Android-36-Emulator `udi-private-update` mit 320 × 640 Pixeln.

Die installierte Standard-App erhielt «Samsung 990 PRO 2 TB» in beiden Sprachen. Die sichtbare App-Höhe sank beim Fokussieren durch die Android-Tastatur von 592 auf 357 Pixel. Der Touch traf auf Englisch und Deutsch den Suchbutton, das normale Ergebnis zeigte jeweils den fehlenden Dienst. Zurück erhielt den exakten Entwurf. Der ältere synthetische Fehlklick auf die Navigation war lokal nicht reproduzierbar. Der reguläre Android-Prüflauf nutzt nun Touch für Eingabe und Suchaktion und verlangt im Standardprofil eine sichtbare Tastatur. Die App-Oberfläche wurde dafür nicht geändert.

225 Tests, Typprüfung, Build und Chromium-Smoke DE/EN bestanden. Die optionale Browser-Simulation der Android-Prüfung bestand mit einem isolierten Sprachbrücken-Stub. Sie ist ein Zusatz zur Prüfung auf dem Emulator.

Die ursprüngliche USB-APK wurde anschliessend erneut installiert und per SHA-256 abgeglichen. Die alte Tastatureinstellung wurde wiederhergestellt. Dieses Ergebnis belegt den Standardablauf im Emulator. Die freie Live-Kandidatensuche und das persönliche Handy bleiben getrennte Abnahmen.

## Abnahme der getrennten nativen Profile · 03.12.2026

Die Android- und iOS-Standardprofile bestanden auf `f056273`. Die Android-Touch-Prüfung nutzte die sichtbare Bildschirmtastatur. Im getrennten Android-Testprofil brach der Download des Android-Emulators beim Entpacken des SDK-Archivs ab. App-Start und Testdienst wurden in diesem Lauf nicht erreicht. Die CI verwendet jetzt einen vorhandenen funktionsfähigen Emulator und installiert das Emulatorpaket nur bei Bedarf. `actionlint` bestand. [Android Standard](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47130835627/job/144339754603) · [Android Testprofil](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47130835627/job/144339755516).

Das iOS-Testprofil installierte und startete die App auf `1820aa1` und `f056273`. Anmeldung, falscher Code, Testpreise mit offenem und vollständigem Betrag, Fehlerzustände und Erhalt des Kontingents sind in den Logs belegt. Die Suche ausserhalb des Katalogs erreichte den Testdienst je einmal. Der Test stoppte beim anschliessenden Rückweg vor der Nulltrefferprobe und Sitzungswiederherstellung. Der Test verwendet jetzt die in dieser Ergebnismeldung definierte Aktion «Edit search request». Die Prüfprotokolle nennen künftig die konkrete Aufrufstelle bei einer fehlenden Aktion und übernehmen auf Fehlschlag einen gezielt markierten Screenshot der isolierten Test-App. Die erneute Simulatorabnahme bleibt offen, bis der neue Lauf abgeschlossen ist. [iOS Standard](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47130835627/job/144339755306) · [iOS Testprofil](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47130835627/job/144339755348).

## System-Touch im lokalen Android-Emulator · 03.12.2026

Auf Android 36 mit APK 1.2 (Code 3, `7f961e7`) wurde die freie Intenso-Anfrage über Android-Systemeingabe in das Suchfeld eingegeben. Der Android-Systemtipp auf die physische Position des sichtbaren Suchbuttons traf den Button in zwei Läufen mit geöffneter Tastatur. In beiden Läufen betrug die sichtbare WebView-Höhe 357 Pixel. Die App zeigte die erwartete Grenze des Katalogmodus. Zurück erhielt die unveränderte Anfrage. Für die Messung blieb das physische Handy unberührt.

Ein zusätzlicher Lauf mit geschlossener Tastatur endete beim Auslesen des Android-Bedienbaums nach dem Schreiben der Diagnose-Datei. Dieser Lauf liefert keinen weiteren Touch-Nachweis. Die früheren sporadischen WebView-Testklicks auf die Navigation wurden im System-Touch mit sichtbarer Tastatur nicht reproduziert. Standard- und Testprofil auf Android bestanden getrennt auf `6d3e5d9`. Die beiden iOS-Profile waren beim Abgleich noch in Arbeit. [Nativer CI-Lauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47160951216).

## Aktueller iOS-Abgleich · 04.12.2026

Der ältere [iOS-Fixture-Lauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47411170021/job/145314758082) stoppte nach dem Tipp zur Testanmeldung. Alle Dienstzähler standen noch auf null. Auf `7ef802e` bestand der [iOS-Lauf mit isoliertem Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47426854663/job/145369510066) vollständig. Zwei Code-Anfragen, eine Bestätigung, beide Preiszustände, Fehler, keine Quellenabdeckung, leere Treffer und Sitzungswiederherstellung sind im Lauf belegt. Beide Android-Profile bestanden in [demselben Workflow](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47426854663).

Im [iOS-Standardlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47426854663/job/145369511781) bestanden Suche, Meldung zum fehlenden Dienst und Speichern jeweils in Englisch und Deutsch. Beim Wiedereinstieg nach dem Neustart wurde Xcode durch den 480-Sekunden-Zeitwächter beendet. Der Ergebnisbericht war unvollständig. Für diesen Lauf bleibt die vollständige Wiederherstellung offen.

Der Prüftreiber trennt jetzt die Xcode-Vorbereitung (300 Sekunden) von der Ausführung (480 Sekunden), protokolliert beide Zeiten und übernimmt die gleichen Abnahmekriterien. Der lokale Vertragstest prüft identisches Simulatorziel, Testfilter und Profil in beiden Phasen sowie den Abbruch bei fehlgeschlagener Vorbereitung. Der nächste Mac-Lauf prüft die tatsächliche Wirkung. [Apple-Dokumentation zur getrennten Vorbereitung und Testausführung](https://developer.apple.com/library/archive/technotes/tn2339/_index.html).

## iOS-Suchbutton bei geöffneter Tastatur · 06.12.2026

Auf `372f8da` bestanden beide Android-Profile und das iOS-Testprofil. Im [iOS-Standardlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47437197339/job/145405284220) dauerte die Vorbereitung 202 Sekunden. Der Test endete nach 190 Sekunden am Ergebnis nach dem Suchbutton-Tipp. Der XCTest-Screenshot zeigte den unveränderten Suchentwurf und die obere iOS-Tastaturleiste über dem unteren Teil der Suchaktion. Der Xcode-Zeitwächter griff in diesem Lauf nicht ein.

Beim Tippen blendet iOS den Platz beanspruchenden Einstiegstext vorübergehend aus. Aktionen im Suchformular behalten während des Antippens ihre Position. Das Öffnen der Diktatoptionen schliesst die Tastatur nach dem Tipp. Der vorhandene Simulator-Prüfschritt berücksichtigt zusätzlich die Leiste oberhalb des von XCTest gemeldeten Tastaturrahmens. Die neue Chromium-Gegenprobe war ohne die Korrektur rot. Mit der Korrektur sind der Suchbutton bei kurzer nutzbarer Höhe, die Rückkehr des Einstiegstexts und das Diktat in beiden Plattformprofilen grün. 246 Tests, Typprüfung, Build und Browser-Smoke bestanden. Der aktuelle Simulatorlauf und physisches iOS bleiben offen.

Der erneute Lauf auf `f34d527` bestand am 06.12.2026. Die vier Protokolle sind nach Umgebung und Dienst getrennt.

| Umgebung und Profil | Beobachteter Ablauf | Beleg |
|---|---|---|
| iOS-Simulator, Standard ohne Dienst | Mikrofon-Erklärung geöffnet, abgebrochen und erneut geöffnet. Suche, Meldung zum fehlenden Dienst und Speichern in EN und DE bestanden. Gespeicherte Suche und deutsche Oberfläche blieben nach Prozessende und Neustart erhalten. Xcode-Vorbereitung 104,5 s, Testausführung 256,2 s, null XCTest-Fehlschläge. | [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47587004152/job/145884271075) |
| iOS-Simulator, isolierter Testdienst | Anmeldung, falscher Code, Suche, offener und vollständiger Testpreis, Fehlerfälle, Abdeckung, Nulltreffer, Kontingent und Sitzungswiederherstellung. | [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47587004152/job/145884270855) |
| Android-Emulator, Standard ohne Dienst | Suche, Meldung zum fehlenden Dienst, Speichern und Watchlist in EN und DE. | [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47587004152/job/145884271150) |
| Android-Emulator, isolierter Testdienst | Anmeldung, falscher Code, Suche, beide Testpreiszustände, Fehlerfälle, Abdeckung, Nulltreffer, Kontingent und Sitzungswiederherstellung. | [Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47587004152/job/145884271060) |

Testdienst, Konten, Händlerpreise und bestätigter Testgesamtpreis sind synthetisch. Physische Geräte, echte Händlerdaten in diesen vier Läufen, Live-Suche über Mobilfunk und echte Spracherkennung bleiben eigene Abnahmen. `f34d527` ist der wiederherstellbare Quellstand für diesen nativen Nachweis.

## Separate Chat-Link-Test-APK · 06.12.2026

Quellstand `1173470`, Archiv aus Git im isolierten Ordner `work/udi-mobile-1173470`, JDK 21 und Android SDK 36. `npm run native:prepare`, `npm run native:check` und `gradlew.bat assembleDebug` bestanden. Der Offline-Gradle-Versuch brach bei der nicht im Cache enthaltenen AndroidX-Abhängigkeit `core-splashscreen:1.0.1` ab. Der Folgelauf bezog die fehlende Abhängigkeit über die konfigurierte öffentliche Quelle und baute erfolgreich. Der Repository-Arbeitsbaum blieb sauber.

- **Datei** · `C:\Users\TimG\Documents\Codex\2026-11-27\sei-ceo-und-lead-developer-warte\outputs\UDI Android 1.2 - Chat-Links 1173470.apk`.
- **SHA-256** · `7E8E1132D2715568C3F03665C8FFC0D058D66AEDCF850A0370120FAFF357CA6B`.
- **Paket** · `stream.soundweave.udi`, Version 1.2, Versionscode 3. `apksigner` bestätigte dasselbe Zertifikat wie bei `UDI Android 1.2 - Chat-Import 76667c2.apk`. Die ältere APK wurde separat erhalten.
- **Profil** · Standard, ohne konfigurierten Angebotsdienst. Der lokale Chat-Import zeigt Händlerlinks zur manuellen Prüfung. Die APK dient dazu, den Transfer und das Öffnen der Links über Mobilfunk zu prüfen. Ein persönliches Update oder ein Betrieb mit Cloudflare ist mit diesem Build noch nicht belegt.

Der gleiche Quellstand bestand im [Android-Standardprofil](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47588239170/job/145888246174) und im [Android-Testprofil](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47588239170/job/145888246133). Die Runner bauten eigene APK-Dateien. Die lokale Datei wurde per Manifest, Signatur und SHA-256 geprüft. Die Installation dieser Datei auf dem persönlichen Handy und der Rücktransfer eines echten Chats sind offen.

Die exakt oben genannte APK wurde gegen 01:41 Uhr Schweizer Zeit zusätzlich im lokalen Android-36-Emulator `udi-private-update` installiert. `adb install -r` meldete `Success`. Die MainActivity startete kalt in 5,7 s. Der lokale Android-WebView-Prüftreiber verwendete synthetischen Chat-Text mit den zwei öffentlichen Händlerlinks. Er beobachtete zwei Direktlinks, null automatische Händlerprüfungen, null Händleranfragen und den unveränderten freien Suchentwurf. Der Test lief ohne physisches Handy und im schreibgeschützten Emulatorprofil. Er belegt den Funktionsstand der Datei. Der private Updatekanal und die Geräteabnahme bleiben separat offen.

## iOS-Eingabeabweichung auf `1173470` · 06.12.2026

Beide Android-Emulatorprofile bestanden auf `1173470`. Beide iOS-Profile bauten die Simulator-App erfolgreich. Der Simulatorlauf stoppte jeweils an der eingetippten Suche, vor dem zugehörigen Suchauftrag. [Vier Profil-Jobs](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47588239170).

| Profil | Beobachteter Fehler | Quelle |
|---|---|---|
| Ohne Dienst | XCTest-Zeile 274 las `Samsung 990 ` statt `Samsung 990 PRO 2 TB`. Vorbereitung 119,1 s, Testausführung 229,8 s, Status 65. | [Standardlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47588239170/job/145888246169) |
| Isolierter Testdienst | XCTest-Zeile 70 las nach dem Ersetzen weiterhin `Samsung 990 PRO 2 TB` statt `Samsung 990 PRO 2 TB confirmed`. Vorbereitung 145,9 s, Testausführung 314,9 s, Status 65. | [Testdienstlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47588239170/job/145888245891) |

Beide an den Logs angehängten XCTest-Screenshots zeigen den vollständigen jeweils erwarteten Suchtext, den Cursor am Ende und eine offene Tastatur. Im Standardprofil meldete der unmittelbar danach abgefragte Accessibility-Baum ebenfalls den vollen Text. Im Testdienstprofil blieb der Zähler für die zweite, bestätigte Testsuche bei null, weil die vorangehende Assertion den Test stoppte. Die unmittelbare XCTest-Abfrage las jeweils einen Zwischenstand. `scripts/native-tests/ios/UDIFlowTests.swift` wartet für beide Profile bis zu acht Sekunden auf den exakten Suchtext im Accessibility-Wert und tippt erst dann auf die Suchaktion. Der grüne Lauf auf `f34d527` bleibt als historischer Nachweis erhalten. Die erneute Abnahme auf dem Mac-Runner steht aus. [Apple-Dokumentation zur wartenden XCTest-Bedingung](https://developer.apple.com/documentation/xctest/xctnspredicateexpectation).

## Gamesplanet-Test-APK · 06.12.2026

- **Quellstand und Paket** · `3da21d9`, `stream.soundweave.udi`, Version 1.2, Versionscode 3. `npm run native:prepare`, `npm run native:check` und `gradlew.bat --offline assembleDebug` bestanden im isolierten Build-Verzeichnis `work/udi-mobile-3da21d9`. Das per `apksigner` bestätigte Entwicklungszertifikat stimmt mit dem Paket auf `1173470` überein.
- **Datei** · `C:\Users\TimG\Documents\Codex\2026-11-27\sei-ceo-und-lead-developer-warte\outputs\UDI Android 1.2 - Gamesplanet 3da21d9.apk`.
- **SHA-256** · `969983954CF0237801D823516B110D9E419716CFFA4C5CA6AB07CD20C67960D0`.
- **Praktischer Emulatorlauf** · `adb install -r` bestätigte die Installation dieser Datei im lokalen schreibgeschützten Android-36-Emulator `udi-private-update`. Die MainActivity startete kalt in 2,6 s. Der Prüftreiber wechselte über die Suchnavigation zum Import und verwendete synthetischen Chat-Text mit dem tatsächlich beobachteten Gamesplanet-Direktlink. Die App zeigte genau einen bereinigten Link, erhielt den freien Suchentwurf und importierte keinen Preis. Null automatische Prüfaktionen und Händleranfragen. Die ältere APK bleibt separat erhalten. Installation auf dem persönlichen Handy und der Transfer über die native Zwischenablage bleiben offen.

## Nach dem Warten auf den iOS-Eingabewert · 06.12.2026

- **iOS-Standard auf `51eaad0`.** Suchtexteingabe, fehlender Dienst und Speichern bestanden in Englisch und Deutsch. Gespeicherte Suchwünsche und die deutsche Oberfläche blieben nach Neustart erhalten. Xcode-Vorbereitung 139,6 s, Testausführung 173,7 s, null XCTest-Fehlschläge. [iOS-Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47624735030/job/146003530117).
- **iOS mit Testdienst auf `51eaad0`.** Anmeldung, offene Kosten, bestätigter Testpreis CHF 104, Timeout und abgewiesene Antwort wurden erreicht. Der folgende Entwurf «UDI fixture unavailable» ist im Screenshot vollständig sichtbar. Der Bildschirm zeigte «Request changed. Search again.» mit geschlossener Tastatur. Der Testdienst erhielt genau null Anfragen für diesen Fehlerfall. Der dortige Tipp-Helfer berücksichtigte den zusätzlichen iOS-Tastaturbereich noch nicht. [iOS-Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47624735030/job/146003530265).
- **Android mit Testdienst auf `3da21d9`.** APK installiert. Anmeldung und Eintritt in die Suche bestanden. Der erste native Prüftipp traf bei `[167,309]` das Element `NAV`. Der Testdienst sah Anmeldung, aber noch keine Suche. Der Standardlauf auf diesem Stand und beide Android-Profile auf `51eaad0` bestanden. Der fehlgeschlagene Lauf erfasste die beabsichtigte Klickposition und den dann gültigen Sichtbereich noch nicht. [Android-Job](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47625187144/job/146004947918).

Für die Folgeprüfung verwendet der iOS-Testdienst den gleichen Abstand über der Tastatur wie der Standardlauf. Der Android-Prüftreiber protokolliert im Fehlerfall die geplante Treffposition mit Zielgrösse und den Sichtbereich beim tatsächlichen Klick. Beide Änderungen sind auf die Prüftreiber begrenzt. Die Android-Diagnose behält die bestehende strikte Trefferprüfung. `node --check scripts/native-flow-android.mjs` und 249 lokale Tests bestanden. Der erneute Ablauf mit isolierten Testdiensten wird im nativen Workflow geprüft.

## Vier native Folgeläufe · 06.12.2026

Quellstand `2f4a4a2`, App-Code wie auf `3da21d9`. Alle vier Jobs von `47625940903` abgeschlossen mit `success`.

| Umgebung und Profil | Beobachtetes Ergebnis | Protokoll |
|---|---|---|
| Android-Emulator · ohne Dienst | Suche, Meldung zum fehlenden Dienst und Speichern in DE und EN. Neustart erhält Suchen, CH-Kontext und deutsche Oberfläche. | [Android-Standard](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47625940903/job/146007283484) |
| Android-Emulator · Testdienst | Anmeldung, Suche ausserhalb des Katalogs, beide Preiszustände, Diensteausfall und Erhalt von Kontingent, Entwurf und Sitzung. | [Android-Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47625940903/job/146007283468) |
| iOS-Simulator · ohne Dienst | Suche, Meldung zum fehlenden Dienst und Speichern in DE und EN. Neustart erhält Suchen und deutsche Oberfläche. Der lokale Rechercheauftrag öffnet sich aus der wiederhergestellten Suche. | [iOS-Standard](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47625940903/job/146007283277) |
| iOS-Simulator · Testdienst | Diensteausfall nach dem Such-Tipp erfolgreich angezeigt. Alte Angebote verschwinden, Entwurf und Kontingent bleiben, die Sitzung wird nach Neustart wiederhergestellt. | [iOS-Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47625940903/job/146007283476) |

Beide isolierten Testdienste meldeten die vereinbarten Zähler, einschliesslich genau einer Anfrage für `outsideCatalog`, `unavailable`, `partial`, `confirmed` und `zeroResults`. Das belegt die zuvor verfehlten Such-Tipps in diesem Folgelauf. Physische Geräte, autorisierte Live-Suche und verbindlicher Händlergesamtpreis bleiben getrennte Abnahmen.

## Manuelle Händlerwahl und Android-Update · 06.12.2026

Die lokale Standard-APK aus `685b158`, Version 1.2, Code 3, Paket `stream.soundweave.udi`, wurde mit JDK 21 und SDK 36 offline gebaut. `apksigner` bestätigte das gleiche Entwicklungszertifikat wie bei `3da21d9`. Die alte APK bleibt erhalten.

- **Dateipfad** · `C:\Users\TimG\Documents\Codex\2026-11-27\sei-ceo-und-lead-developer-warte\outputs\UDI Android 1.2 - Haendler manuell 685b158.apk`.
- **SHA-256** · `A4454C8D78CB9E0ACA77B70D78D53E693FAFF56DFBDE85C743E8733BDBCB7D81`.
- **Messung vor der Korrektur des Prüftreibers** · Schon im Vorgängerpaket traf der Such-Tipp die Navigation. Die WebView meldete bei der Zielmessung 592 px Höhe, beim Klick 357 px. Der Tipp bei y≈301 traf die Navigation ab y=293. Der Prüftreiber hatte den Entwurf schon eingefügt, während die native Tastatur noch einblendete.
- **Abnahme im lokalen Emulator** · Der Wiederholungsversuch wartete nach Fokus bis zur sichtbaren Verkleinerung des Bereichs durch die Bildschirmtastatur. Die alte APK zeigte nach dem bewusst ausgeführten Such-Tipp den fehlenden Dienst ohne Händlerauswahl. Der Test speicherte den Suchwunsch, installierte `685b158` mit `adb install -r` und startete kalt. «Gespeichert» enthielt den bisherigen Suchwunsch. Dieselbe Suche zeigte jetzt in der manuellen Auswahl genau Loaded und Gamesplanet, mit ausdrücklich ungeprüften Angaben. Keine Angebotskarte, kein Händlerabruf und keine Änderung des Suchentwurfs.

Der isolierte Android-CI-Test wartet bei Touch-Eingaben jetzt auf die messbare Bildschirmtastatur, wie bereits sein Standardprofil. Die iOS-Standardprüfung übernimmt denselben Commander-Suchwunsch in XCTest und kontrolliert das Aufklappen beider Händlerlinks, ohne einen Link zu öffnen. Der neue native Lauf ist für diese beiden Prüfungen erforderlich. Chromium prüfte die manuelle Auswahl zusätzlich bei 320 px. Private Auslieferung und Update auf dem persönlichen Handy bleiben getrennte Abnahmen.

Der iOS-Standardlauf auf `685b158` bestand Suche, Speichern und Wiederherstellung in DE und EN. Der Rechercheauftrag öffnete sich aus der wiederhergestellten Suche. Dieser ältere Prüflauf enthielt die neue zusätzliche Kontrolle der Händlerauswahl in XCTest noch nicht. [iOS-Standardlauf](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47645189990/job/146068382785).

Auch das isolierte iOS-Testprofil auf `685b158` bestand. Xcode meldete erfolgreiche Vorbereitung in 79,8 s und Testausführung in 353,0 s. Der Dienst prüfte Anmeldung, beide Preiszustände, Fehler, Entwurf und Kontingent nach Neustart. Beide Android-Jobs auf derselben Revision bestanden ebenfalls. Damit sind auf dem APK-Quellstand alle vier Standard- und Testdienstläufe belegt. [iOS-Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47645189990/job/146068382529) · [Alle vier Jobs](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47645189990).

## Kleine USB-Uhrabweichung · 06.12.2026

Eine lokale Testsuite wies im USB-Wartefall eine gültige Testantwort sporadisch als `Future response` ab. Der gezielte Test stellte die Situation nach, indem der Timer eine Millisekunde vor dem Zeitpunkt auf der simulierten Geräteuhr auslöste. Der ursprüngliche Client wies die Antwort in dieser Gegenprobe ab. Mit einer Millisekunde zusätzlicher Wartezeit im bereits begrenzten USB-Pfad bestand sie. Die abschliessende Prüfung verwendet weiterhin die tatsächlich gelesene Gerätezeit und die unveränderten Händlerzeitstempel. Stale Antworten, weiter in der Zukunft liegende Antworten und widersprüchliche Belege bleiben ausgeschlossen. 250 Tests, Typprüfung, Build und Chromium-Smoke bestanden. Diese Gegenprobe verwendet Testantworten. Der dienstlose Android-Update-Nachweis ist unabhängig davon.

Die zwei Android-Jobs auf `5076b5f` bestanden. Das Standardprofil prüfte Suche, Speichern und Wiederherstellung in DE und EN. Das Testdienstprofil erreichte nach bestätigter Bildschirmtastatur `outsideCatalog` genau einmal, erhielt den Entwurf ohne Quotenverbrauch und stellte Konto, Testkontingent und gespeicherte Suche nach Neustart wieder her. [Android-Standard](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47645909670/job/146070672458) · [Android-Testdienst](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47645909670/job/146070672255).
## Android-System-Teilen · 06.12.2026

Quellstand `b8f21d8` (auf `origin/development/udi` bestätigt), App `stream.soundweave.udi`, Version 1.2, Code 3. Per `git archive` mit vorhandener Offline-Toolchain isoliert gebaut. `npm run native:prepare`, `npm run native:check` und `android/gradlew.bat --offline assembleDebug` bestanden. Standardprofil für den lokalen Import. Signaturprüfung mit Android Build Tools 35.0.0 bestanden.

- APK `C:/Users/TimG/Documents/Codex/2026-11-27/sei-ceo-und-lead-developer-warte/outputs/UDI Android 1.2 - Teilen b8f21d8.apk`
- SHA-256 `267f77dc465810e4668b115418348f999803fd34297da204be4b182afd30fd52`. Das Debug-Signaturzertifikat stimmt mit der gesicherten lokalen APK aus `685b158` überein. Eine Aktualisierung des persönlichen Handys wurde für dieses Paket noch nicht geprüft.
- Build und Tests. 250 automatisierte Tests, Typprüfung, Build und Chromium-Smoke DE/EN einschliesslich 320-Pixel-Gegenprobe bestanden. Auf GitHub bestanden beide Android-Profile. [CI-Plattformjobs](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47649406487).
- Android 36, isolierter lokaler Emulator. Der Android-Paketmanager löst `ACTION_SEND` mit `text/plain` an UDI auf. Eine Nachricht beim Kaltstart öffnete genau den Loaded-Direktlink. Der Warmlauf (aus Merkliste) öffnete den exakten Digitec-Link und erhielt den gesetzten Entwurf. Ein geteilter Chat-Freigabelink zeigte den Hinweis auf direkte Produktlinks. Das Schliessen entfernte die Kandidaten. Kein Händlerabruf, kein übernommener Chat-Preis und kein Rohtext im Eingabefeld. Die Testtexte waren synthetisch und enthielten reale öffentliche Produktlinks.
- Die tatsächliche Übergabe aus einer installierten Chat-App am persönlichen Android und der Betrieb über Mobilfunk sind separat offen. Falls die anbieterspezifische Teilen-Funktion nur einen Freigabelink ausgibt, lautet der Weg Antwort kopieren → UDI → «Chat-Antwort prüfen» → einfügen. Ein direkt geteiltes Textstück mit Produktlink braucht in UDI keinen weiteren Importklick.

Wiederholung ab installierter Debug-APK auf dem Testemulator. `adb shell cmd package resolve-activity --brief -a android.intent.action.SEND -c android.intent.category.DEFAULT -t text/plain -p stream.soundweave.udi` prüft die Zuordnung. Dann `adb shell am start -W -a android.intent.action.SEND -t text/plain -p stream.soundweave.udi --es android.intent.extra.TEXT` mit einem öffentlichen Produktlink als Text. Einmal nach App-Stopp und einmal mit geöffnetem Entwurf wiederholen. Übersicht und Entwurf am Bildschirm prüfen.
## Frischer Chat zu zwei Händlern · 06.12.2026

Ausgangspunkt `ea257e9`, auf `origin/development/udi` bestätigt. Die sichtbare Antwort des öffentlichen ChatGPT-Gastlaufs enthielt für Samsung 990 PRO 2 TB ohne Kühlkörper (`MZ-V9P2T0BW`) DQ mit CHF 439, Bestand und offenen Versandkosten. Für MIXEL gab ChatGPT nur die Startseite aus und fand weder Produktpreis noch Bestand. Die Kopieraktion war im Browser als ausgeführt sichtbar. Die Browser-Zwischenablage lieferte keinen auslesbaren Text. Der Test übergab deshalb einen Ausschnitt aus der sichtbaren Antwort mit ihren exakten Linkzielen über Android `ACTION_SEND text/plain`. Kein privater Chattext gespeichert.

| Installierter Build, Android-36-Emulator | Beobachtung |
|---|---|
| Standardprofil, Kaltstart | Die kompakte Übersicht zeigte exakt den DQ-Produktlink, ohne Tracking. Der MIXEL-Startlink wurde verworfen. Chat-Preis und automatische Prüfaktion blieben aus der Übersicht. |
| Lokales Händlerprofil, laufende App | Der zuvor eingegebene Suchentwurf und PLZ 3000 blieben beim Import erhalten. Ein Tipp auf die Prüfung der erkannten Teilenummer erreichte den lokalen Dienst und lieferte zwei Produktkarten für dieselbe Variante. Die App zeigte pro Karte offene Versandkosten. |
| DQ, 14:37:41 Schweizer Zeit | HTTP 200, verfügbar, CHF 439.00 Artikelpreis, kein bestätigter Gesamtpreis für CH/3000. [DQ-Direktlink](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) |
| MIXEL, 14:37:41 Schweizer Zeit | HTTP 200, verfügbar, CHF 450.90 Artikelpreis, kein bestätigter Gesamtpreis für CH/3000. Variante, Direktlink, Preis und Bestand wurden in diesem Fall zusätzlich zur Chat-Antwort belegt. [MIXEL-Direktlink](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209) |

- Standard-APK 1.2, Code 3 · `C:/Users/TimG/Documents/Codex/2026-11-27/sei-ceo-und-lead-developer-warte/outputs/UDI Android 1.2 - Chat Direktlinks ea257e9.apk`
- Standard-SHA-256 · `07637b4f6103023ecc2816ff38449560c668fbde4f0f6038923cf980d1857a83`
- Lokale Händler-Test-APK · `C:/Users/TimG/Documents/Codex/2026-11-27/sei-ceo-und-lead-developer-warte/work/udi-mobile-real-chat-ea257e9/live-local.apk`
- SHA-256 der lokalen Händler-Test-APK · `01551b574f142d168b20bc8bf61459a77e70cee2d82fbd0fce916c1657d84efb`

Signiert als Debug-Pakete. `npm run native:prepare`, `npm run native:check` und `android/gradlew.bat --offline assembleDebug` bestanden. Für das lokale Händlerprofil gelten `UDI_NATIVE_USB_CATALOG=1`, Gradle-Eigenschaft `-PudiNativeUsbCatalog=1` und Emulator-Weiterleitung auf den vorhandenen Loopback-Dienst. Die Wiederholung startet mit einem neutralen geteilten Text und einem bekannten DQ-Direktlink, dann PLZ und bewusste Prüfaktion abgleichen. Die beiden aktuellen Android-CI-Profile sind grün. Die vorgeschaltete lokale Gegenprobe hatte den unbrauchbaren Prüfbutton im Standardbuild sichtbar gemacht. [CI-Plattformjobs](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47655758296).

Die Händlerwerte stammen aus Live-Detailseiten. Die Anbindung lief über Emulator-Loopback, ohne Cloudflare oder das physische Handy. Der Transport aus der installierten Chat-App und eine bestätigte CH/3000-Kaufsumme bleiben offene Abnahmen. Der iOS-Standardfehler auf `b8f21d8` trat im zweiten, deutschen Durchlauf auf. Das Fehlerbild zeigt die unveränderte Eingabe bei geschlossener Tastatur und weiterhin die Startansicht. Ob Werkzeugeingabe oder tatsächliches Fokusverhalten den Tipp verschluckte, bleibt offen. [iOS-Standardjob](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47649406487/job/146081774319).
