// The example on the landing page. Every figure shown there is worked out from these lines, so the page always adds up.
export const BALANCE = 46300;
export const KEEP = 10000;
export const DAYS_TO_PAYDAY = 9;
/** What this person usually spends on food, travel and so on before payday. */
export const USUAL = 3900;

export const BILLS = [
  { name: 'Rent', inDays: 2, amount: 14000 },
  { name: 'Netflix', inDays: 3, amount: 649 },
  { name: 'Electricity', inDays: 4, amount: 1562 },
  { name: 'Loan', inDays: 5, amount: 4500 },
  { name: 'Phone', inDays: 6, amount: 349 },
];

export const BUYS = [
  { name: 'Jacket', price: 4000 },
  { name: 'Weekend trip', price: 13000 },
  { name: 'New phone', price: 20000 },
] as const;

export const BILLS_TOTAL = BILLS.reduce((sum, b) => sum + b.amount, 0);
export const SAFE = BALANCE - BILLS_TOTAL - KEEP;
