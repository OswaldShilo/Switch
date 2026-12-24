import type { MockTransaction } from '../db/seed/mockData.js';
import { dayInMonth, monthIndex, toDay, toIso } from '../safeToSpend/dates.js';

// The mock dataset pays salary on the 1st and every bill by the 15th, so an account connected
// after that had nothing left to pay. The paper's evaluation uses that dataset, so it stays as it
// is. Here its months are only moved, so that salary arrived yesterday and the bills lie ahead.

/** The day of the mock month that "today" stands for: salary is on day 1 and rent on day 3. */
const TODAY_IS_DAY = 2;

export function alignToToday(transactions: MockTransaction[], today: string): MockTransaction[] {
  if (transactions.length === 0) return [];
  const start = toDay(today) - (TODAY_IS_DAY - 1);
  // Every mock month begins on the same day, and one that all months have.
  const startDom = Math.min(28, Number(toIso(start).slice(8)));
  const lastMonth = monthIndex(Math.max(...transactions.map((t) => toDay(t.txnDate))));
  return transactions
    .map((t) => {
      const monthsAgo = lastMonth - monthIndex(toDay(t.txnDate));
      const dom = startDom + Number(t.txnDate.slice(8)) - 1;
      const month = monthIndex(start) - monthsAgo + (dom > 28 ? 1 : 0);
      // Counting in 28s keeps each bill on one day of the month whatever the month's length.
      return { ...t, txnDate: toIso(dayInMonth(month, dom > 28 ? dom - 28 : dom)) };
    })
    .filter((t) => t.txnDate <= today);
}
