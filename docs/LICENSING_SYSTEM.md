# Lizenzierungssystem für Swiss QR-Bill Node

> Automatisches API-Key basiertes Lizenzmodell für die n8n Node

---

## 1. Übersicht

Das Lizenzierungssystem funktioniert zu **100% automatisch** ohne manuelle Eingriffe:

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   n8n Node      │────▶│  License API    │────▶│   Datenbank     │
│   (Client)      │◀────│  (Server)       │◀────│ (MongoDB Atlas) │
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                       │                       │
        │ API Key               │ Validierung           │
        │ in Credentials        │ + Usage Tracking      │
        ▼                       ▼                       ▼
   QR-Bill wird            Limit Check             Stripe
   generiert               + Logging            (Abo-Zahlung)
```

---

## 2. Architektur

### 2.1 Komponenten

| Komponente | Technologie | Zweck |
|------------|-------------|-------|
| License API | Vercel (Edge Functions) | Schnelle API für Key-Validierung |
| Datenbank | MongoDB Atlas | Keys, Usage, Limits speichern |
| Payments | Stripe (Subscriptions) | Abo-Zahlungen verwalten |
| Admin Dashboard | Next.js auf Vercel | Key-Verwaltung, Analytics |
| n8n Node | TypeScript | Integration + API Key Validierung |

### 2.2 Datenmodell (MongoDB)

```javascript
// Collection: licenseKeys
{
  _id: ObjectId,
  apiKey: "sqb_live_xxxxxxxx",           // Unique Index
  email: "user@example.com",
  plan: "pro",                           // free, starter, pro, business, enterprise
  monthlyLimit: 2000,
  currentUsage: 150,
  usageResetAt: ISODate("2025-02-01"),
  isActive: true,
  createdAt: ISODate("2025-01-15"),
  expiresAt: ISODate("2026-01-15"),      // null für Abos

  // Stripe Integration
  stripe: {
    customerId: "cus_xxxxxxxxxxxxx",
    subscriptionId: "sub_xxxxxxxxxxxxx",
    subscriptionStatus: "active",        // active, past_due, canceled, unpaid
    currentPeriodEnd: ISODate("2025-02-15"),
    cancelAtPeriodEnd: false
  },

  metadata: {
    source: "stripe",
    campaign: "launch2025"
  }
}

// Collection: usageLogs
{
  _id: ObjectId,
  licenseKeyId: ObjectId,                // Reference zu licenseKeys
  timestamp: ISODate("2025-01-20T14:30:00Z"),
  action: "generate_qr_bill",
  success: true,
  metadata: {
    ip: "192.168.1.1",
    userAgent: "n8n/1.0",
    country: "CH"
  }
}

// Collection: stripeEvents (Webhook Log)
{
  _id: ObjectId,
  eventId: "evt_xxxxxxxxxxxxx",          // Stripe Event ID (für Deduplizierung)
  type: "invoice.paid",
  processed: true,
  processedAt: ISODate("2025-01-15T10:00:00Z"),
  data: { /* Original Stripe Event */ }
}
```

### 2.3 MongoDB Indexes

```javascript
// Erstellen der Indexes
db.licenseKeys.createIndex({ "apiKey": 1 }, { unique: true });
db.licenseKeys.createIndex({ "email": 1 });
db.licenseKeys.createIndex({ "stripe.customerId": 1 });
db.licenseKeys.createIndex({ "stripe.subscriptionId": 1 });
db.licenseKeys.createIndex({ "usageResetAt": 1 });

db.usageLogs.createIndex({ "licenseKeyId": 1, "timestamp": -1 });
db.usageLogs.createIndex({ "timestamp": 1 }, { expireAfterSeconds: 7776000 }); // 90 Tage TTL

db.stripeEvents.createIndex({ "eventId": 1 }, { unique: true });
db.stripeEvents.createIndex({ "type": 1, "processed": 1 });
```

---

## 3. API Key Format

### 3.1 Struktur
```
sqb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
│    │    │
│    │    └── 32 zufällige Hex-Zeichen
│    └── Umgebung: live / test
└── Präfix: sqb (Swiss QR Bill)
```

### 3.2 Generierung
```javascript
const crypto = require('crypto');

function generateApiKey(environment = 'live') {
  const randomPart = crypto.randomBytes(16).toString('hex');
  return `sqb_${environment}_${randomPart}`;
}

// Beispiel: ***REMOVED***
```

---

## 4. License API Endpoints

### 4.1 Key Validierung
```
POST /api/v1/validate
```

**Request:**
```json
{
  "api_key": "sqb_live_xxxxxxxx",
  "action": "generate_qr_bill"
}
```

**Response (Erfolg):**
```json
{
  "valid": true,
  "plan": "pro",
  "remaining": 950,
  "limit": 1000,
  "reset_at": "2025-01-01T00:00:00Z"
}
```

**Response (Fehler):**
```json
{
  "valid": false,
  "error": "LIMIT_EXCEEDED",
  "message": "Monthly limit reached. Upgrade your plan or wait until reset.",
  "reset_at": "2025-01-01T00:00:00Z"
}
```

### 4.2 Error Codes
| Code | Bedeutung |
|------|-----------|
| `INVALID_KEY` | API Key existiert nicht |
| `KEY_EXPIRED` | Lizenz abgelaufen |
| `KEY_DISABLED` | Key wurde deaktiviert |
| `LIMIT_EXCEEDED` | Monatliches Limit erreicht |
| `RATE_LIMITED` | Zu viele Anfragen |

---

## 5. Preismodelle

### 5.1 Tiers

| Plan | Preis/Monat | QR-Bills/Monat | Features |
|------|-------------|----------------|----------|
| **Free** | 0 CHF | 50 | Basis, Wasserzeichen |
| **Starter** | 19 CHF | 500 | Kein Wasserzeichen |
| **Pro** | 49 CHF | 2.000 | + Priority Support |
| **Business** | 99 CHF | 10.000 | + API Analytics |
| **Enterprise** | 249 CHF | Unlimited | + Custom Branding |

### 5.2 Einmalzahlung Option
```
Lifetime License: 499 CHF
- 1.000 QR-Bills/Monat für immer
- Keine wiederkehrenden Kosten
- 2 Jahre Updates inkludiert
```

---

## 6. Integration in n8n Node

### 6.1 Credentials Definition
```typescript
// SwissBillQRCodeApi.credentials.ts
import {
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class SwissBillQRCodeApi implements ICredentialType {
  name = 'swissBillQRCodeApi';
  displayName = 'Swiss Bill QR Code API';
  documentationUrl = 'https://docs.swissqrbill.ch/api-key';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { ***REMOVED***: true },
      default: '',
      required: true,
      description: 'Your Swiss QR Bill API key. Get one at https://swissqrbill.ch',
    },
  ];

  // Automatischer Test beim Speichern
  test = {
    request: {
      baseURL: 'https://api.swissqrbill.ch',
      url: '/v1/validate',
      method: 'POST',
      body: {
        action: 'test_connection'
      }
    },
  };
}
```

### 6.2 License Check in Node
```typescript
// SwissBillQRCode.node.ts
async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
  const credentials = await this.getCredentials('swissBillQRCodeApi');
  const apiKey = credentials.apiKey as string;

  // 1. License validieren
  const licenseResponse = await this.helpers.httpRequest({
    method: 'POST',
    url: 'https://api.swissqrbill.ch/v1/validate',
    body: {
      api_key: apiKey,
      action: 'generate_qr_bill'
    },
    json: true
  });

  if (!licenseResponse.valid) {
    throw new NodeOperationError(
      this.getNode(),
      `License Error: ${licenseResponse.message}`,
      { description: `Error Code: ${licenseResponse.error}` }
    );
  }

  // 2. QR-Bill generieren (nur wenn Lizenz gültig)
  const qrBillData = this.getNodeParameter('qrBillData', 0) as IDataObject;
  const result = await generateQRBill(qrBillData);

  return [this.helpers.returnJsonArray(result)];
}
```

---

## 7. Automatisierung

### 7.1 Monatlicher Usage Reset (Vercel Cron)

```javascript
// app/api/cron/reset-usage/route.ts (Next.js App Router)
import { MongoClient } from 'mongodb';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

// Vercel Cron: Jeden 1. des Monats um 00:00 UTC
// In vercel.json: { "crons": [{ "path": "/api/cron/reset-usage", "schedule": "0 0 1 * *" }] }

export async function GET(request: Request) {
  // Cron Secret prüfen (Sicherheit)
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const client = new MongoClient(process.env.MONGODB_URI!);

  try {
    await client.connect();
    const db = client.db('swissqrbill');

    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    nextMonth.setDate(1);
    nextMonth.setHours(0, 0, 0, 0);

    const result = await db.collection('licenseKeys').updateMany(
      { usageResetAt: { $lte: new Date() } },
      {
        $set: {
          currentUsage: 0,
          usageResetAt: nextMonth
        }
      }
    );

    return NextResponse.json({
      success: true,
      updatedCount: result.modifiedCount
    });
  } finally {
    await client.close();
  }
}
```

**vercel.json für Cron Jobs:**
```json
{
  "crons": [
    {
      "path": "/api/cron/reset-usage",
      "schedule": "0 0 1 * *"
    },
    {
      "path": "/api/cron/check-expiring",
      "schedule": "0 9 * * *"
    }
  ]
}
```

### 7.2 Stripe Subscription Webhooks
```javascript
import Stripe from 'stripe';
import { MongoClient, ObjectId } from 'mongodb';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

// Stripe Webhook Handler
app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  const client = new MongoClient(process.env.MONGODB_URI);

  try {
    await client.connect();
    const db = client.db('swissqrbill');

    // Deduplizierung: Event bereits verarbeitet?
    const existingEvent = await db.collection('stripeEvents').findOne({ eventId: event.id });
    if (existingEvent) {
      return res.json({ received: true, duplicate: true });
    }

    // Event speichern
    await db.collection('stripeEvents').insertOne({
      eventId: event.id,
      type: event.type,
      processed: false,
      data: event.data.object
    });

    // Event verarbeiten
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(db, event.data.object);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionUpdate(db, event.data.object);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionCanceled(db, event.data.object);
        break;

      case 'invoice.paid':
        await handleInvoicePaid(db, event.data.object);
        break;

      case 'invoice.payment_failed':
        await handlePaymentFailed(db, event.data.object);
        break;
    }

    // Event als verarbeitet markieren
    await db.collection('stripeEvents').updateOne(
      { eventId: event.id },
      { $set: { processed: true, processedAt: new Date() } }
    );

  } finally {
    await client.close();
  }

  res.json({ received: true });
});

// Checkout abgeschlossen - Neuer Kunde
async function handleCheckoutCompleted(db, session) {
  const apiKey = generateApiKey('live');
  const plan = session.metadata.plan || 'starter';

  await db.collection('licenseKeys').insertOne({
    apiKey,
    email: session.customer_email,
    plan,
    monthlyLimit: getPlanLimit(plan),
    currentUsage: 0,
    usageResetAt: getNextMonthStart(),
    isActive: true,
    createdAt: new Date(),
    expiresAt: null,
    stripe: {
      customerId: session.customer,
      subscriptionId: session.subscription,
      subscriptionStatus: 'active',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false
    },
    metadata: {
      source: 'stripe',
      sessionId: session.id
    }
  });

  // API Key per E-Mail senden
  await sendEmail({
    to: session.customer_email,
    subject: 'Dein Swiss QR Bill API Key',
    template: 'welcome',
    data: { apiKey, plan }
  });
}

// Subscription Update (Upgrade/Downgrade)
async function handleSubscriptionUpdate(db, subscription) {
  const plan = subscription.metadata.plan || getPlanFromPrice(subscription.items.data[0].price.id);

  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': subscription.id },
    {
      $set: {
        plan,
        monthlyLimit: getPlanLimit(plan),
        'stripe.subscriptionStatus': subscription.status,
        'stripe.currentPeriodEnd': new Date(subscription.current_period_end * 1000),
        'stripe.cancelAtPeriodEnd': subscription.cancel_at_period_end
      }
    }
  );
}

// Subscription gekündigt
async function handleSubscriptionCanceled(db, subscription) {
  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': subscription.id },
    {
      $set: {
        plan: 'free',
        monthlyLimit: 50,
        'stripe.subscriptionStatus': 'canceled',
        expiresAt: new Date(subscription.current_period_end * 1000)
      }
    }
  );

  // Kündigungs-E-Mail senden
  const license = await db.collection('licenseKeys').findOne({
    'stripe.subscriptionId': subscription.id
  });

  if (license) {
    await sendEmail({
      to: license.email,
      subject: 'Dein Swiss QR Bill Abo wurde gekündigt',
      template: 'subscription-canceled',
      data: {
        endDate: new Date(subscription.current_period_end * 1000)
      }
    });
  }
}

// Rechnung bezahlt - Abo verlängert
async function handleInvoicePaid(db, invoice) {
  if (!invoice.subscription) return;

  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': invoice.subscription },
    {
      $set: {
        isActive: true,
        'stripe.subscriptionStatus': 'active'
      }
    }
  );
}

// Zahlung fehlgeschlagen
async function handlePaymentFailed(db, invoice) {
  if (!invoice.subscription) return;

  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': invoice.subscription },
    {
      $set: {
        'stripe.subscriptionStatus': 'past_due'
      }
    }
  );

  // Warnung per E-Mail
  const license = await db.collection('licenseKeys').findOne({
    'stripe.subscriptionId': invoice.subscription
  });

  if (license) {
    await sendEmail({
      to: license.email,
      subject: 'Zahlung fehlgeschlagen - Aktion erforderlich',
      template: 'payment-failed',
      data: {
        updatePaymentUrl: `https://billing.stripe.com/p/login/${process.env.STRIPE_CUSTOMER_PORTAL_ID}`
      }
    });
  }
}
```

### 7.3 Automatische Ablauf-Warnungen
```javascript
// Täglich um 09:00 UTC mit MongoDB
async function checkExpiringLicenses() {
  const client = new MongoClient(process.env.MONGODB_URI);

  try {
    await client.connect();
    const db = client.db('swissqrbill');

    const now = new Date();
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const expiringSoon = await db.collection('licenseKeys').find({
      expiresAt: { $gte: now, $lte: sevenDaysLater },
      isActive: true
    }).toArray();

    for (const license of expiringSoon) {
      await sendEmail({
        to: license.email,
        subject: 'Deine Swiss QR Bill Lizenz läuft bald ab',
        template: 'license-expiring',
        data: { expiresAt: license.expiresAt }
      });
    }
  } finally {
    await client.close();
  }
}
```

### 7.4 Stripe Customer Portal (Self-Service)
```javascript
// Kunde kann Abo selbst verwalten
app.post('/api/create-portal-session', async (req, res) => {
  const { customerId } = req.body;

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: 'https://swissqrbill.ch/dashboard'
  });

  res.json({ url: portalSession.url });
});
```

---

## 8. Sicherheit

### 8.1 Rate Limiting
```javascript
// Pro API Key: 100 Requests/Minute
const rateLimit = {
  windowMs: 60 * 1000,
  max: 100,
  keyGenerator: (req) => req.body.api_key
};
```

### 8.2 IP Logging (optional)
```javascript
// Für Missbrauchserkennung
await db.insert('usage_logs', {
  license_key_id: keyId,
  action: 'generate_qr_bill',
  success: true,
  metadata: {
    ip: req.headers['cf-connecting-ip'],
    userAgent: req.headers['user-agent'],
    country: req.headers['cf-ipcountry']
  }
});
```

### 8.3 Key Rotation
```javascript
// Benutzer kann neuen Key anfordern (alter wird deaktiviert)
async function rotateApiKey(oldKey) {
  const newKey = generateApiKey('live');

  await db.transaction(async (tx) => {
    // Alten Key deaktivieren
    await tx.update('license_keys', { is_active: false }, { api_key: oldKey });

    // Neuen Key mit gleichen Limits erstellen
    const oldLicense = await tx.select('license_keys', { api_key: oldKey });
    await tx.insert('license_keys', {
      ...oldLicense,
      api_key: newKey,
      is_active: true
    });
  });

  return newKey;
}
```

---

## 9. Monitoring & Analytics

### 9.1 Metriken
```javascript
// Wichtige KPIs tracken
const metrics = {
  total_keys: 'COUNT(*) FROM license_keys',
  active_keys: 'COUNT(*) FROM license_keys WHERE is_active = true',
  total_usage_today: 'SUM(1) FROM usage_logs WHERE timestamp > NOW() - INTERVAL 1 day',
  conversion_rate: 'free_to_paid / total_signups',
  mrr: 'SUM(plan_price) FROM license_keys WHERE plan != free'
};
```

### 9.2 Alerts
```javascript
// Slack/Discord Alert bei Anomalien
if (usageSpike > threshold) {
  await sendAlert({
    channel: '#alerts',
    message: `Unusual usage spike for key ${keyId}: ${usage} requests in last hour`
  });
}
```

---

## 10. Tech Stack Empfehlung

| Komponente | Empfehlung | Kosten |
|------------|------------|--------|
| API Hosting | Vercel (Pro) | Free - $20/Monat |
| Datenbank | MongoDB Atlas | Free (M0) - $57/Monat (M10) |
| Payments | Stripe Subscriptions | 2.9% + 30¢ pro Transaktion |
| E-Mail | Resend / Postmark | Free - $20/Monat |
| Domain | Vercel / Cloudflare | ~$10/Jahr |
| **Total** | | **~$0-100/Monat** |

### 10.1 Vercel Setup

```bash
# 1. Vercel Account erstellen: https://vercel.com

# 2. Neues Projekt erstellen (Next.js empfohlen)
npx create-next-app@latest swissqrbill-api --typescript
cd swissqrbill-api

# 3. Vercel CLI installieren und deployen
npm i -g vercel
vercel login
vercel

# 4. Environment Variables in Vercel Dashboard setzen
#    Settings > Environment Variables
#    - MONGODB_URI
#    - STRIPE_SECRET_KEY
#    - STRIPE_WEBHOOK_SECRET
#    - RESEND_API_KEY

# 5. Custom Domain konfigurieren (optional)
#    Settings > Domains > api.swissqrbill.ch
```

### 10.2 MongoDB Atlas Setup

```bash
# 1. Atlas Account erstellen: https://cloud.mongodb.com

# 2. Cluster erstellen (M0 Free Tier für Start)
#    - Provider: AWS/GCP/Azure
#    - Region: Frankfurt (eu-central-1) für CH Kunden

# 3. Database Access konfigurieren
#    - User erstellen mit readWrite Rolle
#    - Password sicher speichern

# 4. Network Access konfigurieren
#    - IP Whitelist für Vercel (oder 0.0.0.0/0 für Serverless)

# 5. Connection String kopieren
MONGODB_URI="mongodb+srv://<user>:<***REMOVED***>@cluster0.xxxxx.mongodb.net/swissqrbill?retryWrites=true&w=majority"
```

### 10.3 Stripe Setup

```bash
# 1. Stripe Account: https://dashboard.stripe.com

# 2. Products & Prices erstellen
stripe products create --name="Swiss QR Bill Starter" --metadata[plan]=starter
stripe prices create --product=prod_xxx --unit-amount=1900 --currency=chf --recurring[interval]=month

stripe products create --name="Swiss QR Bill Pro" --metadata[plan]=pro
stripe prices create --product=prod_xxx --unit-amount=4900 --currency=chf --recurring[interval]=month

stripe products create --name="Swiss QR Bill Business" --metadata[plan]=business
stripe prices create --product=prod_xxx --unit-amount=9900 --currency=chf --recurring[interval]=month

stripe products create --name="Swiss QR Bill Enterprise" --metadata[plan]=enterprise
stripe prices create --product=prod_xxx --unit-amount=24900 --currency=chf --recurring[interval]=month

# 3. Customer Portal aktivieren
#    Settings > Billing > Customer Portal
#    - Invoices anzeigen
#    - Abo upgraden/downgraden erlauben
#    - Zahlungsmethode ändern erlauben
#    - Abo kündigen erlauben

# 4. Webhooks konfigurieren
stripe webhooks create --url="https://api.swissqrbill.ch/webhooks/stripe" \
  --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed

# 5. Environment Variables
STRIPE_SECRET_KEY="sk_live_xxxxx"
STRIPE_PUBLISHABLE_KEY="pk_live_xxxxx"
STRIPE_WEBHOOK_SECRET="whsec_xxxxx"
```

### 10.4 Environment Variables

```bash
# .env
# MongoDB Atlas
MONGODB_URI="mongodb+srv://user:pass@cluster.mongodb.net/swissqrbill"

# Stripe
STRIPE_SECRET_KEY="sk_live_xxxxx"
STRIPE_PUBLISHABLE_KEY="pk_live_xxxxx"
STRIPE_WEBHOOK_SECRET="whsec_xxxxx"

# Optional: Stripe Price IDs
STRIPE_PRICE_STARTER="price_xxxxx"
STRIPE_PRICE_PRO="price_xxxxx"
STRIPE_PRICE_BUSINESS="price_xxxxx"
STRIPE_PRICE_ENTERPRISE="price_xxxxx"

# E-Mail
RESEND_API_KEY="re_xxxxx"
```

---

## 11. Implementierungs-Roadmap

### Phase 1: MVP
- [ ] MongoDB Atlas Cluster erstellen
- [ ] Collections + Indexes anlegen
- [ ] Cloudflare Worker für /validate Endpoint
- [ ] n8n Node mit API Key Credential
- [ ] Manuelles Key-Management

### Phase 2: Stripe Integration
- [ ] Stripe Account + Products/Prices
- [ ] Checkout Session Endpoint
- [ ] Webhook Handler implementieren
- [ ] Customer Portal aktivieren
- [ ] Automatische Key-Erstellung bei Checkout

### Phase 3: Automatisierung
- [ ] E-Mail Templates (Welcome, Payment Failed, etc.)
- [ ] Usage Reset Cron Job
- [ ] Ablauf-Warnungen
- [ ] Subscription Status Sync

### Phase 4: Dashboard
- [ ] Admin Dashboard (Key-Verwaltung)
- [ ] User Dashboard (Usage Stats, Abo verwalten)
- [ ] Analytics Integration

### Phase 5: Optimierung
- [ ] Rate Limiting verfeinern
- [ ] Caching Layer (Redis / Cloudflare KV)
- [ ] Abuse Detection
- [ ] A/B Testing Pricing

---

## 12. Stripe Checkout Integration

### 12.1 Checkout Session erstellen
```javascript
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Preise pro Plan
const PRICE_IDS = {
  starter: process.env.STRIPE_PRICE_STARTER,
  pro: process.env.STRIPE_PRICE_PRO,
  business: process.env.STRIPE_PRICE_BUSINESS,
  enterprise: process.env.STRIPE_PRICE_ENTERPRISE
};

app.post('/api/create-checkout-session', async (req, res) => {
  const { plan, email } = req.body;

  if (!PRICE_IDS[plan]) {
    return res.status(400).json({ error: 'Invalid plan' });
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    customer_email: email,
    line_items: [{
      price: PRICE_IDS[plan],
      quantity: 1
    }],
    metadata: {
      plan
    },
    success_url: 'https://swissqrbill.ch/success?session_id={CHECKOUT_SESSION_ID}',
    cancel_url: 'https://swissqrbill.ch/pricing'
  });

  res.json({ url: session.url });
});
```

### 12.2 Frontend Integration
```html
<!-- Pricing Page -->
<script src="https://js.stripe.com/v3/"></script>
<script>
const stripe = Stripe('pk_live_xxxxx');

async function subscribe(plan) {
  const response = await fetch('/api/create-checkout-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      plan,
      email: document.getElementById('email').value
    })
  });

  const { url } = await response.json();
  window.location.href = url;
}
</script>

<button onclick="subscribe('starter')">Starter - 19 CHF/Monat</button>
<button onclick="subscribe('pro')">Pro - 49 CHF/Monat</button>
<button onclick="subscribe('business')">Business - 99 CHF/Monat</button>
```

### 12.3 Success Page
```javascript
// /success Seite - API Key anzeigen
app.get('/api/get-license', async (req, res) => {
  const { session_id } = req.query;

  const session = await stripe.checkout.sessions.retrieve(session_id);

  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db('swissqrbill');

  const license = await db.collection('licenseKeys').findOne({
    'stripe.customerId': session.customer
  });

  await client.close();

  if (!license) {
    return res.status(404).json({ error: 'License not found yet, please wait...' });
  }

  res.json({
    apiKey: license.apiKey,
    plan: license.plan,
    monthlyLimit: license.monthlyLimit
  });
});
```

---

## 13. Admin Dashboard - Lizenzverwaltung

### 13.1 Projektstruktur (Next.js App Router)

```
swissqrbill-api/
├── app/
│   ├── api/
│   │   ├── v1/
│   │   │   └── validate/
│   │   │       └── route.ts          # License Validierung
│   │   ├── admin/
│   │   │   ├── licenses/
│   │   │   │   └── route.ts          # CRUD Lizenzen
│   │   │   ├── licenses/[id]/
│   │   │   │   └── route.ts          # Einzelne Lizenz
│   │   │   └── stats/
│   │   │       └── route.ts          # Dashboard Stats
│   │   ├── webhooks/
│   │   │   └── stripe/
│   │   │       └── route.ts          # Stripe Webhooks
│   │   └── cron/
│   │       ├── reset-usage/
│   │       │   └── route.ts          # Monatlicher Reset
│   │       └── check-expiring/
│   │           └── route.ts          # Ablauf-Warnungen
│   ├── admin/
│   │   ├── page.tsx                  # Dashboard
│   │   ├── licenses/
│   │   │   ├── page.tsx              # Lizenzliste
│   │   │   └── [id]/
│   │   │       └── page.tsx          # Lizenzdetails
│   │   └── layout.tsx                # Admin Layout
│   └── layout.tsx
├── lib/
│   ├── mongodb.ts                    # DB Connection
│   ├── stripe.ts                     # Stripe Client
│   └── auth.ts                       # Admin Auth
├── components/
│   ├── LicenseTable.tsx
│   ├── LicenseForm.tsx
│   ├── StatsCards.tsx
│   └── UsageChart.tsx
├── vercel.json
└── package.json
```

### 13.2 MongoDB Connection Helper

```typescript
// lib/mongodb.ts
import { MongoClient, Db } from 'mongodb';

const uri = process.env.MONGODB_URI!;
const options = {};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === 'development') {
  // In development, use a global variable to preserve connection
  let globalWithMongo = global as typeof globalThis & {
    _mongoClientPromise?: Promise<MongoClient>;
  };

  if (!globalWithMongo._mongoClientPromise) {
    client = new MongoClient(uri, options);
    globalWithMongo._mongoClientPromise = client.connect();
  }
  clientPromise = globalWithMongo._mongoClientPromise;
} else {
  // In production, create a new client
  client = new MongoClient(uri, options);
  clientPromise = client.connect();
}

export async function getDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db('swissqrbill');
}

export default clientPromise;
```

### 13.3 Admin API - Lizenzen verwalten

```typescript
// app/api/admin/licenses/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import crypto from 'crypto';

// Admin Auth Middleware (vereinfacht - in Produktion bessere Auth verwenden!)
function isAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  return authHeader === `Bearer ${process.env.ADMIN_API_KEY}`;
}

// GET: Alle Lizenzen abrufen
export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const { searchParams } = new URL(request.url);

  // Filter-Optionen
  const filter: any = {};
  if (searchParams.get('plan')) filter.plan = searchParams.get('plan');
  if (searchParams.get('isActive')) filter.isActive = searchParams.get('isActive') === 'true';
  if (searchParams.get('email')) filter.email = { $regex: searchParams.get('email'), $options: 'i' };

  // Pagination
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '50');
  const skip = (page - 1) * limit;

  const [licenses, total] = await Promise.all([
    db.collection('licenseKeys')
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
    db.collection('licenseKeys').countDocuments(filter)
  ]);

  return NextResponse.json({
    licenses,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  });
}

// POST: Neue Lizenz erstellen (manuell)
export async function POST(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const body = await request.json();

  const { email, plan, monthlyLimit, expiresAt, metadata } = body;

  // Validierung
  if (!email || !plan) {
    return NextResponse.json({ error: 'Email and plan required' }, { status: 400 });
  }

  // API Key generieren
  const apiKey = `sqb_live_${crypto.randomBytes(16).toString('hex')}`;

  // Nächsten Monatsersten berechnen
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  nextMonth.setDate(1);
  nextMonth.setHours(0, 0, 0, 0);

  const planLimits: Record<string, number> = {
    free: 50,
    starter: 500,
    pro: 2000,
    business: 10000,
    enterprise: 999999
  };

  const newLicense = {
    apiKey,
    email,
    plan,
    monthlyLimit: monthlyLimit || planLimits[plan] || 100,
    currentUsage: 0,
    usageResetAt: nextMonth,
    isActive: true,
    createdAt: new Date(),
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    stripe: null,  // Manuell erstellt, kein Stripe
    metadata: {
      source: 'manual',
      createdBy: 'admin',
      ...metadata
    }
  };

  await db.collection('licenseKeys').insertOne(newLicense);

  return NextResponse.json({
    success: true,
    license: newLicense
  }, { status: 201 });
}
```

### 13.4 Einzelne Lizenz verwalten

```typescript
// app/api/admin/licenses/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

function isAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  return authHeader === `Bearer ${process.env.ADMIN_API_KEY}`;
}

// GET: Lizenz-Details abrufen
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();

  // Suche nach ID oder API Key
  let filter: any;
  if (ObjectId.isValid(params.id)) {
    filter = { _id: new ObjectId(params.id) };
  } else {
    filter = { apiKey: params.id };
  }

  const license = await db.collection('licenseKeys').findOne(filter);

  if (!license) {
    return NextResponse.json({ error: 'License not found' }, { status: 404 });
  }

  // Usage-Statistiken der letzten 30 Tage
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const usageStats = await db.collection('usageLogs').aggregate([
    {
      $match: {
        licenseKeyId: license._id,
        timestamp: { $gte: thirtyDaysAgo }
      }
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
        count: { $sum: 1 },
        successful: { $sum: { $cond: ['$success', 1, 0] } }
      }
    },
    { $sort: { _id: 1 } }
  ]).toArray();

  return NextResponse.json({
    license,
    usageStats
  });
}

// PATCH: Lizenz aktualisieren
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const body = await request.json();

  // Erlaubte Felder zum Aktualisieren
  const allowedUpdates = ['plan', 'monthlyLimit', 'isActive', 'expiresAt', 'metadata'];
  const updates: any = {};

  for (const key of allowedUpdates) {
    if (body[key] !== undefined) {
      if (key === 'expiresAt' && body[key]) {
        updates[key] = new Date(body[key]);
      } else {
        updates[key] = body[key];
      }
    }
  }

  // Plan-Änderung → Limit anpassen
  if (body.plan && !body.monthlyLimit) {
    const planLimits: Record<string, number> = {
      free: 50,
      starter: 500,
      pro: 2000,
      business: 10000,
      enterprise: 999999
    };
    updates.monthlyLimit = planLimits[body.plan];
  }

  const result = await db.collection('licenseKeys').findOneAndUpdate(
    { _id: new ObjectId(params.id) },
    { $set: updates },
    { returnDocument: 'after' }
  );

  if (!result) {
    return NextResponse.json({ error: 'License not found' }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    license: result
  });
}

// DELETE: Lizenz löschen (oder deaktivieren)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const { searchParams } = new URL(request.url);
  const hardDelete = searchParams.get('hard') === 'true';

  if (hardDelete) {
    // Wirklich löschen
    await db.collection('licenseKeys').deleteOne({ _id: new ObjectId(params.id) });
  } else {
    // Nur deaktivieren (empfohlen)
    await db.collection('licenseKeys').updateOne(
      { _id: new ObjectId(params.id) },
      { $set: { isActive: false, deactivatedAt: new Date() } }
    );
  }

  return NextResponse.json({ success: true });
}
```

### 13.5 Dashboard Statistiken

```typescript
// app/api/admin/stats/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';

function isAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  return authHeader === `Bearer ${process.env.ADMIN_API_KEY}`;
}

export async function GET(request: NextRequest) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // Parallele Abfragen für Performance
  const [
    totalLicenses,
    activeLicenses,
    licensesByPlan,
    usageToday,
    usageThisMonth,
    newLicensesThisWeek,
    recentUsage
  ] = await Promise.all([
    // Gesamt Lizenzen
    db.collection('licenseKeys').countDocuments(),

    // Aktive Lizenzen
    db.collection('licenseKeys').countDocuments({ isActive: true }),

    // Lizenzen nach Plan
    db.collection('licenseKeys').aggregate([
      { $group: { _id: '$plan', count: { $sum: 1 } } }
    ]).toArray(),

    // Usage heute
    db.collection('usageLogs').countDocuments({
      timestamp: { $gte: new Date(now.toDateString()) }
    }),

    // Usage diesen Monat
    db.collection('usageLogs').countDocuments({
      timestamp: { $gte: thirtyDaysAgo }
    }),

    // Neue Lizenzen diese Woche
    db.collection('licenseKeys').countDocuments({
      createdAt: { $gte: sevenDaysAgo }
    }),

    // Usage-Trend der letzten 30 Tage
    db.collection('usageLogs').aggregate([
      { $match: { timestamp: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]).toArray()
  ]);

  // MRR berechnen (Monthly Recurring Revenue)
  const planPrices: Record<string, number> = {
    free: 0,
    starter: 19,
    pro: 49,
    business: 99,
    enterprise: 249
  };

  const mrr = licensesByPlan.reduce((total, item) => {
    return total + (planPrices[item._id] || 0) * item.count;
  }, 0);

  return NextResponse.json({
    overview: {
      totalLicenses,
      activeLicenses,
      inactiveLicenses: totalLicenses - activeLicenses,
      newLicensesThisWeek,
      mrr
    },
    usage: {
      today: usageToday,
      thisMonth: usageThisMonth,
      trend: recentUsage
    },
    licensesByPlan: licensesByPlan.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {} as Record<string, number>)
  });
}
```

### 13.6 Admin Dashboard UI

```tsx
// app/admin/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { StatsCards } from '@/components/StatsCards';
import { UsageChart } from '@/components/UsageChart';
import { LicenseTable } from '@/components/LicenseTable';

interface Stats {
  overview: {
    totalLicenses: number;
    activeLicenses: number;
    newLicensesThisWeek: number;
    mrr: number;
  };
  usage: {
    today: number;
    thisMonth: number;
    trend: Array<{ _id: string; count: number }>;
  };
  licensesByPlan: Record<string, number>;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    const res = await fetch('/api/admin/stats', {
      headers: {
        'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY}`
      }
    });
    const data = await res.json();
    setStats(data);
    setLoading(false);
  }

  if (loading) return <div>Laden...</div>;
  if (!stats) return <div>Fehler beim Laden</div>;

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-8">License Dashboard</h1>

      {/* Übersicht Cards */}
      <div className="grid grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Gesamt Lizenzen</h3>
          <p className="text-3xl font-bold">{stats.overview.totalLicenses}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Aktive Lizenzen</h3>
          <p className="text-3xl font-bold text-green-600">{stats.overview.activeLicenses}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">Neue diese Woche</h3>
          <p className="text-3xl font-bold text-blue-600">{stats.overview.newLicensesThisWeek}</p>
        </div>
        <div className="bg-white p-6 rounded-lg shadow">
          <h3 className="text-gray-500 text-sm">MRR</h3>
          <p className="text-3xl font-bold text-purple-600">{stats.overview.mrr} CHF</p>
        </div>
      </div>

      {/* Usage Chart */}
      <div className="bg-white p-6 rounded-lg shadow mb-8">
        <h2 className="text-xl font-bold mb-4">API Usage (30 Tage)</h2>
        <div className="h-64">
          {/* Chart Component hier */}
          <div className="flex items-end h-full gap-1">
            {stats.usage.trend.map((day) => (
              <div
                key={day._id}
                className="bg-blue-500 flex-1 rounded-t"
                style={{
                  height: `${Math.min(100, (day.count / Math.max(...stats.usage.trend.map(d => d.count))) * 100)}%`
                }}
                title={`${day._id}: ${day.count} Requests`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Lizenzen nach Plan */}
      <div className="bg-white p-6 rounded-lg shadow mb-8">
        <h2 className="text-xl font-bold mb-4">Lizenzen nach Plan</h2>
        <div className="grid grid-cols-5 gap-4">
          {Object.entries(stats.licensesByPlan).map(([plan, count]) => (
            <div key={plan} className="text-center p-4 bg-gray-50 rounded">
              <p className="text-2xl font-bold">{count}</p>
              <p className="text-gray-500 capitalize">{plan}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-4">
        <a href="/admin/licenses" className="bg-blue-600 text-white px-6 py-3 rounded-lg">
          Alle Lizenzen verwalten
        </a>
        <a href="/admin/licenses/new" className="bg-green-600 text-white px-6 py-3 rounded-lg">
          Neue Lizenz erstellen
        </a>
      </div>
    </div>
  );
}
```

### 13.7 Lizenzliste mit Suche & Filter

```tsx
// app/admin/licenses/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface License {
  _id: string;
  apiKey: string;
  email: string;
  plan: string;
  monthlyLimit: number;
  currentUsage: number;
  isActive: boolean;
  createdAt: string;
}

export default function LicensesPage() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    email: '',
    plan: '',
    isActive: ''
  });
  const router = useRouter();

  useEffect(() => {
    fetchLicenses();
  }, [filters]);

  async function fetchLicenses() {
    const params = new URLSearchParams();
    if (filters.email) params.set('email', filters.email);
    if (filters.plan) params.set('plan', filters.plan);
    if (filters.isActive) params.set('isActive', filters.isActive);

    const res = await fetch(`/api/admin/licenses?${params}`, {
      headers: {
        'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY}`
      }
    });
    const data = await res.json();
    setLicenses(data.licenses);
    setLoading(false);
  }

  async function toggleLicense(id: string, isActive: boolean) {
    await fetch(`/api/admin/licenses/${id}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ isActive: !isActive })
    });
    fetchLicenses();
  }

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Lizenzen verwalten</h1>
        <button
          onClick={() => router.push('/admin/licenses/new')}
          className="bg-green-600 text-white px-4 py-2 rounded"
        >
          + Neue Lizenz
        </button>
      </div>

      {/* Filter */}
      <div className="bg-white p-4 rounded-lg shadow mb-6 flex gap-4">
        <input
          type="text"
          placeholder="E-Mail suchen..."
          className="border p-2 rounded flex-1"
          value={filters.email}
          onChange={(e) => setFilters({ ...filters, email: e.target.value })}
        />
        <select
          className="border p-2 rounded"
          value={filters.plan}
          onChange={(e) => setFilters({ ...filters, plan: e.target.value })}
        >
          <option value="">Alle Pläne</option>
          <option value="free">Free</option>
          <option value="starter">Starter</option>
          <option value="pro">Pro</option>
          <option value="business">Business</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <select
          className="border p-2 rounded"
          value={filters.isActive}
          onChange={(e) => setFilters({ ...filters, isActive: e.target.value })}
        >
          <option value="">Alle Status</option>
          <option value="true">Aktiv</option>
          <option value="false">Inaktiv</option>
        </select>
      </div>

      {/* Tabelle */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">E-Mail</th>
              <th className="px-4 py-3 text-left">API Key</th>
              <th className="px-4 py-3 text-left">Plan</th>
              <th className="px-4 py-3 text-left">Usage</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-left">Erstellt</th>
              <th className="px-4 py-3 text-left">Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {licenses.map((license) => (
              <tr key={license._id} className="border-t hover:bg-gray-50">
                <td className="px-4 py-3">{license.email}</td>
                <td className="px-4 py-3">
                  <code className="text-sm bg-gray-100 px-2 py-1 rounded">
                    {license.apiKey.substring(0, 20)}...
                  </code>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-sm ${
                    license.plan === 'enterprise' ? 'bg-purple-100 text-purple-800' :
                    license.plan === 'business' ? 'bg-blue-100 text-blue-800' :
                    license.plan === 'pro' ? 'bg-green-100 text-green-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {license.plan}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {license.currentUsage} / {license.monthlyLimit}
                  <div className="w-full bg-gray-200 rounded h-2 mt-1">
                    <div
                      className="bg-blue-600 h-2 rounded"
                      style={{ width: `${Math.min(100, (license.currentUsage / license.monthlyLimit) * 100)}%` }}
                    />
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-sm ${
                    license.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {license.isActive ? 'Aktiv' : 'Inaktiv'}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-500">
                  {new Date(license.createdAt).toLocaleDateString('de-CH')}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => router.push(`/admin/licenses/${license._id}`)}
                    className="text-blue-600 hover:underline mr-3"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => toggleLicense(license._id, license.isActive)}
                    className={license.isActive ? 'text-red-600 hover:underline' : 'text-green-600 hover:underline'}
                  >
                    {license.isActive ? 'Deaktivieren' : 'Aktivieren'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 13.8 Neue Lizenz erstellen (Formular)

```tsx
// app/admin/licenses/new/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function NewLicensePage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    plan: 'starter',
    monthlyLimit: 500,
    expiresAt: ''
  });
  const [createdLicense, setCreatedLicense] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const planLimits: Record<string, number> = {
    free: 50,
    starter: 500,
    pro: 2000,
    business: 10000,
    enterprise: 999999
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch('/api/admin/licenses', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(formData)
    });

    const data = await res.json();
    setLoading(false);

    if (data.success) {
      setCreatedLicense(data.license);
    }
  }

  if (createdLicense) {
    return (
      <div className="p-8 max-w-2xl mx-auto">
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <h2 className="text-2xl font-bold text-green-800 mb-4">
            ✓ Lizenz erfolgreich erstellt!
          </h2>

          <div className="bg-white p-4 rounded border mb-4">
            <p className="text-sm text-gray-500 mb-1">API Key:</p>
            <code className="text-lg font-mono bg-gray-100 p-2 block rounded">
              {createdLicense.apiKey}
            </code>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <p className="text-sm text-gray-500">E-Mail:</p>
              <p className="font-medium">{createdLicense.email}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Plan:</p>
              <p className="font-medium capitalize">{createdLicense.plan}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Monatliches Limit:</p>
              <p className="font-medium">{createdLicense.monthlyLimit} QR-Bills</p>
            </div>
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => navigator.clipboard.writeText(createdLicense.apiKey)}
              className="bg-blue-600 text-white px-4 py-2 rounded"
            >
              API Key kopieren
            </button>
            <button
              onClick={() => router.push('/admin/licenses')}
              className="bg-gray-200 px-4 py-2 rounded"
            >
              Zur Übersicht
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Neue Lizenz erstellen</h1>

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow">
        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">E-Mail *</label>
          <input
            type="email"
            required
            className="w-full border p-3 rounded"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="kunde@example.com"
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">Plan *</label>
          <select
            className="w-full border p-3 rounded"
            value={formData.plan}
            onChange={(e) => setFormData({
              ...formData,
              plan: e.target.value,
              monthlyLimit: planLimits[e.target.value]
            })}
          >
            <option value="free">Free (50/Monat)</option>
            <option value="starter">Starter (500/Monat) - 19 CHF</option>
            <option value="pro">Pro (2.000/Monat) - 49 CHF</option>
            <option value="business">Business (10.000/Monat) - 99 CHF</option>
            <option value="enterprise">Enterprise (Unlimited) - 249 CHF</option>
          </select>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">Monatliches Limit</label>
          <input
            type="number"
            className="w-full border p-3 rounded"
            value={formData.monthlyLimit}
            onChange={(e) => setFormData({ ...formData, monthlyLimit: parseInt(e.target.value) })}
          />
          <p className="text-sm text-gray-500 mt-1">
            Standard für {formData.plan}: {planLimits[formData.plan]}
          </p>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">Ablaufdatum (optional)</label>
          <input
            type="date"
            className="w-full border p-3 rounded"
            value={formData.expiresAt}
            onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
          />
          <p className="text-sm text-gray-500 mt-1">
            Leer lassen für unbegrenzten Zugang (bei Abo-Modell)
          </p>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-green-600 text-white px-6 py-3 rounded font-medium disabled:opacity-50"
          >
            {loading ? 'Erstelle...' : 'Lizenz erstellen'}
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="bg-gray-200 px-6 py-3 rounded"
          >
            Abbrechen
          </button>
        </div>
      </form>
    </div>
  );
}
```

---

## 14. Schritt-für-Schritt Anleitung

### 14.1 Initiales Setup

```bash
# 1. Projekt erstellen
npx create-next-app@latest swissqrbill-api --typescript --tailwind --app
cd swissqrbill-api

# 2. Dependencies installieren
npm install mongodb stripe resend

# 3. Umgebungsvariablen (.env.local)
cat > .env.local << EOF
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/swissqrbill
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
ADMIN_API_KEY=admin_secret_key_hier
CRON_SECRET=cron_secret_key_hier
RESEND_API_KEY=re_xxxxx
EOF

# 4. Vercel deployen
npm i -g vercel
vercel login
vercel --prod
```

### 14.2 MongoDB Atlas einrichten

1. **Account erstellen:** https://cloud.mongodb.com
2. **Neues Projekt:** "SwissQRBill"
3. **Cluster erstellen:** M0 Free Tier, Region Frankfurt
4. **Database User:**
   - Username: `swissqrbill_api`
   - Password: Sicher generieren & speichern
5. **Network Access:**
   - `0.0.0.0/0` (für Vercel Serverless)
6. **Connection String kopieren** und in Vercel Environment setzen

### 14.3 Stripe einrichten

1. **Account:** https://dashboard.stripe.com
2. **Products erstellen:**
   - Swiss QR Bill Starter (19 CHF/Monat)
   - Swiss QR Bill Pro (49 CHF/Monat)
   - Swiss QR Bill Business (99 CHF/Monat)
   - Swiss QR Bill Enterprise (249 CHF/Monat)
3. **Webhooks:**
   - URL: `https://your-app.vercel.app/api/webhooks/stripe`
   - Events: `checkout.session.completed`, `customer.subscription.*`, `invoice.*`
4. **Customer Portal aktivieren**

### 14.4 Erste Lizenz erstellen

```bash
# Via API
curl -X POST https://your-app.vercel.app/api/admin/licenses \
  -H "Authorization: Bearer YOUR_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "plan": "pro",
    "monthlyLimit": 2000
  }'

# Oder via Admin Dashboard
# https://your-app.vercel.app/admin/licenses/new
```

### 14.5 Lizenz testen

```bash
# Validierung testen
curl -X POST https://your-app.vercel.app/api/v1/validate \
  -H "Content-Type: application/json" \
  -d '{
    "api_key": "sqb_live_xxxxxxxx",
    "action": "generate_qr_bill"
  }'

# Erwartete Antwort:
# { "valid": true, "plan": "pro", "remaining": 1999, "limit": 2000 }
```

---

## 15. Admin Login & Authentifizierung

### 15.1 NextAuth.js Setup

```bash
npm install next-auth @auth/mongodb-adapter
```

### 15.2 Auth Konfiguration

```typescript
// app/api/auth/[...nextauth]/route.ts
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { MongoDBAdapter } from '@auth/mongodb-adapter';
import clientPromise from '@/lib/mongodb';
import bcrypt from 'bcryptjs';

const handler = NextAuth({
  adapter: MongoDBAdapter(clientPromise),
  providers: [
    CredentialsProvider({
      name: 'Admin Login',
      credentials: {
        email: { label: 'E-Mail', type: 'email' },
        ***REMOVED***: { label: 'Passwort', type: '***REMOVED***' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.***REMOVED***) {
          return null;
        }

        const client = await clientPromise;
        const db = client.db('swissqrbill');

        const admin = await db.collection('admins').findOne({
          email: credentials.email
        });

        if (!admin) {
          return null;
        }

        const isValid = await bcrypt.compare(credentials.***REMOVED***, admin.***REMOVED***Hash);

        if (!isValid) {
          return null;
        }

        return {
          id: admin._id.toString(),
          email: admin.email,
          name: admin.name,
          role: admin.role
        };
      }
    })
  ],
  session: {
    strategy: 'jwt'
  },
  pages: {
    signIn: '/admin/login'
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role;
      }
      return session;
    }
  }
});

export { handler as GET, handler as POST };
```

### 15.3 Admin Login Page

```tsx
// app/admin/login/page.tsx
'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [***REMOVED***, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const result = await signIn('credentials', {
      email,
      ***REMOVED***,
      redirect: false
    });

    setLoading(false);

    if (result?.error) {
      setError('Ungültige Anmeldedaten');
    } else {
      router.push('/admin');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">Admin Login</h1>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">E-Mail</label>
            <input
              type="email"
              required
              className="w-full border p-3 rounded"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@swissqrbill.ch"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2">Passwort</label>
            <input
              type="***REMOVED***"
              required
              className="w-full border p-3 rounded"
              value={***REMOVED***}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 rounded font-medium disabled:opacity-50"
          >
            {loading ? 'Anmelden...' : 'Anmelden'}
          </button>
        </form>
      </div>
    </div>
  );
}
```

### 15.4 Admin Middleware (Schutz aller Admin-Routen)

```typescript
// middleware.ts
import { withAuth } from 'next-auth/middleware';

export default withAuth({
  pages: {
    signIn: '/admin/login'
  }
});

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*']
};
```

### 15.5 Admin Layout mit Session

```tsx
// app/admin/layout.tsx
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';

export default async function AdminLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();

  if (!session) {
    redirect('/admin/login');
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navigation */}
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-8">
              <span className="font-bold text-xl">Swiss QR Bill Admin</span>
              <Link href="/admin" className="text-gray-600 hover:text-gray-900">
                Dashboard
              </Link>
              <Link href="/admin/licenses" className="text-gray-600 hover:text-gray-900">
                Lizenzen
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-500">{session.user?.email}</span>
              <Link
                href="/api/auth/signout"
                className="text-red-600 hover:text-red-800"
              >
                Abmelden
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-7xl mx-auto py-6">
        {children}
      </main>
    </div>
  );
}
```

### 15.6 Admin User erstellen (einmalig)

```typescript
// scripts/create-admin.ts
// Ausführen mit: npx ts-node scripts/create-admin.ts

import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';

async function createAdmin() {
  const client = new MongoClient(process.env.MONGODB_URI!);
  await client.connect();
  const db = client.db('swissqrbill');

  const email = 'admin@swissqrbill.ch';
  const ***REMOVED*** = 'SICHERES_PASSWORT_HIER';  // Ändern!

  const ***REMOVED***Hash = await bcrypt.hash(***REMOVED***, 12);

  await db.collection('admins').insertOne({
    email,
    ***REMOVED***Hash,
    name: 'Admin',
    role: 'admin',
    createdAt: new Date()
  });

  console.log('Admin erstellt:', email);
  await client.close();
}

createAdmin();
```

---

## 16. Automatische Lizenz-Erstellung & E-Mail Versand

### 16.1 Kompletter Stripe Webhook mit E-Mail

```typescript
// app/api/webhooks/stripe/route.ts
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getDb } from '@/lib/mongodb';
import crypto from 'crypto';
import { Resend } from 'resend';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const resend = new Resend(process.env.RESEND_API_KEY);

const planLimits: Record<string, number> = {
  free: 50,
  starter: 500,
  pro: 2000,
  business: 10000,
  enterprise: 999999
};

const planPrices: Record<string, string> = {
  [process.env.STRIPE_PRICE_STARTER!]: 'starter',
  [process.env.STRIPE_PRICE_PRO!]: 'pro',
  [process.env.STRIPE_PRICE_BUSINESS!]: 'business',
  [process.env.STRIPE_PRICE_ENTERPRISE!]: 'enterprise'
};

export async function POST(request: NextRequest) {
  const body = await request.text();
  const sig = request.headers.get('stripe-signature')!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message);
    return NextResponse.json({ error: err.message }, { status: 400 });
  }

  const db = await getDb();

  // Deduplizierung
  const existingEvent = await db.collection('stripeEvents').findOne({
    eventId: event.id
  });

  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  // Event speichern
  await db.collection('stripeEvents').insertOne({
    eventId: event.id,
    type: event.type,
    processed: false,
    createdAt: new Date(),
    data: event.data.object
  });

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(db, event.data.object as Stripe.Checkout.Session);
        break;

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(db, event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(db, event.data.object as Stripe.Subscription);
        break;

      case 'invoice.payment_failed':
        await handlePaymentFailed(db, event.data.object as Stripe.Invoice);
        break;
    }

    // Als verarbeitet markieren
    await db.collection('stripeEvents').updateOne(
      { eventId: event.id },
      { $set: { processed: true, processedAt: new Date() } }
    );

  } catch (error) {
    console.error('Webhook processing error:', error);
    await db.collection('stripeEvents').updateOne(
      { eventId: event.id },
      { $set: { error: String(error) } }
    );
  }

  return NextResponse.json({ received: true });
}

// ========================================
// CHECKOUT ABGESCHLOSSEN - NEUE LIZENZ
// ========================================
async function handleCheckoutCompleted(db: any, session: Stripe.Checkout.Session) {
  // Plan aus Metadata oder Price ID ermitteln
  let plan = session.metadata?.plan;

  if (!plan && session.subscription) {
    const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
    const priceId = subscription.items.data[0].price.id;
    plan = planPrices[priceId] || 'starter';
  }

  // API Key generieren
  const apiKey = `sqb_live_${crypto.randomBytes(16).toString('hex')}`;

  // Nächsten Monat berechnen
  const nextMonth = new Date();
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  nextMonth.setDate(1);
  nextMonth.setHours(0, 0, 0, 0);

  // Lizenz erstellen
  const license = {
    apiKey,
    email: session.customer_email!,
    plan: plan || 'starter',
    monthlyLimit: planLimits[plan || 'starter'],
    currentUsage: 0,
    usageResetAt: nextMonth,
    isActive: true,
    createdAt: new Date(),
    expiresAt: null,
    stripe: {
      customerId: session.customer as string,
      subscriptionId: session.subscription as string,
      subscriptionStatus: 'active',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false
    },
    metadata: {
      source: 'stripe',
      sessionId: session.id
    }
  };

  await db.collection('licenseKeys').insertOne(license);

  // ========================================
  // WILLKOMMENS-E-MAIL MIT API KEY SENDEN
  // ========================================
  await resend.emails.send({
    from: 'Swiss QR Bill <noreply@swissqrbill.ch>',
    to: session.customer_email!,
    subject: 'Dein Swiss QR Bill API Key ist bereit!',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #1a56db; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
          .api-key-box { background: #1f2937; color: #10b981; padding: 20px; border-radius: 8px; font-family: monospace; font-size: 14px; word-break: break-all; margin: 20px 0; }
          .info-box { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #e5e7eb; }
          .button { display: inline-block; background: #1a56db; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
          .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 30px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Willkommen bei Swiss QR Bill!</h1>
          </div>
          <div class="content">
            <p>Hallo,</p>
            <p>Vielen Dank für dein Abo! Dein API Key ist bereit und du kannst sofort loslegen.</p>

            <h3>Dein API Key:</h3>
            <div class="api-key-box">
              ${apiKey}
            </div>

            <div class="info-box">
              <h4>Dein Plan: ${plan?.toUpperCase()}</h4>
              <ul>
                <li><strong>Monatliches Limit:</strong> ${planLimits[plan || 'starter'].toLocaleString()} QR-Rechnungen</li>
                <li><strong>Status:</strong> Aktiv</li>
              </ul>
            </div>

            <h3>So verwendest du den API Key:</h3>
            <ol>
              <li>Öffne n8n und erstelle neue Credentials</li>
              <li>Wähle "Swiss Bill QR Code API"</li>
              <li>Füge deinen API Key ein</li>
              <li>Fertig! Du kannst jetzt QR-Rechnungen generieren</li>
            </ol>

            <a href="https://docs.swissqrbill.ch/quickstart" class="button">
              Zur Dokumentation
            </a>

            <div class="footer">
              <p>Bei Fragen erreichst du uns unter support@swissqrbill.ch</p>
              <p>Swiss QR Bill | Zürich, Schweiz</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `
  });

  console.log(`License created and email sent to ${session.customer_email}`);
}

// ========================================
// SUBSCRIPTION AKTUALISIERT (UPGRADE/DOWNGRADE)
// ========================================
async function handleSubscriptionUpdated(db: any, subscription: Stripe.Subscription) {
  const priceId = subscription.items.data[0].price.id;
  const plan = planPrices[priceId] || 'starter';

  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': subscription.id },
    {
      $set: {
        plan,
        monthlyLimit: planLimits[plan],
        'stripe.subscriptionStatus': subscription.status,
        'stripe.currentPeriodEnd': new Date(subscription.current_period_end * 1000),
        'stripe.cancelAtPeriodEnd': subscription.cancel_at_period_end
      }
    }
  );
}

// ========================================
// SUBSCRIPTION GELÖSCHT (KÜNDIGUNG)
// ========================================
async function handleSubscriptionDeleted(db: any, subscription: Stripe.Subscription) {
  const license = await db.collection('licenseKeys').findOne({
    'stripe.subscriptionId': subscription.id
  });

  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': subscription.id },
    {
      $set: {
        plan: 'free',
        monthlyLimit: 50,
        'stripe.subscriptionStatus': 'canceled',
        expiresAt: new Date(subscription.current_period_end * 1000)
      }
    }
  );

  // Kündigungs-E-Mail
  if (license) {
    await resend.emails.send({
      from: 'Swiss QR Bill <noreply@swissqrbill.ch>',
      to: license.email,
      subject: 'Dein Swiss QR Bill Abo wurde gekündigt',
      html: `
        <p>Hallo,</p>
        <p>Dein Abo wurde gekündigt. Du kannst den Service noch bis zum
        <strong>${new Date(subscription.current_period_end * 1000).toLocaleDateString('de-CH')}</strong>
        nutzen.</p>
        <p>Danach wird dein Account auf den Free-Plan (50 QR-Bills/Monat) umgestellt.</p>
        <p>Du kannst jederzeit wieder upgraden unter: https://swissqrbill.ch/pricing</p>
      `
    });
  }
}

// ========================================
// ZAHLUNG FEHLGESCHLAGEN
// ========================================
async function handlePaymentFailed(db: any, invoice: Stripe.Invoice) {
  if (!invoice.subscription) return;

  const license = await db.collection('licenseKeys').findOne({
    'stripe.subscriptionId': invoice.subscription
  });

  await db.collection('licenseKeys').updateOne(
    { 'stripe.subscriptionId': invoice.subscription },
    { $set: { 'stripe.subscriptionStatus': 'past_due' } }
  );

  if (license) {
    await resend.emails.send({
      from: 'Swiss QR Bill <noreply@swissqrbill.ch>',
      to: license.email,
      subject: 'Zahlung fehlgeschlagen - Aktion erforderlich',
      html: `
        <p>Hallo,</p>
        <p>Leider konnte deine letzte Zahlung nicht verarbeitet werden.</p>
        <p>Bitte aktualisiere deine Zahlungsmethode, um eine Unterbrechung des Services zu vermeiden:</p>
        <p><a href="https://swissqrbill.ch/billing">Zahlungsmethode aktualisieren</a></p>
      `
    });
  }
}
```

### 16.2 Environment Variables (komplett)

```bash
# .env.local / Vercel Environment

# MongoDB Atlas
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/swissqrbill

# Stripe
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
STRIPE_PRICE_STARTER=price_xxxxx
STRIPE_PRICE_PRO=price_xxxxx
STRIPE_PRICE_BUSINESS=price_xxxxx
STRIPE_PRICE_ENTERPRISE=price_xxxxx

# E-Mail (Resend)
RESEND_API_KEY=re_xxxxx

# NextAuth
NEXTAUTH_SECRET=random_secret_mindestens_32_zeichen
NEXTAUTH_URL=https://your-app.vercel.app

# Cron Jobs
CRON_SECRET=cron_secret_key
```

---

## 17. Zusammenfassung: Automatischer Ablauf

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         KUNDENABLAUF (vollautomatisch)                      │
└─────────────────────────────────────────────────────────────────────────────┘

1. KUNDE WÄHLT PLAN
   └── Pricing-Seite → Klickt auf "Pro Plan kaufen"

2. STRIPE CHECKOUT
   └── Weiterleitung zu Stripe → Kunde gibt Zahlungsdaten ein

3. ZAHLUNG ERFOLGREICH
   └── Stripe sendet Webhook "checkout.session.completed"

4. LIZENZ WIRD ERSTELLT
   └── API Key wird generiert → In MongoDB gespeichert

5. E-MAIL WIRD GESENDET
   └── Kunde erhält E-Mail mit API Key

6. KUNDE NUTZT SERVICE
   └── API Key in n8n eingeben → QR-Bills generieren

┌─────────────────────────────────────────────────────────────────────────────┐
│                            ADMIN-ABLAUF                                     │
└─────────────────────────────────────────────────────────────────────────────┘

1. LOGIN
   └── /admin/login → E-Mail + Passwort

2. DASHBOARD
   └── Übersicht: Lizenzen, MRR, Usage

3. LIZENZEN VERWALTEN
   └── Suchen, Filtern, Aktivieren/Deaktivieren, Manuell erstellen

4. KEINE MANUELLE ARBEIT NÖTIG
   └── Alles läuft automatisch via Stripe Webhooks
```
