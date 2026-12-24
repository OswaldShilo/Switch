import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONE = { forest: '', cream: 'on-cream', sun: 'on-sun' };

export const INNER = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8 lg:px-12';

/** A full-width band of one colour. Pages under /dashboard are stacks of these, as the landing page is. */
export function Section({ tone = 'forest', className, children }: { tone?: keyof typeof TONE; className?: string; children: ReactNode }) {
  return (
    <section className={TONE[tone]}>
      <div className={cn(INNER, 'py-10 lg:py-16', className)}>{children}</div>
    </section>
  );
}

/** A sheet of white paper laid on a section. */
export const PANEL = 'on-white rounded-3xl px-5 py-6 sm:p-8';

export const H1 = 'text-[38px] leading-[1.05] font-extrabold tracking-[-0.04em] text-balance sm:text-5xl lg:text-[60px]';
export const H2 = 'text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] text-balance lg:text-[44px]';

/** The top of a page: a big heading, with the page's explanation and actions beside it. */
export function PageIntro({ title, above, children }: { title: ReactNode; above?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-x-16 gap-y-6 lg:flex-row lg:items-end">
      <div className="min-w-0 lg:flex-[1.7]">
        {above && <div className="mb-3 text-muted-foreground">{above}</div>}
        <h1 className={H1}>{title}</h1>
      </div>
      {children && <div className="min-w-0 space-y-5 lg:flex-1">{children}</div>}
    </div>
  );
}
