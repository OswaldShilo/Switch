import type { Habit, MockPerson, Party } from './types.js';

// Deliberately awkward people, scored separately so they can't flatter or drag down the main
// numbers. Failures here are the to-do list.
const upi = (name: string, note?: string): Party => ({ name, note, channel: 'upi' });
const fixed = (value: number) => ({ type: 'fixed' as const, value });
const between = (min: number, max: number) => ({ type: 'between' as const, min, max });
const monthly = (day: number, jitter = 0) => ({ type: 'monthly' as const, day, jitter });
const everyday: Habit[] = [
  { party: upi('Swiggy', 'order'), perMonth: 7, amount: between(160, 700) },
  { party: upi('Metro Card', 'topup'), perMonth: 4, amount: fixed(200) },
  { party: { name: 'Indiranagar', channel: 'cash' }, perMonth: 2, amount: between(1000, 4000), roundTo: 500 },
];
const base = { accounts: 1, historyStart: '2025-12-01', cushion: 7000, rules: [], habits: everyday };

export const HARD_PEOPLE: MockPerson[] = [
  {
    ...base, id: 'x-parts', story: 'Pays rent in two parts, a week or so apart.', style: 'icici',
    salary: { regular: true, from: 'Cognizant Tech', amount: fixed(50000), schedule: monthly(1) },
    bills: [
      { id: 'rent-a', kind: 'rent', party: upi('Prakash Shetty', 'rent part'), schedule: monthly(4, 2), amount: fixed(10000) },
      { id: 'rent-b', kind: 'rent', party: upi('Prakash Shetty', 'rent part'), schedule: monthly(14, 5), amount: fixed(6000) },
    ],
  },
  {
    ...base, id: 'x-renamed', story: 'Landlord switched to a family member\'s UPI two months ago; also a haircut at the same price each month.', style: 'hdfc',
    salary: { regular: true, from: 'Capgemini', amount: fixed(62000), schedule: { type: 'lastWorkingDay' } },
    bills: [
      { id: 'rent-1', kind: 'rent', party: upi('Shobha Nair', 'rent'), schedule: monthly(5, 2), amount: fixed(18000), end: '2026-10-15' },
      { id: 'rent-2', kind: 'rent', party: upi('Vivek Nair', 'rent'), schedule: monthly(5, 2), amount: fixed(18000), start: '2026-10-16' },
    ],
    habits: [...everyday, { party: upi('Looks Salon', 'haircut'), perMonth: 1, amount: fixed(450) }],
  },
  {
    ...base, id: 'x-card', story: 'Pays the card off in several goes, whenever there is money.', style: 'sbi',
    salary: { regular: true, from: 'Hexaware', amount: fixed(72000), schedule: monthly(28) },
    bills: [
      { id: 'card-a', kind: 'card', party: upi('CRED Club', 'card bill'), schedule: monthly(3, 9), amount: between(2000, 9000) },
      { id: 'card-b', kind: 'card', party: upi('CRED Club', 'card bill'), schedule: monthly(15, 8), amount: between(2000, 12000) },
      { id: 'emi', kind: 'loan', party: { name: 'IDFC First Loan', channel: 'mandate' }, schedule: monthly(5), amount: fixed(6100) },
    ],
  },
  {
    ...base, id: 'x-salary', story: 'Small employer: salary lands anywhere in the first ten days.', style: 'icici',
    salary: { regular: true, from: 'Sunrise Textiles', amount: between(24000, 31000), schedule: monthly(1, 9) },
    bills: [
      { id: 'rent', kind: 'rent', party: upi('Gopal Rao', 'rent'), schedule: monthly(6, 3), amount: fixed(7500) },
      { id: 'phone', kind: 'mobile', party: upi('Airtel', 'recharge'), schedule: { type: 'days', every: 28, anchor: '2025-12-12' }, amount: fixed(299) },
    ],
  },
];
