// Synthetic bank-statement generator for the mock AA's FIDataFetch response. Shaped to
// match what backend/core's category rules (db/seed/categoryRules.ts) and the Python
// analysis pipelines already expect to see — see the narration notes below — so data
// born here behaves identically to the existing seed/mock-mode data once it reaches
// Switch, just arriving through the real Finvu-shaped HTTP flow instead of being
// inserted directly.
import type { MockBankAccount } from './banks.js';

export interface SyntheticTransaction {
  type: 'CREDIT' | 'DEBIT';
  amount: number;
  valueDate: string; // YYYY-MM-DD
  narration: string;
  txnId: string;
  reference: string;
  mode: 'UPI' | 'NEFT' | 'ATM' | 'OTHERS';
  transactionTimestamp: string; // ISO with offset
}

// Tiny deterministic PRNG (mulberry32) so the same mobile+bank always produces the same
// statement — a real person re-approving consent shouldn't see their "history" reshuffle.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function clampDay(day: number, max: number): number {
  return Math.min(Math.max(day, 1), max);
}

// Each template's narration embeds the exact keyword the seeded category rules (see
// backend/core/src/db/seed/categoryRules.ts) match against — real Finvu data has no
// separate "merchant" field, only narration text, so the keyword has to live there.
interface EverydayTemplate {
  keyword: string;
  narrate: (ref: string) => string;
  mode: SyntheticTransaction['mode'];
  baseAmount: number;
  jitter: number;
}

const EVERYDAY_TEMPLATES: EverydayTemplate[] = [
  { keyword: 'swiggy', narrate: (r) => `UPI/DR/${r}/SWIGGY/YESB/swiggyorder`, mode: 'UPI', baseAmount: 320, jitter: 180 },
  { keyword: 'zomato', narrate: (r) => `UPI/DR/${r}/ZOMATO/YESB/zomatoorder`, mode: 'UPI', baseAmount: 280, jitter: 150 },
  { keyword: 'uber', narrate: (r) => `UPI/DR/${r}/UBER/YESB/ubertrip`, mode: 'UPI', baseAmount: 180, jitter: 120 },
  { keyword: 'ola', narrate: (r) => `UPI/DR/${r}/OLA/YESB/olacab`, mode: 'UPI', baseAmount: 150, jitter: 100 },
  { keyword: 'bigbasket', narrate: (r) => `UPI/DR/${r}/BIGBASKET/YESB/bigbasket`, mode: 'UPI', baseAmount: 900, jitter: 300 },
  { keyword: 'dmart', narrate: (r) => `NEFT*UTIB0001506*DMART${r}*DMART RETAIL`, mode: 'NEFT', baseAmount: 650, jitter: 250 },
  { keyword: 'amazon', narrate: (r) => `UPI/DR/${r}/AMAZON/YESB/amazonin`, mode: 'UPI', baseAmount: 799, jitter: 500 },
  { keyword: 'myntra', narrate: (r) => `UPI/DR/${r}/MYNTRA/YESB/myntra`, mode: 'UPI', baseAmount: 1200, jitter: 600 },
  { keyword: 'atm', narrate: () => `ATM CASH WITHDRAWAL   ATMCard`, mode: 'ATM', baseAmount: 2000, jitter: 1500 },
  { keyword: 'upi-transfer', narrate: (r) => `UPI/DR/${r}/upi-transfer/FRIEND/friend@ok`, mode: 'UPI', baseAmount: 500, jitter: 300 },
];

interface SubscriptionTemplate {
  keyword: string;
  narration: string;
  amount: number;
  day: number;
}

const SUBSCRIPTION_TEMPLATES: SubscriptionTemplate[] = [
  { keyword: 'netflix', narration: 'NETFLIX.COM SUBSCRIPTION netflix', amount: 649, day: 5 },
  { keyword: 'spotify', narration: 'SPOTIFY INDIA spotify', amount: 119, day: 7 },
  { keyword: 'hotstar', narration: 'DISNEY HOTSTAR SUBSCRIPTION hotstar', amount: 299, day: 9 },
  { keyword: 'amazonprime', narration: 'AMAZON PRIME MEMBERSHIP amazonprime', amount: 299, day: 11 },
  { keyword: 'icloud', narration: 'APPLE ICLOUD STORAGE icloud', amount: 75, day: 13 },
  { keyword: 'gym', narration: 'CULTFIT MEMBERSHIP gym', amount: 1499, day: 15 },
  { keyword: 'bses', narration: 'NEFT*UTIB0001506*BSES*BSES ELECTRICITY BILL bses', amount: 1400, day: 18 },
];

const MONTHS = 12;
const SPIKE_MONTH_INDEX = 9;
const SPIKE_EXTRA_COUNT = 10;
const EVERYDAY_PER_MONTH = 45;

export function generateSyntheticStatement(
  account: MockBankAccount,
  seedKey: string,
  now: Date = new Date()
): { transactions: SyntheticTransaction[]; currentBalance: number } {
  const rand = mulberry32(seedFrom(seedKey));
  const transactions: SyntheticTransaction[] = [];
  let txnSeq = 100000 + Math.floor(rand() * 900000);
  const nextTxnId = () => String(txnSeq++);
  const nextRef = () => String(400000000000 + Math.floor(rand() * 90000000000));

  const anchor = new Date(now.getFullYear(), now.getMonth(), 1);

  for (let m = 0; m < MONTHS; m++) {
    const monthDate = new Date(anchor.getFullYear(), anchor.getMonth() - (MONTHS - 1 - m), 1);
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const dim = daysInMonth(year, month);

    const push = (day: number, type: 'CREDIT' | 'DEBIT', amount: number, narration: string, mode: SyntheticTransaction['mode']) => {
      const d = clampDay(day, dim);
      const hh = pad(5 + Math.floor(rand() * 16));
      const mm = pad(Math.floor(rand() * 60));
      transactions.push({
        type,
        amount: Math.round(amount * 100) / 100,
        valueDate: `${year}-${pad(month + 1)}-${pad(d)}`,
        narration,
        txnId: nextTxnId(),
        reference: '',
        mode,
        transactionTimestamp: `${year}-${pad(month + 1)}-${pad(d)}T${hh}:${mm}:00+05:30`,
      });
    };

    push(1, 'CREDIT', 70000, 'SALARY CREDIT NEXTLEAP TECHNOLOGIES', 'NEFT');
    push(3, 'DEBIT', 15000, 'NEFT RENT PAYMENT MAYUR CO-OP HSG SOCIETY', 'NEFT');

    for (const sub of SUBSCRIPTION_TEMPLATES) {
      push(sub.day, 'DEBIT', sub.amount, sub.narration, 'OTHERS');
    }

    for (let i = 0; i < EVERYDAY_PER_MONTH; i++) {
      const t = EVERYDAY_TEMPLATES[Math.floor(rand() * EVERYDAY_TEMPLATES.length)];
      const amount = t.baseAmount + rand() * t.jitter;
      const day = 1 + Math.floor(rand() * dim);
      push(day, 'DEBIT', amount, t.narrate(nextRef()), t.mode);
    }

    if (m === SPIKE_MONTH_INDEX) {
      const spike = EVERYDAY_TEMPLATES.find((t) => t.keyword === 'amazon')!;
      for (let i = 0; i < SPIKE_EXTRA_COUNT; i++) {
        const amount = spike.baseAmount * 2 + rand() * spike.jitter * 2;
        const day = 1 + Math.floor(rand() * dim);
        push(day, 'DEBIT', amount, spike.narrate(nextRef()), spike.mode);
      }
    }
  }

  transactions.sort((a, b) => a.valueDate.localeCompare(b.valueDate) || a.transactionTimestamp.localeCompare(b.transactionTimestamp));

  // Walk balances forward from a starting point so each txn's running balance is
  // internally consistent (not parsed by Switch today, but keeps the XML honest).
  let running = account.baseBalance - transactions.reduce((sum, t) => sum + (t.type === 'CREDIT' ? t.amount : -t.amount), 0);
  const withBalance = transactions.map((t) => {
    running += t.type === 'CREDIT' ? t.amount : -t.amount;
    return t;
  });

  return { transactions: withBalance, currentBalance: Math.round(running * 100) / 100 };
}
