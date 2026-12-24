import type { Metadata } from 'next';
import Link from 'next/link';
import { AffordCheck } from '@/components/AffordCheck';
import { CardQuestions } from '@/components/CardQuestions';
import { SampleButton } from '@/components/SampleButton';
import { Welcome } from '@/components/Welcome';
import { WorkingEditor } from '@/components/WorkingEditor';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getAccessToken, getAccounts, getSafeToSpend } from '@/lib/dashboardData';
import { inr, timeLabel } from '@/lib/format';
import { CAUTION_TEXT, horizon } from '@/lib/safeToSpend';

export const metadata: Metadata = { title: 'Home' };

export default async function HomePage() {
  const accessToken = await getAccessToken();
  const figure = await getSafeToSpend(accessToken);

  if (!figure) {
    const accounts = await getAccounts(accessToken);
    if (accounts.length === 0) return <Welcome accessToken={accessToken} />;
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">No everyday account yet</h1>
        <p className="text-sm text-muted-foreground">Safe to spend needs a savings or current account. The ones connected so far are other kinds.</p>
        <Link href="/dashboard/connect?new=1" className={buttonVariants({ size: 'lg' })}>Connect another bank</Link>
      </div>
    );
  }

  const afterUsual = figure.available - figure.usualSpending;

  return (
    <div className="space-y-6">
      {figure.sample && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <p>This is sample data, not your money.</p>
          <div className="flex flex-wrap gap-2">
            {figure.cautions.includes('BALANCE_OLD') && <SampleButton accessToken={accessToken} label="Start the sample over" goTo="/dashboard" variant="outline" />}
            <Link href="/dashboard/connect" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Connect a bank</Link>
          </div>
        </div>
      )}

      <section className="rounded-2xl border border-city-dark bg-card p-5 shadow-pixel-sm sm:p-7">
        <h1 className="text-sm font-medium text-muted-foreground">Safe to spend {horizon(figure)}</h1>
        <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">{inr(figure.safeToSpend)}</p>
        {figure.shortBy > 0 && <p className="mt-2 font-medium text-destructive">Your bills and rules come to {inr(figure.shortBy)} more than your balance.</p>}
        <p className="mt-2 text-xs text-muted-foreground">Balance as of {timeLabel(figure.balanceFetchedAt)}</p>

        <div className="mt-5 border-t border-border pt-4 text-sm">
          <p>
            Your usual spending over this time is about <strong className="tabular-nums">{inr(figure.usualSpending)}</strong>, for things like food and travel. It isn’t taken off above.
          </p>
          {figure.shortBy === 0 && (
            <p className="mt-1 text-muted-foreground">
              {afterUsual >= 0 ? `Spend as usual and about ${inr(afterUsual)} would be spare.` : `Spend as usual and you’d run about ${inr(-afterUsual)} short.`}
            </p>
          )}
        </div>
        {figure.cautions.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-4 text-sm text-amber-800">
            {figure.cautions.map((c) => <li key={c}>{CAUTION_TEXT[c]}</li>)}
          </ul>
        )}
      </section>

      <CardQuestions figure={figure} accessToken={accessToken} />

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>How it’s worked out</CardTitle></CardHeader>
          <CardContent><WorkingEditor figure={figure} accessToken={accessToken} /></CardContent>
        </Card>
        <Card className="order-first lg:order-none lg:col-span-2">
          <CardHeader><CardTitle>Can I afford this?</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <AffordCheck available={figure.available} accessToken={accessToken} />
            <p className="text-xs text-muted-foreground">
              Want to talk it through? <Link href="/dashboard/chat" className="underline underline-offset-2">Ask in chat</Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
