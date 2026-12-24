// The Python analysis service (backend/analysis) used to be reachable directly from the
// browser with no auth at all: any caller who knew an account UUID could read its
// subscriptions, anomalies, and forecasts, since account IDs aren't secrets. It now answers
// only requests carrying INTERNAL_SERVICE_KEY, and this is the only place that sends it.
// Callers must have checked that the account belongs to the user first.

export async function callAnalysis(path: string, init: RequestInit = {}): Promise<Response> {
  const base = process.env.ANALYSIS_SERVICE_URL || 'http://127.0.0.1:8000';
  try {
    return await fetch(`${base}${path}`, {
      ...init,
      headers: { ...(init.headers ?? {}), 'X-Internal-Key': process.env.INTERNAL_SERVICE_KEY ?? '' },
    });
  } catch {
    // The analysis service is optional; the pages hide its cards when it isn't running.
    return Response.json({ error: 'The analysis service is not running' }, { status: 503 });
  }
}

/** Categorizes and analyses an account without making anyone wait. Without the key the service can't be set up, so don't try. */
export function analyseInBackground(accountId: string): void {
  if (!process.env.INTERNAL_SERVICE_KEY) return;
  void callAnalysis(`/run/all?account_id=${accountId}`, { method: 'POST' }).then((res) => {
    // 503 is the service being switched off, which is allowed.
    if (!res.ok && res.status !== 503) console.error(`Analysing account ${accountId} failed with ${res.status}`);
  });
}
