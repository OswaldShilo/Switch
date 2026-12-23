// What a mock person looks like. A person is a script (salary, bills, habits, rules); the
// generator plays the script forward past the day being tested, so the right answer comes
// from what really happens next and never from the code under test.

export type BillKind =
  | 'rent' | 'loan' | 'card' | 'electricity' | 'mobile' | 'internet' | 'subscription'
  | 'insurance' | 'investment' | 'family' | 'fees' | 'maintenance';

/** Statement layouts. sbi/hdfc/icici are used while tuning; axis/kotak only in the held-back set. */
export type StatementStyle = 'sbi' | 'hdfc' | 'icici' | 'axis' | 'kotak';
export type Channel = 'upi' | 'mandate' | 'transfer' | 'card' | 'billpay' | 'cash';

export interface Party {
  name: string;
  vpa?: string;
  note?: string;
  channel: Channel;
}

export type Schedule =
  | { type: 'monthly'; day: number; jitter?: number; everyMonths?: number; firstMonth?: string }
  | { type: 'days'; every: number; anchor: string }
  | { type: 'lastWorkingDay' };

export type Amount =
  | { type: 'fixed'; value: number }
  | { type: 'between'; min: number; max: number }
  /** peak in summer (May), as with cooling */
  | { type: 'summer'; low: number; high: number }
  | { type: 'step'; from: number; to: number; on: string };

export interface ScriptedBill {
  id: string;
  kind: BillKind;
  party: Party;
  schedule: Schedule;
  amount: Amount;
  account?: number;
  start?: string;
  end?: string;
  /** days late in a given month, e.g. { '2026-12': 4 } */
  late?: Record<string, number>;
  /** the person has a rule covering this payment, so it must not be counted as a bill too */
  coveredByRule?: string;
}

export interface Habit {
  party: Party;
  perMonth: number;
  amount: Amount;
  account?: number;
  /** pays the same round amounts every time (cash, for instance) */
  roundTo?: number;
}

export interface MockRule {
  id: string;
  kind: 'keep' | 'set_aside';
  label: string;
  amount: number;
  match?: string;
}

export interface MockPerson {
  id: string;
  story: string;
  style: StatementStyle;
  accounts: number;
  historyStart: string;
  /** scales how close to the edge the balance sits */
  cushion: number;
  salary:
    | { regular: true; from: string; amount: Amount; schedule: Schedule; late?: Record<string, number>; account?: number }
    | { regular: false; from: string[]; perMonth: number; amount: Amount };
  bills: ScriptedBill[];
  habits: Habit[];
  /** money moved between the person's own accounts; never a bill */
  selfTransfer?: { day: number; amount: number };
  oneOffs?: { date: string; amount: number; party: Party; direction?: 'credit' | 'debit' }[];
  rules: MockRule[];
}

export interface TruthBill { id: string; kind: BillKind; name: string; dueDate: string; amount: number }

export interface Truth {
  payday: string | null;
  bills: TruthBill[];
  protected: { ruleId: string; amount: number }[];
  balance: number;
  safeToSpend: number;
}

/** Exactly what the product would have on that morning. Nothing here gives the answer away. */
export interface MockCase {
  id: string;
  personId: string;
  asOf: string;
  statements: string[];
  rules: MockRule[];
  truth: Truth;
}
