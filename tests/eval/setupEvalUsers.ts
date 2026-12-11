import { runSeed } from '../../backend/core/src/db/seed/seed.js';
import { listAccountsForUser } from '../../backend/core/src/adapter/accounts.js';
import { categorizeTransactions } from '../../backend/core/src/adapter/categorize.js';

// Fixed reference date so every episode gets identical, deterministic seed data — the same
// anchor tests/db/seed.test.ts and tests/rest/summary.test.ts use (latest full month = July 2026).
export const EVAL_REFERENCE_DATE = new Date('2026-07-20T00:00:00Z');

export interface EpisodeUser {
  userId: string;
  accountIds: string[];
}

// Seeds (or re-seeds) the user with this email and categorizes EVERY account. runSeed deletes
// an existing user with the same email first — memories, chat history, audit rows and all —
// so calling this before each episode gives a fresh user with no carry-over between items.
export async function seedEpisodeUser(email: string): Promise<EpisodeUser> {
  const { userId } = await runSeed(EVAL_REFERENCE_DATE, email);
  const accounts = await listAccountsForUser(userId);
  if (accounts.length === 0) throw new Error(`seedEpisodeUser: no accounts for ${email}`);
  for (const account of accounts) {
    const result = await categorizeTransactions(userId, account.accountId);
    if (!result.ok) throw new Error(`seedEpisodeUser: categorization failed for ${email}: ${result.error.message}`);
  }
  return { userId, accountIds: accounts.map((a) => a.accountId) };
}

export interface EvalUserSetup {
  onUserId: string;
  onAccountId: string;
  offUserId: string;
  offAccountId: string;
}

// Kept for the existing integration test; the 2x2 runner uses seedEpisodeUser per episode.
export async function setupEvalUsers(): Promise<EvalUserSetup> {
  const on = await seedEpisodeUser('eval-memory-on@switch.app');
  const off = await seedEpisodeUser('eval-memory-off@switch.app');
  return { onUserId: on.userId, onAccountId: on.accountIds[0], offUserId: off.userId, offAccountId: off.accountIds[0] };
}
