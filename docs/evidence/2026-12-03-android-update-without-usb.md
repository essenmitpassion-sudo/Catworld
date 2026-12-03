# Android ohne USB und lokales Test-Update · 03.12.2026

## Abnahmestand

| Abnahme | Status | Beobachtung oder nächste Aktion |
|---|---|---|
| Android-Test ohne USB | Verifiziert | Android 36 (x86_64) lief lokal als AVD `udi-private-update`. Die APKs wurden installiert und über `MainActivity` geöffnet. |
| Echte Suche | Teilweise verifiziert | Die aktualisierte App lud DQ- und MIXEL-Angebote über den aktuellen, echten lokalen Dienst. Eine freie Intenso-Anfrage ausserhalb des Katalogs meldete die Abdeckungsgrenze. Für einen geschützten Ablauf von Anmeldung bis Live-Ergebnis ausserhalb des Katalogs fehlen Pilotkonto, HTTPS-Live-Dienst und genehmigter Suchadapter. |
| Bestätigter Endpreis (UDI-09) | Blockiert | Der strenge Filter für PLZ 3000 zeigte in der installierten APK «No total price confirmed». Ein Händlerbeleg mit sämtlichen Pflichtkosten und CHF-Gesamtbetrag für die konkrete Lieferung fehlt. |
| Update N → N+1 im Test | Verifiziert für die lokale APK-Datei | Androids Paketinstaller bot «Update» an. Versionscode 1 → 2, gleiche App-Kennung, gleiche Installationszeit, Sprache, gespeicherte Suche und Entwurf erhalten. |
| Update auf dem konkreten Handy | Blockiert bis zur privaten Ablage und Gerätebestätigung | Die signierte 1.1-APK liegt lokal vor. Es fehlt ein verifizierter und ausdrücklich freigegebener privater Zielordner. Der letzte beobachtete Handy-Stand ist `c7b5791`. |
| Live-Suche bei ausgeschaltetem PC | Blockiert | Es fehlen ein getrennt erreichbarer, freigegebener HTTPS-Suchdienst, seine UDI-Anmeldung mit Pilotkonto und ein zugelassener Suchadapter für die freie Anfrage. Die ausgelieferte Test-APK verwendet den lokalen USB-Katalogdienst. |

## Lokaler Angebotsablauf

Der gehostete Android-Testdienst auf `80e6722` belegt die isolierte Anmeldung und Suche mit Testdaten. Die Freitext-, Quellen- und Preisprüfung unter echten Bedingungen fand separat auf der lokal gestarteten Android-App statt. Die App verwendete eine virtuelle Emulator-Weiterleitung auf den lokalen Dienst. [Android-Testdienst in GitHub Actions](https://github.com/essenmitpassion-sudo/Catworld/actions/runs/47051767520/job/144065209889).

Der alte Prozess auf Port 4188 wies die Schreibweise «Kuehlkoerper» mit HTTP 422 ab. Eine getrennte aktuelle Instanz bestätigte dieselbe Anfrage mit beiden Händlerantworten. Der alte Prozess wurde anhand der lokalen Portbelegung und seiner UDI-Programmdatei identifiziert und durch den aktuellen Dienst auf Port 4188 ersetzt. Nach erneuter Zuordnung der virtuellen Weiterleitung zeigte die installierte App erst auf 1.0 und dann auf 1.1 die echte Variante MZ-V9P2T0BW mit den beiden verfügbaren Angeboten. Die freie Intenso-Anfrage führte auf 1.0 und auf 1.1 zum Kataloghinweis. Der Suchentwurf blieb beim Rückweg auf 1.0 erhalten. Ohne die virtuelle lokale Weiterleitung zeigte 1.1 bei einer neuen Suche «The local offer service is unreachable». Die Weiterleitung wurde danach wiederhergestellt. Dieser Negativtest lief bei eingeschaltetem PC.

| Live-Beobachtung | Händlerpreis | Stand der Lieferung für PLZ 3000 |
|---|---:|---|
| [DQ Solutions · Samsung 990 PRO 2 TB](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-pro-nvme-m-2-ssd-m-2-hs2011) | CHF 439.00 | Pflichtkosten und Gesamtpreis offen |
| [MIXEL · Samsung 990 PRO 2 TB](https://shop.mixel.ch/product/samsung-ssd-990-pro-m-2-2280-nvme-2000-gb-1425209) | CHF 450.90 | Händlerseite zeigt Gratisversand zum Artikel. Gesamtbeleg für die PLZ fehlt |
| [DQ Solutions · Samsung 990 EVO Plus 2 TB](https://www.dq-solutions.ch/de/samsung-2-tb-ssd-990-evo-plus-nvme-m-2-ssd-m-2-hs2010) | CHF 399.00 | Andere Variante, Kosten und Endpreis offen |

Die Alternative wurde beim lokalen Dienst für PLZ 3000 abgefragt. Die beiden 990-PRO-Angebote waren auf 1.1 um 07:55 Uhr Schweizer Zeit sichtbar. Der aktivierte Endpreisfilter auf 1.1 zeigte für PLZ 3000 keine belegten Gesamtpreise und keinen Angebotslink. [Bisheriger Händler- und Versandnachweis](2026-12-03-udi-09-multi-merchant.md).

## Exakte Paketidentität und Update

| Merkmal | Basis N aus der Handy-Abnahme | APK N+1 |
|---|---|---|
| Quellstand | `c7b5791` | `9f12660` |
| Paketkennung | `stream.soundweave.udi` | `stream.soundweave.udi` |
| Version und Versionscode | 1.0 / 1 | 1.1 / 2 |
| SHA-256 des Pakets | `27013172D7F783CA744D0FF53706BE66F849D4042CB13701B5D99CE63C71C7C9` | `FA6C4137FD68F9B5B12EC2074E3AA4BE289B5861E1EF414EA1CD79518EF39CCC` |
| Signatur | Gemeinsames Zertifikat `85fbadf4d12878099728da6914241977259a8c07f4c0416bf16a09d22d55e256` | Gleiches Zertifikat, APK-V2 verifiziert |

Die Basis ist bytegleich mit der zuletzt belegten Installation auf dem physischen Handy. APK 1.1 wurde offline mit JDK 21 und SDK 36 gebaut und mit 38 UI-Dateien abgeglichen. Dateiname `UDI Android 1.1 - USB-Test.apk`, Grösse 4’197’986 Bytes. Typprüfung und 218 automatisierte Tests bestanden. Seit der Handy-Basis berücksichtigt UDI unter anderem mehrere einfache RAM-Modul-Ausschlüsse und die zusätzliche Schreibweise «Kuehlkoerper» für die Samsung-Variante. [Frühere Handy-Abnahme](2026-12-03-udi-09-multi-merchant.md#reale-suche-am-android-handy) · [Android-Regeln für Paketupdates](https://developer.android.com/google/play/app-updates).

Um 07:51 Uhr Schweizer Zeit wurde die Basis auf dem separaten Emulator installiert. Dort wurden Englisch gewählt, die echte SSD-Suche gespeichert und ein eigener Intenso-Entwurf stehen gelassen. Die signierte 1.1-APK wurde über die virtuelle Emulatorverbindung in «Downloads» kopiert und ihre Prüfsumme dort verglichen. Android zeigte die einmalige Quellenfreigabe für Download Manager. Nach der Freigabe fragte der Paketinstaller ausdrücklich nach einem Update. Mit «Update» und «Open» startete 1.1 ohne Deinstallation. Die interne Android-App-ID blieb `10216`, die Erstinstallation blieb 07:51:33 und das Update stand auf 07:55:26. Der Installer war `com.google.android.packageinstaller`.

Nach dem Update blieben Englisch, die gespeicherte Suche und der genaue Freitextentwurf verfügbar. Die USB-Testversion hat keine Pilotanmeldung. Eine geschützte Sitzung wurde über diese APK folglich nicht migriert. Anmeldung und Sitzungsneustart sind im getrennten Simulatorprofil mit Testdaten belegt.

## Wiederholung und Auslieferung

1. Für Windows JDK 21 und Android SDK 36 verwenden. Im SDK das offizielle Emulatorpaket und `system-images;android-36;google_apis;x86_64` einrichten. `emulator -accel-check` prüft WHPX. `ANDROID_AVD_HOME` und `ANDROID_EMULATOR_HOME` auf separate UDI-Arbeitsordner setzen. Das hier verwendete Profil wurde mit `avdmanager create avd --name udi-private-update --package "system-images;android-36;google_apis;x86_64"` angelegt. `emulator -avd udi-private-update -port 5582 -no-window -no-audio -no-snapshot -gpu swiftshader_indirect` startet es auf dem beim Test verwendeten virtuellen Transport. Bei einer eingeschränkten Shell den isolierten Emulator über die dafür geprüfte lokale Ausführung starten.
2. Den vorhandenen Versionscode und die Signatur der Basis mit `aapt dump badging` und `apksigner verify --print-certs` abgleichen. Die neue APK nach dem USB-Rezept in [UDI-TESTEN](../UDI-TESTEN.md) mit höherem Versionscode bauen. Paket-ID, Zertifikat und SHA-256 prüfen. Die bisherigen APK-Dateien behalten.
3. Ein frisches Android-36-Testgerät starten und die letzte belegte Handy-APK installieren. Nur dieses Emulatorgerät adressieren. `node scripts/native-usb-catalog-service.mjs` aus dem aktuellen Checkout starten und am Emulator `adb -s <Emulator-ID> reverse --no-rebind tcp:4188 tcp:4188` einrichten. Bekannte Variante und freien Wunsch über die normale App-Oberfläche prüfen. Sprache, gespeicherte Suche und Entwurf vor dem Update festhalten.
4. Die neue APK in die Downloads des Emulators legen (virtueller Transfer mit `adb -s <Emulator-ID> push <APK> /sdcard/Download/`). Prüfsumme im Emulator abgleichen. Downloads öffnen (`adb -s <Emulator-ID> shell am start -a android.intent.action.VIEW_DOWNLOADS`), die APK öffnen, bei Bedarf die Quellenfreigabe anschalten und «Update» wählen. Nach «Open» Version, Erstinstallationszeit, Sprache, gespeicherte Suche und Entwurf vergleichen.
5. Die APK über den bewilligten privaten Zielordner bereitstellen. Zugriffsschutz, Dateiidentität und Version am Ziel zurücklesen. Die nächste Version muss dieselbe Paketkennung und Signatur sowie einen höheren Versionscode haben. Ein privater Dateiordner liefert die APK zur manuellen Installation. Android meldet das Update beim Öffnen der APK. Der private Download auf dem Handy, das erneute Öffnen und die installierte Versionsnummer sind separat abzunehmen.

Ein Upload in Google Drive wurde von der automatischen Freigabeprüfung abgelehnt. Eigentümer, Zugriffsschutz und Zielordner waren nicht nachgewiesen. Es wurde keine Freigabe geändert. Ein freigegebener eingeschränkter Ordner oder ein anderer konkreter autorisierter Privatkanal ist die fehlende Voraussetzung. Der lokale Android-Installationsnachweis ist davon unabhängig.

## Update auf dem physischen Android-Handy per USB · 03.12.2026

Auf dem einzelnen per USB freigegebenen Android-Handy wurde die vorhandene signierte Entwicklungs-APK `UDI Android 1.2 - Entwicklungsbuild 7f961e7.apk` mit `adb install -r` installiert. Die SHA-256 der Quelldatei war `50EE870F05C03856AEFC637B2B4DC4E566B884D7FD21421320B18F3CDD49BF6D`. Android meldete «Success». Anschliessend meldete die Paketverwaltung Version 1.2 und Versionscode 3 für `stream.soundweave.udi`. Die USB-Rückleitung für Port 4188 wurde eingerichtet. Android bestätigte den Start mit «Status: ok».

Der lokale Dienst war im Katalogmodus über HTTP erreichbar. Persönliche Suchentwürfe, Anmeldung, ein neuer Händlerabruf am Handy und das Update ohne USB wurden in diesem kurzen Gerätefenster nicht abgenommen. Das Handy war danach für einen weitergehenden Geräteabgleich nicht mehr eindeutig erreichbar. Der Build und die private Übergabe ohne USB bleiben separate Nachweise.
