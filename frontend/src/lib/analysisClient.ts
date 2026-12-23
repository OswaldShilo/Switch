// Calls go through backend/core's /api/analysis/* proxy (backend/core/src/rest/analysis.ts),
// not directly to the Python analysis service — that service now rejects any request
// without an internal key backend/core alone holds, so these need the same Supabase
// access token as every other authenticated call (apiClient.ts's apiGet), checked here
// against the account's actual owner before anything is forwarded.
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export interface AnomalyItem {
  id: string;
  transaction_id: string | null;
  category: string;
  month: string;
  severity: 'low' | 'medium' | 'high';
  score: number;
  reason: string;
}

export interface ForecastItem {
  target_month: string;
  predicted_spend: number | null;
  predicted_income: number | null;
  predicted_savings_rate: number | null;
  model_name: string;
}

export interface SubscriptionItem {
  merchant: string;
  typical_amount: number;
  cadence_days: number;
  confidence: number;
  occurrence_count: number;
  last_seen: string;
  next_expected: string | null;
}

export async function fetchAnomalies(accountId: string, accessToken: string): Promise<AnomalyItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/analysis/${accountId}/anomalies`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchForecasts(accountId: string, accessToken: string): Promise<ForecastItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/analysis/${accountId}/forecast`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchSubscriptions(accountId: string, accessToken: string): Promise<SubscriptionItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/analysis/${accountId}/subscriptions`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

/** One forecast per month for all accounts together. */
export async function fetchCombinedForecasts(accountIds: string[], accessToken: string): Promise<ForecastItem[]> {
  const all = (await Promise.all(accountIds.map((id) => fetchForecasts(id, accessToken)))).filter((f) => f.length > 0);
  if (all.length <= 1) return all[0] ?? [];
  const byMonth = new Map<string, ForecastItem>();
  for (const f of all.flat()) {
    const sum = byMonth.get(f.target_month);
    const spend = (sum?.predicted_spend ?? 0) + (f.predicted_spend ?? 0);
    const income = (sum?.predicted_income ?? 0) + (f.predicted_income ?? 0);
    byMonth.set(f.target_month, {
      target_month: f.target_month,
      predicted_spend: spend,
      predicted_income: income,
      predicted_savings_rate: income > 0 ? (income - spend) / income : null,
      model_name: f.model_name,
    });
  }
  return [...byMonth.values()];
}

export async function triggerAllPipelines(accountId: string, accessToken: string): Promise<unknown> {
  const res = await fetch(`${API_BASE_URL}/api/analysis/${accountId}/run`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Analysis pipeline trigger failed');
  return await res.json();
}
