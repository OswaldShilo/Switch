import type { ForecastItem } from '@/lib/analysisClient';
import { inr, monthLabel } from '@/lib/format';
import { H2, PANEL } from './Section';

/** To the nearest hundred: an estimate shouldn't look exact. */
const rough = (amount: number) => inr(Math.round(amount / 100) * 100);

/** What the analysis service expects next. Every bar is on one scale, so the months can be compared. */
export function ForecastCard({ forecasts }: { forecasts: ForecastItem[] }) {
  if (forecasts.length === 0) return null;
  const sorted = forecasts.filter((f) => f.predicted_income && f.predicted_income > 0).sort((a, b) => a.target_month.localeCompare(b.target_month));
  const items = sorted.length > 0 ? sorted : forecasts.slice(0, 3);
  const most = Math.max(1, ...items.flatMap((f) => [f.predicted_income ?? 0, f.predicted_spend ?? 0]));

  return (
    <div>
      <h2 className={H2}>The next few months, if things carry on</h2>
      <ul className={`${PANEL} mt-6 divide-y divide-border sm:py-4`}>
        {items.map((f) => (
          <li key={f.target_month} className="py-4">
            <p className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="text-lg font-bold">{monthLabel(f.target_month, true)}</span>
              {f.predicted_savings_rate !== null && f.predicted_savings_rate > 0 && (
                <span className="text-[15px] text-muted-foreground">about {Math.round(f.predicted_savings_rate * 100)}% kept</span>
              )}
            </p>
            {f.spend_low !== null && f.spend_high !== null && (
              <p className="mt-2 text-[15px] text-muted-foreground">
                Likely {rough(f.spend_low)} to {rough(f.spend_high)} out{f.predicted_bills ? `. Regular bills are about ${rough(f.predicted_bills)} of it` : ''}.
              </p>
            )}
            {([['In', f.predicted_income, 'bg-landing-sun'], ['Out', f.predicted_spend, 'bg-landing-bills']] as const).map(([label, amount, color]) => (
              <div key={label} className="mt-2 grid grid-cols-[2.25rem_1fr_6rem] items-center gap-2">
                <span>{label}</span>
                <span className={`h-3 rounded-r-full ${color}`} style={{ width: `${((amount ?? 0) / most) * 100}%` }} />
                <span className="text-right font-semibold">{amount === null ? '—' : rough(amount)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[15px] text-muted-foreground">Your regular bills, plus what you spend on everything else in a typical month.</p>
    </div>
  );
}
