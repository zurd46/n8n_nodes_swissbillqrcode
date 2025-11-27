# Swiss QR-Bill Spezifikation & Technische Dokumentation

> Zusammenfassung für die Entwicklung einer n8n Node zur Erstellung von Schweizer QR-Rechnungen

---

## 1. Überblick

Die QR-Rechnung ist seit **30. Juni 2020** in der Schweiz eingeführt und hat seit **1. Oktober 2022** die alten Einzahlungsscheine (ESR) vollständig ersetzt.

### Aktuelle Version
- **IG QR-bill Version 2.3** (gültig seit 22. November 2025)
- Nur noch **strukturierte Adressen** erlaubt
- Erweiterter Zeichensatz gemäß SPS

---

## 2. Struktur der QR-Rechnung

Die QR-Rechnung besteht aus zwei Teilen:

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│                    RECHNUNGSINHALT                          │
│                    (frei gestaltbar)                        │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────────────────────────────┐ │
│  │   EMPFANGS-  │  │         ZAHLTEIL                     │ │
│  │   SCHEIN     │  │                                      │ │
│  │              │  │    ┌─────────┐                       │ │
│  │  (Receipt)   │  │    │ QR-Code │   Zahlungsinformationen│ │
│  │              │  │    │  46mm   │                       │ │
│  │  62mm x 105mm│  │    └─────────┘                       │ │
│  │              │  │                                      │ │
│  │              │  │         148mm x 105mm                │ │
│  └──────────────┘  └──────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. QR-Code Spezifikation

### 3.1 Technische Daten
- **Größe**: 46 x 46 mm (inkl. Schweizer Kreuz in der Mitte)
- **Encoding**: UTF-8
- **Zeilen**: Minimum 31, Maximum 34 Zeilen
- **Trennzeichen**: CR/LF oder LF (letzte Zeile optional)

### 3.2 Datenstruktur (QR-Code Inhalt)

```
SPC                         # Header: Swiss Payments Code
0200                        # Version
1                           # Coding Type (UTF-8)
CH4431999123000889012       # IBAN oder QR-IBAN
S                           # Adresstyp (S=Strukturiert, K=Kombiniert)
Muster AG                   # Name Zahlungsempfänger
Musterstrasse               # Strasse
1                           # Hausnummer
8000                        # PLZ
Zürich                      # Ort
                            # (leer für Land bei CH)
CH                          # Land
1949.75                     # Betrag (optional)
CHF                         # Währung (CHF oder EUR)
S                           # Adresstyp Zahlungspflichtiger
Max Muster                  # Name
Musterweg                   # Strasse
20                          # Hausnummer
3000                        # PLZ
Bern                        # Ort
                            # (leer)
CH                          # Land
QRR                         # Referenztyp (QRR, SCOR, NON)
210000000003139471430009017 # Referenznummer
Rechnung 2024-001           # Zusätzliche Informationen (unstrukturiert)
EPD                         # Trailer: End Payment Data
```

---

## 4. Referenztypen

### 4.1 QRR - QR-Referenz (ehem. ESR-Referenz)
- **Länge**: 27 Stellen (26 Ziffern + 1 Prüfziffer)
- **Verwendung**: Mit QR-IBAN
- **Prüfziffer**: Modulo 10, rekursiv
- **Format**: `XX XXXXX XXXXX XXXXX XXXXX XXXXX X`

```javascript
// Beispiel QR-Referenz
"21 00000 00003 13947 14300 09017"
```

### 4.2 SCOR - Creditor Reference (ISO 11649)
- **Länge**: Max. 25 Zeichen
- **Verwendung**: Mit Standard-IBAN
- **Format**: `RF` + 2 Prüfziffern + max. 21 alphanumerische Zeichen
- **Prüfziffer**: Modulo 97

```javascript
// Beispiel SCOR
"RF18 5390 0754 7034"
```

### 4.3 NON - Ohne Referenz
- **Verwendung**: Mit Standard-IBAN
- Keine Referenznummer erforderlich

---

## 5. IBAN vs QR-IBAN

### 5.1 Standard IBAN
- Format: `CHxx xxxx xxxx xxxx xxxx x`
- 21 Zeichen (CH/LI)
- Verwendung mit: SCOR oder NON

### 5.2 QR-IBAN
- Format: `CHxx 3xxx xxxx xxxx xxxx x`
- **IID (Institution ID)**: 30000-31999 für QR-IID
- Verwendung mit: QRR (zwingend)

```javascript
// Unterscheidung
const isQrIban = (iban) => {
  const iid = parseInt(iban.substring(4, 9));
  return iid >= 30000 && iid <= 31999;
};
```

---

## 6. Adressformate (seit v2.3 nur strukturiert!)

### 6.1 Strukturierte Adresse (Typ "S") - PFLICHT ab 22.11.2025
```javascript
{
  type: "S",                    // Strukturiert
  name: "Muster AG",            // Max. 70 Zeichen
  address: "Musterstrasse",     // Strasse, max. 70 Zeichen
  buildingNumber: "1",          // Hausnummer, max. 16 Zeichen
  zip: "8000",                  // PLZ, max. 16 Zeichen
  city: "Zürich",               // Ort, max. 35 Zeichen
  country: "CH"                 // 2-stelliger Ländercode
}
```

### 6.2 Kombinierte Adresse (Typ "K") - VERALTET
```javascript
// NICHT MEHR VERWENDEN seit 22.11.2025
{
  type: "K",
  name: "Muster AG",
  address: "Musterstrasse 1",   // Strasse + Nr kombiniert
  zip: "8000 Zürich",           // PLZ + Ort kombiniert
  country: "CH"
}
```

---

## 7. Währungen

| Währung | Code | Verwendung |
|---------|------|------------|
| Schweizer Franken | CHF | Schweiz, Liechtenstein |
| Euro | EUR | Grenzüberschreitende Zahlungen |

### Betrag
- Optional (kann leer sein für variable Beträge)
- Format: Max. 12 Stellen inkl. 2 Dezimalstellen
- Dezimaltrennzeichen: Punkt (.)
- Keine Tausender-Trennzeichen

```javascript
// Gültige Beträge
"1949.75"
"0.01"
"999999999.99"
""  // Leerer Betrag erlaubt
```

---

## 8. Zeichensatz (Extended Latin - SPS)

### Erlaubte Zeichen
```
a-z A-Z 0-9
Sonderzeichen: . , : ; ' + - / ( ) ? * [ ] { } \ ` ´ ~
               # & @ _ ^ | § ° ! " % = < > $ £ ¥ € ¢
Umlaute: ä ö ü Ä Ö Ü à á â ã å æ ç è é ê ë ì í î ï
         ð ñ ò ó ô õ ø ù ú û ý þ ÿ ß œ Œ
Leerzeichen und Zeilenumbruch
```

---

## 9. SwissQRBill Library (npm)

### Installation
```bash
npm install swissqrbill
```

### Datenstruktur
```typescript
interface QRBillData {
  currency: "CHF" | "EUR";
  amount?: number;
  reference?: string;
  creditor: {
    account: string;           // IBAN oder QR-IBAN
    name: string;
    address: string;
    buildingNumber?: string;
    zip: string | number;
    city: string;
    country: string;
  };
  debtor?: {
    name: string;
    address: string;
    buildingNumber?: string;
    zip: string | number;
    city: string;
    country: string;
  };
  message?: string;            // Unstrukturierte Mitteilung
  additionalInformation?: string;
}
```

### PDF Generierung
```javascript
import { SwissQRBill } from "swissqrbill/pdf";
import PDFDocument from "pdfkit";

const data = {
  currency: "CHF",
  amount: 1994.75,
  reference: "21 00000 00003 13947 14300 09017",
  creditor: {
    account: "CH44 3199 9123 0008 8901 2",
    name: "Muster AG",
    address: "Musterstrasse",
    buildingNumber: "1",
    zip: 8000,
    city: "Zürich",
    country: "CH"
  },
  debtor: {
    name: "Max Muster",
    address: "Musterweg",
    buildingNumber: "20",
    zip: 3000,
    city: "Bern",
    country: "CH"
  }
};

const pdf = new PDFDocument();
const qrBill = new SwissQRBill(data);
qrBill.attachTo(pdf);
```

### SVG Generierung
```javascript
import { SwissQRBill } from "swissqrbill/svg";

const qrBill = new SwissQRBill(data);
const svgElement = qrBill.element;
```

---

## 10. Validierungsregeln

### IBAN Validierung
```javascript
function validateIBAN(iban) {
  // 1. Entferne Leerzeichen
  const cleaned = iban.replace(/\s/g, '');

  // 2. Prüfe Länge (CH/LI = 21 Zeichen)
  if (cleaned.length !== 21) return false;

  // 3. Prüfe Ländercode
  if (!cleaned.startsWith('CH') && !cleaned.startsWith('LI')) return false;

  // 4. Modulo 97 Prüfung
  const rearranged = cleaned.slice(4) + cleaned.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, c => (c.charCodeAt(0) - 55).toString());
  return BigInt(numeric) % 97n === 1n;
}
```

### QR-Referenz Validierung (Modulo 10 rekursiv)
```javascript
function validateQRReference(ref) {
  const cleaned = ref.replace(/\s/g, '');
  if (cleaned.length !== 27) return false;

  const table = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5];
  let carry = 0;

  for (let i = 0; i < 26; i++) {
    carry = table[(carry + parseInt(cleaned[i])) % 10];
  }

  const checkDigit = (10 - carry) % 10;
  return parseInt(cleaned[26]) === checkDigit;
}
```

---

## 11. Quellen & Dokumentation

### Offizielle Quellen
- [SIX QR-Bill Seite](https://www.six-group.com/en/products-services/banking-services/payment-standardization/standards/qr-bill.html)
- [SIX Download Center](https://www.six-group.com/en/products-services/banking-services/payment-standardization/downloads-faq/download-center.html)
- [Implementation Guidelines v2.3 (PDF)](https://www.six-group.com/dam/download/banking-services/standardization/qr-bill/ig-qr-bill-v2.3-en.pdf)
- [UBS QR-Bill Portal](https://qrbill.ubs.com/)

### Libraries
- [SwissQRBill (npm)](https://www.npmjs.com/package/swissqrbill)
- [SwissQRBill GitHub](https://github.com/schoero/swissqrbill)

---

## 12. Wichtige Termine

| Datum | Ereignis |
|-------|----------|
| 30.06.2020 | Einführung QR-Rechnung |
| 01.10.2022 | ESR-Einzahlungsscheine eingestellt |
| 22.11.2025 | IG v2.3: Nur noch strukturierte Adressen |
| 30.09.2026 | Empfohlene Frist für Adress-Umstellung (UBS) |
