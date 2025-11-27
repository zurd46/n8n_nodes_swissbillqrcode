import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';

export const runtime = 'nodejs';

// Vercel Cron: Jeden 1. des Monats um 00:00 UTC
// In vercel.json: { "crons": [{ "path": "/api/cron/reset-usage", "schedule": "0 0 1 * *" }] }

export async function GET(request: NextRequest) {
  // Cron Secret prüfen (Sicherheit)
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = await getDb();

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

    console.log(`Usage reset completed: ${result.modifiedCount} licenses updated`);

    return NextResponse.json({
      success: true,
      updatedCount: result.modifiedCount,
      nextReset: nextMonth
    });
  } catch (error) {
    console.error('Usage reset error:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
