import type { Metadata } from 'next';
import { H1, PageIntro, Section } from '@/components/Section';
import { Chai, ShopQr } from '@/components/stickers';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { getAccessToken, getAccounts } from '@/lib/dashboardData';
import { ChatPanel } from './ChatPanel';

export const metadata: Metadata = { title: 'Chat' };

export default async function ChatPage() {
  const accessToken = await getAccessToken();

  const accounts = await getAccounts(accessToken);

  if (accounts.length === 0) {
    return (
      <Section>
        <PageIntro title="Chat">
          <p className="text-muted-foreground">Chat answers from your own accounts, so it needs one first. Sample data works too.</p>
          <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Get started</Link>
        </PageIntro>
      </Section>
    );
  }

  return (
    <Section className="flex flex-col gap-x-16 gap-y-8 lg:flex-row lg:items-start">
      <div className="min-w-0 lg:flex-1">
        <h1 className={H1}>Ask about your money</h1>
        <p className="mt-5 max-w-md text-muted-foreground">
          Ask whether you can afford something, or about your spending. Money figures come from the same sum as Home.
        </p>
        <div className="mt-8 hidden items-end lg:flex">
          <ShopQr className="w-28 -rotate-5" />
          <Chai className="-ml-2 w-18 rotate-4" />
        </div>
      </div>
      <div className="min-w-0 lg:flex-[1.6]">
        <ChatPanel accessToken={accessToken} />
      </div>
    </Section>
  );
}
