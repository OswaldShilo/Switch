import 'dotenv/config';
import { appendFileSync, mkdirSync } from 'node:fs';
import { eq, inArray } from 'drizzle-orm';
import type Anthropic from '@anthropic-ai/sdk';
import { alignToToday } from '../../backend/core/src/adapter/mockCycle.js';
import { canAffordForUser, safeToSpendForUser, todayInIndia, type SafeToSpendView } from '../../backend/core/src/adapter/safeToSpend.js';
import { startSample } from '../../backend/core/src/adapter/sampleData.js';
import { getOrCreateUserByEmail } from '../../backend/core/src/adapter/users.js';
import { askClaudeWithOpenRouter, sendChatMessage, type AskClaudeFn } from '../../backend/core/src/chat/chatService.js';
import { db, pool } from '../../backend/core/src/db/client.js';
import { accounts, auditLog, billCorrections, chatMessages, consents, memories, spendingRules, transactions, users } from '../../backend/core/src/db/schema.js';
import { generateMockAccountData } from '../../backend/core/src/db/seed/mockData.js';
import { OPENROUTER_MODELS } from '../../backend/core/src/llm/models.js';
import { CASES, type ChatCase } from './cases.js';
import { contains, madeUp, numbersIn, verdictOf } from './score.js';

// Asks a real model the questions in cases.ts, with the app's own settings, and checks each last
// reply against the calculation. See README.md.
//
//   pnpm --filter @switch/tests eval:chat                       # every case, 3 times
//   pnpm --filter @switch/tests eval:chat --cases yes,no --repeats 1
//   pnpm --filter @switch/tests eval:chat --model anthropic/claude-haiku-5.5

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; };
const model = arg('model') ?? process.env.CHAT_MODEL ?? OPENROUTER_MODELS[0];
process.env.CHAT_MODEL = model;
const repeats = Number(arg('repeats') ?? 3);
const only = arg('cases')?.split(',');
const DAY = 86_400_000;

async function clean(userId: string) {
  const accs = (await db.select().from(accounts).where(eq(accounts.userId, userId))).map((a) => a.id);
  if (accs.length) await db.delete(transactions).where(inArray(transactions.accountId, accs));
  for (const table of [accounts, consents, spendingRules, billCorrections, chatMessages, memories, auditLog]) await db.delete(table).where(eq(table.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
}

type Row = { txnDate: string; amount: string; direction: 'credit' | 'debit'; narration: string; merchant?: string | null };

function freelance(asOf: string): Row[] {
  const day = (ago: number) => new Date(Date.parse(asOf) - ago * DAY).toISOString().slice(0, 10);
  const rows: Row[] = [[5, 18000], [31, 7500], [44, 26000], [83, 12000], [97, 31000], [141, 9000], [160, 22000], [204, 15500], [213, 6000], [262, 34000], [301, 11000]]
    .map(([ago, amount], i) => ({ txnDate: day(ago), amount: amount.toFixed(2), direction: 'credit', narration: `NEFT ${['PIXEL STUDIO', 'R MEHTA', 'NORTHWIND MEDIA', 'S IYER'][i % 4]} INVOICE` }));
  for (let ago = 10; ago < 330; ago += 30) rows.push({ txnDate: day(ago), amount: '599.00', direction: 'debit', narration: 'ACT BROADBAND AUTOPAY' });
  for (let ago = 1; ago < 330; ago += 2) rows.push({ txnDate: day(ago), amount: String(120 + ((ago * 7919) % 97) * 3), direction: 'debit', narration: ago % 3 ? 'UPI/SWIGGY/FOOD' : 'UPI/BIGBASKET/GROCERIES' });
  return rows;
}

async function setUp(kind: ChatCase['account'], userId: string) {
  const asOf = todayInIndia();
  if (kind === 'sample') return void (await startSample(userId, asOf));
  const mock = generateMockAccountData('hdfc-bank', new Date())!;
  const rows: Row[] = kind === 'bank' ? alignToToday(mock.transactions, asOf) : freelance(asOf);
  const [consent] = await db.insert(consents).values({
    userId, fipId: 'hdfc-bank', status: 'ACTIVE', purpose: 'Chat eval', fiTypes: ['DEPOSIT'],
    fromDate: rows.map((r) => r.txnDate).sort()[0], toDate: asOf, expiryAt: new Date(Date.now() + 365 * DAY), dataLife: '1 year',
  }).returning();
  const [account] = await db.insert(accounts).values({ userId, consentId: consent.id, bank: 'HDFC Bank', type: 'SAVINGS', maskedNumber: 'XXXX4321', balance: kind === 'bank' ? mock.account.balance : '15400.00', currency: 'INR', fetchedAt: new Date() }).returning();
  await db.insert(transactions).values(rows.map((r) => ({ accountId: account.id, txnDate: r.txnDate, amount: r.amount, direction: r.direction, narration: r.narration, merchant: r.merchant ?? null })));
}

async function figure(userId: string): Promise<SafeToSpendView> {
  const r = await safeToSpendForUser(userId);
  if (!r.ok) throw new Error(r.error.message);
  return r.data;
}

async function runCase(c: ChatCase, rep: number) {
  const userId = await getOrCreateUserByEmail(`chat-eval-${c.id}-${rep}@switch.app`);
  try {
    await setUp(c.account, userId);
    const before = await figure(userId);
    if (c.covers && !c.covers(before)) throw new Error('the account no longer covers what this case is for');

    const turns = c.turns(before);
    const want = c.expect(before);
    const known = turns.flatMap((t) => numbersIn(t));
    if (want.price) known.push(want.price);
    const tools: { name: string; input: unknown }[] = [];
    const served: string[] = [];
    let tokensIn = 0;
    let tokensOut = 0;
    const ask: AskClaudeFn = async (params) => {
      const last = params.messages[params.messages.length - 1];
      if (typeof last.content !== 'string') {
        for (const b of last.content as Anthropic.ToolResultBlockParam[]) known.push(...numbersIn(JSON.parse(String(b.content))));
      }
      const r = await askClaudeWithOpenRouter(params);
      tokensIn += r.usage.input_tokens;
      tokensOut += r.usage.output_tokens;
      for (const b of r.content) if (b.type === 'tool_use') tools.push({ name: b.name, input: b.input });
      return r;
    };
    const history: Anthropic.MessageParam[] = [];
    let result!: Awaited<ReturnType<typeof sendChatMessage>>;
    const started = Date.now();
    for (const message of turns) {
      result = await sendChatMessage(userId, message, { askClaude: ask, safeToSpend: true, memoryEnabled: true, history: [...history] });
      history.push(...result.turn);
      served.push(...result.servedModels);
    }

    const { reply, check } = result;
    const after = await figure(userId);
    const checks: Record<string, boolean> = {};
    if (want.price) {
      // Worked out here, not taken from the tool call, so a wrong price is caught.
      const truth = await canAffordForUser(userId, want.price);
      if (!truth.ok) throw new Error(truth.error.message);
      const { answer, leftAfter, shortBy } = truth.data;
      checks['right yes, tight or no'] = verdictOf(reply) === answer;
      checks['checked the right price'] = !!check && 'price' in check && check.price === want.price;
      checks['gives what is left or short'] = contains(reply, answer === 'no' ? shortBy : leftAfter);
    }
    if (want.figure) checks['gives the safe-to-spend figure'] = contains(reply, after.safeToSpend);
    if (want.bills) checks['lists every bill'] = after.bills.every((b) => contains(reply, b.amount));
    if (want.asks) checks['asks for the price'] = reply.includes('?') && verdictOf(reply) === null && !tools.some((t) => t.name === 'can_i_afford');
    checks['saves only what it was told'] = Math.abs(after.available - before.available - (want.change ?? 0)) < 1;
    const invented = madeUp(reply, known);
    checks['no made-up amounts'] = invented.length === 0;
    for (const [name, pattern] of Object.entries(want.says ?? {})) checks[name] = pattern.test(reply);
    return { id: c.id, rep, checks, invented, turns, replies: history.filter((m) => m.role === 'assistant').map((m) => m.content), tools, served: [...new Set(served)], tokensIn, tokensOut, seconds: (Date.now() - started) / 1000 };
  } finally {
    await clean(userId);
  }
}

// "anthropic/claude-haiku-4.5" is reported as "anthropic/claude-4.5-haiku-20251001".
const isAsked = (served: string) => model.split('/').pop()!.split(/[^a-z0-9]+/i).every((part) => served.includes(part));

async function main() {
  if (!process.env.OPEN_ROUTER_API_KEY) throw new Error('OPEN_ROUTER_API_KEY is not set');
  const cases = CASES.filter((c) => !only || only.includes(c.id));
  const jobs = Array.from({ length: repeats }, (_, i) => cases.map((c) => ({ c, rep: i + 1 }))).flat();
  mkdirSync('chat-eval/results', { recursive: true });
  const out = `chat-eval/results/${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`;
  console.log(`${model}, ${cases.length} cases x ${repeats}. Writing tests/${out}\n`);

  const totals = new Map<string, [passed: number, asked: number]>();
  let clear = 0, scored = 0, tokensIn = 0, tokensOut = 0;
  const seconds: number[] = [];
  const failed: string[] = [];
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const name = `${job.c.id} #${job.rep}`;
      try {
        const r = await runCase(job.c, job.rep);
        appendFileSync(out, JSON.stringify({ model, ...r }) + '\n');
        const other = r.served.filter((s) => !isAsked(s));
        if (other.length) { failed.push(`${name}: answered by ${other.join(', ')}`); continue; }
        const misses = Object.entries(r.checks).filter(([, ok]) => !ok).map(([k]) => k);
        for (const [k, ok] of Object.entries(r.checks)) { const t = totals.get(k) ?? [0, 0]; totals.set(k, [t[0] + Number(ok), t[1] + 1]); }
        scored++; if (!misses.length) clear++;
        tokensIn += r.tokensIn; tokensOut += r.tokensOut; seconds.push(r.seconds);
        if (misses.length) console.log(`MISS ${name}: ${misses.join('; ')}${r.invented.length ? ` (${r.invented.join(', ')})` : ''}\n  ${r.replies.at(-1)!.toString().replace(/\n+/g, '\n  ')}\n`);
      } catch (err) {
        failed.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));

  for (const [k, [ok, n]] of totals) console.log(`${String(Math.round((100 * ok) / n)).padStart(4)}%  ${k} (${ok} of ${n})`);
  console.log(`\nEverything right: ${clear} of ${scored}. Tokens: ${tokensIn} in, ${tokensOut} out. Typical wait: ${seconds.sort((a, b) => a - b)[seconds.length >> 1]?.toFixed(1) ?? '-'}s a conversation.`);
  if (failed.length) { console.log(`\nNot scored:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
}

main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1; }).finally(() => pool.end());
