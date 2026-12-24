import { and, eq, inArray, or, isNull } from 'drizzle-orm';
import { db } from '../db/client.js';
import { categoryRules, transactions } from '../db/schema.js';
import { displayName, groupByPayee, payeeWords } from '../safeToSpend/payee.js';
import { listAccountsForUser } from './accounts.js';
import { analyseInBackground } from './analysisService.js';
import type { ToolResult } from './types.js';

// "What was this payment?" One answer files every payment to that payee, past and future.

export interface UnsortedPayee {
  /** Any one payment to the payee, to name it by when answering. */
  transactionId: string;
  name: string;
  count: number;
  total: number;
  lastDate: string;
}

/** Above every built-in rule (10 at most). backend/analysis checks a person's own rules first too. */
const OWN_RULE_PRIORITY = 100;
const NOT_WORTH_ASKING = 300;

type Row = typeof transactions.$inferSelect;
const asMoney = (t: Row) => ({ id: t.id, accountId: t.accountId, date: t.txnDate, amount: Number(t.amount), direction: t.direction, narration: t.narration, merchant: t.merchant });

const debits = (accountIds: string[]) => and(inArray(transactions.accountId, accountIds), eq(transactions.direction, 'debit'));
const unsorted = or(isNull(transactions.category), eq(transactions.category, 'Other'));

/** Payees still in Other, largest total first. */
export async function unsortedPayees(userId: string): Promise<UnsortedPayee[]> {
  const ids = (await listAccountsForUser(userId)).map((a) => a.accountId);
  if (ids.length === 0) return [];
  const rows = await db.select().from(transactions).where(and(debits(ids), unsorted));
  return groupByPayee(rows.map(asMoney))
    .filter((g) => rulePattern(g.txns) !== null)
    .map((g) => {
      const last = g.txns.reduce((a, b) => (b.date > a.date ? b : a));
      return { transactionId: last.id, name: displayName(g.words, last.narration), count: g.txns.length, total: g.txns.reduce((s, t) => s + t.amount, 0), lastDate: last.date };
    })
    .filter((p) => p.total >= NOT_WORTH_ASKING)
    .sort((a, b) => b.total - a.total);
}

const wordPattern = (word: string) => `(?<![A-Z])${word}(?![A-Z])`;

/** A pattern, valid in both JavaScript and Python, matching any payment that names every word these payments share. */
export function rulePattern(txns: { narration: string; merchant?: string | null }[]): string | null {
  const [first, ...others] = txns.map((t) => new Set(payeeWords({ narration: t.narration, merchant: t.merchant ?? null })));
  const shared = [...first].filter((w) => others.every((o) => o.has(w)));
  const usable = shared.filter((w) => txns.every((t) => new RegExp(wordPattern(w), 'i').test(`${t.merchant ?? ''} ${t.narration}`)));
  return usable.length === 0 ? null : usable.sort().map((w) => `(?=.*${wordPattern(w)})`).join('');
}

/** Files every payment to the same payee as this one. 'Other' takes an earlier answer back. */
export async function setPayeeCategory(userId: string, transactionId: string, category: string): Promise<ToolResult<{ name: string; updated: number }>> {
  const ids = (await listAccountsForUser(userId)).map((a) => a.accountId);
  const rows = ids.length === 0 ? [] : await db.select().from(transactions).where(debits(ids));
  const picked = rows.find((t) => t.id === transactionId);
  if (!picked) return { ok: false, error: { code: 'TRANSACTION_NOT_FOUND', message: 'Payment not found' } };

  // Group it with the payments it was shown with, so the rule uses only the words they share.
  const alike = rows.filter((t) => (t.category ?? 'Other') === (picked.category ?? 'Other'));
  const group = groupByPayee(alike.map(asMoney)).find((g) => g.txns.some((t) => t.id === transactionId))!;
  const pattern = rulePattern(group.txns);
  if (!pattern) return { ok: false, error: { code: 'NO_PAYEE', message: 'The bank didn’t say who this payment was to' } };

  const matches = new RegExp(pattern, 'i');
  const updated = rows.filter((t) => matches.test(`${t.merchant ?? ''} ${t.narration}`)).map((t) => t.id);
  const clearing = category === 'Other';
  await db.transaction(async (tx) => {
    await tx.delete(categoryRules).where(and(eq(categoryRules.userId, userId), eq(categoryRules.pattern, pattern)));
    if (!clearing) await tx.insert(categoryRules).values({ userId, pattern, category, priority: OWN_RULE_PRIORITY });
    await tx
      .update(transactions)
      .set({ category, confidence: clearing ? null : '1.00', categorizedBy: clearing ? null : 'user' })
      .where(inArray(transactions.id, updated));
  });
  // The unusual-spending checks compare months by category, so they need another look.
  for (const id of new Set(rows.filter((t) => updated.includes(t.id)).map((t) => t.accountId))) analyseInBackground(id);
  return { ok: true, data: { name: displayName(group.words, picked.narration), updated: updated.length } };
}
