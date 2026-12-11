// UI-only — "What Switch knows about me" per the PRD's FR6, real memory schema
// shape from backend/core/src/db/schema.ts (`memories`: type, content, tags).
import { PixelDot } from '@/components/PixelDot';

const MEMORIES = [
  {
    type: 'explicit' as const,
    content: 'Never suggest crypto as an investment option.',
    tags: ['preference', 'investing'],
    date: '3 days ago',
  },
  {
    type: 'explicit' as const,
    content: "I send ₹10,000 home to my parents every month — don't count it as discretionary spending.",
    tags: ['budgeting', 'family'],
    date: '5 days ago',
  },
  {
    type: 'explicit' as const,
    content: 'My top financial goal right now is saving for a house down payment.',
    tags: ['goal'],
    date: '1 week ago',
  },
  {
    type: 'implicit' as const,
    content: 'Consistently asks about subscription costs — likely cost-conscious about recurring spend.',
    tags: ['behavioral'],
    date: '2 weeks ago',
  },
];

export default function MemoryPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950">Memory</h1>
        <p className="text-sm text-gray-500 mt-1">
          What Switch remembers about you — explicit facts you&apos;ve stated, and patterns it&apos;s noticed. Delete anything, anytime.
        </p>
      </div>

      <div className="space-y-3">
        {MEMORIES.map((m, i) => (
          <div key={i} className="bg-white border border-city-border rounded-2xl p-4 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <PixelDot className={m.type === 'explicit' ? 'bg-brand mt-1.5' : 'bg-gray-400 mt-1.5'} />
              <div>
                <p className="text-sm text-gray-900 leading-relaxed">{m.content}</p>
                <div className="flex items-center gap-2 mt-2">
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      m.type === 'explicit'
                        ? 'text-brand-dark bg-brand-subtle border-brand/20'
                        : 'text-gray-500 bg-gray-50 border-city-border'
                    }`}
                  >
                    {m.type}
                  </span>
                  {m.tags.map((t) => (
                    <span key={t} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-50 border border-city-border text-gray-500">
                      {t}
                    </span>
                  ))}
                  <span className="text-[10px] font-mono text-gray-400">{m.date}</span>
                </div>
              </div>
            </div>
            <button className="text-xs text-gray-400 hover:text-red-600 transition-colors shrink-0">Forget</button>
          </div>
        ))}
      </div>
    </>
  );
}
