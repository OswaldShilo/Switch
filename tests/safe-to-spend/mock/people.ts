import type { Habit, MockPerson, Party } from './types.js';

const upi = (name: string, note?: string, vpa?: string): Party => ({ name, note, vpa, channel: 'upi' });
const fixed = (value: number) => ({ type: 'fixed' as const, value });
const between = (min: number, max: number) => ({ type: 'between' as const, min, max });
const monthly = (day: number, jitter = 0) => ({ type: 'monthly' as const, day, jitter });

// Everyday spending that must never be mistaken for a bill.
const everyday = (scale = 1): Habit[] => [
  { party: upi('Swiggy', 'order', 'swiggy'), perMonth: 7, amount: between(160 * scale, 620 * scale) },
  { party: upi('Uber India', 'trip', 'uber'), perMonth: 5, amount: between(90, 480) },
  { party: upi('Blinkit', 'groceries', 'blinkit'), perMonth: 5, amount: between(150, 1100 * scale) },
  { party: upi('Amazon', 'purchase', 'amazon'), perMonth: 1.5, amount: between(250, 3200 * scale) },
  { party: { name: 'MG Road', channel: 'cash' }, perMonth: 1.6, amount: between(1000, 4000), roundTo: 500 },
  { party: upi('Rohit Sharma', 'dinner', 'rohit.s'), perMonth: 0.7, amount: between(200, 1500) },
];

/** The people the pipeline is tuned on. */
export const PEOPLE: MockPerson[] = [
  {
    id: 'priya', story: 'First job. Rent by UPI to a landlord, ordinary bills, a cushion.',
    style: 'sbi', accounts: 1, historyStart: '2025-12-01', cushion: 6000,
    salary: { regular: true, from: 'Nextleap Technologies', amount: fixed(52000), schedule: monthly(1) },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Mahesh Kumar', 'rent', 'maheshk62'), schedule: monthly(3, 2), amount: fixed(14000) },
      { id: 'power', kind: 'electricity', party: { name: 'BESCOM', channel: 'billpay' }, schedule: monthly(14, 3), amount: { type: 'summer', low: 700, high: 1900 } },
      { id: 'phone', kind: 'mobile', party: upi('Airtel', 'recharge', 'airtelpred'), schedule: { type: 'days', every: 28, anchor: '2025-12-08' }, amount: fixed(349) },
      { id: 'netflix', kind: 'subscription', party: { name: 'Netflix', channel: 'card' }, schedule: monthly(18), amount: fixed(199) },
    ],
    habits: everyday(), rules: [{ id: 'cushion', kind: 'keep', label: 'Cushion', amount: 5000 }],
  },
  {
    id: 'arjun', story: 'Bike EMI and a credit card bill that swings a lot. The case where one miss hurts.',
    style: 'hdfc', accounts: 1, historyStart: '2025-11-01', cushion: 9000,
    salary: { regular: true, from: 'Infosys Limited', amount: fixed(78000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'emi', kind: 'loan', party: { name: 'Bajaj Finance Ltd', channel: 'mandate' }, schedule: monthly(5), amount: fixed(4520) },
      { id: 'card', kind: 'card', party: { name: 'CRED Club', channel: 'upi', note: 'credit card bill', vpa: 'cred.club' }, schedule: monthly(16, 3), amount: between(6000, 21000) },
      { id: 'rent', kind: 'rent', party: { name: 'Prestige Property', channel: 'transfer' }, schedule: monthly(2), amount: fixed(19000) },
      { id: 'wifi', kind: 'internet', party: { name: 'ACT Fibernet', channel: 'billpay' }, schedule: monthly(9, 1), amount: fixed(942) },
      { id: 'spotify', kind: 'subscription', party: { name: 'Spotify India', channel: 'card' }, schedule: monthly(21), amount: fixed(119) },
    ],
    habits: everyday(1.4), rules: [],
  },
  {
    id: 'fatima', story: 'Sends money home every month and has a rule for it, so it must be counted once.',
    style: 'icici', accounts: 1, historyStart: '2025-12-01', cushion: 4000,
    salary: { regular: true, from: 'Apollo Hospitals', amount: fixed(46000), schedule: monthly(28) },
    bills: [
      { id: 'home', kind: 'family', party: { name: 'Zubeda Begum', channel: 'transfer' }, schedule: monthly(10, 4), amount: fixed(10000), coveredByRule: 'home' },
      { id: 'rent', kind: 'rent', party: upi('Sri Sai PG', 'pg rent', 'srisaipg'), schedule: monthly(5, 1), amount: fixed(8500) },
      { id: 'phone', kind: 'mobile', party: upi('Jio Prepaid', 'recharge', 'jio'), schedule: { type: 'days', every: 84, anchor: '2025-12-30' }, amount: fixed(859) },
    ],
    habits: everyday(0.8),
    rules: [
      { id: 'home', kind: 'set_aside', label: 'Send home', amount: 10000, match: 'Zubeda' },
      { id: 'cushion', kind: 'keep', label: 'Cushion', amount: 3000 },
    ],
  },
  {
    id: 'karan', story: 'Two accounts, with a monthly move between them that is not spending.',
    style: 'hdfc', accounts: 2, historyStart: '2025-12-01', cushion: 8000,
    salary: { regular: true, from: 'Zoho Corporation', amount: fixed(91000), schedule: { type: 'lastWorkingDay' } },
    selfTransfer: { day: 4, amount: 25000 },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Lakshmi N', 'rent', 'lakshmi.n51'), schedule: monthly(6, 1), amount: fixed(21000), account: 1 },
      { id: 'sip', kind: 'investment', party: { name: 'Indian Clearing Corp', channel: 'mandate' }, schedule: monthly(10), amount: fixed(7500) },
      { id: 'society', kind: 'maintenance', party: upi('Mygate Society', 'maintenance', 'mygate'), schedule: monthly(12, 2), amount: fixed(2800), account: 1 },
      { id: 'hotstar', kind: 'subscription', party: { name: 'Hotstar', channel: 'card' }, schedule: monthly(24), amount: fixed(299) },
    ],
    habits: everyday(1.5), rules: [{ id: 'cushion', kind: 'keep', label: 'Cushion', amount: 10000 }],
  },
  {
    id: 'meera', story: 'Pays every biller through PhonePe, so the statement never names them.',
    style: 'sbi', accounts: 1, historyStart: '2025-12-01', cushion: 5000,
    salary: { regular: true, from: 'Kerala State Education', amount: fixed(41000), schedule: monthly(2, 1) },
    bills: [
      { id: 'power', kind: 'electricity', party: upi('PhonePe', 'bill', 'BBPSBP'), schedule: monthly(20, 2), amount: { type: 'summer', low: 600, high: 1500 } },
      { id: 'phone', kind: 'mobile', party: upi('PhonePe', 'bill', 'BBPSBP'), schedule: monthly(8), amount: fixed(599) },
      { id: 'loan', kind: 'loan', party: { name: 'Muthoot Finance', channel: 'mandate' }, schedule: monthly(12), amount: fixed(3890) },
    ],
    habits: everyday(0.8), rules: [],
  },
  {
    id: 'dev', story: 'Freelancer. No payday to aim for, so the app has to say so.',
    style: 'icici', accounts: 1, historyStart: '2025-12-01', cushion: 15000,
    salary: { regular: false, from: ['Studio Nine', 'Upwork Escrow', 'Kite Media'], perMonth: 3, amount: between(9000, 45000) },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Joseph D', 'house rent', 'josephd'), schedule: monthly(7, 2), amount: fixed(16500) },
      { id: 'adobe', kind: 'subscription', party: { name: 'Adobe Systems', channel: 'card' }, schedule: monthly(11), amount: fixed(1915) },
      { id: 'wifi', kind: 'internet', party: { name: 'Hathway', channel: 'billpay' }, schedule: monthly(26, 1), amount: fixed(825) },
    ],
    habits: everyday(1.2), rules: [{ id: 'tax', kind: 'keep', label: 'Tax money', amount: 12000 }],
  },
  {
    id: 'sana', story: 'Three months into a first job, so there is little history to learn from.',
    style: 'hdfc', accounts: 1, historyStart: '2026-08-25', cushion: 5000,
    salary: { regular: true, from: 'Freshworks', amount: fixed(60000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Geetha R', 'rent', 'geetha.r'), schedule: monthly(5), amount: fixed(13000) },
      { id: 'loan', kind: 'loan', party: { name: 'HDFC Credila', channel: 'mandate' }, schedule: monthly(10), amount: fixed(8750) },
      { id: 'youtube', kind: 'subscription', party: { name: 'Google Youtube', channel: 'card' }, schedule: monthly(19), amount: fixed(149) },
    ],
    habits: everyday(), rules: [],
  },
  {
    id: 'vikram', story: 'Family of four. School fees each quarter and an insurance premium once a year.',
    style: 'icici', accounts: 1, historyStart: '2025-10-01', cushion: 20000,
    salary: { regular: true, from: 'Larsen Toubro', amount: fixed(125000), schedule: monthly(1) },
    bills: [
      { id: 'homeloan', kind: 'loan', party: { name: 'LIC Housing Fin', channel: 'mandate' }, schedule: monthly(5), amount: fixed(34200) },
      { id: 'school', kind: 'fees', party: { name: 'DAV Public School', channel: 'billpay' }, schedule: { type: 'monthly', day: 12, everyMonths: 3, firstMonth: '2025-12' }, amount: fixed(18500) },
      { id: 'lic', kind: 'insurance', party: { name: 'LIC of India', channel: 'billpay' }, schedule: { type: 'monthly', day: 20, everyMonths: 12, firstMonth: '2025-12' }, amount: fixed(24600) },
      { id: 'power', kind: 'electricity', party: { name: 'TANGEDCO', channel: 'billpay' }, schedule: { type: 'monthly', day: 18, jitter: 2, everyMonths: 2, firstMonth: '2025-10' }, amount: { type: 'summer', low: 1900, high: 5200 } },
    ],
    habits: everyday(1.8), rules: [{ id: 'cushion', kind: 'keep', label: 'Emergency', amount: 15000 }],
  },
  {
    id: 'neha', story: 'Things change: rent went up, a gym was cancelled, December rent is late.',
    style: 'sbi', accounts: 1, historyStart: '2025-12-01', cushion: 6000,
    salary: { regular: true, from: 'Tata Consultancy', amount: fixed(58000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Suresh Babu', 'rent', 'sureshb77'), schedule: monthly(5), amount: { type: 'step', from: 15000, to: 16500, on: '2026-09-01' }, late: { '2026-12': 6 } },
      { id: 'gym', kind: 'subscription', party: { name: 'Cultfit', channel: 'card' }, schedule: monthly(15), amount: fixed(1499), end: '2026-08-31' },
      { id: 'phone', kind: 'mobile', party: upi('Vi Postpaid', 'bill', 'viinapp'), schedule: monthly(17, 2), amount: between(499, 640) },
    ],
    habits: everyday(), rules: [{ id: 'cushion', kind: 'keep', label: 'Cushion', amount: 4000 }],
  },
  {
    id: 'imran', story: 'Salary itself is late in December.',
    style: 'icici', accounts: 1, historyStart: '2025-12-01', cushion: 7000,
    salary: { regular: true, from: 'Bright Exports', amount: fixed(38000), schedule: monthly(1), late: { '2026-12': 6 } },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Anwar Ali', 'room rent', 'anwarali'), schedule: monthly(5), amount: fixed(9000) },
      { id: 'emi', kind: 'loan', party: { name: 'Home Credit India', channel: 'mandate' }, schedule: monthly(4), amount: fixed(2150) },
      { id: 'phone', kind: 'mobile', party: upi('Airtel', 'recharge', 'airtelpred'), schedule: { type: 'days', every: 28, anchor: '2025-12-15' }, amount: fixed(299) },
    ],
    habits: everyday(0.7), rules: [],
  },
];
