# UDI-01 · Brave-Pilot und Betriebsgrenzen · 03.12.2026

## Konfiguration und lokale Vorprüfung

Ausgangsstand `f056273`, sauberer Branch `development/udi`. In der Umgebung sind kein geeigneter Brave-Schlüssel und kein freigegebener lokaler Schlüsselspeicher vorhanden. Der bislang optionale Anschluss hatte ein veränderbares Monatsbudget. Die Entwicklungsfreigabe verlangt jetzt einen bewusst gestarteten Prepaid-Pilot, einen lokalen Schlüssel und eine dauerhafte Grenze von vier Versuchen insgesamt. Die bestehende Händler- und Gesamtpreisprüfung bleibt gemeinsam.

Brave dokumentiert Kartenprüfung, kostenloses Monatsguthaben, Prepaid-Stopp bei erschöpftem Guthaben, automatische Nachladung als separate Einstellung und planbezogene Usage Limits. Für den UDI-Test gelten Prepaid, bezahlter Guthabenstand USD 0, ausgeschaltetes Auto-Reload und eine möglichst niedrige Zusatzgrenze. Die Einrichtung und Gültigkeit im Konto können vor der Freigabe nicht aus UDI heraus geprüft werden. [Brave-Abrechnung](https://api-dashboard.search.brave.com/documentation/resources/help-feedback) · [Preis](https://brave.com/search/api/).

Der echte lokale Schlüsselspeicher meldete «Brave-Pilot aus». Mit ausschliesslich synthetischem Schlüssel in einer separat angelegten Windows-Prüfumgebung öffnete die Vorprüfung den DPAPI-Speicher und die Budgetdatenbank. Sie meldete «0 / 4 Versuche reserviert. Kein API-Aufruf». Der Wert war nicht in der Ausgabe. Der HTTP-Vertragstest bestätigte Treffer aus Testantworten und HTTP 503 bei einer simulierten Anbieter-Ablehnung. Ein fehlgeschlagener Versuch, Neustart und Monatswechsel setzten den Zähler nicht zurück. Nach vier Versuchen kam der fünfte Auftrag nicht beim Testanbieter an.

Der nächste Live-Nachweis beginnt erst mit einem freigegebenen, hinterlegten Schlüssel. Erstens eine unbekannte Produktanfrage im Emulator, zweitens eine andere Produktart. Je Lauf aggregierte Anbieter-Versuche und den unabhängig beim Händler geprüften Treffer mit Preisstatus erfassen. Die Einrichtungsaktion und die Prüfung stehen im [Diensthandbuch](../SERVICE.md#brave-vorprüfung-für-den-lokalen-android-pilot).
