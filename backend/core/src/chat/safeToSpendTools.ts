import { z } from 'zod';
import { addSpendingRule, canAffordForUser, listSpendingRules, removeSpendingRule, safeToSpendForUser } from '../adapter/safeToSpend.js';
import { withAudit } from '../mcp/audit.js';
import { canAffordSchema, removeRuleSchema, spendingRuleSchema } from '../safeToSpend/schemas.js';
import type { ChatToolDef } from './toolRegistry.js';

// Chat-only tools, added when sendChatMessage gets { safeToSpend: true }. They are kept out of
// CHAT_TOOLS so the paper's evaluation still runs with exactly the tools and prompt it published.
export const SAFE_TO_SPEND_TOOLS: ChatToolDef[] = [
  {
    name: 'safe_to_spend',
    description: 'How much the user can spend before payday: balance minus bills due minus what their rules protect, with every line of the working',
    inputSchema: z.object({}),
    handler: (userId) => withAudit('safe_to_spend', userId, {}, () => safeToSpendForUser(userId)),
  },
  {
    name: 'can_i_afford',
    description: 'Check whether the user can afford a purchase at a given price. Returns yes, tight or no, what would be left, and the working',
    inputSchema: canAffordSchema,
    handler: async (userId, raw) => {
      const { price } = canAffordSchema.parse(raw);
      return withAudit('can_i_afford', userId, { price }, () => canAffordForUser(userId, price));
    },
  },
  {
    name: 'add_spending_rule',
    description: 'Save a money rule that safe_to_spend must respect, when the user states one with an amount ("always keep 5000", "10000 goes to my mother each month")',
    inputSchema: spendingRuleSchema,
    handler: async (userId, raw) => {
      const rule = spendingRuleSchema.parse(raw);
      return withAudit('add_spending_rule', userId, rule, async () => ({ ok: true as const, data: await addSpendingRule(userId, rule) }));
    },
  },
  {
    name: 'list_spending_rules',
    description: "List the user's saved money rules and their ids",
    inputSchema: z.object({}),
    handler: (userId) => withAudit('list_spending_rules', userId, {}, async () => ({ ok: true as const, data: await listSpendingRules(userId) })),
  },
  {
    name: 'remove_spending_rule',
    description: 'Delete one saved money rule, only when the user asks',
    inputSchema: removeRuleSchema,
    handler: async (userId, raw) => {
      const { rule_id } = removeRuleSchema.parse(raw);
      return withAudit('remove_spending_rule', userId, { rule_id }, async () =>
        (await removeSpendingRule(userId, rule_id))
          ? { ok: true as const, data: { deleted: true } }
          : { ok: false as const, error: { code: 'RULE_NOT_FOUND', message: `No rule with id "${rule_id}"` } });
    },
  },
];

export const SAFE_TO_SPEND_PROMPT = `
Safe to spend. When the user asks whether they can afford or buy something, call can_i_afford with the price. When they ask how much they can spend, call safe_to_spend. If they give no price, ask for it.
- Open with the answer: yes, tight, or no. "tight" means it fits, but not alongside their usual day-to-day spending until payday.
- Then show the working from the tool result, one line each: balance and its date, each bill with its due date, each rule, and what is left. Copy the figures; do not recalculate them.
- Call a bill an estimate when "estimated" is true, and "possible" when its confidence is low.
- Mention every caution returned: PAYDAY_UNKNOWN (income is irregular, so this covers the next 30 days), PAYDAY_LATE (salary has not arrived when expected), SHORT_HISTORY (few months of data, so bills may be missing), BALANCE_OLD (the balance is not from today), BILL_OVERDUE (a usual bill has not been paid yet).
- Ask the user to say if a bill is missing or wrong. You cannot see bills paid in cash or from accounts that are not connected.
- When the user states a rule with an amount, save it with add_spending_rule. Money figures here come only from these tools.
`;
