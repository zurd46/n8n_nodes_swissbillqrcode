import { Product, ProductPlan } from '@/types';

// ========================================
// STANDARD-PLÄNE (können pro Produkt überschrieben werden)
// ========================================
export const DEFAULT_PLANS: ProductPlan[] = [
  {
    id: 'free',
    name: 'Free',
    monthlyLimit: 50,
    priceMonthly: 0,
    features: ['50 Requests/Monat', 'Basis-Support']
  },
  {
    id: 'starter',
    name: 'Starter',
    monthlyLimit: 500,
    priceMonthly: 1900, // 19.00 CHF in Rappen
    features: ['500 Requests/Monat', 'E-Mail Support', 'Kein Wasserzeichen']
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyLimit: 2000,
    priceMonthly: 4900,
    features: ['2.000 Requests/Monat', 'Priority Support', 'API Analytics']
  },
  {
    id: 'business',
    name: 'Business',
    monthlyLimit: 10000,
    priceMonthly: 9900,
    features: ['10.000 Requests/Monat', 'Telefon Support', 'SLA 99.9%']
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    monthlyLimit: 999999,
    priceMonthly: 24900,
    features: ['Unlimited Requests', 'Dedicated Support', 'Custom Features']
  }
];

// ========================================
// VERFÜGBARE PRODUKTE/NODES
// ========================================
export const PRODUCTS: Product[] = [
  {
    slug: 'swissqrbill',
    name: 'Swiss QR Bill Node',
    description: 'Generiere Schweizer QR-Rechnungen in n8n',
    apiKeyPrefix: 'sqb',
    isActive: true,
    createdAt: new Date(),
    plans: DEFAULT_PLANS
  },
  // Weitere Produkte können hier hinzugefügt werden:
  // {
  //   slug: 'invoice-generator',
  //   name: 'Invoice Generator Node',
  //   description: 'Erstelle professionelle Rechnungen',
  //   apiKeyPrefix: 'inv',
  //   isActive: true,
  //   createdAt: new Date(),
  //   plans: DEFAULT_PLANS
  // },
];

// ========================================
// HELPER FUNKTIONEN
// ========================================
export function getProduct(slug: string): Product | undefined {
  return PRODUCTS.find(p => p.slug === slug);
}

export function getProductPlan(productSlug: string, planId: string): ProductPlan | undefined {
  const product = getProduct(productSlug);
  if (!product) return undefined;
  return product.plans.find(p => p.id === planId);
}

export function getPlanLimit(productSlug: string, planId: string): number {
  const plan = getProductPlan(productSlug, planId);
  return plan?.monthlyLimit || 50;
}

export function getPlanPrice(productSlug: string, planId: string): number {
  const plan = getProductPlan(productSlug, planId);
  return plan?.priceMonthly || 0;
}

export function generateApiKey(productSlug: string, environment: 'live' | 'test' = 'live'): string {
  const product = getProduct(productSlug);
  const prefix = product?.apiKeyPrefix || 'api';
  const crypto = require('crypto');
  const randomPart = crypto.randomBytes(16).toString('hex');
  return `${prefix}_${environment}_${randomPart}`;
}

export function getProductFromApiKey(apiKey: string): string | null {
  const prefix = apiKey.split('_')[0];
  const product = PRODUCTS.find(p => p.apiKeyPrefix === prefix);
  return product?.slug || null;
}
