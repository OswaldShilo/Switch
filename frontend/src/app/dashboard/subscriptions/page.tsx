import Link from 'next/link';
import type { Metadata } from 'next';
import { H2, PANEL, PageIntro, Section } from '@/components/Section';
import { PowerBill, RentReceipt } from '@/components/stickers';
import { buttonVariants } from '@/components/ui/button';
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

  const ranked = [...payments].sort((a, b) => b.perYear - a.perYear);
  const back = <Link href="/dashboard/spending" className="underline underline-offset-4 hover:text-foreground">Spending</Link>;
  const about = <p className="text-muted-foreground">Rent, bills, loans and subscriptions that Switch found in your transactions. Card payments with no fixed day aren’t listed.</p>;

  if (payments.length === 0) {
    return (
      <Section>
        <PageIntro above={back} title="No regular payments found yet">
          {about}
          <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Go to Home</Link>
        </PageIntro>
      </Section>
    );
  }

  return (
    <>
      <Section>
        <PageIntro above={back} title={<>Regular payments take about <span className="text-primary">{inr(total)}</span> a year.</>}>
          <div className="hidden items-end lg:flex">
            <RentReceipt className="w-28 -rotate-7" />
            <PowerBill className="-ml-1 w-40 rotate-5" />
          </div>
          {about}
        </PageIntro>
      </Section>
      <Section tone="cream">
        <h2 className={H2}>What each one costs in a year</h2>
        <ul className={`${PANEL} mt-8 divide-y divide-border sm:py-4`}>
          {ranked.map((p) => (
            <li key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-4 lg:gap-x-8 lg:grid-cols-[1.1fr_2fr_14rem]">
              <div className="min-w-0">
                <p className="text-lg font-bold break-words">{p.name}</p>
                <p className="text-[15px] text-muted-foreground">Next due {dayLabel(p.nextDue)}</p>
              </div>
              <div aria-hidden className="order-last col-span-2 lg:order-none lg:col-span-1">
                <div className="h-5 min-w-1 rounded-r-md bg-landing-bills" style={{ width: `${(p.perYear / ranked[0].perYear) * 100}%` }} />
              </div>
              <div className="text-right">
                <p className="text-lg font-bold">{inr(p.perYear)}</p>
                <p className="text-[15px] text-muted-foreground">{p.estimated && 'about '}{inr(p.amount)} {rhythm(p.every)}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
