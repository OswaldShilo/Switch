'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { inr } from '@/lib/format';

export interface MonthlyTotal {
  month: string;
  total: number;
}

const monthLabel = (ym: string, year = false) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(`${ym}-01T00:00:00Z`));
const compact = (n: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export function MonthlySpendBarChart({ data }: { data: MonthlyTotal[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">No spending history yet.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data}>
        <XAxis dataKey="month" tick={{ fontSize: 12 }} tickFormatter={(m: string) => monthLabel(m)} />
        <YAxis tick={{ fontSize: 12 }} width={44} tickFormatter={compact} />
        <Tooltip formatter={(value) => [inr(Number(value)), 'Spent']} labelFormatter={(m) => monthLabel(String(m), true)} />
        {/* Single series = magnitude, so one sequential hue, not a rainbow. */}
        <Bar dataKey="total" fill="#2a78d6" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
