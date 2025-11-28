# Anwendungsfälle für Swiss QR-Bill Node

> Konkrete Probleme und Lösungen für die automatisierte QR-Rechnungserstellung in n8n

---

## Übersicht

Die Swiss QR-Bill Node löst das Problem der **manuellen Rechnungserstellung** in der Schweiz. Seit 2022 sind QR-Rechnungen der Standard für Zahlungen - diese Node automatisiert deren Erstellung vollständig.

```
┌─────────────────────────────────────────────────────────────────┐
│                    VORHER (Manuell)                             │
├─────────────────────────────────────────────────────────────────┤
│  Excel/Word → PDF erstellen → QR-Code generieren → Zusammen-   │
│  fügen → Per E-Mail senden → Zahlung überwachen → Mahnung      │
│                                                                 │
│  ⏱️ ~15-30 Minuten pro Rechnung                                │
└─────────────────────────────────────────────────────────────────┘

                              ⬇️

┌─────────────────────────────────────────────────────────────────┐
│                    NACHHER (n8n + Swiss QR-Bill)                │
├─────────────────────────────────────────────────────────────────┤
│  Trigger → Daten sammeln → QR-Bill generieren → Versenden      │
│                                                                 │
│  ⏱️ ~2 Sekunden pro Rechnung (automatisch)                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## Input / Output der Node

### Was geht REIN (Input)

Die Node benötigt strukturierte Zahlungsdaten:

```json
{
  // Zahlungsempfänger (Kreditor)
  "creditor": {
    "iban": "CH93 0076 2011 6238 5295 7",
    "name": "Muster AG",
    "street": "Musterstrasse",
    "houseNumber": "1",
    "postalCode": "8000",
    "city": "Zürich",
    "country": "CH"
  },

  // Zahlungspflichtiger (Debitor) - optional
  "debtor": {
    "name": "Max Kunde",
    "street": "Kundenweg",
    "houseNumber": "42",
    "postalCode": "3000",
    "city": "Bern",
    "country": "CH"
  },

  // Zahlungsdetails
  "amount": 1500.50,
  "currency": "CHF",              // CHF oder EUR
  "reference": "RF18539007547034", // QR-Referenz oder Creditor Reference
  "message": "Rechnung Nr. 2025-001"
}
```

### Was kommt RAUS (Output)

Die Node generiert:

```
┌─────────────────────────────────────────────────────────────────┐
│  OUTPUT-FORMATE                                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. QR-Code als Bild (PNG/SVG)                                 │
│     → Für eigene Rechnungslayouts                              │
│     → Zum Einbetten in bestehende PDFs                         │
│                                                                 │
│  2. Kompletter Einzahlungsschein (PDF)                         │
│     → A6 Format (Zahlteil + Empfangsschein)                    │
│     → Direkt druckbar / versendbar                             │
│                                                                 │
│  3. A4-Rechnung mit integriertem QR-Teil (PDF)                 │
│     → Komplette Rechnung ready-to-send                         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Typischer Workflow

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   TRIGGER    │───▶│  DATEN       │───▶│  SWISS QR    │───▶│   AKTION     │
│              │    │  SAMMELN     │    │  BILL NODE   │    │              │
└──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
                           │                   │                    │
                           ▼                   ▼                    ▼
                    - CRM/ERP Daten      - QR-Code PNG        - E-Mail senden
                    - Google Sheets      - PDF Zahlteil       - In Drive speichern
                    - Webhook Daten      - A4 Rechnung        - Drucker
                    - Formular Input                          - Buchhaltung
```

---

## Konkrete Workflow-Beispiele

### Beispiel 1: WooCommerce Bestellung → QR-Rechnung → E-Mail

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│ WooCommerce │───▶│ Set Node    │───▶│ Swiss QR    │───▶│ Send Email  │
│ Trigger     │    │ (Mapping)   │    │ Bill Node   │    │ (Gmail)     │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

**WooCommerce liefert:**
```json
{
  "billing": {
    "first_name": "Max",
    "last_name": "Muster",
    "address_1": "Kundenweg 42",
    "postcode": "3000",
    "city": "Bern",
    "email": "max@example.com"
  },
  "total": "250.00",
  "order_key": "wc_order_abc123"
}
```

**Set Node mappt auf Swiss QR-Bill Input:**
```json
{
  "creditor": {
    "iban": "CH93 0076 2011 6238 5295 7",
    "name": "Mein Shop GmbH",
    "street": "Shopstrasse",
    "houseNumber": "10",
    "postalCode": "8000",
    "city": "Zürich",
    "country": "CH"
  },
  "debtor": {
    "name": "{{ $json.billing.first_name }} {{ $json.billing.last_name }}",
    "street": "{{ $json.billing.address_1 }}",
    "postalCode": "{{ $json.billing.postcode }}",
    "city": "{{ $json.billing.city }}",
    "country": "CH"
  },
  "amount": "{{ $json.total }}",
  "currency": "CHF",
  "reference": "{{ $json.order_key }}",
  "message": "Bestellung {{ $json.order_key }}"
}
```

**Swiss QR-Bill Node Output:**
```json
{
  "qrCode": "<base64 PNG>",
  "pdf": "<base64 PDF>",
  "reference": "RF18539007547034"
}
```

**Gmail Node sendet PDF als Anhang an Kunde.**

---

### Beispiel 2: Google Sheets → Massenrechnungen

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│ Google      │───▶│ Loop Over   │───▶│ Swiss QR    │───▶│ Gmail       │
│ Sheets      │    │ Items       │    │ Bill Node   │    │ Send        │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

**Google Sheets Struktur:**
| Name | Strasse | PLZ | Ort | Betrag | Email |
|------|---------|-----|-----|--------|-------|
| Hans Meier | Bergweg 5 | 6000 | Luzern | 150.00 | hans@mail.ch |
| Anna Keller | Seestr. 12 | 4000 | Basel | 200.00 | anna@mail.ch |

**Für jeden Eintrag wird eine QR-Rechnung erstellt und versendet.**

---

### Beispiel 3: Webhook (API-Aufruf) → QR-Code zurückgeben

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│ Webhook     │───▶│ Swiss QR    │───▶│ Respond to  │
│ Trigger     │    │ Bill Node   │    │ Webhook     │
└─────────────┘    └─────────────┘    └─────────────┘
```

**Externer API-Call:**
```bash
curl -X POST https://n8n.example.com/webhook/qr-bill \
  -H "Content-Type: application/json" \
  -d '{
    "iban": "CH93 0076 2011 6238 5295 7",
    "creditorName": "Firma AG",
    "amount": 500,
    "debitorName": "Kunde XY"
  }'
```

**Response: QR-Code als Base64 oder direkt als Bild.**

---

## 1. E-Commerce & Online-Shops

### Problem
Online-Shops müssen für Schweizer Kunden QR-Rechnungen erstellen, wenn diese "Rechnung" als Zahlungsmethode wählen.

### Lösung mit n8n
```
WooCommerce/Shopify Webhook → Swiss QR-Bill Node → E-Mail an Kunde
```

### Workflow-Beispiel
```
1. Trigger: Neue Bestellung mit Zahlungsart "Rechnung"
2. Kundendaten aus Shop abrufen
3. Swiss QR-Bill Node: QR-Rechnung als PDF generieren
4. E-Mail mit PDF-Anhang an Kunde senden
5. Rechnung in Buchhaltung (z.B. Bexio) erfassen
```

### Vorteile
- Sofortiger Rechnungsversand nach Bestellung
- Keine manuelle Arbeit
- Professionelles Erscheinungsbild
- Weniger Zahlungsfehler durch QR-Code

---

## 2. Dienstleistungsunternehmen

### Problem
Handwerker, Berater, Agenturen müssen nach Projektabschluss Rechnungen erstellen - oft zeitaufwändig und fehleranfällig.

### Lösung mit n8n
```
Projekt abgeschlossen (CRM) → Leistungen berechnen → QR-Bill → Versand
```

### Workflow-Beispiel
```
1. Trigger: Projekt-Status in CRM auf "Abgeschlossen"
2. Arbeitszeit/Leistungen aus Zeiterfassung abrufen
3. Betrag berechnen (Stunden × Stundensatz)
4. Swiss QR-Bill Node: Rechnung generieren
5. Per E-Mail versenden + in Google Drive archivieren
```

### Branchen
- IT-Dienstleister
- Handwerksbetriebe
- Beratungsfirmen
- Freelancer
- Agenturen

---

## 3. Vereine & Mitgliedschaften

### Problem
Vereine müssen jährlich Mitgliederbeiträge einfordern - oft Hunderte von Rechnungen gleichzeitig.

### Lösung mit n8n
```
Mitgliederliste → Loop → QR-Bill pro Mitglied → Massenversand
```

### Workflow-Beispiel
```
1. Trigger: Jährlich am 1. Januar (Cron)
2. Mitgliederliste aus Google Sheets/Airtable laden
3. Loop über alle Mitglieder:
   - Swiss QR-Bill Node: Individuelle Rechnung
   - Referenznummer für Zuordnung
4. Alle E-Mails versenden
5. Offene Posten-Liste erstellen
```

### Anwendungen
- Sportvereine
- Kulturvereine
- Berufsverbände
- Alumni-Vereinigungen
- Genossenschaften

---

## 4. Vermietung & Immobilien

### Problem
Vermieter müssen monatlich Mietzinsrechnungen erstellen - repetitiv und zeitintensiv.

### Lösung mit n8n
```
Monatlicher Trigger → Mieterliste → QR-Bills → Versand
```

### Workflow-Beispiel
```
1. Trigger: Jeden 25. des Monats
2. Mieterdaten aus Verwaltungssoftware/Sheet
3. Pro Mieter:
   - Mietzins + Nebenkosten berechnen
   - Swiss QR-Bill Node: Rechnung generieren
   - E-Mail versenden
4. Übersicht an Verwalter senden
```

### Zusatzfunktionen
- Automatische Mahnungen bei Zahlungsverzug
- Nebenkostenabrechnungen
- Kautionsrückzahlungen

---

## 5. Abonnements & Wiederkehrende Zahlungen

### Problem
Unternehmen mit Abo-Modellen (Software, Magazine, Services) müssen regelmässig Rechnungen stellen.

### Lösung mit n8n
```
Abo-Verlängerung → QR-Bill → Versand → Zahlungsüberwachung
```

### Workflow-Beispiel
```
1. Trigger: Abo läuft in 14 Tagen ab
2. Kundendaten + Abo-Details abrufen
3. Swiss QR-Bill Node: Verlängerungsrechnung
4. E-Mail mit Rechnung senden
5. Bei Zahlung: Abo automatisch verlängern
6. Bei Nicht-Zahlung: Erinnerung → Mahnung → Sperrung
```

### Anwendungen
- SaaS-Unternehmen
- Zeitschriften/Magazine
- Fitnessstudios
- Streaming-Dienste
- Wartungsverträge

---

## 6. Veranstaltungen & Ticketing

### Problem
Events, Kurse, Workshops erfordern Rechnungen für Anmeldungen.

### Lösung mit n8n
```
Eventbrite/Typeform Anmeldung → QR-Bill → Bestätigung
```

### Workflow-Beispiel
```
1. Trigger: Neue Anmeldung via Formular
2. Teilnehmerdaten extrahieren
3. Ticketpreis × Anzahl berechnen
4. Swiss QR-Bill Node: Rechnung generieren
5. Bestätigungs-E-Mail mit Rechnung
6. Nach Zahlungseingang: Ticket/Bestätigung senden
```

### Anwendungen
- Konferenzen
- Weiterbildungskurse
- Workshops
- Sportevents
- Kulturveranstaltungen

---

## 7. Mahnwesen & Zahlungserinnerungen

### Problem
Unbezahlte Rechnungen müssen verfolgt und gemahnt werden.

### Lösung mit n8n
```
Zahlungsfrist abgelaufen → Mahnung mit QR-Bill → Eskalation
```

### Workflow-Beispiel
```
1. Trigger: Täglich um 09:00
2. Offene Rechnungen aus Buchhaltung abrufen
3. Filter: Zahlungsfrist überschritten
4. Mahnstufe bestimmen (1., 2., 3. Mahnung)
5. Swiss QR-Bill Node: Mahnung mit Gebühren
6. Versand per E-Mail oder Post (via Pingen.com)
7. Nach 3. Mahnung: Inkasso-Prozess starten
```

### Mahnstufen
| Stufe | Tage überfällig | Aktion |
|-------|-----------------|--------|
| Erinnerung | 7 | Freundliche E-Mail |
| 1. Mahnung | 14 | E-Mail + neue QR-Bill |
| 2. Mahnung | 30 | E-Mail + Mahngebühr |
| 3. Mahnung | 45 | Brief + Inkasso-Drohung |

---

## 8. B2B-Rechnungen

### Problem
Unternehmen müssen Rechnungen an Geschäftskunden stellen, oft mit speziellen Anforderungen (Bestellnummer, Kostenstelle).

### Lösung mit n8n
```
Auftrag abgeschlossen → Kundendaten → QR-Bill mit Referenzen
```

### Workflow-Beispiel
```
1. Trigger: Auftrag in ERP auf "Geliefert"
2. Kundenstammdaten abrufen
3. Bestellnummer, Kostenstelle, Ansprechpartner
4. Swiss QR-Bill Node: Rechnung mit allen Referenzen
5. An Rechnungsadresse senden (oft zentral)
6. In Buchhaltung als "Offen" markieren
```

### Besonderheiten B2B
- Längere Zahlungsfristen (30-60 Tage)
- Referenznummern für Zuordnung
- Skonto-Optionen
- Sammelrechnungen

---

## 9. Integration mit Buchhaltungssoftware

### Problem
QR-Rechnungen müssen in bestehende Buchhaltungssysteme integriert werden.

### Unterstützte Systeme
```
┌─────────────────────────────────────────────────────────────┐
│  Bexio ←→ n8n ←→ Swiss QR-Bill                             │
│  Abacus ←→ n8n ←→ Swiss QR-Bill                            │
│  Run my Accounts ←→ n8n ←→ Swiss QR-Bill                   │
│  Sage ←→ n8n ←→ Swiss QR-Bill                              │
│  Klara ←→ n8n ←→ Swiss QR-Bill                             │
│  Banana ←→ n8n ←→ Swiss QR-Bill                            │
└─────────────────────────────────────────────────────────────┘
```

### Workflow-Beispiel (Bexio)
```
1. Trigger: Neue Rechnung in Bexio erstellt
2. Rechnungsdaten via Bexio API abrufen
3. Swiss QR-Bill Node: PDF mit korrektem Layout
4. PDF zurück zu Bexio hochladen
5. Automatisch an Kunde versenden
```

---

## 10. Spenden & Non-Profit

### Problem
NGOs und Stiftungen müssen Spendenquittungen und Zahlungsaufforderungen versenden.

### Lösung mit n8n
```
Spendenaktion → QR-Bill für Spender → Dankesschreiben nach Eingang
```

### Workflow-Beispiel
```
1. Trigger: Neue Spendenzusage via Website
2. Spenderdaten erfassen
3. Swiss QR-Bill Node: Einzahlungsschein generieren
4. Per E-Mail an Spender senden
5. Nach Zahlungseingang:
   - Dankesschreiben senden
   - Spendenquittung für Steuern generieren
```

### Anwendungen
- Hilfswerke
- Stiftungen
- Kirchen
- Politische Parteien
- Crowdfunding

---

## 11. Automatische Zahlungserkennung

### Problem
Eingehende Zahlungen müssen Rechnungen zugeordnet werden.

### Lösung mit n8n
```
Bank-API → Zahlungseingang → Rechnung abgleichen → Status aktualisieren
```

### Workflow-Beispiel
```
1. Trigger: Neuer Zahlungseingang auf Bankkonto (via API)
2. QR-Referenz aus Zahlung extrahieren
3. Offene Rechnung mit gleicher Referenz suchen
4. Rechnung als "Bezahlt" markieren
5. Kunde benachrichtigen (optional)
6. Bei Teilzahlung: Differenz-QR-Bill erstellen
```

### Bank-Integrationen
- PostFinance Business API
- UBS KeyPort
- Credit Suisse DirectLink
- Raiffeisen API
- ZAK Business

---

## 12. Multi-Währung & International

### Problem
Schweizer Unternehmen stellen Rechnungen in CHF und EUR.

### Lösung mit n8n
```
Kundenland prüfen → Währung bestimmen → QR-Bill in CHF oder EUR
```

### Workflow-Beispiel
```
1. Trigger: Neue Bestellung
2. Kundenadresse prüfen
3. Wenn Schweiz: CHF
   Wenn EU: EUR
4. Swiss QR-Bill Node: Rechnung in korrekter Währung
5. IBAN entsprechend wählen (CHF-Konto oder EUR-Konto)
```

---

## 13. Reporting & Analytics

### Problem
Überblick über Rechnungen, Zahlungen und offene Posten behalten.

### Lösung mit n8n
```
Daten sammeln → Auswerten → Dashboard/Report erstellen
```

### Automatische Reports
```
1. Täglich: Offene Posten-Liste
2. Wöchentlich: Zahlungseingänge der Woche
3. Monatlich: Umsatzübersicht
4. Quartalsweise: Mahnquote, DSO (Days Sales Outstanding)
```

### Metriken
- Anzahl erstellte Rechnungen
- Gesamtvolumen (CHF)
- Durchschnittliche Zahlungsdauer
- Mahnquote
- Erfolgreiche Zahlungen

---

## Zusammenfassung: Gelöste Probleme

| Problem | Lösung mit Swiss QR-Bill Node |
|---------|-------------------------------|
| Manuelle Rechnungserstellung | Vollautomatisch in Sekunden |
| Fehlerhafte QR-Codes | Immer korrekt nach ISO 20022 |
| Zeitaufwand pro Rechnung | Von 15 Min auf 2 Sek |
| Vergessene Rechnungen | Automatische Trigger |
| Unbezahlte Rechnungen | Automatisches Mahnwesen |
| Zuordnung Zahlungen | QR-Referenznummern |
| Skalierung | 1 oder 10'000 Rechnungen gleicher Aufwand |
| Integration Buchhaltung | Nahtlos via n8n |
| Professionelles Layout | Standardisiertes Design |
| Compliance | Schweizer QR-Standard garantiert |

---

## ROI-Berechnung

### Beispiel: 100 Rechnungen pro Monat

**Manuell:**
- 100 × 15 Min = 25 Stunden/Monat
- Bei 50 CHF/Stunde = 1'250 CHF/Monat

**Mit Swiss QR-Bill Node:**
- Setup: 2 Stunden einmalig
- Laufend: ~0 Stunden (vollautomatisch)
- Lizenzkosten: 49 CHF/Monat (Pro Plan)

**Ersparnis:** ~1'200 CHF/Monat = **14'400 CHF/Jahr**

---

## Nächste Schritte

1. **n8n installieren** (Self-hosted oder Cloud)
2. **Swiss QR-Bill Node installieren**
3. **API Key erhalten** auf swissqrbill.ch
4. **Ersten Workflow erstellen** (z.B. manuelle Rechnung)
5. **Automatisierung ausbauen** (Trigger, Integrationen)
