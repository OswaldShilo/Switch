'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';

// Shows that a page is on its way. This stands in for a dashboard/loading.tsx: with that file,
// about one router.refresh() in four never finished (Next 15.5.22), which left an old figure on
// screen after a bill or rule was changed.
function NavLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? 'animate-pulse text-primary' : undefined}>{label}</span>;
}

export function DashboardNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="order-last flex w-full items-center justify-between font-medium text-muted-foreground md:order-none md:w-auto md:gap-8">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={active ? 'border-b-[3px] border-primary py-1.5 font-bold text-foreground' : 'border-b-[3px] border-transparent py-1.5 transition-colors hover:text-foreground'}
          >
            <NavLabel label={link.label} />
          </Link>
        );
      })}
    </nav>
  );
}
