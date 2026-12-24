import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Field({ label, className, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className={cn('block text-[15px] font-medium', className)}>
      {label}
      <input
        {...props}
        className="mt-1.5 h-12 w-full rounded-xl border-[1.5px] border-input bg-field px-3.5 text-base font-normal text-landing-forest placeholder:text-landing-bills outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      />
    </label>
  );
}
