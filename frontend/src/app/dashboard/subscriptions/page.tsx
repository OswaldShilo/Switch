import type { SummaryResponse } from '@switch/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { apiGet } from '@/lib/apiClient';
import { getAccessToken, getAccounts } from '@/lib/dashboardData';
import { fetchSubscriptions } from '@/lib/analysisClient';
import { RunAnalysisButton } from '@/components/RunAnalysisButton';

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
}

// The ML pipeline only ever emits cadence_days of 30/90/365 (see
// backend/analysis/app/pipelines/subscriptions.py) — anything shorter is deliberately
// excluded there, not just unlabeled here.
function cadenceLabel(cadenceDays: number | undefined): string {
  switch (cadenceDays) {
    case 30:
      return 'Monthly';
    case 90:
      return 'Quarterly';
    case 365:
      return 'Annual';
    default:
      return '—';
  }
}

// Annualizing by a flat ×12 is only correct for a monthly cadence — a quarterly
// charge costs typical_amount × 4/year, not × 12. 365/cadence_days gives the real
// number of charges per year for whatever cadence was actually detected.
function annualCost(typicalAmount: number, cadenceDays: number | undefined): number | null {
  if (!cadenceDays) return null;
  return typicalAmount * (365 / cadenceDays);
}

export default async function SubscriptionsPage() {
  const accessToken = await getAccessToken();
  const accounts = await getAccounts(accessToken);

  if (accounts.length === 0) {
    return <p className="text-sm text-muted-foreground">No connected accounts yet.</p>;
  }

  // Parallel fetch: Core backend summary + Python ML Subscription detections
  const [summary, mlSubscriptions] = await Promise.all([
    apiGet<SummaryResponse>(
      '/api/summary?metrics=recurring_subscriptions',
      accessToken
    ),
    Promise.all(accounts.map((a) => fetchSubscriptions(a.accountId, accessToken))).then((found) => found.flat()),
  ]);

  const recurring =
    (summary.recurringSubscriptions as Array<{ merchant: string | null; amount: string; count: number }> | undefined) ?? [];

  // Map ML subscription metadata for quick lookup
  const mlMap = new Map(mlSubscriptions.map((s) => [s.merchant.toLowerCase(), s]));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Subscriptions</h1>
          <p className="text-sm text-muted-foreground">
            {accounts.map((a) => a.bank).join(' and ')}
          </p>
        </div>
        <RunAnalysisButton accountIds={accounts.map((a) => a.accountId)} accessToken={accessToken} />
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Recurring Subscriptions</CardTitle>
            <Badge variant="outline" className="text-xs text-brand-dark border-brand/30">
              ML Cadence & Interval Model
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {recurring.length === 0 && mlSubscriptions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No recurring subscriptions detected yet — run ML analysis above.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Merchant</TableHead>
                  <TableHead>Amount per charge</TableHead>
                  <TableHead>Cadence</TableHead>
                  <TableHead>Occurrences</TableHead>
                  <TableHead>Annual Cost</TableHead>
                  <TableHead>Confidence</TableHead>
                  <TableHead>Next Expected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Prioritize ML-detected subscriptions */}
                {(mlSubscriptions.length > 0 ? mlSubscriptions : recurring).map((item: any, index: number) => {
                  const merchantName = (item.merchant ?? 'Unknown').toLowerCase();
                  const ml = mlMap.get(merchantName);

                  const amount = Number(item.typical_amount ?? item.amount ?? 0);
                  const count = item.occurrence_count ?? item.count ?? 0;
                  // Only the ML pipeline computes a real cadence/confidence/next-charge date.
                  // When this row only has the non-ML `recurring` fallback (no `ml` match),
                  // we don't actually know any of these — show them as unknown rather than
                  // a guessed 90%/Monthly that looks like a real measurement.
                  const cadence = cadenceLabel(ml?.cadence_days);
                  const confidencePct = ml?.confidence ? Math.round(ml.confidence * 100) : null;
                  const nextExpected = ml?.next_expected ? formatDate(ml.next_expected) : '—';
                  const annual = annualCost(amount, ml?.cadence_days);

                  return (
                    <TableRow key={`${merchantName}-${index}`}>
                      <TableCell className="capitalize font-medium">{merchantName}</TableCell>
                      <TableCell>{formatInr(amount)}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{cadence}</TableCell>
                      <TableCell>{count}</TableCell>
                      <TableCell>{annual !== null ? formatInr(annual) : '—'}</TableCell>
                      <TableCell>
                        {confidencePct !== null ? (
                          <Badge
                            variant="secondary"
                            className={
                              confidencePct >= 90
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            }
                          >
                            {confidencePct}%
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{nextExpected}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
