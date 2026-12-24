import type { Habit, MockPerson, Party } from './types.js';

// Fresh people with credit cards, for the final check of the card bill work. Written and committed
// before that work began, because the misses in messyCheck.ts were known by then. Don't tune
// against them. Every person but one has a card, so scores here are lower than for a typical mix.
const upi = (name: string, note?: string): Party => ({ name, note, channel: 'upi' });
const fixed = (value: number) => ({ type: 'fixed' as const, value });
const between = (min: number, max: number) => ({ type: 'between' as const, min, max });
const monthly = (day: number, jitter = 0) => ({ type: 'monthly' as const, day, jitter });
const everyday: Habit[] = [
  { party: upi('Magicpin', 'food'), perMonth: 7, amount: between(130, 600) },
  { party: upi('Chennai Metro Card', 'topup'), perMonth: 3, amount: between(100, 300) },
  { party: upi('More Supermarket', 'shop'), perMonth: 3, amount: between(250, 2100) },
  { party: { name: 'Adyar', channel: 'cash' }, perMonth: 1.3, amount: between(1000, 4000), roundTo: 500 },
  { party: upi('Farhan Ali', 'split'), perMonth: 1, amount: between(200, 1800) },
];
const base = { accounts: 1, historyStart: '2025-12-01', cushion: 8000, rules: [], habits: everyday };

export const CARD_CHECK_PEOPLE: MockPerson[] = [
  {
    ...base, id: 'c-swing', story: 'One card on autopay, and the bill swings a lot.', style: 'axis',
    salary: { regular: true, from: 'Persistent Systems', amount: fixed(82000), schedule: monthly(1) },
    bills: [
      { id: 'card', kind: 'card', party: { name: 'Axis Credit Card', channel: 'mandate' }, schedule: monthly(17, 1), amount: between(5000, 24000) },
      { id: 'rent', kind: 'rent', party: upi('Revathi Krishnan', 'rent'), schedule: monthly(5, 1), amount: fixed(18000) },
    ],
  },
  {
    ...base, id: 'c-new', story: 'Got a first card in September, so there are two or three payments to go on.', style: 'icici',
    salary: { regular: true, from: 'Hcl Technologies', amount: fixed(54000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'card', kind: 'card', party: { name: 'ICICI Credit Card', channel: 'billpay' }, schedule: monthly(13, 2), amount: between(4000, 12000), start: '2026-10-01' },
      { id: 'rent', kind: 'rent', party: upi('Bharath Reddy', 'rent'), schedule: monthly(4, 1), amount: fixed(12500) },
    ],
  },
  {
    ...base, id: 'c-two', story: 'Two cards from different issuers, both paid through their own apps.', style: 'kotak',
    salary: { regular: true, from: 'Siemens India', amount: fixed(105000), schedule: monthly(28) },
    bills: [
      { id: 'card-1', kind: 'card', party: upi('Onecard', 'bill'), schedule: monthly(8, 2), amount: between(6000, 14000) },
      { id: 'card-2', kind: 'card', party: { name: 'SBI Card', channel: 'mandate' }, schedule: monthly(21, 1), amount: between(2000, 9000) },
      { id: 'loan', kind: 'loan', party: { name: 'Cholamandalam Finance', channel: 'mandate' }, schedule: monthly(5), amount: fixed(8300) },
    ],
  },
  {
    ...base, id: 'c-goes', story: 'Pays the card in two or three goes whenever there is money. Rent too.', style: 'hdfc',
    salary: { regular: true, from: 'Titan Company', amount: fixed(67000), schedule: monthly(1, 1) },
    bills: [
      { id: 'card-a', kind: 'card', party: upi('CRED Club', 'card'), schedule: monthly(4, 8), amount: between(1500, 7000) },
      { id: 'card-b', kind: 'card', party: upi('CRED Club', 'card'), schedule: monthly(14, 9), amount: between(2000, 10000) },
      { id: 'rent', kind: 'rent', party: upi('Mohan Das', 'rent'), schedule: monthly(6, 2), amount: fixed(15000) },
    ],
  },
  {
    ...base, id: 'c-after', story: 'The card falls just after payday, so most days it should not be counted or asked about.', style: 'hdfc',
    salary: { regular: true, from: 'Cipla Limited', amount: fixed(73000), schedule: monthly(1) },
    bills: [
      { id: 'card', kind: 'card', party: { name: 'Kotak Credit Card', channel: 'mandate' }, schedule: monthly(4, 1), amount: between(7000, 16000) },
      { id: 'rent', kind: 'rent', party: upi('Kavitha Rajan', 'rent'), schedule: monthly(3), amount: fixed(17000) },
    ],
  },
  {
    ...base, id: 'c-gig', story: 'Driver with no fixed payday and a pay-later app.', style: 'sbi',
    salary: { regular: false, from: ['Porter Payout', 'Uber Payout', 'Shadowfax'], perMonth: 5, amount: between(3000, 14000) },
    bills: [
      { id: 'later', kind: 'card', party: upi('LazyPay', 'dues'), schedule: monthly(15, 4), amount: between(700, 4200) },
      { id: 'bike', kind: 'loan', party: { name: 'TVS Credit', channel: 'mandate' }, schedule: monthly(7), amount: fixed(3150) },
    ],
  },
  {
    ...base, id: 'c-none', story: 'No credit card. A metro card is topped up often, and must not be asked about.', style: 'axis',
    salary: { regular: true, from: 'Amara Raja', amount: fixed(45000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Selvi Murugan', 'rent'), schedule: monthly(5, 1), amount: fixed(9500) },
      { id: 'power', kind: 'electricity', party: { name: 'TNEB', channel: 'billpay' }, schedule: monthly(12, 2), amount: { type: 'summer', low: 500, high: 1600 } },
    ],
  },
];
