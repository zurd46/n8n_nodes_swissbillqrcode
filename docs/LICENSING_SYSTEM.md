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
