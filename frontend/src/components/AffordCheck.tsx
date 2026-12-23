'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { apiGet } from '@/lib/apiClient';
import type { Affordability } from '@/lib/safeToSpend';
import { AffordAnswer } from './AffordAnswer';

/** "Can I afford this?" without the chat. It asks the calculation directly, so it needs no AI model. */
export function AffordCheck({ accessToken, available }: { accessToken: string; available: number }) {
  const [price, setPrice] = useState('');
  // `against` is the page's figure when the question was asked. Once a changed bill or rule moves
  // it, the answer is out of date and is hidden.
  const [check, setCheck] = useState<{ answer: Affordability; against: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const answer = await apiGet<Affordability>(`/api/safe-to-spend?price=${encodeURIComponent(price)}`, accessToken);
      setCheck({ answer, against: available });
    } catch {
      setCheck(null);
      setError('Couldn’t check that. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={ask} className="flex items-end gap-2">
        <Field
          className="flex-1"
          label="Price (₹)"
          type="number"
          inputMode="numeric"
          min="1"
          step="any"
          required
          value={price}
          onChange={(e) => {
            setPrice(e.target.value);
            setCheck(null);
          }}
          placeholder="4000"
        />
        <Button type="submit" size="lg" disabled={busy || !price}>{busy ? 'Checking…' : 'Check'}</Button>
      </form>
      {check?.against === available && <AffordAnswer check={check.answer} />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
