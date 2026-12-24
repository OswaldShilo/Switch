'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { apiSend } from '@/lib/apiClient';
import { dayLabel, inr } from '@/lib/format';
import type { CardQuestion, SafeToSpend } from '@/lib/safeToSpend';
import { AmountField, isAmount, readAmount } from './AmountField';
import { useApiAction } from './useApiAction';

/** Asks for each card bill that is out by now. A statement never shows it, and it can move the figure by thousands. */
export function CardQuestions({ figure, accessToken }: { figure: SafeToSpend; accessToken: string }) {
  if (figure.cardsToCheck.length === 0) return null;
  return (
    <div className="space-y-4">
      {figure.cardsToCheck.map((card) => <Question key={card.billId} card={card} figure={figure} accessToken={accessToken} />)}
    </div>
  );
}

function Question({ card, figure, accessToken }: { card: CardQuestion; figure: SafeToSpend; accessToken: string }) {
  const { run, busy, error } = useApiAction();
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(card.dueDate);
  // The bank didn't say which card it was, and it could be more than one.
  const unnamed = card.name === 'Credit card';

  const answer = (value: number, due_date: string) =>
    run(() => apiSend('POST', '/api/bills', accessToken, { bill_id: card.billId, name: card.name, amount: value, due_date }));

  return (
    <section aria-label={`${card.name} bill`} className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm sm:p-5">
      <h2 className="text-base font-semibold">How much is left to pay on {unnamed ? 'your credit card' : card.name}?</h2>
      <p className="mt-1">
        Your bank statement doesn’t show this, so Switch is holding {inr(card.guess)}, the most it has come to lately.
        {card.low < card.guess && card.low > 0 && ` It has been as low as ${inr(card.low)}.`} Your card app has the real amount.
        {unnamed && ' If you pay more than one card, add them together.'}
      </p>
      <form
        className="mt-3 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          answer(readAmount(amount), dueDate);
        }}
      >
        <AmountField className="w-36" label="Amount due (₹)" value={amount} onAmount={setAmount} />
        <Field className="w-40" label="Due by" type="date" required min={figure.asOf} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={busy || !isAmount(amount)}>{busy ? 'Saving…' : 'Save'}</Button>
          <Button type="button" variant="outline" size="lg" disabled={busy} onClick={() => answer(0, figure.until)} aria-label={`Nothing to pay on ${card.name} until ${dayLabel(figure.until)}`}>
            Nothing to pay
          </Button>
        </div>
      </form>
      {error && <p role="alert" className="mt-2 text-destructive">{error}</p>}
    </section>
  );
}
