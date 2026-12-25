import { dayInMonth, monthIndex, toDay, toIso } from '../../safeToSpend/dates.js';

// A made-up account for trying Switch without a bank. Unlike mockData.ts, whose bills all fall in
// the first half of the month, this one is laid out around today: there is always a payday about
// ten days off and a few bills due before it. Nothing is dated after today.

export interface SampleTransaction { txnDate: string; amount: string; direction: 'credit' | 'debit'; narration: string }

const MONTHS = 12;
const PAYDAY_IN = 9;

const MONTHLY: { inDays: number; narration: string; amount: (monthsAgo: number) => number }[] = [
  { inDays: 2, narration: 'NEFT RENT PAYMENT SUNIL KUMAR', amount: () => 14000 },
  { inDays: 3, narration: 'VSI/NETFLIX COM/AUTOPAY', amount: () => 649 },
  { inDays: 4, narration: 'BBPS/TATA POWER ELECTRICITY', amount: (m) => [1420, 1180, 1050, 1310, 1660, 1890][m % 6] },
  { inDays: 5, narration: 'ACH D- HDFC CREDILA EDUCATION LOAN', amount: () => 4500 },
  { inDays: 7, narration: 'BBPS/CREDIT CARD BILL', amount: (m) => [5200, 6900, 4300, 7400, 5800, 6100][m % 6] },
  // Went up this month, so there is a price rise to notice.
  { inDays: -4, narration: 'VSI/SPOTIFY INDIA/AUTOPAY', amount: (m) => (m === 0 ? 149 : 119) },
  { inDays: -6, narration: 'ACH D- INDEX FUND SIP', amount: () => 3000 },
];

const EVERYDAY: [narration: string, base: number][] = [
  ['UPI/SWIGGY/FOOD', 260], ['UPI/BIGBASKET/GROCERIES', 540], ['UPI/UBER TRIP', 170], ['UPI/ANNAPURNA TIFFINS', 90],
  ['UPI/ZOMATO/FOOD', 310], ['POS DMART RETAIL', 620], ['UPI/CORNER CHEMIST', 140], ['UPI/OLA CAB', 150],
  ['UPI/AMAZON PURCHASE', 480], ['UPI/BOOKMYSHOW TICKETS', 350], ['UPI/FRESH FRUITS STALL', 110],
];

// Two payments worth a second look, and a payee whose name gives nothing away.
const ONE_OFFS: { daysAgo: number; narration: string; amount: number }[] = [
  { daysAgo: 12, narration: 'UPI/BIGBASKET/GROCERIES', amount: 4860 },
  { daysAgo: 21, narration: 'UPI/AMAZON PURCHASE', amount: 1299 },
  { daysAgo: 20, narration: 'UPI/AMAZON PURCHASE', amount: 1299 },
  ...[9, 31, 48, 83, 97, 141, 168, 205].map((daysAgo, i) => ({ daysAgo, narration: 'UPI/VRN ENTERPRISES', amount: 380 + ((i * 7) % 5) * 45 })),
];

export const SAMPLE_ACCOUNT = { bank: 'Sample Bank', type: 'SAVINGS', maskedNumber: 'XXXX2024', balance: '46300.00', currency: 'INR' };

export function sampleTransactions(asOf: string): SampleTransaction[] {
  const today = toDay(asOf);
  const out: SampleTransaction[] = [];
  const add = (day: number, amount: number, direction: 'credit' | 'debit', narration: string) => {
    if (day <= today) out.push({ txnDate: toIso(day), amount: amount.toFixed(2), direction, narration });
  };
  const monthly = (firstDue: number, each: (day: number, monthsAgo: number) => void) => {
    const dom = Number(toIso(firstDue).slice(8));
    for (let m = MONTHS; m >= 0; m--) each(dayInMonth(monthIndex(firstDue) - m, dom), m);
  };

  // A payday on the 29th to 31st moves around in short months, so use the 1st instead.
  let payday = today + PAYDAY_IN;
  while (Number(toIso(payday).slice(8)) > 28) payday++;
  monthly(payday, (day) => add(day, 62000, 'credit', 'SALARY CREDIT BRIGHTLEAF SOFTWARE'));

  for (const bill of MONTHLY) monthly(today + bill.inDays, (day, m) => add(day, bill.amount(m), 'debit', bill.narration));
  for (let n = 1; n <= 13; n++) add(today + 6 - 28 * n, 349, 'debit', 'UPI/AIRTEL PREPAID RECHARGE');

  for (const o of ONE_OFFS) add(today - o.daysAgo, o.amount, 'debit', o.narration);

  for (let ago = 364; ago >= 0; ago--) {
    // Uneven on purpose, so ordinary shopping doesn't look like a regular bill.
    const mix = (today - ago) * 7919;
    const [narration, base] = EVERYDAY[mix % EVERYDAY.length];
    add(today - ago, base + (mix % 97) * 2, 'debit', narration);
    if (mix % 3 === 0) add(today - ago, 60 + (mix % 53) * 3, 'debit', 'UPI/CHAI POINT');
  }
  return out.sort((a, b) => a.txnDate.localeCompare(b.txnDate));
}
