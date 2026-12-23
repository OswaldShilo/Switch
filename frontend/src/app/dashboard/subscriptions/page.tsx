import Link from 'next/link';
import type { Metadata } from 'next';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiGet } from '@/lib/apiClient';
import { getAccessToken } from '@/lib/dashboardData';
import { dayLabel, inr } from '@/lib/format';

export const metadata: Metadata = { title: 'Regular payments' };

interface RegularPayment {
  id: string;
  name: string;
  amount: number;
  estimated: boolean;
  every: { unit: 'days' | 'months'; count: number };
  nextDue: string;
  perYear: number;
}

function rhythm({ unit, count }: RegularPayment['every']): string {
  if (unit === 'days') return `every ${count} days`;
  return { 1: 'every month', 3: 'every 3 months', 12: 'every year' }[count] ?? `every ${count} months`;
}

export default async function RegularPaymentsPage() {
  const accessToken = await getAccessToken();
  const payments = await apiGet<RegularPayment[]>('/api/regular-payments', accessToken);
  const total = payments.reduce((sum, p) => sum + p.perYear, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/spending" className="text-xs text-muted-foreground underline underline-offset-2">Spending</Link>
        <h1 className="text-2xl font-semibold">Regular payments</h1>
        <p className="text-sm text-muted-foreground">Rent, bills, loans and subscriptions that Switch found in your transactions. Card payments with no fixed day aren’t listed.</p>
      </div>
      {payments.length === 0 ? (
        <div className="space-y-3">
          <p className="text-sm">None found yet.</p>
          <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Go to Home</Link>
        </div>
      ) : (
        <Card>
          <CardHeader><CardTitle>About {inr(total)} a year</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {payments.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">Next due {dayLabel(p.nextDue)}</p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p>{p.estimated && 'about '}{inr(p.amount)} <span className="text-xs text-muted-foreground">{rhythm(p.every)}</span></p>
                    <p className="text-xs text-muted-foreground">{inr(p.perYear)} a year</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
