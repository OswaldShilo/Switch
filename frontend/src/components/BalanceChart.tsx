'use client';

import { useState } from 'react';
import { balanceDays } from '@/lib/balanceDays';
import { dayLabel, inr } from '@/lib/format';
import type { SafeToSpend } from '@/lib/safeToSpend';

/** With more columns than this there's no room to name the bills above them. */
const MAX_NAMED = 12;

/** The landing page's chart, drawn from the person's own figure. `price` is something they're thinking of buying. */
export function BalanceChart({ figure, price = 0 }: { figure: SafeToSpend; price?: number }) {
  const [pointed, setPointed] = useState<number | null>(null);
  const days = balanceDays(figure);
  const last = days.length - 1;
  const named = days.length <= MAX_NAMED;
  const every = Math.ceil(days.length / 10);
  const height = (amount: number) => ({ height: `${(amount / Math.max(figure.balance, 1)) * 100}%` });
  const total = (d: (typeof days)[number]) => d.owed + d.safe + d.kept;
  const bought = Math.min(price, days[0].safe);

  const key = [
    { swatch: 'bg-landing-bills', label: 'Bills still to come', show: figure.billsTotal > 0 },
    { swatch: 'bg-landing-sun', label: 'Safe to spend', show: days[0].safe > 0 },
    { swatch: 'bg-landing-coral', label: 'What you’re thinking of buying', show: bought > 0 },
    { swatch: 'bg-landing-keep', label: 'Kept aside by your rules', show: days[0].kept > 0 },
  ].filter((k) => k.show);

  const day = pointed === null ? null : days[pointed];

  return (
    <div>
      {/* "How it's worked out" lists the same bills in words, so screen readers skip the drawing. */}
      <div aria-hidden onPointerLeave={() => setPointed(null)}>
        <div className={`flex h-[260px] items-stretch lg:h-[360px] ${named ? 'gap-x-[3px] lg:gap-x-2 lg:pt-14' : 'gap-x-[2px] lg:gap-x-1'}`}>
          {days.map((d, i) => (
            <div key={d.date} className="flex min-w-0 flex-1 flex-col justify-end" onPointerEnter={() => setPointed(i)} onPointerDown={() => setPointed(i)}>
              {named && (
                <div className="hidden pb-2 pl-0.5 text-[15px] leading-tight font-medium lg:block">
                  {i === 0 && <>Today<br /><span className="text-muted-foreground">{inr(figure.balance)}</span></>}
                  {d.paid.length > 0 && (
                    <>
                      <span className="line-clamp-2">{d.paid.length === 1 ? d.paid[0].name : `${d.paid.length} bills`}</span>
                      <span className="text-muted-foreground">− {inr(d.paid.reduce((sum, b) => sum + b.amount, 0))}</span>
                    </>
                  )}
                  {i === last && last > 0 && d.paid.length === 0 && figure.payday === d.date && 'Payday'}
                </div>
              )}
              <div
                className={`flex shrink-0 flex-col overflow-hidden rounded-t-md transition-opacity ${pointed !== null && pointed !== i ? 'opacity-60' : ''}`}
                style={height(total(d))}
              >
                <div className="min-h-0 bg-landing-bills" style={{ flexGrow: d.owed }} />
                <div className="min-h-0 bg-landing-coral transition-[flex-grow] motion-reduce:transition-none" style={{ flexGrow: bought }} />
                <div className="min-h-0 bg-landing-sun transition-[flex-grow] motion-reduce:transition-none" style={{ flexGrow: d.safe - bought }} />
                <div className={`min-h-0 bg-landing-keep ${d.safe === 0 && d.owed > 0 ? 'border-t-2 border-background' : ''}`} style={{ flexGrow: d.kept }} />
              </div>
            </div>
          ))}
        </div>
        <div className={`flex pt-2 text-[15px] font-bold ${named ? 'gap-x-[3px] lg:gap-x-2' : 'gap-x-[2px] lg:gap-x-1'}`}>
          {days.map((d, i) => (
            <span key={d.date} className="min-w-0 flex-1 pl-0.5 whitespace-nowrap">
              {i % every === 0 && Number(d.date.slice(8))}
            </span>
          ))}
        </div>
        <p className="min-h-12 text-[15px] text-muted-foreground sm:min-h-6">
          {day
            ? `${dayLabel(day.date)}: ${inr(total(day))} in the account${day.paid.length > 0 ? `, after ${day.paid.map((b) => `${b.name} (${inr(b.amount)})`).join(' and ')}` : ''}.`
            : `${dayLabel(days[0].date)} to ${dayLabel(days[last].date)}${figure.payday === days[last].date ? ', payday' : ''}. Everyday spending isn’t taken off.`}
        </p>
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
        {key.map((k) => (
          <li key={k.label} className="flex items-center gap-2">
            <span className={`size-3.5 shrink-0 ${k.swatch}`} />
            {k.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
