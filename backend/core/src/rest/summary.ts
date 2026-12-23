import { asyncRouter } from './asyncRouter.js';
import { listAccountsForUser } from '../adapter/accounts.js';
import { summarizeFinances, type Metric } from '../adapter/summarize.js';
import { requireUser } from '../auth/requireUser.js';

export const summaryRouter = asyncRouter();

const ALL_METRICS: Metric[] = ['spend_by_category', 'income', 'savings_rate', 'recurring_subscriptions', 'top_merchants', 'mom_trend'];

function readQuery(query: Record<string, unknown>) {
  return {
    period: { from: (query.from as string) ?? '1970-01-01', to: (query.to as string) ?? '2999-12-31' },
    metrics: ((query.metrics as string | undefined)?.split(',') as Metric[] | undefined) ?? ALL_METRICS,
  };
}

// Every active account together. Chat's summarize_finances uses the same SQL, so they agree.
summaryRouter.get('/summary', requireUser, async (req, res) => {
  const accountIds = (await listAccountsForUser(req.userId!)).map((a) => a.accountId);
  const result = await summarizeFinances({ accountIds, ...readQuery(req.query) });
  if (result.ok) res.json(result.data);
  else res.status(404).json({ error: result.error.message, code: result.error.code });
});

summaryRouter.get('/accounts/:id/summary', requireUser, async (req, res) => {
  // Only accounts with an active consent, so access ends when the user revokes it.
  const mine = await listAccountsForUser(req.userId!);
  if (!mine.some((a) => a.accountId === req.params.id)) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  const result = await summarizeFinances({ accountId: req.params.id, ...readQuery(req.query) });
  res.json(result.ok ? result.data : result.error);
});
