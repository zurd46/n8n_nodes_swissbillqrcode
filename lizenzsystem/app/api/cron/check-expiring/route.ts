import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { Resend } from 'resend';

export const runtime = 'nodejs';

const resend = new Resend(process.env.RESEND_API_KEY);

// Vercel Cron: Täglich um 09:00 UTC
// In vercel.json: { "crons": [{ "path": "/api/cron/check-expiring", "schedule": "0 9 * * *" }] }

export async function GET(request: NextRequest) {
  // Cron Secret prüfen (Sicherheit)
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const db = await getDb();

    const now = new Date();
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Lizenzen die in 7 Tagen ablaufen
    const expiringSoon = await db.collection('licenseKeys').find({
      expiresAt: { $gte: now, $lte: sevenDaysLater },
      isActive: true
    }).toArray();

    let emailsSent = 0;

    for (const license of expiringSoon) {
      try {
        await resend.emails.send({
          from: 'Swiss QR Bill <noreply@swissqrbill.ch>',
          to: license.email,
          subject: 'Deine Swiss QR Bill Lizenz läuft bald ab',
          html: `
            <p>Hallo,</p>
            <p>Deine Swiss QR Bill Lizenz läuft am
            <strong>${new Date(license.expiresAt).toLocaleDateString('de-CH')}</strong> ab.</p>
            <p>Um weiterhin QR-Rechnungen zu generieren, verlängere dein Abo:</p>
            <p><a href="https://swissqrbill.ch/pricing">Jetzt verlängern</a></p>
            <p>Bei Fragen erreichst du uns unter support@swissqrbill.ch</p>
          `
        });
        emailsSent++;
      } catch (emailError) {
        console.error(`Failed to send email to ${license.email}:`, emailError);
      }
    }

    // Auch Subscriptions prüfen, die bald auslaufen (cancel_at_period_end = true)
    const cancelingSoon = await db.collection('licenseKeys').find({
      'stripe.cancelAtPeriodEnd': true,
      'stripe.currentPeriodEnd': { $gte: now, $lte: sevenDaysLater },
      isActive: true
    }).toArray();

    for (const license of cancelingSoon) {
      try {
        await resend.emails.send({
          from: 'Swiss QR Bill <noreply@swissqrbill.ch>',
          to: license.email,
          subject: 'Dein Swiss QR Bill Abo endet bald',
          html: `
            <p>Hallo,</p>
            <p>Dein Swiss QR Bill Abo endet am
            <strong>${new Date(license.stripe.currentPeriodEnd).toLocaleDateString('de-CH')}</strong>.</p>
            <p>Nach diesem Datum wird dein Account auf den Free-Plan (50 QR-Bills/Monat) umgestellt.</p>
            <p>Möchtest du dein Abo doch behalten? Reaktiviere es hier:</p>
            <p><a href="https://swissqrbill.ch/billing">Abo reaktivieren</a></p>
          `
        });
        emailsSent++;
      } catch (emailError) {
        console.error(`Failed to send email to ${license.email}:`, emailError);
      }
    }

    console.log(`Expiring check completed: ${emailsSent} emails sent`);

    return NextResponse.json({
      success: true,
      expiringCount: expiringSoon.length,
      cancelingCount: cancelingSoon.length,
      emailsSent
    });
  } catch (error) {
    console.error('Expiring check error:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
