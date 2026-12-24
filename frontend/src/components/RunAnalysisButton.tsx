'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { triggerAllPipelines } from '@/lib/analysisClient';

export function RunAnalysisButton({ accountIds, accessToken }: { accountIds: string[]; accessToken: string }) {
  const [running, setRunning] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const router = useRouter();

  async function handleRun() {
    try {
      setRunning(true);
      setStatusText('Looking for patterns…');
      await Promise.all(accountIds.map((id) => triggerAllPipelines(id, accessToken)));
      setStatusText('Up to date');
      setTimeout(() => setStatusText(null), 2500);
      router.refresh();
    } catch (err) {
      setStatusText('That didn’t work. Try again.');
      setTimeout(() => setStatusText(null), 3000);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <Button
        onClick={handleRun}
        disabled={running}
        size="lg"
        variant="outline"
      >
        {running ? 'Working…' : 'Update insights'}
      </Button>
      {statusText && (
        <span className="text-[15px] font-medium text-muted-foreground">
          {statusText}
        </span>
      )}
    </div>
  );
}
