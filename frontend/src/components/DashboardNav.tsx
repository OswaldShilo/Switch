'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';

// Shows that a page is on its way. This stands in for a dashboard/loading.tsx: with that file,
// about one router.refresh() in four never finished (Next 15.5.22), which left an old figure on
// screen after a bill or rule was changed.
function NavLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? 'animate-pulse text-foreground' : undefined}>{label}</span>;
}

export function DashboardNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="order-last flex w-full items-center justify-between text-sm md:order-none md:w-auto md:gap-6 font-medium text-muted-foreground">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={active ? 'py-1 text-foreground font-semibold' : 'py-1 hover:text-foreground transition-colors'}
          >
            <NavLabel label={link.label} />
          </Link>
        );
      })}
    </nav>
  );
}
