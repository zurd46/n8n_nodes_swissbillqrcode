'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Stats {
  overview: {
    totalLicenses: number;
    activeLicenses: number;
    inactiveLicenses: number;
    paidLicenses: number;
    unpaidLicenses: number;
    newLicensesThisWeek: number;
    mrr: number;
  };
  usage: {
    today: number;
    thisMonth: number;
    trend: Array<{ _id: string; count: number }>;
    byProduct: Record<string, number>;
  };
  licensesByPlan: Record<string, number>;
  licensesByProduct: Record<string, number>;
  stripeStatus: Record<string, number>;
  revenueByProduct: Record<string, number>;
  products: Array<{ slug: string; name: string; isActive: boolean }>;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchStats();
  }, []);

  async function fetchStats() {
    try {
      const res = await fetch('/api/admin/stats', {
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`
        }
      });

      if (!res.ok) throw new Error('Failed to fetch stats');

      const data = await res.json();
      setStats(data);
    } catch (err) {
      setError('Fehler beim Laden der Statistiken');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="card p-6 border-l-4 border-l-[var(--n8n-error)]">
        <p style={{ color: 'var(--n8n-error)' }}>{error || 'Keine Daten verfügbar'}</p>
      </div>
    );
  }

  const stripeStatusLabels: Record<string, string> = {
    active: 'Bezahlt',
    past_due: 'Überfällig',
    canceled: 'Gekündigt',
    unpaid: 'Unbezahlt',
    trialing: 'Trial',
    no_subscription: 'Kein Abo'
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Dashboard</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Übersicht über alle Lizenzen und Umsätze</p>
        </div>
        <Link href="/admin/licenses/new" className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Neue Lizenz
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Gesamt Lizenzen</p>
              <p className="stat-value mt-1">{stats.overview.totalLicenses}</p>
            </div>
            <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(255, 109, 90, 0.1)' }}>
              <svg className="w-6 h-6 text-[#ff6d5a]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
              </svg>
            </div>
          </div>
          <p className="text-xs mt-2" style={{ color: 'var(--text-soft)' }}>
            {stats.overview.activeLicenses} aktiv · {stats.overview.inactiveLicenses} inaktiv
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Bezahlte Kunden</p>
              <p className="stat-value mt-1 text-[#10b981]">{stats.overview.paidLicenses}</p>
            </div>
            <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)' }}>
              <svg className="w-6 h-6 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <p className="text-xs mt-2" style={{ color: 'var(--text-soft)' }}>
            {stats.overview.unpaidLicenses} ohne aktives Abo
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">Neue diese Woche</p>
              <p className="stat-value mt-1 text-[#3b82f6]">{stats.overview.newLicensesThisWeek}</p>
            </div>
            <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(59, 130, 246, 0.1)' }}>
              <svg className="w-6 h-6 text-[#3b82f6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
              </svg>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">MRR</p>
              <p className="stat-value mt-1">{stats.overview.mrr.toFixed(0)} <span className="text-lg font-normal" style={{ color: 'var(--text-muted)' }}>CHF</span></p>
            </div>
            <div className="w-12 h-12 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(168, 85, 247, 0.1)' }}>
              <svg className="w-6 h-6 text-[#a855f7]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Stripe Status */}
      <div className="card p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Zahlungsstatus</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {Object.entries(stats.stripeStatus).map(([status, count]) => (
            <div key={status} className="text-center p-4 rounded-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
              <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                status === 'active' ? 'badge-success' :
                status === 'past_due' ? 'badge-warning' :
                status === 'canceled' || status === 'unpaid' ? 'badge-error' :
                status === 'trialing' ? 'badge-info' :
                'badge-neutral'
              }`}>
                {stripeStatusLabels[status] || status}
              </span>
              <p className="text-2xl font-bold mt-2" style={{ color: 'var(--text-primary)' }}>{count}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Lizenzen nach Produkt */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Lizenzen nach Produkt</h2>
          {Object.keys(stats.licensesByProduct).length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>Keine Daten</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(stats.licensesByProduct).map(([product, count]) => {
                const productInfo = stats.products.find(p => p.slug === product);
                const usage = stats.usage.byProduct[product] || 0;
                const revenue = stats.revenueByProduct[product] || 0;
                return (
                  <div key={product} className="p-4 rounded-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium" style={{ color: 'var(--text-primary)' }}>{productInfo?.name || product}</h3>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-soft)' }}>{product}</p>
                      </div>
                      <span className="text-2xl font-bold text-[#ff6d5a]">{count}</span>
                    </div>
                    <div className="flex gap-6 mt-3 text-sm">
                      <span style={{ color: 'var(--text-muted)' }}>
                        Usage: <span className="font-medium" style={{ color: 'var(--text-primary)' }}>{usage.toLocaleString()}</span>
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        Revenue: <span className="font-medium text-[#10b981]">{revenue.toFixed(0)} CHF</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Lizenzen nach Plan */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Lizenzen nach Plan</h2>
          <div className="space-y-4">
            {['enterprise', 'business', 'pro', 'starter', 'free'].map(plan => {
              const count = stats.licensesByPlan[plan] || 0;
              const total = stats.overview.totalLicenses || 1;
              const percentage = (count / total) * 100;
              const colors: Record<string, string> = {
                enterprise: '#a855f7',
                business: '#3b82f6',
                pro: '#10b981',
                starter: '#f59e0b',
                free: '#6b7280'
              };
              return (
                <div key={plan}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="capitalize font-medium" style={{ color: 'var(--text-primary)' }}>{plan}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{count}</span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${percentage}%`, backgroundColor: colors[plan] }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Usage Chart */}
      <div className="card p-6 mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>API Usage</h2>
          <div className="flex gap-4 text-sm" style={{ color: 'var(--text-muted)' }}>
            <span>Heute: <strong style={{ color: 'var(--text-primary)' }}>{stats.usage.today.toLocaleString()}</strong></span>
            <span>30 Tage: <strong style={{ color: 'var(--text-primary)' }}>{stats.usage.thisMonth.toLocaleString()}</strong></span>
          </div>
        </div>
        <div className="h-48 flex items-end gap-1">
          {stats.usage.trend.length === 0 ? (
            <p className="w-full text-center" style={{ color: 'var(--text-muted)' }}>Keine Usage-Daten</p>
          ) : (
            stats.usage.trend.map((day) => {
              const maxCount = Math.max(...stats.usage.trend.map(d => d.count));
              const height = maxCount > 0 ? (day.count / maxCount) * 100 : 0;
              return (
                <div
                  key={day._id}
                  className="chart-bar flex-1"
                  style={{ height: `${Math.max(4, height)}%` }}
                  title={`${day._id}: ${day.count} Requests`}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link href="/admin/licenses" className="btn-secondary">
          Alle Lizenzen anzeigen
        </Link>
        <Link href="/admin/products" className="btn-secondary">
          Produkte verwalten
        </Link>
      </div>
    </div>
  );
}
