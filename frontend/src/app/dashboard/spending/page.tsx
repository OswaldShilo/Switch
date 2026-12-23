import type { Metadata } from 'next';
import Link from 'next/link';
import type { SummaryResponse } from '@switch/shared';
import { AnomalyAlerts } from '@/components/AnomalyAlerts';
import { ForecastCard } from '@/components/ForecastCard';
import { RunAnalysisButton } from '@/components/RunAnalysisButton';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { analysisRunning, fetchAnomalies, fetchCombinedForecasts } from '@/lib/analysisClient';
import { apiGet } from '@/lib/apiClient';
import { getAccessToken, getAccounts } from '@/lib/dashboardData';
import { inr } from '@/lib/format';
import { CategoryDonut, type CategorySpend } from './CategoryDonut';
import { MonthlySpendBarChart, type MonthlyTotal } from './MonthlySpendBarChart';

/** The last 365 days, by the date in India. Stops at today, so future-dated rows don't count. */
function lastYear(): { from: string; to: string } {
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const now = Date.now() + 5.5 * 3_600_000;
  return { from: iso(now - 364 * 86_400_000), to: iso(now) };
}

export const metadata: Metadata = { title: 'Spending' };

export default async function SpendingPage() {
  const accessToken = await getAccessToken();
  const accounts = await getAccounts(accessToken);

  if (accounts.length === 0) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Spending</h1>
        <p className="text-sm text-muted-foreground">Nothing to show until an account is connected.</p>
        <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Get started</Link>
      </div>
    );
  }

  const ids = accounts.map((a) => a.accountId);
  const { from, to } = lastYear();
  const [summary, anomalies, forecasts, canAnalyse] = await Promise.all([
    apiGet<SummaryResponse>(`/api/summary?metrics=income,savings_rate,spend_by_category,mom_trend&from=${from}&to=${to}`, accessToken),
    Promise.all(ids.map((id) => fetchAnomalies(id, accessToken))).then((found) => found.flat()),
    fetchCombinedForecasts(ids, accessToken),
    analysisRunning(accessToken),
  ]);

  const byCategory: CategorySpend[] = ((summary.spendByCategory as { category: string | null; total: string }[] | undefined) ?? [])
    .map((r) => ({ category: r.category, total: Number(r.total) }));
  const months: MonthlyTotal[] = ((summary.momTrend as { month: string; total: string }[] | undefined) ?? [])
    .map((r) => ({ month: r.month, total: Number(r.total) }));
  const income = Number(summary.income ?? 0);
  const stats = [
    ['Money in', inr(income)],
    ['Money out', inr(byCategory.reduce((sum, c) => sum + c.total, 0))],
    ['Savings rate', income > 0 ? `${Math.round(Number(summary.savingsRate) * 100)}%` : '—'],
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Spending</h1>
          <p className="text-sm text-muted-foreground">Last 12 months · {accounts.map((a) => a.bank).join(' and ')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard/subscriptions" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Regular payments</Link>
          {canAnalyse && <RunAnalysisButton accountIds={ids} accessToken={accessToken} />}
        </div>
      </div>

      <AnomalyAlerts anomalies={anomalies} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <Card key={label}>
            <CardHeader><CardTitle>{label}</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-semibold">{value}</p></CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Spend by category</CardTitle></CardHeader>
        <CardContent><CategoryDonut data={byCategory} /></CardContent>
      </Card>

      <ForecastCard forecasts={forecasts} />

      <Card>
        <CardHeader><CardTitle>Monthly totals</CardTitle></CardHeader>
        <CardContent><MonthlySpendBarChart data={months} /></CardContent>
      </Card>
    </div>
  );
}
