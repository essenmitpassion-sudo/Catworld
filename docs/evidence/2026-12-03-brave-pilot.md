# UDI-01 · Brave-Pilot und Betriebsgrenzen · 03.12.2026

## Konfiguration und lokale Vorprüfung

Ausgangsstand `f056273`, sauberer Branch `development/udi`. In der Umgebung sind kein geeigneter Brave-Schlüssel und kein freigegebener lokaler Schlüsselspeicher vorhanden. Der bislang optionale Anschluss hatte ein veränderbares Monatsbudget. Die Entwicklungsfreigabe verlangt jetzt einen bewusst gestarteten Prepaid-Pilot, einen lokalen Schlüssel und eine dauerhafte Grenze von vier Versuchen insgesamt. Die bestehende Händler- und Gesamtpreisprüfung bleibt gemeinsam.

Brave dokumentiert Kartenprüfung, kostenloses Monatsguthaben, Prepaid-Stopp bei erschöpftem Guthaben, automatische Nachladung als separate Einstellung und planbezogene Usage Limits. Für den UDI-Test gelten Prepaid, bezahlter Guthabenstand USD 0, ausgeschaltetes Auto-Reload und eine möglichst niedrige Zusatzgrenze. Die Einrichtung und Gültigkeit im Konto können vor der Freigabe nicht aus UDI heraus geprüft werden. [Brave-Abrechnung](https://api-dashboard.search.brave.com/documentation/resources/help-feedback) · [Preis](https://brave.com/search/api/).

Der echte lokale Schlüsselspeicher meldete «Brave-Pilot aus». Mit ausschliesslich synthetischem Schlüssel in einer separat angelegten Windows-Prüfumgebung öffnete die Vorprüfung den DPAPI-Speicher und die Budgetdatenbank. Sie meldete «0 / 4 Versuche reserviert. Kein API-Aufruf». Der Wert war nicht in der Ausgabe. Der HTTP-Vertragstest bestätigte Treffer aus Testantworten und HTTP 503 bei einer simulierten Anbieter-Ablehnung. Ein fehlgeschlagener Versuch, Neustart und Monatswechsel setzten den Zähler nicht zurück. Nach vier Versuchen kam der fünfte Auftrag nicht beim Testanbieter an.

Der nächste Live-Nachweis beginnt erst mit einem freigegebenen, hinterlegten Schlüssel. Erstens eine unbekannte Produktanfrage im Emulator, zweitens eine andere Produktart. Je Lauf aggregierte Anbieter-Versuche und den unabhängig beim Händler geprüften Treffer mit Preisstatus erfassen. Die Einrichtungsaktion und die Prüfung stehen im [Diensthandbuch](../SERVICE.md#brave-vorprüfung-für-den-lokalen-android-pilot).

## Android 1.2 · Testantworten im installierten Emulator

Android 36, AVD `udi-private-update`, USB-Entwicklungsprofil, Versionscode 3. Ein befristeter lokaler Testtransport nutzte den gleichen Brave-Adapter und dieselbe dauerhafte Reservierung mit einer eigenen Testdatenbank.

| Gekennzeichnete Quelle der Antwort | Beobachtung im Emulator |
|---|---|
| Leere Brave-Testantwort | Keine Angebotskarte. «No matching current offers found» und «Refine search». |
| Simulierte Brave-Ablehnung HTTP 402 | Keine Angebotskarte. «Not verifiable», «Web search is temporarily unavailable» und «Try again». |
| Brave-Testantwort mit einem DQ-Link, echte Produktseite | Samsung T7 Shield 4 TB, MU-PE4T0S/EU. DQ meldete verfügbar und CHF 699.00 Artikelpreis. Die App zeigte Direktlink und Versandkosten offen. [Geprüfte Händlerseite](https://www.dq-solutions.ch/de/samsung-4-tb-t7-shield-portable-ssd-schwarz-hs4010). |

Die drei Durchläufe behielten den Suchentwurf nach Zurück. Drei von vier Testversuchen wurden im lokalen Testzähler reserviert. Brave erhielt null Anfragen. Der zuerst eingesetzte synthetische Touch traf bei einer Variante die Navigation; die Prüfung der Anbieterzustände lief über die normale Tastatureingabe im Suchfeld. Ein eigener Touch-Gegenlauf bei verschiedenen Tastaturzuständen bleibt sinnvoll. Der temporäre Dienst wurde beendet und der reguläre Katalogmodus wieder gestartet.

227 Tests, Typprüfung, Build und Browserprüfung DE/EN bestanden. Das ist ein Nachweis der Vorbereitung und der echten Detailprüfung. Die automatische Live-Kandidatensuche bleibt mangels freigegebenem Schlüssel offen.
