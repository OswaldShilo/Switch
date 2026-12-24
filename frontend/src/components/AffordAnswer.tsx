import { inr } from '@/lib/format';
import type { Affordability } from '@/lib/safeToSpend';

const STYLE = {
  yes: 'border-brand/40 bg-brand-mint',
  tight: 'border-amber-500/40 bg-amber-500/10',
  no: 'border-destructive/30 bg-destructive/10',
};

export function AffordAnswer({ check }: { check: Affordability }) {
  const { price, answer, leftAfter, shortBy, dependsOnCard, working } = check;
  const before = working.payday ? 'before payday' : 'in that time';
  const text = {
    yes: ['Yes', `After ${inr(price)} you’d have ${inr(leftAfter)} left. You usually spend about ${inr(working.usualSpending)} ${before}, and that still fits.`],
    tight: ['Tight', `After ${inr(price)} you’d have ${inr(leftAfter)} left, but you usually spend about ${inr(working.usualSpending)} ${before}.`],
    no: ['No', `${inr(price)} is ${inr(shortBy)} more than you have once bills and your rules are covered.${dependsOnCard ? ' That counts a guess at your card bill, and a smaller real one could change this. Enter the real amount to be sure.' : ''}`],
  }[answer];
  return (
    <div role="status" className={`rounded-lg border p-3 text-sm ${STYLE[answer]}`}>
      <p className="font-semibold">{text[0]}</p>
      <p>{text[1]}</p>
    </div>
  );
}
