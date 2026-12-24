'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiGet } from '@/lib/apiClient';
import type { Affordability } from '@/lib/safeToSpend';
import { AmountField, isAmount, readAmount } from './AmountField';

/** "Can I afford this?" without the chat. It asks the calculation directly, so it needs no AI model. */
export function AffordCheck({ accessToken, onAnswer }: { accessToken: string; onAnswer: (answer: Affordability | null) => void }) {
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onAnswer(await apiGet<Affordability>(`/api/safe-to-spend?price=${readAmount(price)}`, accessToken));
    } catch {
      onAnswer(null);
      setError('Couldn’t check that. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={ask} className="flex items-end gap-2.5">
        <AmountField
          className="flex-1"
          label="Price (₹)"
          value={price}
          onAmount={(typed) => {
            setPrice(typed);
            onAnswer(null);
          }}
          placeholder="4,000"
        />
        <Button type="submit" size="lg" disabled={busy || !isAmount(price)}>{busy ? 'Checking…' : 'Check'}</Button>
      </form>
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
    </div>
  );
}
