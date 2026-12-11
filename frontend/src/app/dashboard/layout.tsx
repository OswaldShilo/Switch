import Link from 'next/link';
import { getSessionEmail } from '@/lib/dashboardData';
import { DashboardNav } from '@/components/DashboardNav';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard/spending', label: 'Spending' },
  { href: '/dashboard/subscriptions', label: 'Subscriptions' },
  { href: '/dashboard/consents', label: 'Consents' },
  { href: '/dashboard/chat', label: 'Chat' },
  { href: '/dashboard/memory', label: 'Memory' },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // middleware.ts already redirects unauthenticated requests to /login before
  // this layout ever renders; this is just for showing the signed-in email.
  // getSessionEmail() shares its Supabase call with getAccessToken() (via
  // React's cache()) rather than making a second one for this request.
  const email = await getSessionEmail();

  return (
    <div className="min-h-screen bg-city-canvas">
      <header className="w-full sticky top-0 z-40 bg-city-canvas/90 backdrop-blur-md border-b border-city-border">
        <div className="max-w-5xl mx-auto flex items-center justify-between px-4 sm:px-8 py-3">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="w-6 h-6 bg-city-dark rounded flex items-center justify-center shadow-pixel-sm">
              <span className="text-brand text-xs font-bold">S</span>
            </div>
            <span className="font-bold tracking-tight text-lg text-foreground">Switch</span>
          </Link>
          <DashboardNav links={NAV_LINKS} />
          {email && <span className="text-sm text-muted-foreground truncate max-w-[160px] sm:max-w-none">{email}</span>}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 sm:px-8 py-8">{children}</main>
    </div>
  );
}
