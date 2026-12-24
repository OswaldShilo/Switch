// Safe to spend = balance - bills due before payday - what the person's rules protect.
// Everything in this folder is plain calculation: no database, no clock, no model.

export interface MoneyAccount {
  id: string;
  balance: number;
  /** when the bank last told us the balance */
  fetchedAt: string;
}

export interface MoneyTransaction {
  accountId: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  direction: 'credit' | 'debit';
  narration: string;
  merchant?: string | null;
}

export interface SpendingRule {
  id: string;
  /** keep: never touch this much. set_aside: money for one purpose, used up as it is paid. */
  kind: 'keep' | 'set_aside';
  label: string;
  amount: number;
  /** set_aside only: a word from the payee's name, so a payment already made isn't held twice */
  match?: string | null;
}

export type BillKind =
  | 'rent' | 'loan' | 'card' | 'utilities' | 'phone' | 'internet' | 'subscription'
  | 'insurance' | 'investment' | 'fees' | 'maintenance' | 'other';

/** A payment that keeps coming back. */
export interface RecurringBill {
  id: string;
  name: string;
  kind: BillKind;
  amount: number;
  /** the amount changes each time, so this one is a careful estimate */
  estimated: boolean;
  every: { unit: 'days' | 'months'; count: number };
  lastPaid: string;
  timesPaid: number;
  confidence: 'high' | 'medium' | 'low';
  /** usual day of the month, for monthly schedules */
  dayOfMonth: number | null;
  /** the payee's words and narration, for matching rules */
  payeeText: string;
  /** the payee this bill used to go to, when it has changed hands */
  tookOverFrom?: string;
  /** the payments it was found from */
  payments: MoneyTransaction[];
}

export interface BillLine {
  billId: string;
  name: string;
  kind: BillKind;
  dueDate: string;
  amount: number;
  estimated: boolean;
  overdue: boolean;
  confidence: 'high' | 'medium' | 'low';
  /** one sentence on why Switch expects this bill */
  why: string;
}

export interface RuleLine { ruleId: string; label: string; amount: number; alreadyPaid: number }

export type Caution = 'PAYDAY_UNKNOWN' | 'PAYDAY_LATE' | 'PAYDAY_VARIES' | 'SHORT_HISTORY' | 'BALANCE_OLD' | 'BILL_OVERDUE';

/** A card bill Switch can only guess at, that matters before payday and that the person can look up. */
export interface CardQuestion {
  billId: string;
  name: string;
  /** what the figure holds until the person answers: the most it has come to lately */
  guess: number;
  /** the least it has come to lately */
  low: number;
  dueDate: string;
}

export interface AddedBill {
  id: string;
  name: string;
  /** with `replaces`, 0 means nothing is left to pay up to dueDate */
  amount: number;
  dueDate: string;
  /** billId this is the real amount for: it takes the place of Switch's estimate */
  replaces?: string | null;
  /** when the person entered it; payments to that bill from this day on count against it */
  enteredOn?: string;
}

export interface SafeToSpendInput {
  /** the day being asked about, YYYY-MM-DD */
  asOf: string;
  accounts: MoneyAccount[];
  transactions: MoneyTransaction[];
  rules?: SpendingRule[];
  /** ids of bills the person says are not bills */
  ignoredBills?: string[];
  /** bills the person added because Switch can't see them */
  addedBills?: AddedBill[];
}

export interface SafeToSpend {
  asOf: string;
  balanceAsOf: string;
  /** usual next payday, or null when income isn't regular */
  payday: string | null;
  /** the figure covers bills due from asOf up to this day; later than payday when salary is overdue */
  until: string;
  balance: number;
  bills: BillLine[];
  billsTotal: number;
  /** the real bills worth asking the person for, soonest first */
  cardsToCheck: CardQuestion[];
  rules: RuleLine[];
  rulesTotal: number;
  /** balance - billsTotal - rulesTotal; below zero means the money is already spoken for */
  available: number;
  safeToSpend: number;
  shortBy: number;
  /** what usual day-to-day spending would come to by then; shown, not subtracted */
  usualSpending: number;
  cautions: Caution[];
}
