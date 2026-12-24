/**
 * What a payment can be filed under on the Spending page. Matches CATEGORIES in
 * backend/analysis/app/ml/rules.py, without the ones that aren't spending. Kept apart from
 * taxonomy.ts, whose shorter list is part of the prompt the paper's evaluation used.
 */
export const SPENDING_CATEGORIES = [
  'Food Delivery', 'Eating Out', 'Groceries', 'Transport', 'Travel', 'Shopping', 'Subscriptions', 'Entertainment', 'Utilities',
  'Rent', 'Health', 'Education', 'Loans', 'Card Bills', 'Insurance', 'Investments', 'Cash Withdrawal', 'Transfers', 'Other',
] as const;
