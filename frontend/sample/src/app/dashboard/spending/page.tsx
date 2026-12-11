// UI-only — real category taxonomy from backend/core/src/categorize/taxonomy.ts,
// real 12-month seeded shape (a seasonal spike month) from mockData.ts.
const CATEGORIES = [
  { label: 'Rent', value: 15000 },
  { label: 'Cash Withdrawal', value: 12000 },
  { label: 'Utilities', value: 6080 },
  { label: 'Groceries', value: 4500 },
  { label: 'Shopping', value: 3495 },
  { label: 'Food Delivery', value: 3060 },
  { label: 'Subscriptions', value: 2267 },
  { label: 'Transport', value: 1100 },
];

const MAX_SPEND = Math.max(...CATEGORIES.map((c) => c.value));

// Relative monthly-spend shape, Jan–Sep, with the real seasonal spike this
// project's mock dataset injects (SPIKE_MONTH_INDEX) — heights are illustrative
// proportions, not literal rupee figures.
const MONTHS = [
  { label: 'Jan', h: 52 },
  { label: 'Feb', h: 48 },
  { label: 'Mar', h: 55 },
  { label: 'Apr', h: 50 },
  { label: 'May', h: 58 },
  { label: 'Jun', h: 54 },
  { label: 'Jul', h: 60 },
  { label: 'Aug', h: 100 },
  { label: 'Sep', h: 62 },
];

const TOP_MERCHANTS = [
  { name: 'Swiggy', count: 14, total: 2340 },
  { name: 'Amazon', count: 6, total: 3980 },
  { name: 'BigBasket', count: 8, total: 4500 },
  { name: 'Uber', count: 11, total: 1100 },
];

export default function SpendingPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950">Spending</h1>
        <p className="text-sm text-gray-500 mt-1">Deterministically categorized — rule engine first, LLM fallback for the rest.</p>
      </div>

      <div className="bg-white border border-city-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold text-gray-900">Monthly spend trend</h2>
          <span className="text-[11px] font-mono text-brand-dark bg-brand-mint px-2 py-0.5 rounded border border-brand/30">
            Aug spike detected
          </span>
        </div>
        <div className="flex items-end gap-2 h-32">
          {MONTHS.map((m) => (
            // h-full on this wrapper is what lets the bar's %-height below resolve against
            // something concrete — without it, a flex item sized by content (items-end on
            // the parent) has no definite height, so a percentage height computes to 0.
            <div key={m.label} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5">
              <div
                className={`w-full rounded-t ${m.h === 100 ? 'bg-brand-dark' : 'bg-brand'}`}
                style={{ height: `${m.h}%` }}
              />
              <span className="text-[10px] font-mono text-gray-400">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-city-border rounded-2xl p-5">
          <h2 className="text-sm font-bold text-gray-900 mb-4">By category</h2>
          <div className="space-y-2.5">
            {CATEGORIES.map((c) => (
              <div key={c.label} className="flex items-center gap-3">
                <span className="w-28 shrink-0 text-xs text-gray-600">{c.label}</span>
                <div className="flex-1 h-3.5 bg-gray-100 rounded overflow-hidden">
                  <div className="h-full bg-brand" style={{ width: `${Math.max(4, (c.value / MAX_SPEND) * 100)}%` }} />
                </div>
                <span className="w-16 shrink-0 text-right text-xs font-mono text-gray-700">
                  ₹{c.value.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-city-border rounded-2xl p-5">
          <h2 className="text-sm font-bold text-gray-900 mb-4">Top merchants</h2>
          <div className="space-y-1">
            {TOP_MERCHANTS.map((m) => (
              <div key={m.name} className="flex items-center justify-between py-2 border-b border-city-border last:border-0">
                <div>
                  <span className="text-sm text-gray-900 block">{m.name}</span>
                  <span className="text-[11px] font-mono text-gray-400">{m.count} transactions</span>
                </div>
                <span className="text-sm font-mono font-semibold text-gray-900">₹{m.total.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
