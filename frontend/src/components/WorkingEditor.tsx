'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { apiSend } from '@/lib/apiClient';
import { dayLabel, inr } from '@/lib/format';
import { ADDED_PREFIX, type BillLine, type SafeToSpend } from '@/lib/safeToSpend';
import { AmountField, isAmount, readAmount } from './AmountField';
import { RuleForm } from './RuleForm';
import { useApiAction } from './useApiAction';
import { Working } from './Working';

const LINK = 'text-xs text-brand-dark underline underline-offset-2 hover:text-foreground disabled:opacity-50';

/** The working, with ways to put it right: hide a wrong bill, add a missing one, change a rule. */
export function WorkingEditor({ figure, accessToken }: { figure: SafeToSpend; accessToken: string }) {
  const { run, busy, error } = useApiAction();
  const [adding, setAdding] = useState<'bill' | 'rule' | null>(null);

  const removeCorrection = (id: string) => run(() => apiSend('DELETE', `/api/bills/${id}`, accessToken));
  const dropBill = (b: BillLine) =>
    b.billId.startsWith(ADDED_PREFIX)
      ? removeCorrection(b.billId.slice(ADDED_PREFIX.length))
      : run(() => apiSend('POST', '/api/bills/ignore', accessToken, { bill_id: b.billId, name: b.name }));

  return (
    <div className="space-y-4">
      <Working
        figure={figure}
        billAction={(b) => (
          <button type="button" className={LINK} disabled={busy} onClick={() => dropBill(b)} aria-label={`Don’t count ${b.name}`}>
            {b.billId.startsWith(ADDED_PREFIX) ? 'Remove' : 'Don’t count this'}
          </button>
        )}
        ruleAction={(r) => (
          <button type="button" className={LINK} disabled={busy} aria-label={`Remove rule ${r.label}`} onClick={() => run(() => apiSend('DELETE', `/api/spending-rules/${r.ruleId}`, accessToken))}>
            Remove rule
          </button>
        )}
      />

      {(figure.ignored.length > 0 || figure.laterBills.length > 0) && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {figure.ignored.map((b) => (
            <li key={b.id}>
              Not counting {b.name}.{' '}
              <button type="button" className={LINK} disabled={busy} onClick={() => removeCorrection(b.id)} aria-label={`Count ${b.name} again`}>Count it again</button>
            </li>
          ))}
          {figure.laterBills.map((b) => (
            <li key={b.id}>
              {b.name}, {inr(b.amount)} on {dayLabel(b.dueDate)}, falls after this period, so it isn’t taken off yet.{' '}
              <button type="button" className={LINK} disabled={busy} onClick={() => removeCorrection(b.id)} aria-label={`Remove ${b.name}`}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="lg" aria-expanded={adding === 'bill'} onClick={() => setAdding(adding === 'bill' ? null : 'bill')}>Add something coming up</Button>
        <Button variant="outline" size="lg" aria-expanded={adding === 'rule'} onClick={() => setAdding(adding === 'rule' ? null : 'rule')}>Add a rule</Button>
      </div>
      {adding === 'bill' && <BillForm accessToken={accessToken} today={figure.asOf} onSaved={() => setAdding(null)} />}
      {adding === 'rule' && <RuleForm accessToken={accessToken} onSaved={() => setAdding(null)} />}
    </div>
  );
}

function BillForm({ accessToken, today, onSaved }: { accessToken: string; today: string; onSaved: () => void }) {
  const { run, busy, error } = useApiAction();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (await run(() => apiSend('POST', '/api/bills', accessToken, { name, amount: readAmount(amount), due_date: dueDate }))) onSaved();
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="What is it?" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Friend’s wedding" />
        <AmountField label="Amount (₹)" value={amount} onAmount={setAmount} placeholder="3,000" />
        <Field label="When" type="date" required min={today} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </div>
      <Button type="submit" size="lg" disabled={busy || !isAmount(amount)}>{busy ? 'Saving…' : 'Save'}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
