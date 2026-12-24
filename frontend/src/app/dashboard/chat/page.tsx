import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Chat</h1>
        <p className="text-sm text-muted-foreground">Chat answers from your own accounts, so it needs one first. Sample data works too.</p>
        <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Get started</Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Chat</h1>
        <p className="text-sm text-muted-foreground">
          Ask whether you can afford something, or about your spending. Money figures come from the same sum as Home.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Conversation</CardTitle>
        </CardHeader>
        <CardContent>
          <ChatPanel accessToken={accessToken} />
        </CardContent>
      </Card>
    </div>
  );
}
