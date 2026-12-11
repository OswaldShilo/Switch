// UI-only — real subscription set from backend/core/src/db/seed/mockData.ts's
// SUBSCRIPTION_TEMPLATES (netflix, spotify, hotstar, amazonprime, icloud, gym).
import { PixelDot } from '@/components/PixelDot';

const SUBSCRIPTIONS = [
  { name: 'Netflix', amount: 649, cadence: 'Monthly' },
  { name: 'Spotify', amount: 119, cadence: 'Monthly' },
  { name: 'Hotstar', amount: 299, cadence: 'Monthly' },
  { name: 'Amazon Prime', amount: 299, cadence: 'Monthly' },
  { name: 'iCloud', amount: 219, cadence: 'Monthly' },
  { name: 'Gym Membership', amount: 682, cadence: 'Monthly' },
];

const MONTHLY_TOTAL = SUBSCRIPTIONS.reduce((sum, s) => sum + s.amount, 0);

export default function SubscriptionsPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950">Subscriptions</h1>
        <p className="text-sm text-gray-500 mt-1">Recurring payments detected by Switch — same merchant, similar amount, monthly cadence.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-city-border">
          <span className="text-xs text-gray-500 font-medium">Active subscriptions</span>
          <span className="text-2xl font-bold text-gray-950 block mt-1">{SUBSCRIPTIONS.length}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-city-border">
          <span className="text-xs text-gray-500 font-medium">Monthly cost</span>
          <span className="text-2xl font-bold text-gray-950 block mt-1">₹{MONTHLY_TOTAL.toLocaleString('en-IN')}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-city-border">
          <span className="text-xs text-gray-500 font-medium">Annual cost</span>
          <span className="text-2xl font-bold text-brand-dark block mt-1">₹{(MONTHLY_TOTAL * 12).toLocaleString('en-IN')}</span>
        </div>
      </div>

      <div className="bg-white border border-city-border rounded-2xl divide-y divide-city-border overflow-hidden">
        {SUBSCRIPTIONS.map((s) => (
          <div key={s.name} className="flex items-center justify-between px-5 py-3.5 hover:bg-brand-subtle/50 transition-colors">
            <div className="flex items-center gap-3">
              <PixelDot className="bg-brand" />
              <div>
                <span className="text-sm font-medium text-gray-900 block">{s.name}</span>
                <span className="text-[11px] font-mono text-gray-400">{s.cadence}</span>
              </div>
            </div>
            <span className="text-sm font-mono font-semibold text-gray-900">₹{s.amount.toLocaleString('en-IN')}</span>
          </div>
        ))}
      </div>
    </>
  );
}
