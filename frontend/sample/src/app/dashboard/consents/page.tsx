// UI-only — real consent lifecycle fields from backend/core/src/db/schema.ts's
// `consents` table (purpose, fiTypes, fromDate/toDate, expiryAt, status).
import { PixelDot } from '@/components/PixelDot';

const CONSENTS = [
  {
    bank: 'HDFC Bank',
    masked: '•••• 4821',
    purpose: 'Personal finance management',
    fiTypes: ['DEPOSIT'],
    range: '01 Jan 2020 — 10 Sep 2026',
    expiry: '10 Sep 2027',
    status: 'ACTIVE' as const,
  },
  {
    bank: 'ICICI Bank',
    masked: '•••• 1190',
    purpose: 'Personal finance management',
    fiTypes: ['DEPOSIT'],
    range: '01 Jan 2020 — 10 Sep 2026',
    expiry: '10 Sep 2027',
    status: 'ACTIVE' as const,
  },
];

export default function ConsentsPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950">Consent manager</h1>
        <p className="text-sm text-gray-500 mt-1">
          Every consent is RBI Account-Aggregator scoped — exactly what&apos;s shared, for how long. Revoke anytime.
        </p>
      </div>

      <div className="space-y-4">
        {CONSENTS.map((c) => (
          <div key={c.bank} className="bg-white border border-city-border rounded-2xl p-5">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-subtle border border-brand/30 flex items-center justify-center font-bold text-brand-dark text-xs">
                  {c.bank.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <span className="text-sm font-semibold text-gray-900 block">{c.bank}</span>
                  <span className="text-[11px] font-mono text-gray-400">{c.masked}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-mint text-[11px] font-mono font-medium text-brand-dark border border-brand/30">
                <PixelDot className="bg-brand" />
                {c.status}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-t border-city-border pt-4">
              <div>
                <span className="text-gray-400 font-mono block mb-0.5">Purpose</span>
                <span className="text-gray-800">{c.purpose}</span>
              </div>
              <div>
                <span className="text-gray-400 font-mono block mb-0.5">FI Types</span>
                <span className="text-gray-800">{c.fiTypes.join(', ')}</span>
              </div>
              <div>
                <span className="text-gray-400 font-mono block mb-0.5">Date range</span>
                <span className="text-gray-800">{c.range}</span>
              </div>
              <div>
                <span className="text-gray-400 font-mono block mb-0.5">Expires</span>
                <span className="text-gray-800">{c.expiry}</span>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-city-border flex justify-end">
              <button className="px-3.5 py-1.5 text-xs font-semibold rounded-xl text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors">
                Revoke consent
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
