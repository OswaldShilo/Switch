import { assertAccountOwnership, listAccountsForUser } from '../../adapter/accounts.js';
import { summarizeFinances, type SummarizeInput } from '../../adapter/summarize.js';
import type { ToolResult } from '../../adapter/types.js';
import { withAudit } from '../audit.js';

// accountId given  -> that one account, after checking it belongs to the caller.
// accountId omitted -> every account the user has linked under an ACTIVE consent, so
// "how much did I spend on X" covers all of the user's money, not one account.
export async function summarizeFinancesTool(
  userId: string,
  input: Omit<SummarizeInput, 'accountIds'>
): Promise<ToolResult<Record<string, unknown>>> {
  return withAudit('summarize_finances', userId, input, async () => {
    if (input.accountId) {
      const owns = await assertAccountOwnership(input.accountId, userId);
      if (!owns) {
        return { ok: false, error: { code: 'ACCOUNT_NOT_FOUND', message: `No account with id "${input.accountId}"` } };
      }
      return summarizeFinances(input);
    }
    const accounts = await listAccountsForUser(userId);
    return summarizeFinances({ ...input, accountIds: accounts.map((a) => a.accountId) });
  });
}
