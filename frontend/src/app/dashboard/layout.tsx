import Link from 'next/link';
import { getSessionEmail } from '@/lib/dashboardData';
import { DashboardNav } from '@/components/DashboardNav';
import { INNER } from '@/components/Section';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Home' },
  { href: '/dashboard/spending', label: 'Spending' },
  { href: '/dashboard/chat', label: 'Chat' },
  { href: '/dashboard/data', label: 'Your data' },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // middleware.ts already redirects unauthenticated requests to /login before
  // this layout ever renders; this is just for showing the signed-in email.
  // getSessionEmail() shares its Supabase call with getAccessToken() (via
  // React's cache()) rather than making a second one for this request.
  const email = await getSessionEmail();

  return (
    <div className="flex min-h-screen flex-col bg-background text-[17px] leading-normal text-foreground">
      <header className="sticky top-0 z-40 w-full bg-background">
        <div className={`${INNER} flex flex-wrap items-center justify-between gap-y-1 py-4`}>
          <Link href="/dashboard" className="shrink-0 text-2xl font-extrabold tracking-tight outline-offset-3 hover:text-primary focus-visible:outline-3">
            Switch
          </Link>
          <DashboardNav links={NAV_LINKS} />
          {email && <span className="max-w-[180px] truncate text-[15px] text-muted-foreground sm:max-w-none">{email}</span>}
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
