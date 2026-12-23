'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Runs a change, then reloads the page's figures. `busy` lasts until the new ones are showing. */
export function useApiAction() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function run(change: () => Promise<unknown>): Promise<boolean> {
    setSending(true);
    setError(null);
    try {
      await change();
      startRefresh(() => router.refresh());
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      return false;
    } finally {
      setSending(false);
    }
  }
  return { run, busy: sending || refreshing, error };
}
