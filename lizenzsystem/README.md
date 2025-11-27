# License Management System

Generisches Lizenz-Verwaltungssystem für n8n Nodes und andere Produkte.

## Features

- **Multi-Produkt Support**: Verwalte Lizenzen für mehrere Nodes/Produkte
- **Stripe Integration**: Automatische Abo-Verwaltung und Zahlungen
- **Admin Dashboard**: Übersicht über alle Lizenzen, Zahlungen und Usage
- **Automatische E-Mails**: Willkommens-E-Mail mit API Key bei Kauf
- **Usage Tracking**: Monatliche Limits und automatischer Reset
- **Vercel Cron Jobs**: Automatisierte Tasks (Usage Reset, Ablauf-Warnungen)

## Quick Start

### 1. Projekt installieren

```bash
cd lizenzsystem
npm install
```

### 2. Environment Variables setzen

Kopiere `.env.example` zu `.env.local` und fülle die Werte aus:

```bash
cp .env.example .env.local
```

### 3. MongoDB einrichten

1. Erstelle einen MongoDB Atlas Cluster: https://cloud.mongodb.com
2. Kopiere den Connection String in `.env.local`
3. Führe das Setup-Script aus:

```bash
npx ts-node scripts/setup-mongodb.ts
```

### 4. Admin User erstellen

Bearbeite `scripts/create-admin.ts` mit deinen Daten, dann:

```bash
npx ts-node scripts/create-admin.ts
```

### 5. Lokal starten

```bash
npm run dev
```

Öffne http://localhost:3000/admin

### 6. Auf Vercel deployen

```bash
npm i -g vercel
vercel
```

## Struktur

```
lizenzsystem/
├── app/
│   ├── api/
│   │   ├── v1/validate/          # Lizenz-Validierung
│   │   ├── admin/licenses/       # CRUD Lizenzen
│   │   ├── admin/stats/          # Dashboard Stats
│   │   ├── webhooks/stripe/      # Stripe Webhooks
│   │   └── cron/                 # Automatisierte Jobs
│   └── admin/                    # Admin UI
├── lib/
│   ├── mongodb.ts                # DB Connection
│   └── products.ts               # Produkt-Konfiguration
├── types/                        # TypeScript Types
└── scripts/                      # Setup Scripts
```

## Neues Produkt hinzufügen

1. Öffne `lib/products.ts`
2. Füge das Produkt zum `PRODUCTS` Array hinzu:

```typescript
{
  slug: 'mein-neues-produkt',
  name: 'Mein Neues Produkt',
  description: 'Beschreibung',
  apiKeyPrefix: 'mnp',  // Einzigartig!
  isActive: true,
  createdAt: new Date(),
  plans: DEFAULT_PLANS
}
```

3. Bei Stripe: Erstelle neue Preise und füge die Price IDs hinzu

## API Endpoints

### Lizenz validieren

```bash
POST /api/v1/validate
Content-Type: application/json

{
  "api_key": "sqb_live_xxxxxxxx",
  "action": "generate_qr_bill"
}
```

### Admin: Lizenzen abrufen

```bash
GET /api/admin/licenses?product=swissqrbill&hasPaid=true
Authorization: Bearer YOUR_ADMIN_KEY
```

### Admin: Neue Lizenz erstellen

```bash
POST /api/admin/licenses
Authorization: Bearer YOUR_ADMIN_KEY
Content-Type: application/json

{
  "email": "kunde@example.com",
  "productSlug": "swissqrbill",
  "plan": "pro"
}
```

## Stripe Webhooks

Konfiguriere in Stripe diese Events:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_failed`

Webhook URL: `https://your-app.vercel.app/api/webhooks/stripe`

## Support

Bei Fragen oder Problemen, erstelle ein Issue im Repository.
