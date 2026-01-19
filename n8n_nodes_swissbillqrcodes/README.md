# @zurd46/n8n-nodes-swissqrcode

Generate Swiss QR-Bills (QR-Rechnungen) in n8n - fully compliant with ISO 20022 and Swiss Payment Standards.

## Features

- **Generate Swiss QR-Bills** - PDF payment slip AND QR code image in one go
- **ISO 20022 compliant** - follows Swiss QR-Bill specification v2.3
- **Support for all reference types**: QRR (QR-Reference), SCOR (Creditor Reference), NON (no reference)
- **Multi-currency**: CHF and EUR support
- **Multi-language**: German, French, Italian, English
- **Dual output**: Always outputs both PDF (complete payment slip) and SVG (QR code image)

## Installation

### In n8n

1. Go to **Settings** > **Community Nodes**
2. Search for `@zurd46/n8n-nodes-swissqrcode`
3. Click **Install**

### Manual Installation

```bash
cd ~/.n8n/custom
npm install @zurd46/n8n-nodes-swissqrcode
```

## Usage

### Basic QR-Bill Generation

1. Add the **Swiss QR Code** node to your workflow
2. Configure the creditor (payment recipient) information:
   - IBAN (required)
   - Name (required)
   - Street, City, Postal Code, Country
3. Set the amount and currency
4. Execute - you get both PDF and QR code image!

### Required Input: Creditor (Seller) Details

| Field | Description | Required |
|-------|-------------|----------|
| IBAN | Swiss or Liechtenstein IBAN | Yes |
| Name | Creditor name (max 70 chars) | Yes |
| Street | Street name | Yes |
| House Number | Building number | No |
| Postal Code | ZIP code | Yes |
| City | City name | Yes |
| Country | 2-letter code (default: CH) | No |

### Payment Details

| Field | Description |
|-------|-------------|
| Amount | 0 = open amount, or specify exact amount |
| Currency | CHF or EUR |
| Reference Type | QRR, SCOR, or NON |
| Reference Number | Required for QRR/SCOR |
| Message | Optional message (max 140 chars) |

### Reference Types

- **QRR (QR-Reference)**: Use with QR-IBAN (IID 30000-31999). 27-digit reference number.
- **SCOR (Creditor Reference)**: Use with standard IBAN. ISO 11649 format (RF + max 23 chars).
- **NON (No Reference)**: Use with standard IBAN when no reference is needed.

### Output

The node always outputs **two binary files**:

| Output | Description |
|--------|-------------|
| `pdf` | Complete A6 payment slip with all details |
| `qrcode` | SVG image of the Swiss QR code |

### Example Workflow

```
Webhook → Set Node (Map Data) → Swiss QR Code → Send Email
```

### Input Data Mapping Example

```json
{
  "creditorIban": "CH93 0076 2011 6238 5295 7",
  "creditorName": "Muster AG",
  "creditorStreet": "Musterstrasse",
  "creditorBuildingNumber": "1",
  "creditorZip": "8000",
  "creditorCity": "Zürich",
  "amount": 1500.50,
  "currency": "CHF",
  "referenceType": "NON",
  "message": "Invoice 2025-001"
}
```

### Output JSON

```json
{
  "success": true,
  "creditor": "Muster AG",
  "creditorIban": "CH9300762011623852957",
  "amount": 1500.50,
  "currency": "CHF",
  "pdfFileName": "qr-bill.pdf",
  "svgFileName": "qr-bill.svg",
  "pdfFileSize": 12345,
  "svgFileSize": 6789
}
```

## Support

- **Issues**: [GitHub Issues](https://github.com/zurd46/n8n_nodes_swissbillqrcode/issues)

## License

MIT License

---

Built with swissqrbill by [schoero](https://github.com/schoero/swissqrbill)
