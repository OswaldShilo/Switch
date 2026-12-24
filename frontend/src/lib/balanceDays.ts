import { daysBetween } from './format';
import type { BillLine, SafeToSpend } from './safeToSpend';

export interface BalanceDay {
  date: string;
  /** Bills that have gone out by this day but hadn't the day before. */
  paid: BillLine[];
  /** What is in the account, split by what it's for. */
  owed: number;
  safe: number;
  kept: number;
}

const DAY = 86_400_000;

/** The account from today to payday, if only the known bills go out. A bill leaves the balance on its due day. */
export function balanceDays(s: SafeToSpend): BalanceDay[] {
  const last = Math.max(0, daysBetween(s.asOf, s.until));
  // Today's column shows today's balance, so anything due today or overdue leaves on the next one.
  const dayOf = (b: BillLine) => Math.min(Math.max(1, daysBetween(s.asOf, b.dueDate)), last);
  const safe = Math.max(0, s.available);
  // If there isn't enough for everything, bills come out before the money meant to be kept.
  const kept = Math.min(s.rulesTotal, Math.max(0, s.balance - s.billsTotal));
  let left = s.balance;
  return Array.from({ length: last + 1 }, (_, i) => {
    const paid = i === 0 ? [] : s.bills.filter((b) => dayOf(b) === i);
    left -= paid.reduce((sum, b) => sum + b.amount, 0);
    return { date: new Date(Date.parse(s.asOf) + i * DAY).toISOString().slice(0, 10), paid, owed: Math.max(0, left - safe - kept), safe, kept };
  });
}
