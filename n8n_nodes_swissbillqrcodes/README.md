# n8n-nodes-swissbillqrcode

Generate Swiss QR-Bills (QR-Rechnungen) in n8n - fully compliant with ISO 20022 and Swiss Payment Standards.

## Features

- **Generate Swiss QR-Bills** in PDF, SVG, or PNG format
- **ISO 20022 compliant** - follows Swiss QR-Bill specification v2.3
- **Support for all reference types**: QRR (QR-Reference), SCOR (Creditor Reference), NON (no reference)
- **Multi-currency**: CHF and EUR support
- **Multi-language**: German, French, Italian, English
- **License-based**: Automatic usage tracking and limits

## Installation

### In n8n

1. Go to **Settings** > **Community Nodes**
2. Search for `@zurdai/n8n-nodes-swissbillqrcode`
3. Click **Install**

### Manual Installation

```bash
cd ~/.n8n/custom
npm install @zurdai/n8n-nodes-swissbillqrcode
```

## Setup

### 1. Get an API Key

1. Visit [swissqrbill.ch](https://swissqrbill.ch)
2. Choose a plan and create an account
3. You'll receive your API key via email

### 2. Configure Credentials in n8n

1. Go to **Credentials** in n8n
2. Create new credentials for **Swiss Bill QR Code API**
3. Enter your API key (starts with `sqb_`)
4. Save

## Usage

### Basic QR-Bill Generation

1. Add the **Swiss QR Bill** node to your workflow
2. Configure the creditor (payment recipient) information:
   - IBAN
   - Name, Street, City, Postal Code, Country
3. Set the amount and currency
4. Choose output format (PDF, SVG, PNG, or raw data)
5. Execute!

### Reference Types

- **QRR (QR-Reference)**: Use with QR-IBAN (IID 30000-31999). 27-digit reference number.
- **SCOR (Creditor Reference)**: Use with standard IBAN. ISO 11649 format (RF + max 23 chars).
- **NON (No Reference)**: Use with standard IBAN when no reference is needed.

### Output Formats

| Format | Description | Use Case |
|--------|-------------|----------|
| PDF | Complete A6 payment slip | Ready to print/email |
| SVG | QR code as vector graphic | Custom layouts |
| PNG | QR code as image | Web/email embedding |
| Data | Raw QR payload string | Custom QR generation |

## Example Workflow

```
Webhook → Set Node (Map Data) → Swiss QR Bill → Send Email
```

### Input Data Mapping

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

## Pricing & License

This node requires a valid license. Plans available:

| Plan | QR-Bills/Month | Price |
|------|----------------|-------|
| Free | 50 | 0 CHF |
| Starter | 500 | 19 CHF/month |
| Pro | 2,000 | 49 CHF/month |
| Business | 10,000 | 99 CHF/month |
| Enterprise | Unlimited | 249 CHF/month |

Get your license at [swissqrbill.ch](https://swissqrbill.ch)

## Support

- **Documentation**: [docs.swissqrbill.ch](https://docs.swissqrbill.ch)
- **Issues**: [GitHub Issues](https://github.com/Zurd/n8n_nodes_swissbillqrcode/issues)
- **Email**: support@swissqrbill.ch

## License

MIT License - see LICENSE file for details.

---

Built with ❤️ in Switzerland by [ZurdAI](https://zurdai.com)
