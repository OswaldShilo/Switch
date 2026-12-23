import type { Metadata } from 'next';
import Link from 'next/link';
import type { ConsentDto } from '@switch/shared';
import { ConfirmButton } from '@/components/ConfirmButton';
import { SignOutButton } from '@/components/SignOutButton';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiGet } from '@/lib/apiClient';
import { getAccessToken, getAccounts } from '@/lib/dashboardData';

interface MemoryDto { memoryId: string; content: string; createdAt: string }

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const STATUS: Record<string, string> = { ACTIVE: 'Connected', PENDING: 'Not finished', REVOKED: 'Stopped', REJECTED: 'Not approved', EXPIRED: 'Expired' };

export const metadata: Metadata = { title: 'Your data' };

export default async function DataPage() {
  const accessToken = await getAccessToken();
  const [consents, accounts, memories] = await Promise.all([
    apiGet<ConsentDto[]>('/api/consents', accessToken),
    getAccounts(accessToken),
    apiGet<MemoryDto[]>('/api/memories', accessToken),
  ]);
  const active = consents.filter((c) => c.status === 'ACTIVE');
  const past = consents.filter((c) => c.status !== 'ACTIVE');

  function row(c: ConsentDto) {
    const held = accounts.filter((a) => a.consentId === c.consentId);
    const name = c.fipId === 'sample' ? 'Sample Bank' : held[0]?.bank ?? c.fipId;
    return (
      <li key={c.consentId} className="flex items-start justify-between gap-4 py-3">
        <div className="min-w-0">
          <p className="font-medium">
            {name} <Badge variant={c.status === 'ACTIVE' ? 'default' : 'outline'}>{STATUS[c.status] ?? c.status}</Badge>
          </p>
          <p className="text-xs text-muted-foreground">
            {[...held.map((a) => a.maskedNumber), c.purpose, c.status === 'ACTIVE' && `access ends ${dateLabel(c.expiryAt)}`].filter(Boolean).join(' · ')}
          </p>
        </div>
        {c.status === 'ACTIVE' && (
          <ConfirmButton
            label="Stop sharing"
            question={`Switch will stop using ${name}. To undo this you’d connect it again.`}
            confirmLabel="Stop sharing"
            method="POST"
            path={`/api/consents/${c.consentId}/revoke`}
            accessToken={accessToken}
          />
        )}
      </li>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Your data</h1>
        <p className="text-sm text-muted-foreground">What Switch can see, and what it remembers. Your money rules are on Home, in the working.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Accounts</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {active.length === 0 ? <p className="text-muted-foreground">Nothing is connected.</p> : <ul className="divide-y divide-border">{active.map(row)}</ul>}
          <Link href="/dashboard/connect?new=1" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Connect a bank</Link>
          {past.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs text-muted-foreground">Past requests ({past.length})</summary>
              <ul className="divide-y divide-border">{past.map(row)}</ul>
            </details>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>What Switch remembers</CardTitle></CardHeader>
        <CardContent>
          {memories.length === 0 ? (
            <p className="text-muted-foreground">Nothing yet. Tell Switch a preference in chat and it will appear here.</p>
          ) : (
            <ul className="divide-y divide-border">
              {memories.map((m) => (
                <li key={m.memoryId} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="break-words">{m.content}</p>
                    <p className="text-xs text-muted-foreground">{dateLabel(m.createdAt)}</p>
                  </div>
                  <ConfirmButton label="Forget" question="Forget this? It can’t be undone." confirmLabel="Forget" method="DELETE" path={`/api/memories/${m.memoryId}`} accessToken={accessToken} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <SignOutButton />
    </div>
  );
}
