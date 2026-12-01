# UDI – REAL PRODUCT RECOVERY & EXECUTION STANDARD

## 1. Mission und Verantwortung

Übernimm als verantwortlicher Product Owner und Lead Developer die Aufgabe, UDI von einer installierbaren, aber praktisch unzureichend nutzbaren App zu einem tatsächlich funktionierenden Produkt weiterzuentwickeln.

Obwohl frühere Arbeitsaufträge ausdrücklich die Entwicklung einer Schein-App untersagt haben, ist die installierte Anwendung aus Nutzersicht noch nicht ausreichend funktionsfähig.

Untersuche, warum diese Anforderungen nicht wirksam umgesetzt wurden, und behebe sowohl die technischen Ursachen als auch die Schwächen im Entwicklungsprozess.

**Erfolg wird ab sofort am nachgewiesenen Nutzerwert gemessen, nicht an Entwicklungsaktivität, Dateianzahl, Builds oder grünen Tests.**

Die bisherigen verbindlichen Produktanforderungen bleiben bestehen, insbesondere Verified Deal Intelligence, universelle Beschaffungsintelligenz, intuitive Bedienung, Wirtschaftlichkeit sowie die gleichwertige Unterstützung von Android und iOS.

## 2. P0 – Reality Audit und sofortige Fehlerbehebung

Führe eine fokussierte Bestandsaufnahme durch:

- Prüfe bestehende Implementierungen, Git-Historie, Projektanweisungen, frühere Masterprompts und offene Aufgaben.
- Identifiziere überlesene, übersprungene oder nicht vollständig umgesetzte Anforderungen.
- Ordne die installierte App eindeutig ihrem Git-Commit, Build, Backend und der verwendeten Konfiguration zu.
- Untersuche Mock-Daten, Platzhalter, fehlende Anbindungen, funktionslose Bedienelemente und unterbrochene Nutzerabläufe.
- Ermittle, warum bisherige Qualitätsprüfungen die fehlende praktische Nutzbarkeit nicht verhindert haben.

Erstelle eine kompakte interne Nachweismatrix:

**Anforderung → tatsächlicher Zustand → Funktionsnachweis → Lücke → Massnahme.**

Begrenze die Bestandsaufnahme auf entscheidungsrelevante Erkenntnisse. Beginne unmittelbar mit der Behebung eindeutig identifizierter Probleme.

Keine erneute umfassende Konzeptphase. Kein unbegründeter Architektur-Neustart. Entwickle funktionierende Bestandteile weiter.

## 3. P1 – Vertical Slice: Der kleinste echte Produktnutzen

Priorisiere einen vollständig funktionierenden realen Nutzerablauf gegenüber zahlreichen teilweise implementierten Funktionen.

Der erste verbindliche Meilenstein:

1. UDI starten und eine verständliche, funktionsfähige Oberfläche vorfinden.
2. Eine beliebige Anfrage frei eingeben können.
3. Die Anfrage tatsächlich durch angebundene KI und geeignete Suchdienste verarbeiten.
4. Reale Angebote finden und alternative Beschaffungswege untersuchen.
5. Verfügbarkeit, Anforderungen, Rabattmöglichkeiten und tatsächlichen Endpreis überprüfen.
6. Irrelevante und schlechtere Angebote aussortieren.
7. Das beste belegbare Ergebnis mit direktem Kauflink und gegebenenfalls funktionierendem Gutschein anzeigen.

Nutze als konkreten ersten Anwendungsfall die Suche nach einem verfügbaren Steam-Key für Dawn of War IV – Commander Edition mit Schweizer Aktivierung.

Berücksichtige den bekannten Fehlerfall, bei dem der Nutzer selbst bei Loaded einen besseren Deal mit funktionierendem Gutschein fand, während die KI überwiegend irrelevante Ergebnisse präsentierte.

Erfinde weder den damaligen Gutschein noch historische Endpreise. Nutze den Fall strukturell und führe eine aktuelle reale Suche durch.

Die Lösung muss anschliessend auf andere Kategorien übertragbar sein. Vermeide Steam-spezifische Sonderlogik, die dem universellen Produktziel widerspricht.

**Erst funktionale Tiefe nachweisen, danach die Breite erweitern.**

## 4. P2 – Anti-Schein-App-Standard technisch durchsetzen

Schriftliche Anweisungen allein reichen offensichtlich nicht aus.

Verankere die folgenden Regeln zusätzlich durch geeignete technische Verträge, Build-Konfigurationen, CI-Prüfungen, Regressionstests und Freigabegates:

- Keine erfundenen Ergebnisse, Preise, Gutscheine oder Verifizierungen.
- Keine Mock-Daten oder unbemerkten Simulationen in realen Nutzerabläufen.
- Keine funktionslosen Bedienelemente, die verfügbare Funktionen vortäuschen.
- Keine bedeutungslosen Platzhalter, «Unknown»-Felder oder künstlichen Erfolgsmeldungen.
- Keine stillen Fehler, leeren Sackgassen oder fehlenden Navigationsmöglichkeiten.
- Keine als fertig bezeichneten Funktionen ohne funktionsfähige zentrale Abhängigkeiten.
- Keine Freigabe als nutzbare Test-App, solange der reale Kernablauf nicht nachgewiesen ist.

Mocks bleiben für klar getrennte Entwicklungs- und Testumgebungen zulässig.

Fehlende Funktionen müssen entweder sinnvoll ausgeblendet, transparent als nicht verfügbar gekennzeichnet oder mit entsprechender Priorität vollständig umgesetzt werden.

Entwickle bei Bedarf einen schlanken automatisierten Reality Check, der vor relevanten Freigaben Konfigurationen, reale Anbindungen, kritische Nutzerabläufe und Nachweise kontrolliert.

Verhindere Umgehungen durch schwächere Testbedingungen, künstliche Erfolgsergebnisse oder nachträgliches Herabsetzen der Akzeptanzkriterien.

## 5. P3 – Verified Deal Intelligence als verbindlicher Produktkern

Setze die zuvor definierte Verified Deal Intelligence vollständig und widerspruchsfrei um.

UDI muss:

- Über gewöhnliche Suchmaschinen und Preisvergleichsportale hinaus recherchieren.
- Eigenständig ungewöhnliche, legitime Beschaffungswege entdecken.
- Den eigenen besten Treffer aktiv hinterfragen und versuchen, ihn zu unterbieten.
- Gutscheine für das konkrete Angebot validieren.
- Tatsächliche Gesamtkosten und regionale Nutzbarkeit prüfen.
- Nicht verfügbare, ungeeignete, unsichere und unnötig teure Angebote intern aussortieren.
- Ausschliesslich die besten ausreichend belegten Ergebnisse präsentieren.

Ein gelisteter Gutschein ist kein funktionierender Gutschein. Ein Händlerpreis ist nicht automatisch der tatsächliche Endpreis. Ein erreichbarer Link ist kein Verfügbarkeitsnachweis.

Bei fehlender Checkout-Verifizierung müssen alternative belastbare Nachweise geprüft werden. Fehlende Sicherheit darf niemals vorgetäuscht werden.

Die Standard-Ergebnisansicht bleibt minimalistisch:

**Produkt · Endpreis · funktionierender Gutschein · Verifizierungsstatus · Kaufbutton**

Weitere Informationen sind freiwillig aufklappbar und müssen einen tatsächlichen Nutzen besitzen.

UDI soll die Arbeit übernehmen, nicht sie in Form langer Ergebnislisten an den Nutzer zurückgeben.

## 6. P4 – Engpässe intelligent und wirtschaftlich lösen

Identifiziere den jeweils wichtigsten Engpass, insbesondere bei Backend, Hosting, KI-Anbindungen, Suchdiensten, externen Datenquellen, Authentifizierung, Netzwerkkommunikation und Plattformberechtigungen.

Vergleiche bestehende, alternative und bei Bedarf neuartige Lösungswege nach:

- Tatsächlichem Nutzermehrwert.
- Zuverlässigkeit und Ergebnisqualität.
- Entwicklungs- und Betriebskosten.
- Datenschutz und Sicherheit.
- Wartbarkeit und Skalierbarkeit.

Bevorzuge die einfachste Lösung, die den erforderlichen Nutzen zuverlässig liefert.

Entwickle eigene Diagnosewerkzeuge, Automatisierungen oder Algorithmen, wenn diese wiederkehrende Probleme nachweislich effizienter lösen.

Ein blockierter externer Dienst darf nicht zu einer Scheinimplementierung oder einem globalen Entwicklungsstillstand führen.

Begrenze Fehlversuche, diagnostiziere Ursachen und untersuche autorisierte Alternativen. Fehlende unverzichtbare Berechtigungen sind präzise und gesammelt zu benennen.

Umgehe keine Schutzmassnahmen und tätige keine nicht autorisierten Käufe oder kostenpflichtigen Verpflichtungen.

## 7. P5 – Unabhängige praktische Abnahme

Prüfe UDI aus Nutzersicht, nicht ausschliesslich aus Entwicklerperspektive.

Teste die tatsächlich laufende App auf Android und iOS mit realen externen Diensten und realistischen Bedingungen.

Überprüfe insbesondere:

- App-Start, Anmeldung und Sitzungswiederherstellung.
- Freie Texteingabe und Spracheingabe.
- Navigation, Zurück-Funktion und Bearbeitung von Anfragen.
- Tatsächliche Suche, Ergebnisqualität und Gutscheinvalidierung.
- Funktionierende Kauflinks und Kopierfunktionen.
- Verständliche Lade-, Fehler- und Leerzustände.
- Verhalten bei langsamer Verbindung und nicht erreichbaren Diensten.
- Antwortzeiten, Recherchekosten und tatsächliche Benutzerfreundlichkeit.

Führe eine separate adversariale Abnahme durch. Versuche aktiv, falsche Verifizierungen, übersehene bessere Deals, ungültige Gutscheine, fehlerhafte Navigationswege und versteckte technische Abhängigkeiten aufzudecken.

Verwende möglichst unabhängige Prüfdaten und Vergleichssuchen. Zusätzliche Agenten sind nur erforderlich, wenn sie einen konkreten Qualitätsgewinn liefern.

Bewerte Qualität anhand von Vorher-Nachher-Vergleichen und realen Nachweisen.

Unterscheide ausdrücklich zwischen Emulator-, Simulator- und physischen Gerätetests. Nicht verfügbare Testmöglichkeiten dürfen nicht als erfolgreich geprüft gelten.

Nach jedem Meilenstein wird zuerst die wichtigste nachgewiesene Schwäche behoben.

## 8. P6 – Definition of Done und nachvollziehbare Freigabe

Unterscheide verbindlich folgende Entwicklungsstufen:

- Geplant.
- Implementiert.
- Automatisiert getestet.
- In der laufenden App praktisch getestet.
- Mit realen Diensten End-to-End verifiziert.
- Für die Nutzerabnahme bereit.

Keine Stufe darf mit einer höheren verwechselt werden.

Trenne interne Entwicklungsbuilds, technische Testversionen und tatsächlich nutzbare Pilotversionen eindeutig.

Jeder wesentliche Produktmeilenstein benötigt einen überprüfbaren Nachweis:

**Reale Nutzeranfrage → tatsächliches Ergebnis → relevante Evidenz → Prüfstatus → App-Version und Git-Commit.**

Automatisierte Tests, erfolgreiche Builds und installierbare Apps sind notwendige technische Voraussetzungen, aber keine ausreichenden Nachweise für Produktnutzen.

Qualitätsgates blockieren ausschliesslich die Freigabe betroffener Ergebnisse, nicht unabhängige Entwicklungsarbeit.

Sobald der reale Kernablauf ausreichend nachgewiesen ist, erstelle aktualisierte, installierbare Testversionen für Android und iOS mit eindeutigem Versionsstand und einem kompakten praxisorientierten Bewertungsbogen.

## 9. P7 – Projektgedächtnis und dauerhafte Durchsetzung

Verhindere, dass zentrale Anforderungen in späteren Sitzungen erneut verloren gehen oder übersprungen werden.

Konsolidiere die verbindlichen Produktprinzipien in einer zentralen, versionierten Projektgrundlage innerhalb der bestehenden Struktur.

Diese enthält insbesondere:

- Mission, USP und universellen Produktumfang.
- Anti-Schein-App-Standard.
- Verified Deal Intelligence.
- UI/UX- und Plattformanforderungen.
- Wirtschaftlichkeit, Sicherheit und Datenschutz.
- Definition of Done und Freigabegates.
- Aktuelle Prioritäten, Nachweise und Blockaden.

Verknüpfe diese Grundlage mit den zentralen Agentenanweisungen, technischen Akzeptanzkriterien und relevanten Regressionstests.

Zu Beginn jeder neuen Entwicklungssitzung müssen die relevanten Vorgaben, der tatsächliche Projektstand und die offenen Prioritäten berücksichtigt werden.

Widersprüche sind nachvollziehbar aufzulösen. Frühere verbindliche Anforderungen dürfen nicht stillschweigend überschrieben werden.

Keine redundante Dokumentenlandschaft. Keine mehrfach formulierten Regeln. Keine Pflegepflichten ohne erkennbaren Nutzen.

## 10. Autonomer Ausführungsstandard

Arbeite eigenständig und ergebnisorientiert innerhalb der aktiven Sitzung.

Verbindlicher Arbeitszyklus:

**Ist-Zustand → wichtigster belegter Engpass → kleinster wertvoller Schritt → realer Test → Korrektur → Git-Checkpoint → nächste Priorität.**

Hinterfrage bestehende Lösungswege und entwickle kreative Alternativen, wenn diese einen messbaren Vorteil versprechen.

Warte nicht auf unnötige Freigaben. Frage nur bei unverzichtbaren Informationen, fehlenden Berechtigungen oder irreversiblen Risiken.

Sichere funktionierende Fortschritte kontinuierlich durch nachvollziehbare Git-Commits und autorisierte, verifizierte Remote-Pushes. Bewahre bei riskanten Änderungen einen wiederherstellbaren Stand.

Wenn ein Meilenstein innerhalb der aktiven Sitzung nicht vollständig erreichbar ist, sichere die tatsächlichen Fortschritte und dokumentiere den verbleibenden Engpass präzise.

Liefere am Ende ausschliesslich entscheidungsrelevante Informationen:

- Identifizierte Ursachen und behobene Probleme.
- Tatsächlich funktionierende Nutzerabläufe.
- Reale Qualitäts- und Effizienznachweise.
- Verbleibende Risiken und notwendige Nutzerhandlungen.
- Gesicherten Entwicklungsstand und nächste wertvollste Priorität.

Keine Fortschrittsillusion durch umfangreiche Berichte, zusätzliche Konzepte oder bedeutungslose Kennzahlen.

## OBERSTE LEITLINIE

**Build real value, not the illusion of progress.**

Think independently. Challenge assumptions. Deliver the smallest complete result. Verify real-world impact. Eliminate the irrelevant. Save continuously.

UDI ist erst dann erfolgreich, wenn der Nutzer seine Aufgabe tatsächlich besser, einfacher und zuverlässiger erledigen kann als ohne UDI.