import type { ComponentProps } from 'react';
import { Field } from '@/components/ui/field';

/** "4,000", "₹1,00,000" and "4000" are all amounts. Keeps only the number, for the API. */
export const readAmount = (typed: string): number => Number(typed.replace(/[₹,\s]/g, ''));
export const isAmount = (typed: string): boolean => typed.trim() !== '' && readAmount(typed) > 0;

type Props = Omit<ComponentProps<typeof Field>, 'value' | 'onChange' | 'type'> & { value: string; onAmount: (typed: string) => void };

export function AmountField({ onAmount, ...props }: Props) {
  return (
    <Field
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      required
      onChange={(e) => onAmount(e.target.value.replace(/[^\d.,₹\s]/g, ''))}
    />
  );
}
