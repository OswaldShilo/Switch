import type { Habit, MockPerson, Party } from './types.js';

// Held-back people. Written before the pipeline, with statement layouts, payees and habits the
// tuning set doesn't have. Don't tune against them: once a change is made because of a case in
// this file, it stops being a fair test and new people are needed.
const upi = (name: string, note?: string): Party => ({ name, note, channel: 'upi' });
const fixed = (value: number) => ({ type: 'fixed' as const, value });
const between = (min: number, max: number) => ({ type: 'between' as const, min, max });
const monthly = (day: number, jitter = 0) => ({ type: 'monthly' as const, day, jitter });

const everyday = (scale = 1): Habit[] => [
  { party: upi('Zepto Marketplace', 'order'), perMonth: 6, amount: between(120, 900 * scale) },
  { party: upi('Rapido', 'ride'), perMonth: 6, amount: between(45, 260) },
  { party: upi('Third Wave Coffee', 'cafe'), perMonth: 4, amount: fixed(290) },
  { party: upi('Indian Oil', 'fuel'), perMonth: 2, amount: between(500, 1500), roundTo: 500 },
  { party: { name: 'Koramangala', channel: 'cash' }, perMonth: 1.2, amount: between(1000, 5000), roundTo: 1000 },
  { party: upi('Aditi Rao', 'friend'), perMonth: 1, amount: between(150, 2200) },
  { party: upi('Dmart Ready', 'monthly shop'), perMonth: 1, amount: between(1800, 4200 * scale) },
];

export const HELD_BACK_PEOPLE: MockPerson[] = [
  {
    id: 'h-ananya', story: 'Shared flat, postpaid phone, two streaming services.',
    style: 'axis', accounts: 1, historyStart: '2025-12-01', cushion: 6000,
    salary: { regular: true, from: 'Razorpay Software', amount: fixed(69000), schedule: monthly(30) },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Nobroker Rent', 'flat'), schedule: monthly(4, 2), amount: fixed(17500) },
      { id: 'phone', kind: 'mobile', party: { name: 'Vodafone Idea Ltd', channel: 'billpay' }, schedule: monthly(13, 2), amount: between(420, 610) },
      { id: 'prime', kind: 'subscription', party: { name: 'Prime Video', channel: 'card' }, schedule: monthly(9), amount: fixed(299) },
      { id: 'apple', kind: 'subscription', party: { name: 'Apple Services', channel: 'card' }, schedule: monthly(22), amount: fixed(75) },
    ],
    habits: everyday(), rules: [{ id: 'cushion', kind: 'keep', label: 'Cushion', amount: 5000 }],
  },
  {
    id: 'h-rahul', story: 'Car loan, card autopay by mandate, piped gas every other month.',
    style: 'kotak', accounts: 1, historyStart: '2025-11-01', cushion: 10000,
    salary: { regular: true, from: 'Wipro Limited', amount: fixed(98000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'car', kind: 'loan', party: { name: 'Mahindra Finance', channel: 'mandate' }, schedule: monthly(7), amount: fixed(12340) },
      { id: 'card', kind: 'card', party: { name: 'SBI Cards Autopay', channel: 'mandate' }, schedule: monthly(20, 1), amount: between(8000, 26000) },
      { id: 'gas', kind: 'electricity', party: { name: 'Mahanagar Gas', channel: 'billpay' }, schedule: { type: 'monthly', day: 15, jitter: 2, everyMonths: 2, firstMonth: '2025-12' }, amount: between(550, 900) },
      { id: 'power', kind: 'electricity', party: { name: 'Adani Electricity', channel: 'billpay' }, schedule: monthly(11, 3), amount: { type: 'summer', low: 1300, high: 3900 } },
    ],
    habits: everyday(1.5), rules: [],
  },
  {
    id: 'h-divya', story: 'Supports parents under a rule, invests monthly, uses two accounts.',
    style: 'axis', accounts: 2, historyStart: '2025-12-01', cushion: 7000,
    salary: { regular: true, from: 'Deloitte India', amount: fixed(84000), schedule: monthly(25, 1) },
    selfTransfer: { day: 27, amount: 30000 },
    bills: [
      { id: 'parents', kind: 'family', party: { name: 'Raghavan Iyer', channel: 'transfer' }, schedule: monthly(1, 3), amount: fixed(15000), account: 1, coveredByRule: 'parents' },
      { id: 'sip', kind: 'investment', party: { name: 'Zerodha Coin SIP', channel: 'mandate' }, schedule: monthly(5), amount: fixed(10000) },
      { id: 'rent', kind: 'rent', party: upi('K Venkatesh', 'october'), schedule: monthly(3, 1), amount: fixed(20000) },
    ],
    habits: everyday(1.2),
    rules: [
      { id: 'parents', kind: 'set_aside', label: 'Parents', amount: 15000, match: 'Raghavan' },
      { id: 'cushion', kind: 'keep', label: 'Cushion', amount: 8000 },
    ],
  },
  {
    id: 'h-sameer', story: 'Freelance photographer, irregular income, a loan and studio rent.',
    style: 'kotak', accounts: 1, historyStart: '2025-12-01', cushion: 12000,
    salary: { regular: false, from: ['Wedding Wire', 'Pixel House', 'Meesho Sellers', 'R Kapoor'], perMonth: 4, amount: between(6000, 38000) },
    bills: [
      { id: 'studio', kind: 'rent', party: { name: 'Shanti Estates', channel: 'transfer' }, schedule: monthly(8, 1), amount: fixed(18000) },
      { id: 'loan', kind: 'loan', party: { name: 'Tata Capital', channel: 'mandate' }, schedule: monthly(3), amount: fixed(6780) },
      { id: 'phone', kind: 'mobile', party: upi('Jio Recharge', 'prepaid'), schedule: { type: 'days', every: 28, anchor: '2025-12-11' }, amount: fixed(349) },
    ],
    habits: everyday(1.1), rules: [{ id: 'cushion', kind: 'keep', label: 'Gear fund', amount: 9000 }],
  },
  {
    id: 'h-pooja', story: 'Changed flats in October, so rent goes to a new landlord. Yearly bike insurance.',
    style: 'axis', accounts: 1, historyStart: '2025-11-01', cushion: 6000,
    salary: { regular: true, from: 'Accenture Solutions', amount: fixed(55000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'rent-old', kind: 'rent', party: upi('Harish M', 'rent'), schedule: monthly(4), amount: fixed(12000), end: '2026-09-30' },
      { id: 'rent-new', kind: 'rent', party: upi('Fernandes J', 'rent'), schedule: monthly(6), amount: fixed(15500), start: '2026-10-01' },
      { id: 'bike', kind: 'insurance', party: { name: 'Acko General Insurance', channel: 'card' }, schedule: { type: 'monthly', day: 27, everyMonths: 12, firstMonth: '2025-12' }, amount: fixed(3280) },
      { id: 'wifi', kind: 'internet', party: upi('Airtel Xstream', 'broadband'), schedule: monthly(16, 2), amount: fixed(707) },
      { id: 'phone', kind: 'mobile', party: upi('Airtel Prepaid', 'recharge'), schedule: { type: 'days', every: 28, anchor: '2025-11-20' }, amount: fixed(299) },
    ],
    habits: everyday(), rules: [],
  },
  {
    id: 'h-george', story: 'Pays the landlord on wildly varying dates, and has a big one-off in November.',
    style: 'kotak', accounts: 1, historyStart: '2025-12-01', cushion: 8000,
    salary: { regular: true, from: 'Federal Logistics', amount: between(44000, 53000), schedule: monthly(7, 2) },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Mary Thomas', 'house'), schedule: monthly(10, 7), amount: fixed(11000) },
      { id: 'chit', kind: 'investment', party: { name: 'Shriram Chits', channel: 'transfer' }, schedule: monthly(15), amount: fixed(5000) },
      { id: 'power', kind: 'electricity', party: { name: 'KSEB', channel: 'billpay' }, schedule: { type: 'monthly', day: 22, jitter: 3, everyMonths: 2, firstMonth: '2025-12' }, amount: between(900, 1700) },
    ],
    habits: everyday(0.8),
    oneOffs: [{ date: '2026-11-14', amount: 21000, party: upi('Croma Electronics', 'laptop') }],
    rules: [{ id: 'cushion', kind: 'keep', label: 'Cushion', amount: 6000 }],
  },
];
