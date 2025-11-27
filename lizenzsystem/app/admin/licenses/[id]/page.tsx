'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface License {
  _id: string;
  apiKey: string;
  email: string;
  productSlug: string;
  plan: string;
  monthlyLimit: number;
  currentUsage: number;
  usageResetAt: string;
  isActive: boolean;
  createdAt: string;
  expiresAt?: string;
  stripe?: {
    subscriptionStatus: string;
    customerId: string;
    subscriptionId: string;
    currentPeriodEnd?: string;
    cancelAtPeriodEnd: boolean;
  } | null;
  metadata?: Record<string, any>;
}

interface UsageStat {
  _id: string;
  count: number;
  successful: number;
}

export default function LicenseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [license, setLicense] = useState<License | null>(null);
  const [usageStats, setUsageStats] = useState<UsageStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({ plan: '', monthlyLimit: 0, isActive: true });

  useEffect(() => {
    fetchLicense();
  }, [params.id]);

  async function fetchLicense() {
    try {
      const res = await fetch(`/api/admin/licenses/${params.id}`, {
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`
        }
      });

      if (!res.ok) throw new Error('Not found');

      const data = await res.json();
      setLicense(data.license);
      setUsageStats(data.usageStats || []);
      setEditData({
        plan: data.license.plan,
        monthlyLimit: data.license.monthlyLimit,
        isActive: data.license.isActive
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate() {
    try {
      const res = await fetch(`/api/admin/licenses/${params.id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(editData)
      });

      if (!res.ok) throw new Error('Update failed');

      setEditing(false);
      fetchLicense();
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDelete(hard: boolean = false) {
    if (!confirm(hard ? 'Lizenz wirklich DAUERHAFT löschen?' : 'Lizenz deaktivieren?')) return;

    try {
      await fetch(`/api/admin/licenses/${params.id}${hard ? '?hard=true' : ''}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`
        }
      });

      router.push('/admin/licenses');
    } catch (err) {
      console.error(err);
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!license) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-bold text-gray-900 mb-2">Lizenz nicht gefunden</h2>
        <Link href="/admin/licenses" className="text-blue-600 hover:text-blue-800">
          Zurück zur Übersicht
        </Link>
      </div>
    );
  }

  const stripeStatusColors: Record<string, string> = {
    active: 'bg-green-100 text-green-800',
    past_due: 'bg-yellow-100 text-yellow-800',
    canceled: 'bg-red-100 text-red-800',
    unpaid: 'bg-red-100 text-red-800',
    trialing: 'bg-blue-100 text-blue-800'
  };

  return (
    <div>
      <div className="mb-6">
        <Link href="/admin/licenses" className="text-blue-600 hover:text-blue-800 text-sm">
          ← Zurück zur Übersicht
        </Link>
      </div>

      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{license.email}</h1>
          <p className="text-gray-500 mt-1">
            Erstellt am {new Date(license.createdAt).toLocaleDateString('de-CH')}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setEditing(!editing)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
          >
            {editing ? 'Abbrechen' : 'Bearbeiten'}
          </button>
          <button
            onClick={() => handleDelete(false)}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg"
          >
            Deaktivieren
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hauptinfo */}
        <div className="lg:col-span-2 space-y-6">
          {/* API Key */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h2 className="text-lg font-semibold mb-4">API Key</h2>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-gray-100 p-3 rounded font-mono text-sm break-all">
                {license.apiKey}
              </code>
              <button
                onClick={() => copyToClipboard(license.apiKey)}
                className="bg-gray-200 hover:bg-gray-300 p-3 rounded"
                title="Kopieren"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Lizenz Details */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h2 className="text-lg font-semibold mb-4">Lizenz Details</h2>

            {editing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Plan</label>
                  <select
                    className="w-full border border-gray-300 p-2 rounded"
                    value={editData.plan}
                    onChange={(e) => setEditData({ ...editData, plan: e.target.value })}
                  >
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="pro">Pro</option>
                    <option value="business">Business</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Monatliches Limit</label>
                  <input
                    type="number"
                    className="w-full border border-gray-300 p-2 rounded"
                    value={editData.monthlyLimit}
                    onChange={(e) => setEditData({ ...editData, monthlyLimit: parseInt(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={editData.isActive}
                      onChange={(e) => setEditData({ ...editData, isActive: e.target.checked })}
                    />
                    <span>Aktiv</span>
                  </label>
                </div>
                <button
                  onClick={handleUpdate}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded"
                >
                  Speichern
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Produkt</p>
                  <p className="font-medium">{license.productSlug || 'swissqrbill'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Plan</p>
                  <p className="font-medium capitalize">{license.plan}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <span className={`inline-block px-2 py-1 rounded text-sm ${
                    license.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                  }`}>
                    {license.isActive ? 'Aktiv' : 'Inaktiv'}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Ablaufdatum</p>
                  <p className="font-medium">
                    {license.expiresAt
                      ? new Date(license.expiresAt).toLocaleDateString('de-CH')
                      : 'Unbegrenzt'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Usage */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h2 className="text-lg font-semibold mb-4">Usage</h2>
            <div className="mb-4">
              <div className="flex justify-between text-sm mb-2">
                <span>{license.currentUsage.toLocaleString()} / {license.monthlyLimit.toLocaleString()}</span>
                <span>{Math.round((license.currentUsage / license.monthlyLimit) * 100)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div
                  className={`h-3 rounded-full ${
                    (license.currentUsage / license.monthlyLimit) > 0.9 ? 'bg-red-500' :
                    (license.currentUsage / license.monthlyLimit) > 0.7 ? 'bg-yellow-500' :
                    'bg-green-500'
                  }`}
                  style={{ width: `${Math.min(100, (license.currentUsage / license.monthlyLimit) * 100)}%` }}
                />
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Reset: {new Date(license.usageResetAt).toLocaleDateString('de-CH')}
              </p>
            </div>

            {/* Usage Chart */}
            {usageStats.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Letzte 30 Tage</h3>
                <div className="h-32 flex items-end gap-1">
                  {usageStats.map((day) => {
                    const maxCount = Math.max(...usageStats.map(d => d.count));
                    const height = maxCount > 0 ? (day.count / maxCount) * 100 : 0;
                    return (
                      <div
                        key={day._id}
                        className="bg-blue-500 flex-1 rounded-t"
                        style={{ height: `${Math.max(4, height)}%` }}
                        title={`${day._id}: ${day.count}`}
                      />
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Stripe Info */}
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h2 className="text-lg font-semibold mb-4">Stripe</h2>
            {license.stripe ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <span className={`inline-block px-2 py-1 rounded text-sm ${
                    stripeStatusColors[license.stripe.subscriptionStatus] || 'bg-gray-100'
                  }`}>
                    {license.stripe.subscriptionStatus}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Customer ID</p>
                  <code className="text-sm">{license.stripe.customerId}</code>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Subscription ID</p>
                  <code className="text-sm">{license.stripe.subscriptionId}</code>
                </div>
                {license.stripe.currentPeriodEnd && (
                  <div>
                    <p className="text-sm text-gray-500">Nächste Zahlung</p>
                    <p className="text-sm">
                      {new Date(license.stripe.currentPeriodEnd).toLocaleDateString('de-CH')}
                    </p>
                  </div>
                )}
                {license.stripe.cancelAtPeriodEnd && (
                  <div className="bg-yellow-50 p-2 rounded text-sm text-yellow-800">
                    Wird zum Periodenende gekündigt
                  </div>
                )}
                <a
                  href={`https://dashboard.stripe.com/customers/${license.stripe.customerId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded mt-4"
                >
                  In Stripe öffnen
                </a>
              </div>
            ) : (
              <p className="text-gray-500 text-sm">Kein Stripe Abo</p>
            )}
          </div>

          {/* Metadata */}
          {license.metadata && Object.keys(license.metadata).length > 0 && (
            <div className="bg-white p-6 rounded-lg shadow-sm border">
              <h2 className="text-lg font-semibold mb-4">Metadata</h2>
              <dl className="space-y-2 text-sm">
                {Object.entries(license.metadata).map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-gray-500">{key}</dt>
                    <dd className="font-medium">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* Danger Zone */}
          <div className="bg-red-50 p-6 rounded-lg border border-red-200">
            <h2 className="text-lg font-semibold text-red-800 mb-4">Danger Zone</h2>
            <button
              onClick={() => handleDelete(true)}
              className="w-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded"
            >
              Dauerhaft löschen
            </button>
            <p className="text-xs text-red-600 mt-2">
              Diese Aktion kann nicht rückgängig gemacht werden.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
