import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CardQuestions } from '@/components/CardQuestions';
import { WorkingEditor } from '@/components/WorkingEditor';
import { RuleForm } from '@/components/RuleForm';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getAccessToken, getSafeToSpend } from '@/lib/dashboardData';
import { dayLabel } from '@/lib/format';

export const metadata: Metadata = { title: 'Check your bills' };

export default async function ReadyPage() {
  const accessToken = await getAccessToken();
  const figure = await getSafeToSpend(accessToken);
  if (!figure) redirect('/dashboard');

  const count = new Set(figure.bills.map((b) => b.billId)).size;
  const bills = `${count === 0 ? 'no bills' : count === 1 ? '1 bill' : `${count} bills`} due ${figure.payday ? 'before then' : 'in the next 30 days'}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Step 2 of 2</p>
        <h1 className="text-2xl font-semibold">Does this look right?</h1>
        <p className="text-sm text-muted-foreground">
          {figure.payday ? `Switch expects your next payday on ${dayLabel(figure.payday)} and found ${bills}.` : `Switch couldn’t find a regular payday. It found ${bills}.`}{' '}
          It can’t see cash or accounts you haven’t connected, so add anything that’s missing.
        </p>
      </div>
      <CardQuestions figure={figure} accessToken={accessToken} />
      {figure.rules.length === 0 && (
        <Card>
          <CardHeader><CardTitle>Is there money you never want to touch?</CardTitle></CardHeader>
          <CardContent><RuleForm accessToken={accessToken} /></CardContent>
        </Card>
      )}
      <Card>
        <CardHeader><CardTitle>What Switch found</CardTitle></CardHeader>
        <CardContent><WorkingEditor figure={figure} accessToken={accessToken} /></CardContent>
      </Card>
      <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Looks right, go to Home</Link>
    </div>
  );
}
