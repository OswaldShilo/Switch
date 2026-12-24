import { asyncRouter } from './asyncRouter.js';
import { assertAccountOwnership } from '../adapter/accounts.js';
import { callAnalysis } from '../adapter/analysisService.js';
import { requireUser } from '../auth/requireUser.js';

// Every route here does the same Supabase-session + account-ownership check summary.ts does, then
// forwards the request to the Python service (see adapter/analysisService.ts).
export const analysisRouter = asyncRouter();

async function requireOwnedAccount(accountId: string, userId: string, res: import('express').Response) {
  const owns = await assertAccountOwnership(accountId, userId);
  if (!owns) {
    res.status(404).json({ error: 'Account not found' });
    return false;
  }
  return true;
}

// Lets the pages leave out what needs the service when it isn't running.
analysisRouter.get('/analysis/status', requireUser, async (_req, res) => {
  const upstream = await callAnalysis('/health', { signal: AbortSignal.timeout(1500) });
  res.json({ running: upstream.ok });
});

analysisRouter.get('/analysis/:accountId/subscriptions', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await callAnalysis(`/results/subscriptions/${req.params.accountId}`);
  res.status(upstream.status).json(await upstream.json());
});

analysisRouter.get('/analysis/:accountId/anomalies', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await callAnalysis(`/results/anomalies/${req.params.accountId}`);
  res.status(upstream.status).json(await upstream.json());
});

analysisRouter.get('/analysis/:accountId/forecast', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await callAnalysis(`/results/forecast/${req.params.accountId}`);
  res.status(upstream.status).json(await upstream.json());
});

analysisRouter.post('/analysis/:accountId/run', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await callAnalysis(`/run/all?account_id=${req.params.accountId}`, { method: 'POST' });
  res.status(upstream.status).json(await upstream.json());
});
