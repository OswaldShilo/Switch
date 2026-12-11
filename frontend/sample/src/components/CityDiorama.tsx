import { PixelDot } from './PixelDot';

const NODES = [
  {
    label: 'YOUR BANK',
    sub: 'HDFC · ICICI · SBI',
    dot: 'bg-city-dark',
    items: ['Swiggy · ₹1,240', 'Netflix · ₹649', 'Salary · +₹70,000'],
    footer: 'Connected',
  },
  {
    label: 'SWITCH',
    sub: 'does the maths',
    dot: 'bg-brand',
    items: ['Adds up spending', 'Sorts it by category', 'Works out what is left'],
    footer: 'Room left after the trip: +₹4,360',
  },
  {
    label: 'AI ASSISTANTS',
    sub: 'Claude · ChatGPT · Cursor',
    dot: 'bg-brand-dark',
    items: ['Reads the calculated numbers', 'Never guesses a figure', 'Answers in plain language'],
    footer: 'Connected',
  },
];

export function CityDiorama() {
  return (
    <div className="w-full bg-white border-2 border-city-dark rounded-3xl p-4 sm:p-6 bg-pixel-checker shadow-pixel">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 bg-white/90 border border-city-border p-2.5 rounded-xl text-xs">
        <div className="flex items-center gap-2 font-semibold text-gray-900">
          {NODES.map((n, i) => (
            <span key={n.label} className="flex items-center gap-2">
              {i > 0 && <span className="text-gray-300">→</span>}
              <span className="flex items-center gap-1.5">
                <PixelDot className={n.dot} />
                {n.label}
              </span>
            </span>
          ))}
        </div>
        <span className="text-[11px] text-gray-500">
          Status: <span className="text-brand-dark font-bold">All connected, consent active</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 relative">
        {NODES.map((n) => (
          <div key={n.label} className="bg-white border-2 border-city-dark rounded-2xl p-4 shadow-pixel-sm">
            <div className="flex items-center justify-between pb-2 mb-3 border-b border-city-border">
              <div className="flex items-center gap-1.5">
                <PixelDot className={n.dot} />
                <span className="text-[11px] font-mono font-bold text-gray-900">{n.label}</span>
              </div>
              <span className="text-[10px] font-mono text-gray-400">{n.sub}</span>
            </div>
            <div className="space-y-1.5 font-mono text-[10px]">
              {n.items.map((item) => (
                <div key={item} className="px-2 py-1 bg-gray-50 rounded border border-city-border text-gray-600">
                  {item}
                </div>
              ))}
            </div>
            <div className="mt-3 pt-2 border-t border-city-border text-[10px] font-mono text-brand-dark font-semibold">{n.footer}</div>
          </div>
        ))}
      </div>

      <div className="hidden md:block w-full px-6 mt-4">
        <svg className="w-full h-4" viewBox="0 0 800 16" fill="none">
          <line x1="10" y1="8" x2="790" y2="8" stroke="#3e6836" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />
          <circle cx="10" cy="8" r="4" fill="#88b67c" stroke="#111827" strokeWidth="1.5" />
          <circle cx="400" cy="8" r="5" fill="#88b67c" stroke="#111827" strokeWidth="1.5" />
          <circle cx="790" cy="8" r="4" fill="#88b67c" stroke="#111827" strokeWidth="1.5" />
        </svg>
      </div>
    </div>
  );
}
