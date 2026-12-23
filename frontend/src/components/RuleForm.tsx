'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { apiSend } from '@/lib/apiClient';
import { useApiAction } from './useApiAction';

/** Adds a rule: money never to touch, or money set aside each month for one purpose. */
export function RuleForm({ accessToken, onSaved }: { accessToken: string; onSaved?: () => void }) {
  const { run, busy, error } = useApiAction();
  const [kind, setKind] = useState<'keep' | 'set_aside'>('keep');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [match, setMatch] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const saved = await run(() =>
      apiSend('POST', '/api/spending-rules', accessToken, {
        kind,
        label: label.trim() || (kind === 'keep' ? 'Always keep' : 'Set aside'),
        amount: Number(amount),
        ...(kind === 'set_aside' && match.trim() ? { match: match.trim() } : {}),
      })
    );
    if (!saved) return;
    setLabel('');
    setAmount('');
    setMatch('');
    onSaved?.();
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of rule">
        {([['keep', 'Always keep'], ['set_aside', 'Set aside each month']] as const).map(([value, text]) => (
          <Button key={value} type="button" size="sm" variant={kind === value ? 'secondary' : 'outline'} aria-pressed={kind === value} onClick={() => setKind(value)}>
            {text}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount (₹)" type="number" inputMode="numeric" min="1" step="any" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5000" />
        <Field label="What it’s for" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === 'keep' ? 'Emergency cushion' : 'Money for home'} />
        {kind === 'set_aside' && (
          <Field
            className="sm:col-span-2"
            label="Who it’s paid to, if anyone (so it isn’t held again once you’ve paid)"
            minLength={3}
            maxLength={60}
            value={match}
            onChange={(e) => setMatch(e.target.value)}
            placeholder="Name on the transfer"
          />
        )}
      </div>
      <Button type="submit" size="lg" disabled={busy || !amount}>
        {busy ? 'Saving…' : 'Save rule'}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}
