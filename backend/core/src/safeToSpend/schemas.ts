import { z } from 'zod';

export const spendingRuleSchema = z.object({
  kind: z.enum(['keep', 'set_aside']).describe('keep: never go below this much. set_aside: money for one purpose each pay cycle, such as sending it home'),
  label: z.string().trim().min(1).max(80).describe('Short name for the rule, in the user\'s words'),
  amount: z.number().positive().max(100_000_000).describe('Rupees'),
  match: z.string().trim().min(3).max(60).optional().describe('set_aside only: the payee\'s name as the user gave it, so a payment already made is not held twice'),
});
export const canAffordSchema = z.object({ price: z.number().positive().describe('Price in rupees') });
export const removeRuleSchema = z.object({ rule_id: z.string().uuid() });
