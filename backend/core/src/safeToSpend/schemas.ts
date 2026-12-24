import { z } from 'zod';

export const spendingRuleSchema = z.object({
  kind: z.enum(['keep', 'set_aside']).describe('keep: never go below this much. set_aside: money for one purpose each pay cycle, such as sending it home'),
  label: z.string().trim().min(1).max(80).describe('Short name for the rule, in the user\'s words'),
  amount: z.number().positive().max(100_000_000).describe('Rupees'),
  match: z.string().trim().min(3).max(60).optional().describe('set_aside only: the payee\'s name as the user gave it, so a payment already made is not held twice'),
});
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(d);
}, 'must be a real date, YYYY-MM-DD');
export const addBillSchema = z.object({
  name: z.string().trim().min(1).max(80).describe('What the payment is for, in the user\'s words'),
  amount: z.number().nonnegative().max(100_000_000).describe('Rupees. 0 only with bill_id, when nothing is left to pay on that bill'),
  due_date: isoDate.describe('YYYY-MM-DD'),
  bill_id: z.string().min(1).max(200).optional().describe('billId from the working, when this is the real amount for a bill Switch has only estimated'),
}).refine((b) => b.amount > 0 || b.bill_id !== undefined, { path: ['amount'], message: 'must be more than 0' });
export const ignoreBillSchema = z.object({
  bill_id: z.string().min(1).max(200).describe('billId from the working'),
  name: z.string().trim().min(1).max(200).describe('The bill\'s name from the working'),
});
export const canAffordSchema = z.object({ price: z.number().positive().describe('Price in rupees') });
export const removeRuleSchema = z.object({ rule_id: z.string().uuid() });
