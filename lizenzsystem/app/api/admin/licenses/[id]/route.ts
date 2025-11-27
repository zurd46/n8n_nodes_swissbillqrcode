import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

function isAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const adminKey = process.env.ADMIN_API_KEY || process.env.NEXT_PUBLIC_ADMIN_KEY;
  return authHeader === `Bearer ${adminKey}`;
}

const planLimits: Record<string, number> = {
  free: 50,
  starter: 500,
  pro: 2000,
  business: 10000,
  enterprise: 999999
};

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
