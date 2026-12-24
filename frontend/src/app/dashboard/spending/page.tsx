import type { Metadata } from 'next';
import Link from 'next/link';
import type { SummaryResponse } from '@switch/shared';
import { AnomalyAlerts } from '@/components/AnomalyAlerts';
import { ForecastCard } from '@/components/ForecastCard';
import { RunAnalysisButton } from '@/components/RunAnalysisButton';
import { H2, PageIntro, Section } from '@/components/Section';
import { PowerBill, RentReceipt } from '@/components/stickers';
import { buttonVariants } from '@/components/ui/button';
import { analysisRunning, fetchAnomalies, fetchCombinedForecasts } from '@/lib/analysisClient';
import { apiGet } from '@/lib/apiClient';
import { getAccessToken, getAccounts } from '@/lib/dashboardData';
import { inr } from '@/lib/format';
import { UnsortedPayees, type Unsorted } from './UnsortedPayees';
import { SpendingExplorer, type CategorySpend, type MonthSpend } from './SpendingExplorer';

const MONTHS = 12;

/** This month and the 11 before it, by the date in India. Starting on the 1st keeps every month whole, so they can be compared. */
function lastTwelveMonths(): { from: string; to: string } {
  const now = new Date(Date.now() + 5.5 * 3_600_000);
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1));
  return { from: start.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) };
}

const longDate = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

const OTHER = 'Other';

/** One entry per month that has spending, and every category largest first, with Other at the end. */
function arrange(rows: { month: string; category: string | null; total: string }[]): { months: MonthSpend[]; categories: CategorySpend[] } {
  const months = new Map<string, MonthSpend>();
  const categories = new Map<string, number>();
  for (const row of rows) {
    const name = row.category ?? OTHER;
    const amount = Number(row.total);
    const month = months.get(row.month) ?? { month: row.month, total: 0, byCategory: {} };
    month.total += amount;
    month.byCategory[name] = (month.byCategory[name] ?? 0) + amount;
    months.set(row.month, month);
    categories.set(name, (categories.get(name) ?? 0) + amount);
  }
  return {
    months: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
    categories: [...categories].map(([name, total]) => ({ name, total })).filter((c) => c.total > 0).sort((a, b) => Number(a.name === OTHER) - Number(b.name === OTHER) || b.total - a.total),
  };
}

export const metadata: Metadata = { title: 'Spending' };

export default async function SpendingPage() {
  const accessToken = await getAccessToken();
  const accounts = await getAccounts(accessToken);

  if (accounts.length === 0) {
    return (
      <Section>
        <PageIntro title="Spending">
          <p className="text-muted-foreground">Nothing to show until an account is connected.</p>
          <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Get started</Link>
        </PageIntro>
      </Section>
    );
  }

  const ids = accounts.map((a) => a.accountId);
  const { from, to } = lastTwelveMonths();
  const [summary, anomalies, forecasts, canAnalyse, unsorted] = await Promise.all([
    apiGet<SummaryResponse>(`/api/summary?metrics=income,category_by_month&from=${from}&to=${to}`, accessToken),
    Promise.all(ids.map((id) => fetchAnomalies(id, accessToken))).then((found) => found.flat()),
    fetchCombinedForecasts(ids, accessToken),
    analysisRunning(accessToken),
    apiGet<Unsorted>('/api/categories/unsorted', accessToken),
  ]);

  const { months, categories } = arrange((summary.categoryByMonth as Parameters<typeof arrange>[0] | undefined) ?? []);
  const income = Number(summary.income ?? 0);
  const spent = categories.reduce((sum, c) => sum + c.total, 0);

  return (
    <>
      <Section>
        <PageIntro title={<Headline income={income} spent={spent} />}>
          <p className="text-muted-foreground">
            {longDate(from)} to {longDate(to)}, from {[...new Set(accounts.map((a) => a.bank))].join(' and ')}.
          </p>
          {canAnalyse && <RunAnalysisButton accountIds={ids} accessToken={accessToken} />}
        </PageIntro>
        {(income > 0 || spent > 0) && <InAndOut income={income} spent={spent} />}
        {categories.length > 0 && (
          <div className="mt-14 lg:mt-20"><SpendingExplorer months={months} categories={categories} thisMonth={to.slice(0, 7)} /></div>
        )}
      </Section>

      <UnsortedPayees {...unsorted} accessToken={accessToken} />

      {(anomalies.length > 0 || forecasts.length > 0) && (
        <Section tone="cream" className="grid gap-x-20 gap-y-14 lg:grid-flow-col lg:auto-cols-fr">
          <AnomalyAlerts anomalies={anomalies} />
          <ForecastCard forecasts={forecasts} />
        </Section>
      )}

      <Section tone="sun" className="flex flex-col gap-x-16 gap-y-8 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className={H2}>Some of this comes back every month.</h2>
          <p className="mt-4 mb-6 max-w-md">See the rent, bills, loans and subscriptions Switch found, and what each one costs in a year.</p>
          <Link href="/dashboard/subscriptions" className={buttonVariants({ size: 'lg' })}>Regular payments</Link>
        </div>
        <div className="flex shrink-0 items-end">
          <RentReceipt className="w-32 -rotate-7" />
          <PowerBill className="-ml-1 w-44 rotate-5" />
        </div>
      </Section>
    </>
  );
}

function Headline({ income, spent }: { income: number; spent: number }) {
  if (income === 0 && spent === 0) return <>No money in or out yet.</>;
  if (income === 0) return <>You spent <span className="text-primary">{inr(spent)}</span>.</>;
  if (spent > income) return <>You spent <span className="text-secondary">{inr(spent - income)}</span> more than came in.</>;
  return <>You kept <span className="text-primary">{inr(income - spent)}</span>, {Math.round(((income - spent) / income) * 100)}% of what came in.</>;
}

/** Money in as one bar, and how much of it went out again. */
function InAndOut({ income, spent }: { income: number; spent: number }) {
  const kept = Math.max(0, income - spent);
  const over = Math.max(0, spent - income);
  const parts = [
    { label: 'Money out', amount: spent, width: spent - over, color: 'bg-landing-bills' },
    { label: 'Kept', amount: kept, width: kept, color: 'bg-landing-sun' },
    { label: 'More than came in', amount: over, width: over, color: 'bg-landing-coral' },
  ].filter((p) => p.amount > 0);
  return (
    <div className="mt-8 lg:mt-12">
      <div aria-hidden className="flex h-16 gap-1 overflow-hidden rounded-md lg:h-20">
        {parts.map((p) => <div key={p.label} className={`min-w-1 basis-0 ${p.color}`} style={{ flexGrow: p.width }} />)}
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-12 gap-y-3">
        <div>
          <dt className="text-[15px] text-muted-foreground">Money in</dt>
          <dd className="text-2xl font-extrabold tracking-tight">{inr(income)}</dd>
        </div>
        {parts.map((p) => (
          <div key={p.label}>
            <dt className="flex items-center gap-2 text-[15px] text-muted-foreground"><span className={`size-3.5 ${p.color}`} />{p.label}</dt>
            <dd className="text-2xl font-extrabold tracking-tight">{inr(p.amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
