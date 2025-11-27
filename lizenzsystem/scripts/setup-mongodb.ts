/**
 * MongoDB Indexes erstellen
 *
 * Ausführen mit:
 * npx ts-node scripts/setup-mongodb.ts
 */

import { MongoClient } from 'mongodb';

async function setupIndexes() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('MONGODB_URI nicht gesetzt!');
    process.exit(1);
  }

  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    console.log('Mit MongoDB verbunden...');

    const db = client.db('swissqrbill');

    console.log('Erstelle Indexes...');

    // License Keys Indexes
    await db.collection('licenseKeys').createIndex({ apiKey: 1 }, { unique: true });
    await db.collection('licenseKeys').createIndex({ email: 1 });
    await db.collection('licenseKeys').createIndex({ productSlug: 1 });
    await db.collection('licenseKeys').createIndex({ 'stripe.customerId': 1 });
    await db.collection('licenseKeys').createIndex({ 'stripe.subscriptionId': 1 });
    await db.collection('licenseKeys').createIndex({ 'stripe.subscriptionStatus': 1 });
    await db.collection('licenseKeys').createIndex({ usageResetAt: 1 });
    await db.collection('licenseKeys').createIndex({ isActive: 1 });
    await db.collection('licenseKeys').createIndex({ createdAt: -1 });

    // Usage Logs Indexes
    await db.collection('usageLogs').createIndex({ licenseKeyId: 1, timestamp: -1 });
    await db.collection('usageLogs').createIndex({ productSlug: 1, timestamp: -1 });
    await db.collection('usageLogs').createIndex(
      { timestamp: 1 },
      { expireAfterSeconds: 7776000 } // 90 Tage TTL
    );

    // Stripe Events Indexes
    await db.collection('stripeEvents').createIndex({ eventId: 1 }, { unique: true });
    await db.collection('stripeEvents').createIndex({ type: 1, processed: 1 });

    // Admins Indexes
    await db.collection('admins').createIndex({ email: 1 }, { unique: true });

    console.log('');
    console.log('✅ Alle Indexes erfolgreich erstellt!');
    console.log('');
    console.log('Erstellte Collections:');
    console.log('  - licenseKeys');
    console.log('  - usageLogs (mit 90 Tage TTL)');
    console.log('  - stripeEvents');
    console.log('  - admins');

  } catch (error) {
    console.error('Fehler:', error);
  } finally {
    await client.close();
  }
}

setupIndexes();
