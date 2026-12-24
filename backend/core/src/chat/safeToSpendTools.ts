import { z } from 'zod';
import { addBill, addSpendingRule, ignoreBill, canAffordForUser, listSpendingRules, removeSpendingRule, safeToSpendForUser, todayInIndia, type AffordabilityView, type SafeToSpendView } from '../adapter/safeToSpend.js';
import { withAudit } from '../mcp/audit.js';
import { addBillSchema, canAffordSchema, ignoreBillSchema, removeRuleSchema, spendingRuleSchema } from '../safeToSpend/schemas.js';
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
  {
    name: 'add_upcoming_bill',
    description: 'Save a one-off payment the user says is coming up, with its amount and date, so safe_to_spend counts it. For the real amount of a bill the working only estimates, such as a card bill, pass that bill\'s billId as bill_id so it replaces the estimate. If nothing is left to pay on it, use amount 0 and the working\'s "until" as due_date',
    inputSchema: addBillSchema,
    handler: async (userId, raw) => {
      const { name, amount, due_date, bill_id } = addBillSchema.parse(raw);
      return withAudit('add_upcoming_bill', userId, { name, amount, due_date, bill_id }, async () =>
        due_date >= todayInIndia()
          ? { ok: true as const, data: await addBill(userId, { name, amount, dueDate: due_date, billId: bill_id }) }
          : { ok: false as const, error: { code: 'DATE_PASSED', message: 'due_date is before today' } });
    },
  },
  {
    name: 'ignore_bill',
    description: 'Stop counting a bill, only when the user says it is not a bill or will not be paid',
    inputSchema: ignoreBillSchema,
    handler: async (userId, raw) => {
      const { bill_id, name } = ignoreBillSchema.parse(raw);
      return withAudit('ignore_bill', userId, { bill_id }, async () => ({ ok: true as const, data: await ignoreBill(userId, { billId: bill_id, name }) }));
    },
  },
];

/** What the chat page draws under an answer: the same figure the home screen shows. */
export type ChatCheck = AffordabilityView | { working: SafeToSpendView };

/** Follows the tool calls of a turn. A change to rules or bills makes an earlier figure out of date. */
export function nextCheck(current: ChatCheck | undefined, tool: string, data: unknown): ChatCheck | undefined {
  if (tool === 'can_i_afford') return data as AffordabilityView;
  if (tool === 'safe_to_spend') return { working: data as SafeToSpendView };
  return ['add_spending_rule', 'remove_spending_rule', 'add_upcoming_bill', 'ignore_bill'].includes(tool) ? undefined : current;
}

export const SAFE_TO_SPEND_PROMPT = `
Safe to spend. When the user asks whether they can afford or buy something, call can_i_afford with the price. When they ask how much they can spend, call safe_to_spend. If they give no price, ask for it.
- Open with the answer: yes, tight, or no. "tight" means it fits, but not alongside their usual day-to-day spending until payday.
- Then show the working from the tool result, one line each: balance and its date, each bill with its due date, each rule, and what is left. Copy the figures; do not recalculate them.
- Call a bill an estimate when "estimated" is true, and "possible" when its confidence is low.
- When cardsToCheck is not empty, the figure holds a guess for each card listed, the most it has come to lately. Say so, and ask what is really left to pay on it and by when. Save the reply with add_upcoming_bill and that billId, then check again. If dependsOnCard is true, say the answer could change once they tell you.
- Mention every caution returned: PAYDAY_UNKNOWN (income is irregular, so this covers the next 30 days), PAYDAY_LATE (salary has not arrived when expected), PAYDAY_VARIES (salary lands on different days, so bills just after payday may need covering too), SHORT_HISTORY (few months of data, so bills may be missing), BALANCE_OLD (the balance is not from today), BILL_OVERDUE (a usual bill has not been paid yet).
- Ask the user to say if a bill is missing or wrong. You cannot see bills paid in cash or from accounts that are not connected.
- If a bill is missing, save it with add_upcoming_bill once you have its amount and date. If one is wrong, use ignore_bill. Then check again.
- When "sample" is true, say the figures come from made-up sample data.
- When the user states a rule with an amount, save it with add_spending_rule. Money figures here come only from these tools.
`;
