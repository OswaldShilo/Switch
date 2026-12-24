import { and, eq, inArray, lte } from 'drizzle-orm';
import { db } from '../db/client.js';
import { accounts, billCorrections, consents, spendingRules, transactions } from '../db/schema.js';
import { canAfford, safeToSpend, type Affordability, type SafeToSpend, type SpendingRule } from '../safeToSpend/index.js';
import { SAMPLE_FIP_ID } from './sampleData.js';
import type { ToolResult } from './types.js';

/** The figure, plus what a screen needs to show where it came from. */
export interface SafeToSpendView extends SafeToSpend {
  /** when the oldest balance was fetched, to the minute */
  balanceFetchedAt: string;
  accounts: { bank: string; maskedNumber: string; balance: number; fetchedAt: string }[];
  /** true when the money is the made-up sample account */
  sample: boolean;
  /** bills the user said not to count; `id` undoes it */
  ignored: { id: string; name: string }[];
  /** bills the user added that fall after this payday, so they aren't in the figure yet */
  laterBills: { id: string; name: string; amount: number; dueDate: string }[];
  /** bills the user said they have nothing to pay on for now; `id` undoes it */
  nothingDue: { id: string; name: string; until: string }[];
}
export interface AffordabilityView extends Affordability { working: SafeToSpendView }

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

/** A one-off, or with billId, the real amount for a bill Switch has only estimated. */
export async function addBill(userId: string, bill: { name: string; amount: number; dueDate: string; billId?: string }) {
  const row = await db.transaction(async (tx) => {
    // One entered amount per bill: a new one takes the old one's place.
    if (bill.billId) {
      await tx.delete(billCorrections)
        .where(and(eq(billCorrections.userId, userId), eq(billCorrections.kind, 'add'), eq(billCorrections.billId, bill.billId)));
    }
    const [added] = await tx.insert(billCorrections)
      .values({ userId, kind: 'add', name: bill.name, amount: bill.amount.toFixed(2), dueDate: bill.dueDate, billId: bill.billId ?? null }).returning();
    return added;
  });
  return { id: row.id, ...bill };
}

export async function ignoreBill(userId: string, bill: { billId: string; name: string }) {
  const mine = and(eq(billCorrections.userId, userId), eq(billCorrections.kind, 'ignore'), eq(billCorrections.billId, bill.billId));
  const [already] = await db.select().from(billCorrections).where(mine);
  const row = already ?? (await db.insert(billCorrections).values({ userId, kind: 'ignore', ...bill }).returning())[0];
  return { id: row.id, name: row.name };
}

/** Undoes either kind: a hidden bill counts again, an added one goes. */
export async function removeBillCorrection(userId: string, id: string): Promise<boolean> {
  const gone = await db.delete(billCorrections).where(and(eq(billCorrections.id, id), eq(billCorrections.userId, userId))).returning();
  return gone.length > 0;
}

export async function safeToSpendForUser(userId: string, asOf = todayInIndia()): Promise<ToolResult<SafeToSpendView>> {
  const rows = await db.select({ account: accounts, fipId: consents.fipId }).from(accounts)
    .innerJoin(consents, eq(accounts.consentId, consents.id))
    .where(and(eq(consents.userId, userId), eq(consents.status, 'ACTIVE')));
  // Only money that can be spent today: no fixed deposits, loans or cards.
  const spendable = rows.map((r) => r.account).filter((a) => /saving|current/i.test(a.type));
  if (spendable.length === 0) {
    return { ok: false, error: { code: 'NO_ACCOUNTS', message: 'No savings or current account is connected' } };
  }
  const [txns, rules, corrections] = await Promise.all([
    db.select().from(transactions).where(and(inArray(transactions.accountId, spendable.map((a) => a.id)), lte(transactions.txnDate, asOf))),
    listSpendingRules(userId),
    db.select().from(billCorrections).where(eq(billCorrections.userId, userId)).orderBy(billCorrections.createdAt),
  ]);
  const ignored = corrections.filter((c) => c.kind === 'ignore');
  const added = corrections.filter((c) => c.kind === 'add')
    .map((c) => ({ id: c.id, name: c.name, amount: Number(c.amount), dueDate: c.dueDate!, replaces: c.billId, enteredOn: todayInIndia(c.createdAt) }));
  const figure = safeToSpend({
    asOf,
    accounts: spendable.map((a) => ({ id: a.id, balance: Number(a.balance), fetchedAt: todayInIndia(a.fetchedAt) })),
    transactions: txns.map((t) => ({
      accountId: t.accountId, date: t.txnDate, amount: Number(t.amount), direction: t.direction, narration: t.narration, merchant: t.merchant,
    })),
    rules,
    ignoredBills: ignored.map((c) => c.billId!),
    addedBills: added,
  });
  return {
    ok: true,
    data: {
      ...figure,
      balanceFetchedAt: spendable.map((a) => a.fetchedAt.toISOString()).sort()[0],
      accounts: spendable.map((a) => ({ bank: a.bank, maskedNumber: a.maskedNumber, balance: Number(a.balance), fetchedAt: a.fetchedAt.toISOString() })),
      sample: rows.some((r) => r.fipId === SAMPLE_FIP_ID),
      ignored: ignored.map((c) => ({ id: c.id, name: c.name })),
      laterBills: added.filter((b) => b.amount > 0 && b.dueDate > figure.until),
      nothingDue: added.filter((b) => b.amount === 0 && b.dueDate >= asOf).map((b) => ({ id: b.id, name: b.name, until: b.dueDate })),
    },
  };
}

export async function canAffordForUser(userId: string, price: number, asOf?: string): Promise<ToolResult<AffordabilityView>> {
  const working = await safeToSpendForUser(userId, asOf);
  return working.ok ? { ok: true, data: { ...canAfford(price, working.data), working: working.data } } : working;
}
