import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseFinvuAccountXml } from '../../backend/core/src/adapter/finvuXml.js';
import { canAfford, safeToSpend, type SafeToSpend, type SafeToSpendInput } from '../../backend/core/src/safeToSpend/index.js';
import type { MockCase } from './mock/types.js';
import type { Answer, Version } from './score.js';

/** The statement as the app holds it after a real import. */
export function importCase(c: MockCase): SafeToSpendInput {
  const parsed = c.statements.map(parseFinvuAccountXml);
  return {
    asOf: c.asOf,
    accounts: parsed.map((p) => ({ id: p.account.maskedAccNumber, balance: Number(p.account.balance), fetchedAt: c.asOf })),
    transactions: parsed.flatMap((p) => p.transactions.map((t) => ({
      accountId: p.account.maskedAccNumber, date: t.txnDate, amount: Number(t.amount), direction: t.direction, narration: t.narration, merchant: null,
    }))),
    rules: c.rules,
  };
}

/** What a bank app tells you: the balance. */
export const bankBalance: Version = (c) => ({ payday: null, bills: [], safeToSpend: c.truth.balance });

export const current: Version = (c) => answer(safeToSpend(importCase(c)));

const sameCard = (a: string, b: string) => a.toLowerCase().split(' ').some((w) => w.length >= 4 && b.toLowerCase().includes(w.slice(0, 7)));

/**
 * The same, after the person answers what Switch asks about their cards with what is really due
 * before payday, or "nothing to pay". A card Switch doesn't ask about stays wrong.
 */
export const cardAnswered: Version = (c) => {
  const input = importCase(c);
  let left = c.truth.bills.filter((t) => t.kind === 'card');
  const addedBills = safeToSpend(input).cardsToCheck.map((q, i) => {
    const real = left.filter((t) => sameCard(q.name, t.name));
    left = left.filter((t) => !real.includes(t));
    return {
      id: `c${i}`, name: q.name, replaces: q.billId, enteredOn: c.asOf,
      amount: real.reduce((s, t) => s + t.amount, 0), dueDate: real[0]?.dueDate ?? safeToSpend(input).until,
    };
  });
  return answer(safeToSpend({ ...input, addedBills }));
};

const answer = (r: SafeToSpend): Answer => {
  return {
    payday: r.payday,
    bills: r.bills.map((b) => ({ name: b.name, dueDate: b.dueDate, amount: b.amount })),
    safeToSpend: r.available,
    canAfford: (price) => canAfford(price, r).answer !== 'no',
  };
};

// The category rules main seeds (backend/core/src/db/seed/categoryRules.ts), in the same order.
const CATEGORY_RULES: [RegExp, string][] = [
  [/swiggy|zomato/i, 'Food Delivery'], [/bigbasket|dmart/i, 'Groceries'], [/uber|ola/i, 'Transport'],
  [/amazon|myntra/i, 'Shopping'], [/netflix|spotify|hotstar|amazonprime|icloud|gym/i, 'Subscriptions'],
  [/bses|airtel/i, 'Utilities'], [/atm/i, 'Cash Withdrawal'], [/upi-transfer/i, 'Transfers'],
  [/SALARY CREDIT/i, 'Income'], [/NEFT RENT PAYMENT/i, 'Rent'],
];

/**
 * The detector on main. It has no payday, rules or safe-to-spend figure, so it is handed the
 * correct payday and rules and only its bill spotting is judged. With `names`, it is also handed
 * the payee names that a real import leaves blank.
 */
export function oldDetector(cases: MockCase[], names: boolean, nameOf: (narration: string) => string): Map<string, Answer> {
  const input = cases.map((c) => ({
    id: c.id,
    txns: importCase(c).transactions.map((t) => ({
      ...t, merchant: names ? nameOf(t.narration) : null, category: CATEGORY_RULES.find(([re]) => re.test(t.narration))?.[1] ?? null,
    })),
  }));
  const script = fileURLToPath(new URL('./old_detector.py', import.meta.url));
  const run = spawnSync(process.env.PYTHON ?? 'python3', [script], { input: JSON.stringify(input), maxBuffer: 1 << 28, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`old_detector.py failed (it needs backend/analysis installed; set PYTHON to that environment):\n${run.stderr}`);
  const found = JSON.parse(run.stdout) as Record<string, { merchant: string; typical_amount: number; cadence_days: number; next_expected: string }[]>;
  return new Map(cases.map((c) => {
    const until = c.truth.payday ?? new Date(Date.parse(c.asOf) + 30 * 86_400_000).toISOString().slice(0, 10);
    const bills = found[c.id].filter((d) => d.next_expected >= c.asOf && d.next_expected < until)
      .map((d) => ({ name: d.merchant, dueDate: d.next_expected, amount: d.typical_amount }));
    const held = c.truth.protected.reduce((s, r) => s + r.amount, 0);
    return [c.id, { payday: c.truth.payday, bills, safeToSpend: c.truth.balance - held - bills.reduce((s, b) => s + b.amount, 0) }];
  }));
}
