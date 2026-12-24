import { describe, expect, it } from 'vitest';
import { balanceDays } from '../../frontend/src/lib/balanceDays';
import type { SafeToSpend } from '../../frontend/src/lib/safeToSpend';

const bill = (name: string, dueDate: string, amount: number) => ({ billId: name, name, dueDate, amount, estimated: false, overdue: false, confidence: 'high' as const, why: '' });

function figure(balance: number, bills: ReturnType<typeof bill>[], rulesTotal: number): SafeToSpend {
  const billsTotal = bills.reduce((sum, b) => sum + b.amount, 0);
  return { asOf: '2026-12-29', until: '2027-01-02', payday: '2027-01-02', balance, bills, billsTotal, rulesTotal, available: balance - billsTotal - rulesTotal } as SafeToSpend;
}
const totals = (s: SafeToSpend) => balanceDays(s).map((d) => d.owed + d.safe + d.kept);

describe('the days in the Home chart', () => {
  it('starts at the balance, drops on each due day and ends at what is safe plus what is kept', () => {
    const days = balanceDays(figure(1000, [bill('Rent', '2026-12-31', 500), bill('Phone', '2027-01-01', 100)], 150));
    expect(days.map((d) => d.date)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(days.map((d) => d.owed)).toEqual([600, 600, 100, 0, 0]);
    expect(days.every((d) => d.safe === 250 && d.kept === 150)).toBe(true);
  });

  it('takes bills that are overdue or due today off on the next day', () => {
    expect(totals(figure(1000, [bill('Late', '2026-12-20', 200), bill('Today', '2026-12-29', 100)], 0))).toEqual([1000, 700, 700, 700, 700]);
  });

  it('never goes below zero when there is not enough', () => {
    expect(totals(figure(300, [bill('Rent', '2026-12-31', 500)], 100))).toEqual([300, 300, 0, 0, 0]);
  });
});
