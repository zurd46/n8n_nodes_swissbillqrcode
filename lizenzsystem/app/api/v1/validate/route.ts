import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { getProductFromApiKey, getProduct } from '@/lib/products';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { api_key, action, product } = body;

    if (!api_key) {
      return NextResponse.json(
        { valid: false, error: 'MISSING_KEY', message: 'API key is required' },
        { status: 400 }
      );
    }

    // Produkt aus API Key oder Request ermitteln
    const productSlug = product || getProductFromApiKey(api_key);
    const productInfo = productSlug ? getProduct(productSlug) : null;

    const db = await getDb();

    // Lizenz suchen
    const license = await db.collection('licenseKeys').findOne({ apiKey: api_key });

    if (!license) {
      return NextResponse.json(
        { valid: false, error: 'INVALID_KEY', message: 'API key does not exist' },
        { status: 401 }
      );
    }

    // Prüfen ob aktiv
    if (!license.isActive) {
      return NextResponse.json(
        { valid: false, error: 'KEY_DISABLED', message: 'API key has been disabled' },
        { status: 403 }
      );
    }

    // Prüfen ob abgelaufen
    if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
      return NextResponse.json(
        { valid: false, error: 'KEY_EXPIRED', message: 'License has expired' },
        { status: 403 }
      );
    }

    // Prüfen ob Stripe Subscription aktiv ist
    if (license.stripe?.subscriptionStatus &&
        !['active', 'trialing'].includes(license.stripe.subscriptionStatus)) {
      return NextResponse.json(
        {
          valid: false,
          error: 'SUBSCRIPTION_INACTIVE',
          message: `Subscription status: ${license.stripe.subscriptionStatus}`
        },
        { status: 403 }
      );
    }

    // Prüfen ob Limit erreicht
    const remaining = license.monthlyLimit - license.currentUsage;
    if (remaining <= 0) {
      return NextResponse.json(
        {
          valid: false,
          error: 'LIMIT_EXCEEDED',
          message: 'Monthly limit reached. Upgrade your plan or wait until reset.',
          reset_at: license.usageResetAt
        },
        { status: 429 }
      );
    }

    // Usage inkrementieren (nur wenn action != test_connection)
    if (action && action !== 'test_connection') {
      await db.collection('licenseKeys').updateOne(
        { _id: license._id },
        { $inc: { currentUsage: 1 } }
      );

      // Usage Log erstellen
      await db.collection('usageLogs').insertOne({
        licenseKeyId: license._id,
        productSlug: license.productSlug || productSlug,
        timestamp: new Date(),
        action: action || 'unknown',
        success: true,
        metadata: {
          ip: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip'),
          userAgent: request.headers.get('user-agent'),
          country: request.headers.get('x-vercel-ip-country'),
          nodeVersion: request.headers.get('x-node-version')
        }
      });
    }

    // Erfolgreiche Validierung
    return NextResponse.json({
      valid: true,
      plan: license.plan,
      product: license.productSlug || productSlug,
      productName: productInfo?.name,
      remaining: remaining - (action && action !== 'test_connection' ? 1 : 0),
      limit: license.monthlyLimit,
      reset_at: license.usageResetAt
    });

  } catch (error) {
    console.error('Validation error:', error);
    return NextResponse.json(
      { valid: false, error: 'INTERNAL_ERROR', message: 'An error occurred' },
      { status: 500 }
    );
  }
}
