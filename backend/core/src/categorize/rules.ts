import { eq, isNull, or } from 'drizzle-orm';
import { db } from '../db/client.js';
import { categoryRules } from '../db/schema.js';

export async function matchRule(
  userId: string,
  input: { narration: string; merchant: string | null }
): Promise<string | null> {
  return (await loadMatcher(userId))(input);
}

/** Reads the user's rules once and returns a matcher, for categorizing many transactions. */
export async function loadMatcher(userId: string): Promise<(input: { narration: string; merchant: string | null }) => string | null> {
  const rules = await db
    .select()
    .from(categoryRules)
    .where(or(isNull(categoryRules.userId), eq(categoryRules.userId, userId)));

  const ordered = rules
    .sort((a, b) => b.priority - a.priority)
    .map((r) => ({ category: r.category, pattern: new RegExp(r.pattern, 'i') }));
  return (input) => {
    const haystack = `${input.merchant ?? ''} ${input.narration}`;
    return ordered.find((r) => r.pattern.test(haystack))?.category ?? null;
  };
}
