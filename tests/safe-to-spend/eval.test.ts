import { describe, expect, it } from 'vitest';
import { buildCases } from './mock/generate.js';
import { HELD_BACK_PEOPLE } from './mock/heldBack.js';
import { MESSY_CHECK_PEOPLE } from './mock/messyCheck.js';
import { PEOPLE } from './mock/people.js';
import { scoreCase, summarize } from './score.js';
import { bankBalance, current } from './versions.js';

// Floors, set a little under the scores at the time of writing, so a change that makes the
// figure worse fails here. `pnpm --filter @switch/tests eval:safe-to-spend` has the full picture.
describe('safe-to-spend on mock people', () => {
  it.each([
    ['tuning', PEOPLE, 1, 0.86, 0.05],
    ['held-back', HELD_BACK_PEOPLE, 11, 0.78, 0.02],
    ['messy', MESSY_CHECK_PEOPLE, 31, 0.6, 0.16],
  ] as const)('%s people stay above the floor', (_name, people, seed, right, tooHigh) => {
    const s = summarize(buildCases([...people], [seed]).map((c) => scoreCase(c, current(c))));
    expect(s.right / s.cases).toBeGreaterThanOrEqual(right);
    expect(s.tooHigh / s.cases).toBeLessThanOrEqual(tooHigh);
    expect(s.billsFound / s.billsDue).toBeGreaterThanOrEqual(0.93);
  });

  it('gives the correct answers full marks and the bare balance poor ones', () => {
    const cases = buildCases(PEOPLE, [1]);
    const perfect = summarize(cases.map((c) => scoreCase(c, { payday: c.truth.payday, bills: c.truth.bills, safeToSpend: c.truth.safeToSpend })));
    expect(perfect).toMatchObject({ right: cases.length, billsFound: perfect.billsDue, falseBills: 0, wrongYes: 0, wrongNo: 0 });
    const naive = summarize(cases.map((c) => scoreCase(c, bankBalance(c))));
    expect(naive.tooHigh / naive.cases).toBeGreaterThan(0.5);
  });
});
