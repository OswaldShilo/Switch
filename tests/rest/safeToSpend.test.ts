import { and, eq, inArray } from 'drizzle-orm';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import type Anthropic from '@anthropic-ai/sdk';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addSpendingRule, canAffordForUser, todayInIndia } from '../../backend/core/src/adapter/safeToSpend.js';
import { getOrCreateUserByEmail } from '../../backend/core/src/adapter/users.js';
import { sendChatMessage, type AskClaudeFn } from '../../backend/core/src/chat/chatService.js';
import { db, pool } from '../../backend/core/src/db/client.js';
import { accounts, auditLog, billCorrections, chatMessages, consents, spendingRules, transactions, users } from '../../backend/core/src/db/schema.js';
import { apiRouter } from '../../backend/core/src/rest/router.js';

const SECRET = 'test-secret-for-safe-to-spend';
const EMAIL = 'safe-to-spend@switch.app';
const OTHER = 'safe-to-spend-other@switch.app';
const app = express().use(express.json()).use('/api', apiRouter);
const auth = (email: string) => ({ Authorization: `Bearer ${jwt.sign({ email }, SECRET, { algorithm: 'HS256' })}` });

let userId: string;
const today = todayInIndia();
const daysAgo = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);

async function clean(email: string) {
  const id = await getOrCreateUserByEmail(email);
  const accs = (await db.select().from(accounts).where(eq(accounts.userId, id))).map((a) => a.id);
  if (accs.length) await db.delete(transactions).where(inArray(transactions.accountId, accs));
  await db.delete(accounts).where(eq(accounts.userId, id));
  await db.delete(consents).where(eq(consents.userId, id));
  await db.delete(billCorrections).where(eq(billCorrections.userId, id));
  await db.delete(spendingRules).where(eq(spendingRules.userId, id));
  await db.delete(chatMessages).where(eq(chatMessages.userId, id));
  await db.delete(auditLog).where(eq(auditLog.userId, id));
  await db.delete(users).where(and(eq(users.id, id)));
}

beforeAll(async () => {
  process.env.SUPABASE_JWT_SECRET = SECRET;
  await clean(EMAIL);
  userId = await getOrCreateUserByEmail(EMAIL);
  const [consent] = await db.insert(consents).values({
    userId, fipId: 'hdfc-bank', status: 'ACTIVE', purpose: 'test', fiTypes: ['DEPOSIT'], fromDate: daysAgo(365), toDate: today, expiryAt: new Date(Date.now() + 1e9),
  }).returning();
  const account = { userId, consentId: consent.id, bank: 'HDFC Bank', maskedNumber: 'XX1', fetchedAt: new Date() };
  const [acc] = await db.insert(accounts).values([
    { ...account, type: 'SAVINGS', balance: '20000.00' },
    { ...account, type: 'TERM_DEPOSIT', balance: '500000.00' },
  ]).returning();
  // A 28-day phone plan next due in 5 days, with the merchant left blank as a real import does.
  await db.insert(transactions).values([23, 51, 79, 107].map((n) => ({
    accountId: acc.id, txnDate: daysAgo(n), amount: '349.00', direction: 'debit' as const, narration: `UPI/DR/44131515${n}517/Bharti A/YESB/AIRTELPRED/`,
  })));
});
afterAll(async () => {
  await clean(EMAIL);
  await clean(OTHER);
  await pool.end();
});

describe('safe-to-spend API', () => {
  it('returns the figure with its working, leaving out fixed deposits', async () => {
    const res = await request(app).get('/api/safe-to-spend').set(auth(EMAIL));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ balance: 20000, available: 19651, payday: null, bills: [{ amount: 349, kind: 'phone' }] });
  });

  it('saves a rule, uses it for "can I afford this?", and deletes it', async () => {
    const made = await request(app).post('/api/spending-rules').set(auth(EMAIL)).send({ kind: 'keep', label: 'Cushion', amount: 5000 });
    expect(made.status).toBe(201);
    const no = await request(app).get('/api/safe-to-spend?price=15000').set(auth(EMAIL));
    expect(no.body).toMatchObject({ answer: 'no', shortBy: 349, working: { rulesTotal: 5000 } });
    expect((await request(app).delete(`/api/spending-rules/${made.body.id}`).set(auth(OTHER))).status).toBe(404);
    expect((await request(app).delete(`/api/spending-rules/${made.body.id}`).set(auth(EMAIL))).status).toBe(200);
    const yes = await request(app).get('/api/safe-to-spend?price=15000').set(auth(EMAIL));
    expect(yes.body.answer).not.toBe('no');
  });

  it('swaps an estimate for the amount the person enters, keeping only the latest, and can undo it', async () => {
    const { billId } = (await request(app).get('/api/safe-to-spend').set(auth(EMAIL))).body.bills[0];
    const enter = (amount: number) => request(app).post('/api/bills').set(auth(EMAIL)).send({ name: 'Phone', amount, due_date: today, bill_id: billId });
    expect((await enter(400)).status).toBe(201);
    const { body } = await enter(500);
    const figure = await request(app).get('/api/safe-to-spend').set(auth(EMAIL));
    expect(figure.body).toMatchObject({ billsTotal: 500, bills: [{ billId: `added-${body.id}`, amount: 500, estimated: false }] });
    expect((await request(app).delete(`/api/bills/${body.id}`).set(auth(EMAIL))).status).toBe(200);
    expect((await request(app).get('/api/safe-to-spend').set(auth(EMAIL))).body.billsTotal).toBe(349);
  });

  it('refuses bad input, strangers and people with no account', async () => {
    expect((await request(app).get('/api/safe-to-spend?price=abc').set(auth(EMAIL))).status).toBe(400);
    expect((await request(app).post('/api/spending-rules').set(auth(EMAIL)).send({ kind: 'keep', label: 'x', amount: -1 })).status).toBe(400);
    expect((await request(app).get('/api/safe-to-spend')).status).toBe(401);
    expect((await request(app).get('/api/safe-to-spend').set(auth(OTHER))).status).toBe(404);
  });
});

describe('safe-to-spend in chat', () => {
  // A scripted model: calls can_i_afford, then answers. This checks the wiring, not a real model.
  const script = (seen: { tools: string[][]; system: string[]; results: string[] }): AskClaudeFn => async ({ system, messages, tools }) => {
    seen.tools.push(tools.map((t) => t.name));
    seen.system.push(system);
    const last = messages[messages.length - 1];
    if (typeof last.content !== 'string') {
      seen.results.push((last.content[0] as Anthropic.ToolResultBlockParam).content as string);
      return { model: 'stub', content: [{ type: 'text', text: 'Yes.' }] } as unknown as Anthropic.Message;
    }
    return { model: 'stub', content: [{ type: 'tool_use', id: '1', name: 'can_i_afford', input: { price: 4000 } }] } as unknown as Anthropic.Message;
  };

  it('hands the model the answer and the working', async () => {
    const seen = { tools: [], system: [], results: [] } as { tools: string[][]; system: string[]; results: string[] };
    const turn = await sendChatMessage(userId, 'Can I buy a 4000 rupee jacket?', { askClaude: script(seen), safeToSpend: true });
    expect(turn.toolCalls).toEqual(['can_i_afford']);
    const expected = await canAffordForUser(userId, 4000);
    expect(JSON.parse(seen.results[0])).toEqual(expected.ok && expected.data);
    expect(seen.system[0]).toContain('can_i_afford');
  });

  it('leaves the paper evaluation as it was: no new tools or prompt unless asked for', async () => {
    const seen = { tools: [], system: [], results: [] } as { tools: string[][]; system: string[]; results: string[] };
    await sendChatMessage(userId, 'Can I buy a 4000 rupee jacket?', { askClaude: script(seen) });
    expect(seen.tools[0]).toHaveLength(13);
    expect(seen.tools[0]).not.toContain('can_i_afford');
    expect(seen.system[0]).not.toContain('Safe to spend');
  });
});

it('keeps a set-aside word only for set-aside rules', async () => {
  const rule = await addSpendingRule(userId, { kind: 'keep', label: 'Cushion', amount: 100, match: 'zubeda' });
  expect(rule.match).toBeNull();
});
