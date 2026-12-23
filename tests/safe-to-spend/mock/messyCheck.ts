import type { Habit, MockPerson, Party } from './types.js';

// Fresh awkward people for the final check. Written and committed before the messy-account work
// began, because the people in hard.ts were already known by then. Don't tune against them.
const upi = (name: string, note?: string): Party => ({ name, note, channel: 'upi' });
const fixed = (value: number) => ({ type: 'fixed' as const, value });
const between = (min: number, max: number) => ({ type: 'between' as const, min, max });
const monthly = (day: number, jitter = 0) => ({ type: 'monthly' as const, day, jitter });
const everyday: Habit[] = [
  { party: upi('Eatclub', 'lunch'), perMonth: 8, amount: between(120, 540) },
  { party: upi('Namma Yatri', 'auto'), perMonth: 6, amount: between(40, 320) },
  { party: upi('Ratnadeep Stores', 'shop'), perMonth: 3, amount: between(300, 1900) },
  { party: { name: 'Jayanagar', channel: 'cash' }, perMonth: 1.5, amount: between(1000, 5000), roundTo: 1000 },
  { party: upi('Tanvi Joshi', 'split'), perMonth: 1.2, amount: between(200, 2500) },
];
const base = { accounts: 1, historyStart: '2025-12-01', cushion: 7000, rules: [], habits: everyday };

export const MESSY_CHECK_PEOPLE: MockPerson[] = [
  {
    ...base, id: 'm-landlord', story: 'Landlord\'s son now collects the rent by bank transfer. Two payments so far.', style: 'kotak',
    salary: { regular: true, from: 'Mphasis', amount: fixed(66000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'rent-1', kind: 'rent', party: upi('Abdul Kareem', 'october'), schedule: monthly(7, 3), amount: fixed(16000), end: '2026-09-30' },
      { id: 'rent-2', kind: 'rent', party: { name: 'Salman Khaleel', channel: 'transfer' }, schedule: monthly(7, 3), amount: fixed(16000), start: '2026-10-01' },
      { id: 'power', kind: 'electricity', party: { name: 'MSEDCL', channel: 'billpay' }, schedule: monthly(16, 3), amount: { type: 'summer', low: 800, high: 1700 } },
    ],
  },
  {
    ...base, id: 'm-moved', story: 'Moved flat in November: new landlord, higher rent, one payment so far.', style: 'axis',
    salary: { regular: true, from: 'Genpact India', amount: fixed(57000), schedule: monthly(1) },
    bills: [
      { id: 'rent-1', kind: 'rent', party: upi('Leela Menon', 'house rent'), schedule: monthly(5, 1), amount: fixed(13000), end: '2026-10-31' },
      { id: 'rent-2', kind: 'rent', party: upi('Dinesh Pai', 'house rent'), schedule: monthly(6, 1), amount: fixed(14500), start: '2026-11-01' },
      { id: 'phone', kind: 'mobile', party: upi('Jio Prepaid', 'recharge'), schedule: { type: 'days', every: 28, anchor: '2025-12-17' }, amount: fixed(299) },
    ],
  },
  {
    ...base, id: 'm-chunks', story: 'Clears the card in three goes, on no fixed dates.', style: 'hdfc',
    salary: { regular: true, from: 'Ola Electric', amount: fixed(88000), schedule: monthly(30) },
    bills: [
      { id: 'card-a', kind: 'card', party: { name: 'HDFC Credit Card', channel: 'billpay' }, schedule: monthly(2, 7), amount: between(3000, 8000) },
      { id: 'card-b', kind: 'card', party: { name: 'HDFC Credit Card', channel: 'billpay' }, schedule: monthly(11, 7), amount: between(2000, 9000) },
      { id: 'card-c', kind: 'card', party: { name: 'HDFC Credit Card', channel: 'billpay' }, schedule: monthly(20, 7), amount: between(1000, 6000) },
      { id: 'rent', kind: 'rent', party: upi('Usha Pillai', 'rent'), schedule: monthly(4, 1), amount: fixed(20000) },
    ],
  },
  {
    ...base, id: 'm-paylater', story: 'Uses a pay-later app, repaid in odd amounts twice or so a month, plus a bike loan.', style: 'sbi',
    salary: { regular: true, from: 'Blue Dart Express', amount: fixed(34000), schedule: monthly(3, 1) },
    bills: [
      { id: 'later-a', kind: 'card', party: upi('LazyPay', 'dues'), schedule: monthly(5, 8), amount: between(600, 2600) },
      { id: 'later-b', kind: 'card', party: upi('LazyPay', 'dues'), schedule: monthly(17, 9), amount: between(400, 2200) },
      { id: 'bike', kind: 'loan', party: { name: 'Hero Fincorp', channel: 'mandate' }, schedule: monthly(10), amount: fixed(2980) },
    ],
  },
  {
    ...base, id: 'm-scatter', story: 'Salary arrives any time from the 5th to the 13th.', style: 'icici',
    salary: { regular: true, from: 'Lotus Garments', amount: between(26000, 30000), schedule: monthly(5, 8) },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Farida Sheikh', 'rent'), schedule: monthly(9, 2), amount: fixed(8000) },
      { id: 'chit', kind: 'investment', party: { name: 'Margadarsi Chits', channel: 'transfer' }, schedule: monthly(21), amount: fixed(2500) },
    ],
  },
  {
    ...base, id: 'm-decoy', story: 'Nothing is hidden here: a gym really was cancelled, and a friend happened to be paid the same amount. Checks for false alarms.', style: 'hdfc',
    salary: { regular: true, from: 'Bosch Global', amount: fixed(74000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'gym', kind: 'subscription', party: upi('Golds Gym', 'monthly'), schedule: monthly(12), amount: fixed(2000), end: '2026-10-31' },
      { id: 'rent', kind: 'rent', party: upi('Philip Mathew', 'rent'), schedule: monthly(3, 1), amount: fixed(18500) },
      { id: 'card', kind: 'card', party: { name: 'ICICI Credit Card', channel: 'mandate' }, schedule: monthly(18, 1), amount: between(9000, 15000) },
    ],
    oneOffs: [
      { date: '2026-11-13', amount: 2000, party: upi('Nikhil Bose', 'cricket') },
      { date: '2026-10-09', amount: 18500, party: upi('Sangeetha Mobiles', 'phone') },
    ],
  },
];
