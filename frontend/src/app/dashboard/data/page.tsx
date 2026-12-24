import type { Metadata } from 'next';
import Link from 'next/link';
import type { ConsentDto } from '@switch/shared';
import { ConfirmButton } from '@/components/ConfirmButton';
import { H2, PANEL, PageIntro, Section } from '@/components/Section';
import { SignOutButton } from '@/components/SignOutButton';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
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
      <li key={c.consentId} className="flex items-start justify-between gap-4 py-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-lg font-bold">
            {name} <Badge variant={c.status === 'ACTIVE' ? 'default' : 'outline'}>{STATUS[c.status] ?? c.status}</Badge>
          </p>
          <p className="text-[15px] text-muted-foreground">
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
    <>
      <Section>
        <PageIntro title="Your data">
          <p className="text-muted-foreground">What Switch can see, and what it remembers. Your money rules are on Home, in the working.</p>
        </PageIntro>
      </Section>
      <Section tone="cream" className="grid gap-x-20 gap-y-14 lg:grid-cols-2">
        <div className="space-y-5">
          <h2 className={H2}>Accounts</h2>
          <div className={`${PANEL} space-y-5`}>
          {active.length === 0 ? <p className="text-muted-foreground">Nothing is connected.</p> : <ul className="divide-y divide-border">{active.map(row)}</ul>}
          <Link href="/dashboard/connect?new=1" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Connect a bank</Link>
          {past.length > 0 && (
            <details>
              <summary className="cursor-pointer text-[15px] text-muted-foreground">Past requests ({past.length})</summary>
              <ul className="divide-y divide-border">{past.map(row)}</ul>
            </details>
          )}
          </div>
        </div>
        <div className="space-y-5">
          <h2 className={H2}>What Switch remembers</h2>
          <div className={PANEL}>
          {memories.length === 0 ? (
            <p className="text-muted-foreground">Nothing yet. Tell Switch a preference in chat and it will appear here.</p>
          ) : (
            <ul className="divide-y divide-border">
              {memories.map((m) => (
                <li key={m.memoryId} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="break-words">{m.content}</p>
                    <p className="text-[15px] text-muted-foreground">{dateLabel(m.createdAt)}</p>
                  </div>
                  <ConfirmButton label="Forget" question="Forget this? It can’t be undone." confirmLabel="Forget" method="DELETE" path={`/api/memories/${m.memoryId}`} accessToken={accessToken} />
                </li>
              ))}
            </ul>
          )}
          </div>
        </div>
      </Section>
      <Section><SignOutButton /></Section>
    </>
  );
}
