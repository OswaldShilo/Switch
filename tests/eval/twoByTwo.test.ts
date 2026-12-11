import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../../backend/core/src/db/client.js';
import { summarizeFinances } from '../../backend/core/src/adapter/summarize.js';
import { summarizeFinancesTool } from '../../backend/core/src/mcp/tools/summarize.js';
import { queryTerms, recallMemories, rememberMemory } from '../../backend/core/src/adapter/memory.js';
import { seedEpisodeUser } from './setupEvalUsers.js';
import { ARMS, sessionStructure } from './types.js';
import { EVAL_QUESTIONS } from './questions.js';

describe('2x2 evaluation support (DB, no LLM)', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('defines the four arms as history x memory', () => {
    expect(ARMS).toEqual({
      S0: { history: false, memory: false },
      S1: { history: true, memory: false },
      S2: { history: false, memory: true },
      S3: { history: true, memory: true },
    });
  });

  it('marks cross-session preference items and deletion items as cross-session, nothing else', () => {
    const cross = EVAL_QUESTIONS.filter((q) => sessionStructure(q) === 'cross').map((q) => q.id);
    expect(cross.filter((id) => id.startsWith('preference-'))).toHaveLength(4);
    expect(cross.filter((id) => id.startsWith('hygiene-delete-'))).toHaveLength(3);
    expect(cross).toHaveLength(7);
  });

  it('seeds a fresh user, categorizes every account, and summarize_finances without account_id covers all of them', async () => {
    const user = await seedEpisodeUser('eval-test-2x2@switch.app');
    expect(user.accountIds.length).toBeGreaterThanOrEqual(2);
    const period = { from: '2026-07-01', to: '2026-07-31' };
    const perAccount = await Promise.all(
      user.accountIds.map((id) => summarizeFinances({ accountId: id, period, metrics: ['spend_by_category', 'income'] }))
    );
    const all = await summarizeFinancesTool(user.userId, { period, metrics: ['spend_by_category', 'income'] });
    expect(all.ok).toBe(true);
    if (!all.ok) return;
    const sumIncome = perAccount.reduce((s, r) => s + (r.ok ? Number(r.data.income) : 0), 0);
    expect(Number(all.data.income)).toBeCloseTo(sumIncome, 2);
    const cat = (r: Record<string, unknown>, c: string) =>
      Number(((r.spendByCategory as Array<{ category: string; total: string }>).find((x) => x.category === c) ?? { total: 0 }).total);
    const transportSum = perAccount.reduce((s, r) => s + (r.ok ? cat(r.data, 'Transport') : 0), 0);
    expect(cat(all.data, 'Transport')).toBeCloseTo(transportSum, 2);
    // Every transaction got a category (both accounts were categorized).
    expect((all.data.spendByCategory as Array<{ category: string | null }>).every((r) => r.category !== null)).toBe(true);

    // Re-seeding the same email wipes the user: a fresh episode user has no memories.
    await rememberMemory({ userId: user.userId, content: 'My dog Bruno had surgery', tags: ['pet'] });
    const again = await seedEpisodeUser('eval-test-2x2@switch.app');
    const mems = await recallMemories({ userId: again.userId });
    expect(mems.ok && mems.data.length).toBe(0);
  });

  it('refuses a summary for an account that belongs to someone else', async () => {
    const a = await seedEpisodeUser('eval-test-owner-a@switch.app');
    const b = await seedEpisodeUser('eval-test-owner-b@switch.app');
    const r = await summarizeFinancesTool(b.userId, { accountId: a.accountIds[0], period: { from: '2026-07-01', to: '2026-07-31' }, metrics: ['income'] });
    expect(r.ok).toBe(false);
  });

  it('recall matches a memory on any query term, not only the whole query string', async () => {
    const u = await seedEpisodeUser('eval-test-recall@switch.app');
    await rememberMemory({ userId: u.userId, content: 'User mentioned their dog Bruno had an expensive surgery', tags: [] });
    expect(queryTerms('what about my dog?')).toEqual(['dog']);
    const hit = await recallMemories({ userId: u.userId, query: 'pet dog' });
    expect(hit.ok && hit.data.map((m) => m.content)).toEqual(['User mentioned their dog Bruno had an expensive surgery']);
    const miss = await recallMemories({ userId: u.userId, query: 'crypto investments' });
    expect(miss.ok && miss.data.length).toBe(0);
  });
});
