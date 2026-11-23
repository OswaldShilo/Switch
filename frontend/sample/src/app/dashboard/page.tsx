// UI-only — mirrors the real frontend/src/app/dashboard/page.tsx structure.
// Figures are real numbers this project has already computed (seed data /
// eval-run ground truth), not invented placeholder copy.
import { PixelDot } from '@/components/PixelDot';

const METRICS = [
  { label: 'Balance', value: '₹2,84,500', sub: 'HDFC •••• 4821' },
  { label: 'Income this month', value: '₹70,000', sub: 'Salary credit' },
  { label: 'Savings rate', value: '32.1%', sub: 'Healthy buffer' },
];

const SPEND_BY_CATEGORY = [
  { label: 'Rent', value: 15000 },
  { label: 'Cash Withdrawal', value: 12000 },
  { label: 'Utilities', value: 6080 },
  { label: 'Groceries', value: 4500 },
  { label: 'Shopping', value: 3495 },
  { label: 'Food Delivery', value: 3060 },
  { label: 'Subscriptions', value: 2267 },
  { label: 'Transport', value: 1100 },
];

const MAX_SPEND = Math.max(...SPEND_BY_CATEGORY.map((c) => c.value));

const DISTRICTS = [
  {
    label: 'BANK CONNECTION',
    dot: 'bg-city-dark',
    desc: 'Consent-based Account Aggregator link. Read-only, revocable anytime.',
  },
  {
    label: 'SWITCH ANALYSIS',
    dot: 'bg-brand',
    desc: 'Deterministic categorization & aggregation. No LLM does the arithmetic.',
  },
  {
    label: 'CHAT & MEMORY',
    dot: 'bg-brand-dark',
    desc: 'Grounded Q&A that remembers your stated preferences across sessions.',
  },
];

export default function OverviewPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950">Overview</h1>
        <p className="text-sm text-gray-500 mt-1">HDFC Bank · •••• 4821 · synced 12m ago</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {METRICS.map((m) => (
          <div
            key={m.label}
            className="bg-white p-4 rounded-xl border border-city-border hover:border-city-dark hover:shadow-pixel-sm transition-all"
          >
            <div className="flex justify-between items-start">
              <span className="text-xs text-gray-500 font-medium">{m.label}</span>
              <PixelDot className="bg-brand" />
            </div>
            <span className="text-2xl font-bold text-gray-950 block mt-1">{m.value}</span>
            <span className="text-[11px] text-brand-dark font-mono block mt-0.5">{m.sub}</span>
          </div>
        ))}
      </div>

      <div className="bg-white border border-city-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-gray-900">Spend by category — this month</h2>
          <span className="text-[11px] font-mono text-gray-400">₹47,502 total</span>
        </div>
        <div className="space-y-2.5">
          {SPEND_BY_CATEGORY.map((c) => (
            <div key={c.label} className="flex items-center gap-3">
              <span className="w-32 shrink-0 text-xs text-gray-600">{c.label}</span>
              <div className="flex-1 h-4 bg-gray-100 rounded overflow-hidden">
                <div className="h-full bg-brand" style={{ width: `${Math.max(4, (c.value / MAX_SPEND) * 100)}%` }} />
              </div>
              <span className="w-16 shrink-0 text-right text-xs font-mono text-gray-700">
                ₹{c.value.toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border-2 border-city-dark rounded-3xl p-5 sm:p-6 bg-pixel-checker shadow-pixel">
        <div className="flex items-center justify-between mb-4 bg-white/90 border border-city-border p-2.5 rounded-xl">
          <span className="text-[10px] font-mono font-bold tracking-wider text-gray-700">SWITCH ARCHITECTURE</span>
          <span className="text-[11px] text-gray-500 font-mono">
            Status: <span className="text-brand-dark font-bold">ALL SYSTEMS ACTIVE</span>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {DISTRICTS.map((d) => (
            <div key={d.label} className="bg-white border-2 border-city-dark rounded-2xl p-4 shadow-pixel-sm">
              <div className="flex items-center gap-1.5 pb-2 mb-2 border-b border-city-border">
                <PixelDot className={d.dot} />
                <span className="text-[11px] font-mono font-bold tracking-wide text-gray-900">{d.label}</span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">{d.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
