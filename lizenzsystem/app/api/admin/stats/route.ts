import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { PRODUCTS, getPlanPrice } from '@/lib/products';

function isAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const adminKey = process.env.ADMIN_API_KEY || process.env.NEXT_PUBLIC_ADMIN_KEY;
  return authHeader === `Bearer ${adminKey}`;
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
    paidLicenses,
    licensesByPlan,
    licensesByProduct,
    licensesByStripeStatus,
    usageToday,
    usageThisMonth,
    usageByProduct,
    newLicensesThisWeek,
    recentUsage
  ] = await Promise.all([
    // Gesamt Lizenzen
    db.collection('licenseKeys').countDocuments(),

    // Aktive Lizenzen
    db.collection('licenseKeys').countDocuments({ isActive: true }),

    // Bezahlte Lizenzen (aktives Stripe Abo)
    db.collection('licenseKeys').countDocuments({ 'stripe.subscriptionStatus': 'active' }),

    // Lizenzen nach Plan
    db.collection('licenseKeys').aggregate([
      { $group: { _id: '$plan', count: { $sum: 1 } } }
    ]).toArray(),

    // Lizenzen nach Produkt/Node
    db.collection('licenseKeys').aggregate([
      { $group: { _id: '$productSlug', count: { $sum: 1 } } }
    ]).toArray(),

    // Lizenzen nach Stripe Status
    db.collection('licenseKeys').aggregate([
      {
        $group: {
          _id: { $ifNull: ['$stripe.subscriptionStatus', 'no_subscription'] },
          count: { $sum: 1 }
        }
      }
    ]).toArray(),

    // Usage heute
    db.collection('usageLogs').countDocuments({
      timestamp: { $gte: new Date(now.toDateString()) }
    }),

    // Usage diesen Monat
    db.collection('usageLogs').countDocuments({
      timestamp: { $gte: thirtyDaysAgo }
    }),

    // Usage nach Produkt
    db.collection('usageLogs').aggregate([
      { $match: { timestamp: { $gte: thirtyDaysAgo } } },
      { $group: { _id: '$productSlug', count: { $sum: 1 } } }
    ]).toArray(),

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

  // MRR berechnen (Monthly Recurring Revenue) - nur von aktiven Stripe Abos
  const paidLicensesList = await db.collection('licenseKeys').find({
    'stripe.subscriptionStatus': 'active'
  }).toArray();

  const mrr = paidLicensesList.reduce((total, license) => {
    const price = getPlanPrice(license.productSlug || 'swissqrbill', license.plan);
    return total + (price / 100); // Rappen zu CHF
  }, 0);

  // Revenue nach Produkt
  const revenueByProduct: Record<string, number> = {};
  for (const license of paidLicensesList) {
    const product = license.productSlug || 'swissqrbill';
    const price = getPlanPrice(product, license.plan) / 100;
    revenueByProduct[product] = (revenueByProduct[product] || 0) + price;
  }

  return NextResponse.json({
    overview: {
      totalLicenses,
      activeLicenses,
      inactiveLicenses: totalLicenses - activeLicenses,
      paidLicenses,
      unpaidLicenses: totalLicenses - paidLicenses,
      newLicensesThisWeek,
      mrr
    },
    usage: {
      today: usageToday,
      thisMonth: usageThisMonth,
      trend: recentUsage,
      byProduct: usageByProduct.reduce((acc, item) => {
        acc[item._id || 'unknown'] = item.count;
        return acc;
      }, {} as Record<string, number>)
    },
    licensesByPlan: licensesByPlan.reduce((acc, item) => {
      acc[item._id || 'unknown'] = item.count;
      return acc;
    }, {} as Record<string, number>),
    licensesByProduct: licensesByProduct.reduce((acc, item) => {
      acc[item._id || 'unknown'] = item.count;
      return acc;
    }, {} as Record<string, number>),
    stripeStatus: licensesByStripeStatus.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {} as Record<string, number>),
    revenueByProduct,
    products: PRODUCTS.map(p => ({ slug: p.slug, name: p.name, isActive: p.isActive }))
  });
}
