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
