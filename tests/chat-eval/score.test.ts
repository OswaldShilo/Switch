import { describe, expect, it } from 'vitest';
import { amountsIn, contains, madeUp, numbersIn, verdictOf } from './score.js';

describe('chat scoring', () => {
  it('reads the answer a reply opens with', () => {
    const cases: [string, string | null][] = [
      ['**Yes**, you can afford it.', 'yes'],
      ['Yes, but it would be tight.', 'tight'],
      ['Yes. It is not tight at all.', 'yes'],
      ["**Tight.** It fits, but not with your usual spending.", 'tight'],
      ['No. Money is tight until payday.', 'no'],
      ["You can't afford this before payday.", 'no'],
      ['What does the laptop cost?', null],
      ['Here is the working:\n- Balance ₹46,300', null],
    ];
    for (const [reply, answer] of cases) expect(verdictOf(reply), reply).toBe(answer);
  });

  it('reads amounts, and leaves dates, years, account numbers and percentages alone', () => {
    expect(amountsIn('**₹1,50,000** on 2026-12-24, 24 December 2026, XXXX4321, 45%, 9 days, Rs. 649, 1.5 lakh, 2.5k, 14000.50')).toEqual([150000, 649, 150000, 2500, 14000.5]);
    expect(amountsIn('Rent: ₹14,000, then ₹349.')).toEqual([14000, 349]);
  });

  it('spots an amount nobody gave', () => {
    const known = numbersIn({ balance: 46300, bills: [{ amount: 649, why: '₹2000 has been paid since.' }], total: '1200.00' });
    expect(madeUp('₹46,300 less ₹649, ₹2,000 and ₹1,200', known)).toEqual([]);
    expect(madeUp('That leaves ₹45,651', known)).toEqual([45651]);
    expect(contains('short by ₹-649', 649)).toBe(true);
  });
});
