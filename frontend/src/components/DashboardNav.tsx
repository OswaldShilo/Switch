'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function DashboardNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();

  return (
    <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={active ? 'text-foreground font-semibold' : 'hover:text-foreground transition-colors'}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
