import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CardQuestions } from '@/components/CardQuestions';
import { H2, PANEL, PageIntro, Section } from '@/components/Section';
import { WorkingEditor } from '@/components/WorkingEditor';
import { RuleForm } from '@/components/RuleForm';
import { Calendar } from '@/components/stickers';
import { buttonVariants } from '@/components/ui/button';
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
    <>
      <Section>
        <PageIntro above="Step 2 of 2" title="Does this look right?">
          <Calendar className="hidden w-36 -rotate-6 lg:block" />
          <p className="text-muted-foreground">
            {figure.payday ? `Switch expects your next payday on ${dayLabel(figure.payday)} and found ${bills}.` : `Switch couldn’t find a regular payday. It found ${bills}.`}{' '}
            It can’t see cash or accounts you haven’t connected, so add anything that’s missing.
          </p>
        </PageIntro>
        {figure.cardsToCheck.length > 0 && <div className="mt-10"><CardQuestions figure={figure} accessToken={accessToken} /></div>}
        {figure.rules.length === 0 && (
          <div className={`${PANEL} mt-10`}>
            <h2 className="mb-4 text-[26px] leading-tight font-bold tracking-tight">Is there money you never want to touch?</h2>
            <RuleForm accessToken={accessToken} />
          </div>
        )}
      </Section>
      <Section tone="cream" className="grid gap-x-20 gap-y-8 lg:grid-cols-[1fr_1.5fr]">
        <h2 className={H2}>What Switch found</h2>
        <div className="space-y-8">
          <div className={PANEL}><WorkingEditor figure={figure} accessToken={accessToken} /></div>
          <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Looks right, go to Home</Link>
        </div>
      </Section>
    </>
  );
}
