'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

interface License {
  _id: string;
  apiKey: string;
  email: string;
  productSlug: string;
  plan: string;
  monthlyLimit: number;
  currentUsage: number;
  isActive: boolean;
  createdAt: string;
  stripe?: {
    subscriptionStatus: string;
    customerId: string;
  } | null;
}

export default function LicensesPage() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 0 });
  const [filters, setFilters] = useState({
    email: '',
    plan: '',
    product: '',
    isActive: '',
    hasPaid: ''
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchLicenses();
  }, [filters, pagination.page]);

  async function fetchLicenses() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      if (filters.email) params.set('email', filters.email);
      if (filters.plan) params.set('plan', filters.plan);
      if (filters.product) params.set('product', filters.product);
      if (filters.isActive) params.set('isActive', filters.isActive);
      if (filters.hasPaid) params.set('hasPaid', filters.hasPaid);

      const res = await fetch(`/api/admin/licenses?${params}`, {
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`
        }
      });

      if (!res.ok) throw new Error('Failed to fetch');

      const data = await res.json();
      setLicenses(data.licenses);
      setPagination(prev => ({ ...prev, ...data.pagination }));
    } catch (err) {
      console.error('Error fetching licenses:', err);
    } finally {
      setLoading(false);
    }
  }

  async function toggleLicense(id: string, isActive: boolean) {
    try {
      await fetch(`/api/admin/licenses/${id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ isActive: !isActive })
      });
      fetchLicenses();
    } catch (err) {
      console.error('Error toggling license:', err);
    }
  }

  function copyToClipboard(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const planBadgeClass: Record<string, string> = {
    enterprise: 'badge-primary',
    business: 'badge-info',
    pro: 'badge-success',
    starter: 'badge-warning',
    free: 'badge-neutral'
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Lizenzen</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Verwalte alle API-Lizenzen</p>
        </div>
        <Link href="/admin/licenses/new" className="btn-primary flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Neue Lizenz
        </Link>
      </div>

      {/* Filter */}
      <div className="card p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input
            type="text"
            placeholder="E-Mail suchen..."
            className="input"
            value={filters.email}
            onChange={(e) => setFilters({ ...filters, email: e.target.value })}
          />
          <select
            className="select"
            value={filters.product}
            onChange={(e) => setFilters({ ...filters, product: e.target.value })}
          >
            <option value="">Alle Produkte</option>
            <option value="swissqrbill">Swiss QR Bill</option>
          </select>
          <select
            className="select"
            value={filters.plan}
            onChange={(e) => setFilters({ ...filters, plan: e.target.value })}
          >
            <option value="">Alle Pläne</option>
            <option value="free">Free</option>
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
            <option value="business">Business</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <select
            className="select"
            value={filters.hasPaid}
            onChange={(e) => setFilters({ ...filters, hasPaid: e.target.value })}
          >
            <option value="">Alle Zahlungen</option>
            <option value="true">Bezahlt</option>
            <option value="false">Nicht bezahlt</option>
          </select>
          <select
            className="select"
            value={filters.isActive}
            onChange={(e) => setFilters({ ...filters, isActive: e.target.value })}
          >
            <option value="">Alle Status</option>
            <option value="true">Aktiv</option>
            <option value="false">Inaktiv</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="table-container">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="spinner"></div>
          </div>
        ) : licenses.length === 0 ? (
          <div className="text-center py-16">
            <svg className="w-16 h-16 mx-auto mb-4" style={{ color: 'var(--text-soft)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
            </svg>
            <p style={{ color: 'var(--text-muted)' }}>Keine Lizenzen gefunden</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                  <th className="table-header">E-Mail / API Key</th>
                  <th className="table-header">Produkt</th>
                  <th className="table-header">Plan</th>
                  <th className="table-header">Stripe</th>
                  <th className="table-header">Usage</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Erstellt</th>
                  <th className="table-header">Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {licenses.map((license) => (
                  <tr key={license._id} className="table-row">
                    <td className="table-cell">
                      <div>
                        <div className="font-medium" style={{ color: 'var(--text-primary)' }}>{license.email}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <code className="text-xs px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--n8n-primary)' }}>
                            {license.apiKey.substring(0, 20)}...
                          </code>
                          <button
                            onClick={() => copyToClipboard(license.apiKey, license._id)}
                            className="p-1 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
                            title="API Key kopieren"
                          >
                            {copiedId === license._id ? (
                              <svg className="w-4 h-4 text-[#10b981]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" style={{ color: 'var(--text-muted)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            )}
                          </button>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">
                      <span className="text-sm" style={{ color: 'var(--text-primary)' }}>{license.productSlug || 'swissqrbill'}</span>
                    </td>
                    <td className="table-cell">
                      <span className={planBadgeClass[license.plan] || 'badge-neutral'}>
                        {license.plan}
                      </span>
                    </td>
                    <td className="table-cell">
                      {license.stripe?.subscriptionStatus ? (
                        <span className={`${
                          license.stripe.subscriptionStatus === 'active' ? 'badge-success' :
                          license.stripe.subscriptionStatus === 'past_due' ? 'badge-warning' :
                          license.stripe.subscriptionStatus === 'trialing' ? 'badge-info' :
                          'badge-error'
                        }`}>
                          {license.stripe.subscriptionStatus}
                        </span>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--text-soft)' }}>Kein Abo</span>
                      )}
                    </td>
                    <td className="table-cell">
                      <div className="w-28">
                        <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                          <span>{license.currentUsage}</span>
                          <span>{license.monthlyLimit}</span>
                        </div>
                        <div className="progress-bar h-1.5">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${Math.min(100, (license.currentUsage / license.monthlyLimit) * 100)}%`,
                              backgroundColor: (license.currentUsage / license.monthlyLimit) > 0.9 ? '#ef4444' :
                                (license.currentUsage / license.monthlyLimit) > 0.7 ? '#f59e0b' : '#10b981'
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="table-cell">
                      <span className={license.isActive ? 'badge-success' : 'badge-error'}>
                        {license.isActive ? 'Aktiv' : 'Inaktiv'}
                      </span>
                    </td>
                    <td className="table-cell">
                      <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
                        {new Date(license.createdAt).toLocaleDateString('de-CH')}
                      </span>
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/licenses/${license._id}`}
                          className="btn-ghost text-sm py-1 px-2"
                        >
                          Details
                        </Link>
                        <button
                          onClick={() => toggleLicense(license._id, license.isActive)}
                          className={`text-sm py-1 px-2 rounded transition-colors ${
                            license.isActive
                              ? 'text-[#ef4444] hover:bg-[rgba(239,68,68,0.1)]'
                              : 'text-[#10b981] hover:bg-[rgba(16,185,129,0.1)]'
                          }`}
                        >
                          {license.isActive ? 'Deaktivieren' : 'Aktivieren'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="px-4 py-3 flex items-center justify-between" style={{ borderTop: '1px solid var(--border-color)' }}>
            <div className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {pagination.total} Lizenzen insgesamt
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPagination(p => ({ ...p, page: Math.max(1, p.page - 1) }))}
                disabled={pagination.page === 1}
                className="btn-secondary text-sm py-1 disabled:opacity-50"
              >
                Zurück
              </button>
              <span className="px-3 text-sm" style={{ color: 'var(--text-muted)' }}>
                Seite {pagination.page} von {pagination.pages}
              </span>
              <button
                onClick={() => setPagination(p => ({ ...p, page: Math.min(p.pages, p.page + 1) }))}
                disabled={pagination.page === pagination.pages}
                className="btn-secondary text-sm py-1 disabled:opacity-50"
              >
                Weiter
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
