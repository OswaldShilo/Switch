'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

// Covers every page under /dashboard. The error itself goes to the server log: in production its
// message is hidden from the browser, so showing it only confused people.
export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();
  const retry = () =>
    startRetry(() => {
      router.refresh(); // reset() alone would show the same failed result again
      reset();
    });
  return (
    <div className="flex flex-col items-center gap-4 px-5 py-24 text-center">
      <h1 className="text-[38px] leading-tight font-extrabold tracking-[-0.04em] text-balance">Switch couldn’t load this page</h1>
      <p className="max-w-sm text-muted-foreground">It couldn’t get your data from its server. Nothing has been changed or lost.</p>
      <Button size="lg" onClick={retry} disabled={retrying}>{retrying ? 'Trying…' : 'Try again'}</Button>
    </div>
  );
}
