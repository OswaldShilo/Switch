'use client';

import { useState } from 'react';
import { inr } from '@/lib/format';

// An example worked out here, line by line, so what the landing page says always adds up.
const BALANCE = 46300;
const TAKEN_OFF = [
  { label: 'Rent', note: 'due in 2 days', amount: 14000 },
  { label: 'Education loan', note: 'due in 5 days', amount: 4500 },
  { label: 'Electricity, Netflix and phone', note: 'due this week, partly estimated', amount: 2560 },
  { label: 'Always keep', note: 'your rule', amount: 10000 },
];
const SAFE = BALANCE - TAKEN_OFF.reduce((sum, l) => sum + l.amount, 0);
const USUAL = 3900;

const BUYS = [
  { name: 'Jacket', price: 4000 },
  { name: 'Weekend trip', price: 13000 },
  { name: 'New phone', price: 20000 },
];

function answer(price: number) {
  const left = SAFE - price;
  if (left < 0) return { word: 'No', text: `${inr(price)} is ${inr(-left)} more than you have once bills and your rules are covered.`, tone: 'bg-destructive/10 border-destructive/30' };
  if (left < USUAL) return { word: 'Tight', text: `You’d have ${inr(left)} left, but you usually spend about ${inr(USUAL)} before payday.`, tone: 'bg-amber-500/10 border-amber-500/40' };
  return { word: 'Yes', text: `You’d have ${inr(left)} left, and your usual ${inr(USUAL)} of spending still fits.`, tone: 'bg-brand-mint border-brand/40' };
}

export function HeroDemo() {
  const [picked, setPicked] = useState(0);
  const a = answer(BUYS[picked].price);

  return (
    <div className="grid gap-6 rounded-3xl border border-city-border bg-card p-5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.07)] sm:p-7 md:grid-cols-2">
      <div>
        <p className="text-sm text-muted-foreground">Safe to spend until payday, 9 days away</p>
        <p className="text-5xl font-bold tracking-tight tabular-nums">{inr(SAFE)}</p>
        <ul className="mt-4 divide-y divide-border text-sm">
          <li className="flex justify-between py-2"><span>Balance</span><span className="tabular-nums">{inr(BALANCE)}</span></li>
          {TAKEN_OFF.map((l) => (
            <li key={l.label} className="flex justify-between gap-4 py-2">
              <span>{l.label} <span className="block text-xs text-muted-foreground">{l.note}</span></span>
              <span className="shrink-0 tabular-nums">− {inr(l.amount)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Example figures.</p>
      </div>
      <div className="space-y-4">
        <p className="font-semibold">Can I afford this?</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Example purchases">
          {BUYS.map((b, i) => (
            <button
              key={b.name}
              type="button"
              aria-pressed={i === picked}
              onClick={() => setPicked(i)}
              className={`rounded-lg border px-3 py-2 text-sm transition-colors ${i === picked ? 'border-city-dark bg-brand-mint font-medium' : 'border-border hover:bg-muted'}`}
            >
              {b.name}, {inr(b.price)}
            </button>
          ))}
        </div>
        <div role="status" className={`rounded-xl border p-4 text-sm ${a.tone}`}>
          <p className="text-lg font-semibold">{a.word}</p>
          <p>{a.text}</p>
        </div>
      </div>
    </div>
  );
}
