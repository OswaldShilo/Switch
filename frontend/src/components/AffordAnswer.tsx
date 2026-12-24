import { inr } from '@/lib/format';
import type { Affordability } from '@/lib/safeToSpend';

/** The answer in one word, and why. */
export function answerText({ price, answer, leftAfter, shortBy, dependsOnCard, working }: Affordability): [word: string, why: string] {
  const before = working.payday ? 'before payday' : 'in that time';
  switch (answer) {
    case 'yes':
      return ['Yes', `After ${inr(price)} you’d have ${inr(leftAfter)} left. You usually spend about ${inr(working.usualSpending)} ${before}, and that still fits.`];
    case 'tight':
      return ['Tight', `After ${inr(price)} you’d have ${inr(leftAfter)} left, but you usually spend about ${inr(working.usualSpending)} ${before}.`];
    case 'no':
      return ['No', `${inr(price)} is ${inr(shortBy)} more than you have once bills and your rules are covered.${dependsOnCard ? ' That counts a guess at your card bill, and a smaller real one could change this. Enter the real amount to be sure.' : ''}`];
  }
}

/** The answer inside a chat reply. Home shows the same words larger. */
export function AffordAnswer({ check }: { check: Affordability }) {
  const [word, why] = answerText(check);
  return (
    <div role="status" className="on-cream flex items-center gap-4 rounded-2xl p-4">
      <strong className="text-4xl leading-none font-extrabold tracking-[-0.04em]">{word}.</strong>
      <p>{why}</p>
    </div>
  );
}
