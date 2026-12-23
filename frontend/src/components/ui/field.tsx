import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Field({ label, className, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className={cn('block text-xs text-muted-foreground', className)}>
      {label}
      <input
        {...props}
        className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
      />
    </label>
  );
}
