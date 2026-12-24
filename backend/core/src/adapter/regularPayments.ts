import { and, eq, inArray, lte } from 'drizzle-orm';
import { db } from '../db/client.js';
import { transactions } from '../db/schema.js';
import { toDay, toIso } from '../safeToSpend/dates.js';
import { dueDates, findBills } from '../safeToSpend/recurring.js';
import type { BillKind, RecurringBill } from '../safeToSpend/types.js';
import { listAccountsForUser } from './accounts.js';
import { todayInIndia } from './safeToSpend.js';

export interface RegularPayment {
  id: string;
  name: string;
  kind: BillKind;
  amount: number;
  estimated: boolean;
  every: RecurringBill['every'];
  lastPaid: string;
  nextDue: string;
  /** what it comes to over a year at this rate */
  perYear: number;
}

/** Everything the user pays again and again, from the same bill spotting as the home screen. */
export async function regularPaymentsForUser(userId: string, asOf = todayInIndia()): Promise<RegularPayment[]> {
  const ids = (await listAccountsForUser(userId)).map((a) => a.accountId);
  if (ids.length === 0) return [];
  const rows = await db.select().from(transactions).where(and(inArray(transactions.accountId, ids), lte(transactions.txnDate, asOf)));
  // Cards paid off in several goes are left out: they have no fixed amount or day to show.
  const { bills } = findBills(rows.map((t) => ({
    accountId: t.accountId, date: t.txnDate, amount: Number(t.amount), direction: t.direction, narration: t.narration, merchant: t.merchant,
  })), asOf);
  const horizon = toIso(toDay(asOf) + 400);
  return bills
    .filter((b) => b.kind !== 'card' || b.timesPaid > 1) // one payment on a new card isn't regular yet
    .flatMap((b): RegularPayment[] => {
      const [next] = dueDates(b, asOf, horizon);
      if (!next) return []; // not paid for a while, so probably cancelled
      const timesPerYear = b.every.unit === 'days' ? 365 / b.every.count : 12 / b.every.count;
      return [{
        id: b.id, name: b.name, kind: b.kind, amount: b.amount, estimated: b.estimated, every: b.every,
        lastPaid: b.lastPaid, nextDue: next.date, perYear: Math.round(b.amount * timesPerYear),
      }];
    })
    .sort((a, b) => b.perYear - a.perYear);
}
