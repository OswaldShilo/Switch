import { dayLabel, daysBetween } from './format';

// What GET /api/safe-to-spend returns (backend/core/src/adapter/safeToSpend.ts, SafeToSpendView).

export type Caution = 'PAYDAY_UNKNOWN' | 'PAYDAY_LATE' | 'PAYDAY_VARIES' | 'SHORT_HISTORY' | 'BALANCE_OLD' | 'BILL_OVERDUE';

export interface BillLine {
  billId: string;
  name: string;
  dueDate: string;
  amount: number;
  estimated: boolean;
  overdue: boolean;
  confidence: 'high' | 'medium' | 'low';
  why: string;
}

export interface CardQuestion {
  billId: string;
  name: string;
  guess: number;
  low: number;
  dueDate: string;
}

export interface SafeToSpend {
  asOf: string;
  payday: string | null;
  until: string;
  balance: number;
  bills: BillLine[];
  billsTotal: number;
  cardsToCheck: CardQuestion[];
  rules: { ruleId: string; label: string; amount: number; alreadyPaid: number }[];
  rulesTotal: number;
  available: number;
  safeToSpend: number;
  shortBy: number;
  usualSpending: number;
  cautions: Caution[];
  balanceFetchedAt: string;
  accounts: { bank: string; maskedNumber: string; balance: number; fetchedAt: string }[];
  sample: boolean;
  ignored: { id: string; name: string }[];
  laterBills: { id: string; name: string; amount: number; dueDate: string }[];
  nothingDue: { id: string; name: string; until: string }[];
}

export interface Affordability {
  price: number;
  answer: 'yes' | 'tight' | 'no';
  leftAfter: number;
  shortBy: number;
  dependsOnCard: boolean;
  working: SafeToSpend;
}

/** Bills the user added carry this prefix and then the id that removes them. */
export const ADDED_PREFIX = 'added-';

export const CAUTION_TEXT: Record<Caution, string> = {
  PAYDAY_UNKNOWN: 'Your income has no regular payday, so this covers the next 30 days.',
  PAYDAY_LATE: 'Your salary usually arrives by now but hasn’t. This allows for another week.',
  PAYDAY_VARIES: 'Your salary lands on a different day each month. If it comes late, bills due just after payday could catch you out.',
  SHORT_HISTORY: 'There are only a few months of history, so some bills may be missing.',
  BALANCE_OLD: 'The balance isn’t from today. Anything you’ve spent since then isn’t taken off.',
  BILL_OVERDUE: 'A bill you usually pay by now hasn’t been paid. It’s still counted.',
};

export function horizon(s: SafeToSpend): string {
  if (!s.payday || s.until !== s.payday) return `until ${dayLabel(s.until)}`;
  const days = daysBetween(s.asOf, s.payday);
  return `until payday, ${dayLabel(s.payday)}${days > 0 ? ` (${days} ${days === 1 ? 'day' : 'days'})` : ''}`;
}
