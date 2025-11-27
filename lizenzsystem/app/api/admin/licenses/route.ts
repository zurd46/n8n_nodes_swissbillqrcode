import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import crypto from 'crypto';

// Admin Auth Check
function isAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  return authHeader === `Bearer ${process.env.ADMIN_API_KEY}`;
}

const planLimits: Record<string, number> = {
  free: 50,
  starter: 500,
  pro: 2000,
  business: 10000,
  enterprise: 999999
};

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
