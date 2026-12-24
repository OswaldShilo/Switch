'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/apiClient';

export function SampleButton({ accessToken, label, goTo, variant }: { accessToken: string; label: string; goTo: string; variant?: 'default' | 'outline' }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      await apiSend('POST', '/api/sample-data', accessToken);
      router.push(goTo);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <Button size="lg" variant={variant} onClick={start} disabled={busy}>{busy ? 'Setting up…' : label}</Button>
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}
    </div>
  );
}
