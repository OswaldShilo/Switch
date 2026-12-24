import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { BankDto, ConsentDto } from '@switch/shared';
import { H1, Section } from '@/components/Section';
import { DebitCard } from '@/components/stickers';
import { apiGet } from '@/lib/apiClient';
import { getAccessToken } from '@/lib/dashboardData';
import { ConnectFlow } from './ConnectFlow';

export const metadata: Metadata = { title: 'Connect a bank' };

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const accessToken = await getAccessToken();
  const [banks, consents] = await Promise.all([
    apiGet<BankDto[]>('/api/banks', accessToken),
    apiGet<ConsentDto[]>('/api/consents', accessToken),
  ]);

  // Post-login landing spot per the product flow (landing -> signup -> connect -> dashboard):
  // skip straight to the dashboard if the user already has an active connection, unless they
  // navigated here explicitly to add another bank (?new=1, used by the dashboard nav link).
  const hasActiveConnection = consents.some((c) => c.status === 'ACTIVE' && c.fipId !== 'sample');
  const params = await searchParams;
  if (hasActiveConnection && params.new !== '1') {
    redirect('/dashboard');
  }

  return (
    <Section className="flex flex-col gap-x-16 gap-y-8 lg:flex-row">
      <div className="min-w-0 lg:flex-1">
        <h1 className={H1}>Connect a bank account</h1>
        <p className="mt-5 max-w-md text-muted-foreground">
          You approve what your bank shares through India’s Account Aggregator network. Switch can read it but can’t move money.
        </p>
        <DebitCard className="mt-8 hidden w-48 -rotate-6 lg:block" />
      </div>
      <div className="min-w-0 lg:flex-[1.3]">
        <ConnectFlow banks={banks} consents={consents} accessToken={accessToken} />
      </div>
    </Section>
  );
}
