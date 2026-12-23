'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { PixelDot } from '@/components/PixelDot';
import { triggerAllPipelines } from '@/lib/analysisClient';

export function RunAnalysisButton({ accountIds, accessToken }: { accountIds: string[]; accessToken: string }) {
  const [running, setRunning] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const router = useRouter();

  async function handleRun() {
    try {
      setRunning(true);
      setStatusText('Running ML Pipelines...');
      await Promise.all(accountIds.map((id) => triggerAllPipelines(id, accessToken)));
      setStatusText('Insights Updated!');
      setTimeout(() => setStatusText(null), 2500);
      router.refresh();
    } catch (err) {
      setStatusText('Analysis Failed');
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
        size="sm"
        variant="outline"
        className="border-brand/30 bg-brand-subtle text-brand-dark hover:bg-brand-mint hover:text-brand-dark transition-all shadow-sm"
      >
        <PixelDot className={running ? 'bg-brand animate-pulse mr-1.5' : 'bg-brand-dark mr-1.5'} />
        {running ? 'Running ML Engine...' : 'Run ML Analysis'}
      </Button>
      {statusText && (
        <span className="text-xs font-medium text-muted-foreground animate-fade-in">
          {statusText}
        </span>
      )}
    </div>
  );
}
