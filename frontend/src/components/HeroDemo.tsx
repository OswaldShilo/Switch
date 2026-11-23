'use client';

import { useState } from 'react';
import { PixelDot } from './PixelDot';

const STATS = [
  { label: 'Money in this month', value: '₹70,000', sub: 'Salary' },
  { label: 'Money spent this month', value: '₹47,502', sub: 'Bills + everyday spending' },
  { label: 'Savings rate', value: '32.1%', sub: 'Healthy' },
  { label: 'Emergency savings', value: '₹5,00,000', sub: 'Kept untouched' },
];

const SCENARIOS = {
  goa: {
    tab: 'Goa trip',
    question: 'Can I afford a ₹40,000 Goa trip in December without touching savings?',
    verdict: 'Yes — comfortably.',
    rows: [
      { label: 'Money in this month', value: '₹70,000' },
      { label: 'Money spent this month', value: '₹47,502' },
      { label: 'Left over', value: '₹22,498', highlight: true },
    ],
    note: 'The trip fits within what you have left over, with ₹2,498 to spare. Your emergency savings stay untouched.',
    checklist: [
      { label: 'Regular bills', value: '₹14,820' },
      { label: 'Everyday spending', value: '₹33,000' },
      { label: 'Room left after the trip', value: '+₹4,360' },
    ],
  },
  sip: {
    tab: 'Monthly savings plan',
    question: 'Can I commit to a ₹15,000 monthly savings plan without affecting my other goals?',
    verdict: 'Yes — with room to spare.',
    rows: [
      { label: 'Money in this month', value: '₹70,000' },
      { label: 'Money spent this month', value: '₹47,502' },
      { label: 'Left over', value: '₹22,498', highlight: true },
    ],
    note: 'After setting aside ₹15,000 for the savings plan, you would still have ₹7,498 left over each month.',
    checklist: [
      { label: 'Regular bills', value: '₹14,820' },
      { label: 'Everyday spending', value: '₹33,000' },
      { label: 'Room left after the plan', value: '+₹7,498' },
    ],
  },
} as const;

export function HeroDemo() {
  const [scenario, setScenario] = useState<keyof typeof SCENARIOS>('goa');
  const s = SCENARIOS[scenario];

  return (
    <div className="w-full bg-card/95 border border-city-border shadow-[0_20px_50px_-12px_rgba(0,0,0,0.07)] rounded-3xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-city-border">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-mint text-[11px] font-mono font-medium text-brand-dark border border-brand/30">
            <PixelDot className="bg-brand" />
            Account Aggregator — regulated by the RBI
          </span>
          <span className="text-[11px] text-muted-foreground hidden sm:inline">Read-only. Nothing is ever changed or moved.</span>
        </div>
        <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-city-border self-start sm:self-auto">
          {(Object.keys(SCENARIOS) as Array<keyof typeof SCENARIOS>).map((key) => (
            <button
              key={key}
              onClick={() => setScenario(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                scenario === key ? 'bg-card text-foreground shadow-sm border border-city-border' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {SCENARIOS[key].tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-5">
        {STATS.map((stat) => (
          <div key={stat.label} className="bg-muted/60 p-3.5 rounded-xl border border-city-border">
            <span className="text-[11px] text-muted-foreground font-medium block">{stat.label}</span>
            <span className="text-lg font-bold text-foreground block mt-1">{stat.value}</span>
            <span className="text-[10px] text-muted-foreground/80 block mt-0.5">{stat.sub}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-muted/60 border border-city-border rounded-2xl p-4">
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-city-border text-xs">
            <div className="flex items-center gap-2">
              <PixelDot className="bg-brand" />
              <span className="font-semibold text-foreground">Switch Chat</span>
            </div>
          </div>
          <div className="flex justify-end mb-3">
            <div className="bg-city-dark text-white text-xs p-3 rounded-2xl rounded-tr-sm max-w-xs leading-relaxed">{s.question}</div>
          </div>
          <div className="flex gap-2 items-start">
            <div className="w-6 h-6 rounded bg-brand/20 text-brand-dark flex items-center justify-center font-bold text-[11px] shrink-0 border border-brand/30">
              S
            </div>
            <div className="bg-card border border-city-border text-xs p-3 rounded-2xl rounded-tl-sm flex-1 space-y-2 leading-relaxed text-foreground">
              <p>
                <strong className="text-foreground font-semibold">{s.verdict}</strong>
              </p>
              <div className="p-2 bg-muted/60 rounded-xl border border-city-border font-mono text-[11px] space-y-1">
                {s.rows.map((r) => (
                  <div key={r.label} className={`flex justify-between ${'highlight' in r && r.highlight ? 'text-brand-dark font-bold pt-1 border-t border-city-border' : 'text-muted-foreground'}`}>
                    <span>{r.label}</span>
                    <span className="font-semibold text-foreground">{r.value}</span>
                  </div>
                ))}
              </div>
              <p className="text-muted-foreground">{s.note}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-card border border-city-border rounded-2xl p-3.5 flex flex-col">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-city-border">
            <span className="text-[11px] font-semibold text-foreground">How Switch checked this</span>
            <span className="text-[10px] font-mono text-brand-dark bg-brand-subtle px-2 py-0.5 rounded border border-brand/20">Already calculated</span>
          </div>
          <div className="space-y-1.5 font-mono text-[11px] flex-1">
            {s.checklist.map((c) => (
              <div key={c.label} className="flex items-center justify-between p-2 bg-muted/60 rounded-lg border border-city-border">
                <span className="text-muted-foreground">{c.label}</span>
                <span className="font-semibold text-foreground">
                  {c.value} <span className="text-brand-dark font-bold">✓</span>
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground mt-2.5 pt-2.5 border-t border-city-border leading-relaxed">
            Not a guess — every figure comes from your real transactions, checked with simple math. The AI only explains it.
          </p>
        </div>
      </div>
    </div>
  );
}
