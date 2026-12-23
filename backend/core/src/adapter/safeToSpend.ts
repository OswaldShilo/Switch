import { and, eq, inArray, lte } from 'drizzle-orm';
import { db } from '../db/client.js';
import { accounts, consents, spendingRules, transactions } from '../db/schema.js';
import { canAfford, safeToSpend, type Affordability, type SafeToSpend, type SpendingRule } from '../safeToSpend/index.js';
import type { ToolResult } from './types.js';

/** Today's date in India, where every account is held. */
export const todayInIndia = (now = new Date()): string => new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);

const toRule = (r: typeof spendingRules.$inferSelect): SpendingRule => ({
  id: r.id, kind: r.kind, label: r.label, amount: Number(r.amount), match: r.match,
});

export async function listSpendingRules(userId: string): Promise<SpendingRule[]> {
  const rows = await db.select().from(spendingRules).where(eq(spendingRules.userId, userId)).orderBy(spendingRules.createdAt);
  return rows.map(toRule);
}

export async function addSpendingRule(userId: string, rule: Omit<SpendingRule, 'id'>): Promise<SpendingRule> {
  const [row] = await db.insert(spendingRules)
    .values({ userId, kind: rule.kind, label: rule.label, amount: rule.amount.toFixed(2), match: rule.kind === 'set_aside' ? rule.match ?? null : null })
    .returning();
  return toRule(row);
}

export async function removeSpendingRule(userId: string, ruleId: string): Promise<boolean> {
  const gone = await db.delete(spendingRules).where(and(eq(spendingRules.id, ruleId), eq(spendingRules.userId, userId))).returning();
  return gone.length > 0;
}

export async function safeToSpendForUser(userId: string, asOf = todayInIndia()): Promise<ToolResult<SafeToSpend>> {
  const rows = await db.select({ account: accounts }).from(accounts)
    .innerJoin(consents, eq(accounts.consentId, consents.id))
    .where(and(eq(consents.userId, userId), eq(consents.status, 'ACTIVE')));
  // Only money that can be spent today: no fixed deposits, loans or cards.
  const spendable = rows.map((r) => r.account).filter((a) => /saving|current/i.test(a.type));
  if (spendable.length === 0) {
    return { ok: false, error: { code: 'NO_ACCOUNTS', message: 'No savings or current account is connected' } };
  }
  const [txns, rules] = await Promise.all([
    db.select().from(transactions).where(and(inArray(transactions.accountId, spendable.map((a) => a.id)), lte(transactions.txnDate, asOf))),
    listSpendingRules(userId),
  ]);
  return {
    ok: true,
    data: safeToSpend({
      asOf,
      accounts: spendable.map((a) => ({ id: a.id, balance: Number(a.balance), fetchedAt: todayInIndia(a.fetchedAt) })),
      transactions: txns.map((t) => ({
        accountId: t.accountId, date: t.txnDate, amount: Number(t.amount), direction: t.direction, narration: t.narration, merchant: t.merchant,
      })),
      rules,
    }),
  };
}

export async function canAffordForUser(userId: string, price: number, asOf?: string): Promise<ToolResult<Affordability>> {
  const working = await safeToSpendForUser(userId, asOf);
  return working.ok ? { ok: true, data: canAfford(price, working.data) } : working;
}
