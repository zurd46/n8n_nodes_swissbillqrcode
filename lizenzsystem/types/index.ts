import { ObjectId } from 'mongodb';

// ========================================
// PRODUKTE / NODES
// ========================================
export interface Product {
  _id?: ObjectId;
  slug: string;                    // z.B. "swissqrbill", "invoice-generator", etc.
  name: string;                    // z.B. "Swiss QR Bill Node"
  description: string;
  apiKeyPrefix: string;            // z.B. "sqb", "inv", etc.
  isActive: boolean;
  createdAt: Date;
  plans: ProductPlan[];
}

export interface ProductPlan {
  id: string;                      // z.B. "free", "starter", "pro"
  name: string;
  monthlyLimit: number;
  priceMonthly: number;            // in CHF/Rappen
  stripePriceId?: string;          // Stripe Price ID
  features: string[];
}

// ========================================
// LIZENZEN
// ========================================
export interface License {
  _id?: ObjectId;
  apiKey: string;
  email: string;
  productSlug: string;             // Referenz zum Produkt
  plan: string;
  monthlyLimit: number;
  currentUsage: number;
  usageResetAt: Date;
  isActive: boolean;
  createdAt: Date;
  expiresAt?: Date | null;
  stripe?: StripeData | null;
  metadata?: Record<string, any>;
}

export interface StripeData {
  customerId: string;
  subscriptionId: string;
  subscriptionStatus: 'active' | 'past_due' | 'canceled' | 'unpaid' | 'trialing';
  currentPeriodEnd?: Date;
  cancelAtPeriodEnd: boolean;
}

// ========================================
// USAGE LOGS
// ========================================
export interface UsageLog {
  _id?: ObjectId;
  licenseKeyId: ObjectId;
  productSlug: string;
  timestamp: Date;
  action: string;
  success: boolean;
  metadata?: {
    ip?: string;
    userAgent?: string;
    country?: string;
    nodeVersion?: string;
  };
}

// ========================================
// ADMIN USERS
// ========================================
export interface Admin {
  _id?: ObjectId;
  email: string;
  ***REMOVED***Hash: string;
  name: string;
  role: 'admin' | 'superadmin';
  createdAt: Date;
  lastLogin?: Date;
}

// ========================================
// STRIPE EVENTS
// ========================================
export interface StripeEvent {
  _id?: ObjectId;
  eventId: string;
  type: string;
  processed: boolean;
  processedAt?: Date;
  data: any;
  error?: string;
  createdAt: Date;
}

// ========================================
// API RESPONSES
// ========================================
export interface ValidationResponse {
  valid: boolean;
  error?: string;
  message?: string;
  plan?: string;
  product?: string;
  remaining?: number;
  limit?: number;
  reset_at?: Date;
}

export interface StatsResponse {
  overview: {
    totalLicenses: number;
    activeLicenses: number;
    inactiveLicenses: number;
    newLicensesThisWeek: number;
    mrr: number;
  };
  usage: {
    today: number;
    thisMonth: number;
    trend: Array<{ _id: string; count: number }>;
  };
  licensesByPlan: Record<string, number>;
  licensesByProduct: Record<string, number>;
  revenueByProduct: Record<string, number>;
}
