import { eq, inArray } from 'drizzle-orm';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { rulePattern } from '../../backend/core/src/adapter/corrections.js';
import { getOrCreateUserByEmail } from '../../backend/core/src/adapter/users.js';
import { db, pool } from '../../backend/core/src/db/client.js';
import { accounts, categoryRules, consents, transactions, users } from '../../backend/core/src/db/schema.js';
import { apiRouter } from '../../backend/core/src/rest/router.js';

const SECRET = 'test-secret-for-categories';
const EMAIL = 'categories@switch.app';
const OTHER = 'categories-other@switch.app';
const app = express().use(express.json()).use('/api', apiRouter);
const auth = (email = EMAIL) => ({ Authorization: `Bearer ${jwt.sign({ email }, SECRET, { algorithm: 'HS256' })}` });
const unsorted = async () => (await request(app).get('/api/categories/unsorted').set(auth())).body.payees as { transactionId: string; name: string; count: number }[];
const answer = (transaction_id: string, category: string, email?: string) => request(app).post('/api/categories').set(auth(email)).send({ transaction_id, category });

async function clean(email: string) {
  const id = await getOrCreateUserByEmail(email);
  const accs = (await db.select().from(accounts).where(eq(accounts.userId, id))).map((a) => a.id);
  if (accs.length) await db.delete(transactions).where(inArray(transactions.accountId, accs));
  for (const table of [accounts, consents, categoryRules]) await db.delete(table).where(eq(table.userId, id));
  await db.delete(users).where(eq(users.id, id));
}

beforeAll(() => {
  process.env.SUPABASE_JWT_SECRET = SECRET;
});
beforeEach(async () => {
  await clean(EMAIL);
  await clean(OTHER);
  await request(app).post('/api/sample-data').set(auth());
});
afterAll(async () => {
  await clean(EMAIL);
  await clean(OTHER);
  await pool.end();
});

describe('asking what a payment was', () => {
  it('files every payment to that payee, remembers it, and can take it back', async () => {
    const vrn = (await unsorted()).find((p) => p.name.startsWith('VRN'))!;
    expect(vrn.count).toBe(8);
    const saved = await answer(vrn.transactionId, 'Groceries');
    expect(saved.body).toEqual({ name: vrn.name, updated: 8 });
    expect((await unsorted()).some((p) => p.name === vrn.name)).toBe(false);

    const rows = await db.select().from(transactions).where(eq(transactions.narration, 'UPI/VRN ENTERPRISES'));
    expect(rows.filter((r) => r.categorizedBy === 'user' && r.category === 'Groceries')).toHaveLength(8);
    const userId = await getOrCreateUserByEmail(EMAIL);
    expect(await db.select().from(categoryRules).where(eq(categoryRules.userId, userId))).toHaveLength(1);

    // Answering again replaces the rule. Starting the sample over keeps what was learned.
    await answer(vrn.transactionId, 'Shopping');
    expect((await db.select().from(categoryRules).where(eq(categoryRules.userId, userId))).map((r) => r.category)).toEqual(['Shopping']);
    await request(app).post('/api/sample-data').set(auth());
    expect((await unsorted()).some((p) => p.name === vrn.name)).toBe(false);

    const [again] = await db.select().from(transactions).where(eq(transactions.narration, 'UPI/VRN ENTERPRISES'));
    await answer(again.id, 'Other');
    expect(await db.select().from(categoryRules).where(eq(categoryRules.userId, userId))).toHaveLength(0);
    expect((await unsorted()).some((p) => p.name === vrn.name)).toBe(true);
  });

  it('refuses another person’s payment and a made-up category', async () => {
    const [payee] = await unsorted();
    expect((await answer(payee.transactionId, 'Groceries', OTHER)).status).toBe(404);
    expect((await answer(payee.transactionId, 'Yachts')).status).toBe(400);
  });
});

describe('rulePattern', () => {
  const matches = (pattern: string, text: string) => new RegExp(pattern, 'i').test(text);

  it('uses the words the payments share, not the references that change', () => {
    const pattern = rulePattern([
      { narration: 'UPI/DR/400000000001/Lakshmi/YESB/lakshmi.n51/' },
      { narration: 'UPI/DR/400000000002/Lakshmi/YESB/lakshmi.n51/rent' },
    ])!;
    expect(matches(pattern, 'UPI/DR/499999999999/LAKSHMI/YESB/lakshmi.n51/')).toBe(true);
    expect(matches(pattern, 'UPI/DR/499999999999/LAKSHMINARAYAN/YESB/x/')).toBe(false);
  });

  it('works where underscores join the words, and gives up when nothing names the payee', () => {
    expect(matches(rulePattern([{ narration: 'NACH_VRN_TRADERS_12345678' }])!, 'NACH_VRN_TRADERS_99999999')).toBe(true);
    expect(rulePattern([{ narration: 'UPI/DR/400000000001' }])).toBeNull();
  });
});
