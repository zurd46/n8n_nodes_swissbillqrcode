'use client';

import { useEffect, useState } from 'react';

interface Product {
  slug: string;
  name: string;
  isActive: boolean;
}

interface Stats {
  licensesByProduct: Record<string, number>;
  usage: {
    byProduct: Record<string, number>;
  };
  revenueByProduct: Record<string, number>;
  products: Product[];
}

export default function ProductsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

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

      if (!res.ok) throw new Error('Failed to fetch');

      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!stats) {
    return <div className="text-red-600">Fehler beim Laden</div>;
  }

  return (
    <div>
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Produkte / Nodes</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.products.map(product => {
          const licenses = stats.licensesByProduct[product.slug] || 0;
          const usage = stats.usage.byProduct[product.slug] || 0;
          const revenue = stats.revenueByProduct[product.slug] || 0;

          return (
            <div key={product.slug} className="bg-white p-6 rounded-xl shadow-sm border">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{product.name}</h2>
                  <p className="text-sm text-gray-500">{product.slug}</p>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  product.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  {product.isActive ? 'Aktiv' : 'Inaktiv'}
                </span>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Lizenzen</span>
                  <span className="text-2xl font-bold">{licenses}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Usage (30 Tage)</span>
                  <span className="text-lg font-semibold">{usage.toLocaleString()}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-gray-500">MRR</span>
                  <span className="text-lg font-semibold text-green-600">{revenue.toFixed(2)} CHF</span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t">
                <a
                  href={`/admin/licenses?product=${product.slug}`}
                  className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                >
                  Lizenzen anzeigen →
                </a>
              </div>
            </div>
          );
        })}

        {/* Neues Produkt hinzufügen Card */}
        <div className="bg-gray-50 p-6 rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mb-4">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </div>
          <h3 className="font-medium text-gray-700 mb-2">Neues Produkt</h3>
          <p className="text-sm text-gray-500 mb-4">
            Produkte werden in <code>lib/products.ts</code> konfiguriert
          </p>
          <a
            href="https://github.com/your-repo/lizenzsystem#neues-produkt-hinzufügen"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            Dokumentation →
          </a>
        </div>
      </div>

      {/* Info Box */}
      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="font-semibold text-blue-900 mb-2">Wie funktioniert Multi-Produkt?</h3>
        <ul className="text-sm text-blue-800 space-y-2">
          <li>• Jedes Produkt hat einen eindeutigen <strong>slug</strong> und <strong>apiKeyPrefix</strong></li>
          <li>• API Keys werden automatisch mit dem Prefix generiert (z.B. <code>sqb_live_xxx</code>)</li>
          <li>• Lizenzen sind immer an ein spezifisches Produkt gebunden</li>
          <li>• Stripe Preise können pro Produkt unterschiedlich sein</li>
          <li>• Usage und Revenue werden pro Produkt getrackt</li>
        </ul>
      </div>
    </div>
  );
}
