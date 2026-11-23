'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_LINKS } from '@/lib/nav';

export function DashboardHeader() {
  const pathname = usePathname();

  return (
    <header className="w-full pt-5 px-4 sm:px-8 sticky top-0 z-40">
      <div className="max-w-5xl mx-auto flex items-center justify-between px-5 py-2.5 rounded-2xl bg-white/85 backdrop-blur-md border border-city-border shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-6 h-6 bg-city-dark rounded flex items-center justify-center shadow-pixel-sm">
            <span className="text-brand text-xs font-bold">S</span>
          </div>
          <span className="font-bold tracking-tight text-lg">Switch</span>
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-600">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={active ? 'text-city-dark font-semibold' : 'hover:text-city-dark transition-colors'}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <span className="text-sm text-gray-500">demo@switch.app</span>
      </div>
    </header>
  );
}
