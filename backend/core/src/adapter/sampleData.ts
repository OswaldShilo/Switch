import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import { loadMatcher } from '../categorize/rules.js';
import { db } from '../db/client.js';
import { accounts, billCorrections, consents, transactions, users } from '../db/schema.js';
import { analyseInBackground } from './analysisService.js';
import { seedDefaultCategoryRules } from '../db/seed/categoryRules.js';
import { SAMPLE_ACCOUNT, sampleTransactions } from '../db/seed/sampleAccount.js';
import { toDay, toIso } from '../safeToSpend/dates.js';
import type { ToolResult } from './types.js';

/** Marks the made-up account. It isn't a bank, so it never appears in the list of banks. */
export const SAMPLE_FIP_ID = 'sample';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function removeSample(tx: Tx, userId: string): Promise<boolean> {
  const mine = await tx.select({ id: consents.id }).from(consents).where(and(eq(consents.userId, userId), eq(consents.fipId, SAMPLE_FIP_ID)));
  if (mine.length === 0) return false;
  const consentIds = mine.map((c) => c.id);
  const accs = await tx.select({ id: accounts.id }).from(accounts).where(inArray(accounts.consentId, consentIds));
  if (accs.length > 0) await tx.delete(transactions).where(inArray(transactions.accountId, accs.map((a) => a.id)));
  await tx.delete(accounts).where(inArray(accounts.consentId, consentIds));
  await tx.delete(consents).where(inArray(consents.id, consentIds));
  return true;
}

/** Gives the user a fresh sample account, replacing an earlier one. Never mixed with a real bank. */
export async function startSample(userId: string, asOf: string): Promise<ToolResult<{ accountId: string }>> {
  const result = await db.transaction(async (tx): Promise<ToolResult<{ accountId: string }>> => {
    // Two quick clicks must not make two samples.
    await tx.select().from(users).where(eq(users.id, userId)).for('update');
    const [bank] = await tx.select({ id: consents.id }).from(consents)
      .where(and(eq(consents.userId, userId), eq(consents.status, 'ACTIVE'), ne(consents.fipId, SAMPLE_FIP_ID)));
    if (bank) return { ok: false, error: { code: 'BANK_CONNECTED', message: 'A bank is already connected' } };
    await removeSample(tx, userId);
    const today = toDay(asOf);
    const [consent] = await tx.insert(consents).values({
      userId, fipId: SAMPLE_FIP_ID, status: 'ACTIVE', purpose: 'Trying Switch with made-up data', fiTypes: ['DEPOSIT'],
      fromDate: toIso(today - 365), toDate: asOf, expiryAt: new Date((today + 365) * 86_400_000), dataLife: '1 year',
    }).returning();
    const [account] = await tx.insert(accounts).values({ userId, consentId: consent.id, ...SAMPLE_ACCOUNT, fetchedAt: new Date() }).returning();
    const rows = sampleTransactions(asOf).map((t) => ({ ...t, accountId: account.id }));
    await tx.insert(transactions).values(rows);
    return { ok: true, data: { accountId: account.id } };
  });
  if (result.ok) {
    await categorizeByRules(userId, result.data.accountId);
    analyseInBackground(result.data.accountId);
  }
  return result;
}

/** First categories for the Spending page, from the fixed rules only. The analysis service improves on them when it is running. */
async function categorizeByRules(userId: string, accountId: string): Promise<void> {
  try {
    await seedDefaultCategoryRules();
    const match = await loadMatcher(userId);
    const rows = await db.select().from(transactions).where(and(eq(transactions.accountId, accountId), isNull(transactions.category)));
    const byCategory = new Map<string, string[]>();
    for (const t of rows) {
      const category = match(t);
      if (category) byCategory.set(category, [...(byCategory.get(category) ?? []), t.id]);
    }
    // One update per category, not one per transaction, so connecting a bank stays quick.
    for (const [category, ids] of byCategory) {
      await db.update(transactions).set({ category, confidence: '1.00', categorizedBy: 'rule' }).where(inArray(transactions.id, ids));
    }
  } catch (err) {
    // The account is still usable without categories.
    console.error('Categorizing a new account failed:', err);
  }
}

/** Once a bank's data is in: drop the sample so the two are never added up, and categorize. */
export async function afterBankData(userId: string, consentId: string): Promise<void> {
  await db.transaction(async (tx) => {
    if (!(await removeSample(tx, userId))) return;
    // "Don't count Netflix" was about the made-up bills. Left in place it could hide a real one.
    await tx.delete(billCorrections).where(and(eq(billCorrections.userId, userId), eq(billCorrections.kind, 'ignore')));
  });
  const rows = await db.select({ id: accounts.id }).from(accounts).where(eq(accounts.consentId, consentId));
  for (const { id } of rows) {
    await categorizeByRules(userId, id);
    analyseInBackground(id);
  }
}
