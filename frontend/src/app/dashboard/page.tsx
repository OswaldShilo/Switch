import type { Metadata } from 'next';
import Link from 'next/link';
import { CardQuestions } from '@/components/CardQuestions';
import { HomeOverview } from '@/components/HomeOverview';
import { SampleButton } from '@/components/SampleButton';
import { H2, INNER, PANEL, PageIntro, Section } from '@/components/Section';
import { Welcome } from '@/components/Welcome';
import { WorkingEditor } from '@/components/WorkingEditor';
import { DebitCard, Notes, PowerBill, RentReceipt } from '@/components/stickers';
import { buttonVariants } from '@/components/ui/button';
import { getAccessToken, getAccounts, getSafeToSpend } from '@/lib/dashboardData';
import { dayLabel, daysBetween, inr, timeLabel } from '@/lib/format';
import { CAUTION_TEXT, type SafeToSpend } from '@/lib/safeToSpend';

export const metadata: Metadata = { title: 'Home' };

export default async function HomePage() {
  const accessToken = await getAccessToken();
  const figure = await getSafeToSpend(accessToken);

  if (!figure) {
    const accounts = await getAccounts(accessToken);
    if (accounts.length === 0) return <Welcome accessToken={accessToken} />;
    return (
      <Section>
        <PageIntro title="No everyday account yet">
          <p>Safe to spend needs a savings or current account. The ones connected so far are other kinds.</p>
          <Link href="/dashboard/connect?new=1" className={buttonVariants({ size: 'lg' })}>Connect another bank</Link>
        </PageIntro>
      </Section>
    );
  }

  const afterUsual = figure.available - figure.usualSpending;

  return (
    <>
      {figure.sample && (
        <div className="bg-muted">
          <div className={`${INNER} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3 text-base`}>
            <p>This is sample data, not your money.</p>
            <div className="flex flex-wrap gap-2">
              {figure.cautions.includes('BALANCE_OLD') && <SampleButton accessToken={accessToken} label="Start the sample over" goTo="/dashboard" variant="outline" />}
              <Link href="/dashboard/connect" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Connect a bank</Link>
            </div>
          </div>
        </div>
      )}

      <Section className="lg:pt-10">
        <div className="mb-8">
          <PageIntro title={<Headline figure={figure} />}>
            <div className="hidden items-end lg:flex">
              <Notes className="w-44 -rotate-3" />
              <DebitCard className="-ml-3 w-34 rotate-8" />
            </div>
            <p className="text-muted-foreground">
              You usually spend about <strong className="text-foreground">{inr(figure.usualSpending)}</strong> on things like food and travel over this time.
              {figure.shortBy === 0 && (afterUsual >= 0 ? ` Do that and about ${inr(afterUsual)} would be spare.` : ` Do that and you’d run about ${inr(-afterUsual)} short.`)}
            </p>
          </PageIntro>
        </div>
        {figure.cautions.length > 0 && (
          <ul className="mb-8 max-w-3xl space-y-1.5 border-l-4 border-primary pl-4 text-base">
            {figure.cautions.map((c) => <li key={c}>{CAUTION_TEXT[c]}</li>)}
          </ul>
        )}
        {figure.cardsToCheck.length > 0 && <div className="mb-8 lg:mb-4"><CardQuestions figure={figure} accessToken={accessToken} /></div>}
        <HomeOverview figure={figure} accessToken={accessToken} />
      </Section>

      <Section tone="cream" className="grid gap-x-20 gap-y-8 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 className={H2}>How it’s worked out</h2>
          <p className="mt-4 max-w-sm text-muted-foreground">Your balance as of {timeLabel(figure.balanceFetchedAt)}, minus what’s already spoken for. Change anything that’s wrong.</p>
          <div className="mt-8 hidden items-end lg:flex">
            <RentReceipt className="w-36 -rotate-7" />
            <PowerBill className="-ml-1 w-48 rotate-5" />
          </div>
        </div>
        <div className={PANEL}><WorkingEditor figure={figure} accessToken={accessToken} /></div>
      </Section>
    </>
  );
}

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** The landing page's headline, with the person's own figures in it. */
function Headline({ figure }: { figure: SafeToSpend }) {
  const toPayday = figure.payday === figure.until ? daysBetween(figure.asOf, figure.until) : null;
  const when = toPayday === null ? `Until ${dayLabel(figure.until)}.` : toPayday <= 0 ? 'Payday is today.' : `${COUNT[toPayday] ?? toPayday} ${toPayday === 1 ? 'day' : 'days'} to payday.`;
  if (figure.shortBy > 0) return <>{when} You’re <span className="text-secondary">{inr(figure.shortBy)}</span> short for your bills and rules.</>;
  return <>{when} <span className="text-primary">{inr(figure.safeToSpend)}</span> is yours to spend.</>;
}
