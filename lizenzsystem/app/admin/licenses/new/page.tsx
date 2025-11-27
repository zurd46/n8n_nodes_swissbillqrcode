'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const PRODUCTS = [
  { slug: 'swissqrbill', name: 'Swiss QR Bill Node' }
  // Weitere Produkte hier hinzufügen
];

const PLANS = [
  { id: 'free', name: 'Free', limit: 50, price: '0 CHF' },
  { id: 'starter', name: 'Starter', limit: 500, price: '19 CHF' },
  { id: 'pro', name: 'Pro', limit: 2000, price: '49 CHF' },
  { id: 'business', name: 'Business', limit: 10000, price: '99 CHF' },
  { id: 'enterprise', name: 'Enterprise', limit: 999999, price: '249 CHF' }
];

export default function NewLicensePage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    productSlug: 'swissqrbill',
    plan: 'starter',
    monthlyLimit: 500,
    expiresAt: ''
  });
  const [createdLicense, setCreatedLicense] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/admin/licenses', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_ADMIN_KEY || ''}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Fehler beim Erstellen');
      }

      setCreatedLicense(data.license);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text);
  }

  // Erfolgsansicht
  if (createdLicense) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-green-50 border border-green-200 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-green-100 rounded-full p-2">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-green-800">
              Lizenz erfolgreich erstellt!
            </h2>
          </div>

          <div className="bg-white p-4 rounded-lg border mb-6">
            <p className="text-sm text-gray-500 mb-2">API Key:</p>
            <div className="flex items-center gap-2">
              <code className="text-lg font-mono bg-gray-100 p-3 rounded flex-1 break-all">
                {createdLicense.apiKey}
              </code>
              <button
                onClick={() => copyToClipboard(createdLicense.apiKey)}
                className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-lg"
                title="Kopieren"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-white p-4 rounded-lg border">
              <p className="text-sm text-gray-500">E-Mail</p>
              <p className="font-medium">{createdLicense.email}</p>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <p className="text-sm text-gray-500">Produkt</p>
              <p className="font-medium">{createdLicense.productSlug}</p>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <p className="text-sm text-gray-500">Plan</p>
              <p className="font-medium capitalize">{createdLicense.plan}</p>
            </div>
            <div className="bg-white p-4 rounded-lg border">
              <p className="text-sm text-gray-500">Monatliches Limit</p>
              <p className="font-medium">{createdLicense.monthlyLimit.toLocaleString()}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <button
              onClick={() => {
                setCreatedLicense(null);
                setFormData({
                  email: '',
                  productSlug: 'swissqrbill',
                  plan: 'starter',
                  monthlyLimit: 500,
                  expiresAt: ''
                });
              }}
              className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium"
            >
              Weitere Lizenz erstellen
            </button>
            <Link
              href="/admin/licenses"
              className="bg-gray-200 hover:bg-gray-300 px-6 py-3 rounded-lg font-medium"
            >
              Zur Übersicht
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/admin/licenses" className="text-blue-600 hover:text-blue-800 text-sm">
          ← Zurück zur Übersicht
        </Link>
      </div>

      <h1 className="text-3xl font-bold text-gray-900 mb-8">Neue Lizenz erstellen</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl shadow-sm border">
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            E-Mail *
          </label>
          <input
            type="email"
            required
            className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="kunde@example.com"
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Produkt / Node *
          </label>
          <select
            className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            value={formData.productSlug}
            onChange={(e) => setFormData({ ...formData, productSlug: e.target.value })}
          >
            {PRODUCTS.map(product => (
              <option key={product.slug} value={product.slug}>
                {product.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Plan *
          </label>
          <div className="grid grid-cols-1 gap-3">
            {PLANS.map(plan => (
              <label
                key={plan.id}
                className={`flex items-center justify-between p-4 border rounded-lg cursor-pointer transition-colors ${
                  formData.plan === plan.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="plan"
                    value={plan.id}
                    checked={formData.plan === plan.id}
                    onChange={(e) => setFormData({
                      ...formData,
                      plan: e.target.value,
                      monthlyLimit: plan.limit
                    })}
                    className="w-4 h-4 text-blue-600"
                  />
                  <div>
                    <span className="font-medium">{plan.name}</span>
                    <span className="text-sm text-gray-500 ml-2">
                      ({plan.limit.toLocaleString()} Requests/Monat)
                    </span>
                  </div>
                </div>
                <span className="font-medium text-gray-700">{plan.price}/Monat</span>
              </label>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Monatliches Limit (überschreiben)
          </label>
          <input
            type="number"
            className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            value={formData.monthlyLimit}
            onChange={(e) => setFormData({ ...formData, monthlyLimit: parseInt(e.target.value) || 0 })}
          />
          <p className="text-sm text-gray-500 mt-1">
            Standard für {formData.plan}: {PLANS.find(p => p.id === formData.plan)?.limit.toLocaleString()}
          </p>
        </div>

        <div className="mb-8">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Ablaufdatum (optional)
          </label>
          <input
            type="date"
            className="w-full border border-gray-300 p-3 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
            value={formData.expiresAt}
            onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
          />
          <p className="text-sm text-gray-500 mt-1">
            Leer lassen für unbegrenzten Zugang
          </p>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            {loading ? 'Erstelle...' : 'Lizenz erstellen'}
          </button>
          <Link
            href="/admin/licenses"
            className="bg-gray-200 hover:bg-gray-300 px-6 py-3 rounded-lg font-medium"
          >
            Abbrechen
          </Link>
        </div>
      </form>
    </div>
  );
}
