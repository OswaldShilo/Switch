'use client';

import { useState } from 'react';
import { H2, PANEL, Section } from '@/components/Section';
import { Button } from '@/components/ui/button';
import { useApiAction } from '@/components/useApiAction';
import { apiSend } from '@/lib/apiClient';
import { dayLabel, inr } from '@/lib/format';

interface Payee {
  transactionId: string;
  name: string;
  count: number;
  total: number;
  lastDate: string;
}

export interface Unsorted {
  payees: Payee[];
  categories: string[];
}

const SHOWN = 4;

/** Asks about the payees in Other that add up to the most. One answer files every payment to them, now and later. */
export function UnsortedPayees({ payees, categories, accessToken }: Unsorted & { accessToken: string }) {
  const { run, busy, error } = useApiAction();
  // Kept here because the row it came from goes once the page reloads.
  const [last, setLast] = useState<{ payee: Payee; category: string } | null>(null);
  if (payees.length === 0 && !last) return null;

  const file = (payee: Payee, category: string) =>
    run(async () => {
      await apiSend('POST', '/api/categories', accessToken, { transaction_id: payee.transactionId, category });
      setLast(category === 'Other' ? null : { payee, category });
    });

  return (
    <Section tone="cream" className="grid gap-x-20 gap-y-8 lg:grid-cols-[1fr_1.6fr]">
      <div>
        <h2 className={H2}>{payees.length > 0 ? 'What were these?' : 'All sorted.'}</h2>
        {payees.length > 0 && <p className="mt-4 max-w-md">Switch couldn’t tell from the bank’s wording, so they’re under Other. Answer once and it remembers.</p>}
        <div aria-live="polite" className="mt-5 empty:hidden">
          {last && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 font-medium">
              {last.payee.name} is now under {last.category}.
              <Button variant="outline" size="sm" disabled={busy} onClick={() => file(last.payee, 'Other')}>Undo</Button>
            </p>
          )}
          {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
        </div>
      </div>
      {payees.length > 0 && (
        <div>
          <ul className={`${PANEL} divide-y divide-border sm:py-4`}>
            {payees.slice(0, SHOWN).map((p) => (
              <li key={p.transactionId} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
                <div className="min-w-0">
                  <p className="text-lg font-bold break-words">{p.name}</p>
                  <p className="text-[15px] text-muted-foreground">{inr(p.total)} in {p.count === 1 ? 'one payment' : `${p.count} payments`}, last on {dayLabel(p.lastDate)}</p>
                </div>
                <select
                  aria-label={`Category for ${p.name}`}
                  value=""
                  disabled={busy}
                  onChange={(e) => file(p, e.target.value)}
                  className="h-12 w-full cursor-pointer rounded-xl border-[1.5px] border-input bg-field px-3.5 text-base text-landing-forest outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:w-52"
                >
                  <option value="" disabled>Choose…</option>
                  {categories.map((c) => <option key={c}>{c}</option>)}
                </select>
              </li>
            ))}
          </ul>
          {payees.length > SHOWN && <p className="mt-3 text-[15px] text-muted-foreground">And {payees.length - SHOWN} smaller ones.</p>}
        </div>
      )}
    </Section>
  );
}
