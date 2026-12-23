import { asyncRouter } from './asyncRouter.js';
import { assertAccountOwnership } from '../adapter/accounts.js';
import { requireUser } from '../auth/requireUser.js';

// The Python analysis service (backend/analysis) used to be reachable directly from the
// browser with no auth at all — any caller who knew an account UUID could read its
// subscriptions, anomalies, and forecasts, since account IDs aren't secrets. This router
// is the only thing allowed to call it now (enforced on that service's side by
// INTERNAL_SERVICE_KEY): every route here does the same Supabase-session +
// account-ownership check summary.ts already does, then forwards the request.
const ANALYSIS_SERVICE_URL = process.env.ANALYSIS_SERVICE_URL || 'http://127.0.0.1:8000';
const INTERNAL_SERVICE_KEY = process.env.INTERNAL_SERVICE_KEY;

export const analysisRouter = asyncRouter();

async function proxyToAnalysis(path: string, init: RequestInit = {}) {
  try {
    return await fetch(`${ANALYSIS_SERVICE_URL}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), 'X-Internal-Key': INTERNAL_SERVICE_KEY ?? '' },
    });
  } catch {
    // The analysis service is optional; the pages hide its cards when it isn't running.
    return Response.json({ error: 'The analysis service is not running' }, { status: 503 });
  }
}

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
  const upstream = await proxyToAnalysis('/health', { signal: AbortSignal.timeout(1500) });
  res.json({ running: upstream.ok });
});

analysisRouter.get('/analysis/:accountId/subscriptions', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await proxyToAnalysis(`/results/subscriptions/${req.params.accountId}`);
  res.status(upstream.status).json(await upstream.json());
});

analysisRouter.get('/analysis/:accountId/anomalies', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await proxyToAnalysis(`/results/anomalies/${req.params.accountId}`);
  res.status(upstream.status).json(await upstream.json());
});

analysisRouter.get('/analysis/:accountId/forecast', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await proxyToAnalysis(`/results/forecast/${req.params.accountId}`);
  res.status(upstream.status).json(await upstream.json());
});

analysisRouter.post('/analysis/:accountId/run', requireUser, async (req, res) => {
  if (!(await requireOwnedAccount(req.params.accountId, req.userId!, res))) return;
  const upstream = await proxyToAnalysis(`/run/all?account_id=${req.params.accountId}`, { method: 'POST' });
  res.status(upstream.status).json(await upstream.json());
});
