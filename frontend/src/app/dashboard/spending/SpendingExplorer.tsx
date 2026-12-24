'use client';

import { useState } from 'react';
import { H2, PANEL } from '@/components/Section';
import { inr, monthLabel } from '@/lib/format';

export interface CategorySpend {
  name: string;
  total: number;
}

export interface MonthSpend {
  /** "2026-12" */
  month: string;
  total: number;
  byCategory: Record<string, number>;
}

/** "37.2K" or "1.2L", for above a column. */
const compact = (n: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/**
 * Months as columns, categories as a ranked list. Picking a category lights up its part of every month,
 * so there are only ever two colours to tell apart, however many categories there are.
 */
export function SpendingExplorer({ months, categories, thisMonth }: { months: MonthSpend[]; categories: CategorySpend[]; thisMonth: string }) {
  const [picked, setPicked] = useState(categories[0].name);
  const [pointed, setPointed] = useState<number | null>(null);
  // A new sync can drop the category that was picked.
  const category = categories.find((c) => c.name === picked) ?? categories[0];

  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const largest = Math.max(...categories.map((c) => c.total));
  const most = Math.max(...months.map((m) => m.total));
  const inMonth = (m: MonthSpend) => m.byCategory[category.name] ?? 0;
  const share = (n: number) => (n > 0 && n / total < 0.01 ? 'under 1%' : `${Math.round((n / total) * 100)}%`);
  // This month isn't over, so it would pull the average down.
  const full = months.filter((m) => m.month !== thisMonth);
  const month = pointed === null ? null : months[pointed];

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.6fr_1fr]">
      <div className="min-w-0">
        <h2 className={`${H2} lg:min-h-24`}>{category.name} took {inr(category.total)}, {share(category.total)} of what you spent.</h2>
        <div aria-hidden className="mt-8" onPointerLeave={() => setPointed(null)}>
          <div className="flex h-[260px] gap-x-[3px] pt-7 lg:h-[340px] lg:gap-x-2">
            {months.map((m, i) => (
              <div key={m.month} className="flex min-w-0 flex-1 flex-col justify-end" onPointerEnter={() => setPointed(i)} onPointerDown={() => setPointed(i)}>
                <p className="hidden pb-1 text-center text-[15px] text-muted-foreground sm:block">{compact(m.total)}</p>
                <div
                  className={`flex shrink-0 flex-col overflow-hidden rounded-t-md transition-opacity ${pointed !== null && pointed !== i ? 'opacity-60' : ''}`}
                  style={{ height: `${(m.total / most) * 100}%` }}
                >
                  <div className="min-h-0 bg-landing-bills transition-[flex-grow] motion-reduce:transition-none" style={{ flexGrow: m.total - inMonth(m) }} />
                  <div className="min-h-0 bg-landing-coral transition-[flex-grow] motion-reduce:transition-none" style={{ flexGrow: inMonth(m) }} />
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-x-[3px] pt-2 text-center text-[13px] font-bold sm:text-[15px] lg:gap-x-2">
            {months.map((m) => (
              <span key={m.month} className="min-w-0 flex-1">
                <span className="sm:hidden">{monthLabel(m.month)[0]}</span>
                <span className="hidden sm:inline">{monthLabel(m.month)}</span>
              </span>
            ))}
          </div>
          <p className="mt-1 min-h-12 text-[15px] text-muted-foreground sm:min-h-6">
            {month
              ? `${monthLabel(month.month, true)}${month.month === thisMonth ? ' so far' : ''}: ${inr(inMonth(month))} on ${category.name}, out of ${inr(month.total)}.`
              : full.length > 0
              ? `About ${inr(full.reduce((sum, m) => sum + inMonth(m), 0) / full.length)} in a full month.${full.length < months.length ? ` ${monthLabel(thisMonth, true)} isn’t over yet.` : ''}`
              : 'This is your first month so far.'}
          </p>
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
          <li className="flex items-center gap-2"><span className="size-3.5 shrink-0 bg-landing-coral" />{category.name}</li>
          <li className="flex items-center gap-2"><span className="size-3.5 shrink-0 bg-landing-bills" />Everything else</li>
        </ul>
        <table className="sr-only">
          <caption>Spending each month</caption>
          <thead><tr><th>Month</th><th>{category.name}</th><th>Everything</th></tr></thead>
          <tbody>{months.map((m) => <tr key={m.month}><th>{monthLabel(m.month, true)}</th><td>{inr(inMonth(m))}</td><td>{inr(m.total)}</td></tr>)}</tbody>
        </table>
      </div>

      <div className={`${PANEL} min-w-0 self-start`}>
        <h3 className="text-[26px] font-bold tracking-tight">Where it went</h3>
        <ul className="mt-3 -mx-3">
          {categories.map((c) => {
            const on = c.name === category.name;
            return (
              <li key={c.name}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(c.name)}
                  className={`w-full cursor-pointer rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-3 ${on ? 'bg-muted' : 'hover:bg-muted/60'}`}
                >
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 truncate font-semibold">{c.name}</span>
                    <span className="shrink-0">{inr(c.total)}</span>
                  </span>
                  <span className={`mt-1.5 block h-2 min-w-1 rounded-r-full ${on ? 'bg-landing-coral' : 'bg-landing-bills'}`} style={{ width: `${(c.total / largest) * 100}%` }} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
