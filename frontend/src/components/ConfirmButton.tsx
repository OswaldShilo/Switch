'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiSend } from '@/lib/apiClient';
import { useApiAction } from './useApiAction';

/** A button for something that can't be undone here. It asks once more before doing it. */
export function ConfirmButton({ label, question, confirmLabel, method, path, accessToken }: {
  label: string;
  question: string;
  confirmLabel: string;
  method: 'POST' | 'DELETE';
  path: string;
  accessToken: string;
}) {
  const { run, busy, error } = useApiAction();
  const [asking, setAsking] = useState(false);

  if (!asking) return <Button variant="outline" size="lg" onClick={() => setAsking(true)}>{label}</Button>;
  return (
    <div className="max-w-64 shrink-0 space-y-2 text-right">
      <p className="text-[15px]">{question}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="lg" disabled={busy} onClick={() => setAsking(false)}>Cancel</Button>
        <Button variant="destructive" size="lg" disabled={busy} onClick={async () => { if (await run(() => apiSend(method, path, accessToken))) setAsking(false); }}>
          {busy ? 'Working…' : confirmLabel}
        </Button>
      </div>
      {error && <p role="alert" className="text-[15px] font-medium text-destructive">{error}</p>}
    </div>
  );
}
