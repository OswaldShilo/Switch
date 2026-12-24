import type { ReactNode } from 'react';
import { dayLabel, inr, timeLabel } from '@/lib/format';
import type { BillLine, SafeToSpend } from '@/lib/safeToSpend';

function Line({ label, note, amount, minus, action }: { label: ReactNode; note?: ReactNode; amount: number; minus?: boolean; action?: ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="break-words font-semibold">{label}</p>
        {note && <p className="text-[15px] text-muted-foreground">{note}</p>}
        {action}
      </div>
      <span className="shrink-0 font-semibold">{minus ? `− ${inr(amount)}` : inr(amount)}</span>
    </li>
  );
}

function billNote(b: BillLine): string {
  const when = b.overdue ? 'Usually paid by now' : `${b.estimated ? 'Due around' : 'Due'} ${dayLabel(b.dueDate)}`;
  return [when, b.estimated && 'estimate', b.confidence === 'low' && 'possible bill'].filter(Boolean).join(' · ');
}

/** The sum behind the figure, line by line. Home, setup and chat all draw it with this. */
export function Working({
  figure: s,
  billAction,
  ruleAction,
}: {
  figure: SafeToSpend;
  billAction?: (bill: BillLine) => ReactNode;
  ruleAction?: (rule: SafeToSpend['rules'][number]) => ReactNode;
}) {
  return (
    <div>
      <ul className="divide-y divide-border">
        {s.accounts.map((a) => (
          <Line key={`${a.bank}${a.maskedNumber}`} label={`${a.bank} balance`} note={`${a.maskedNumber} · as of ${timeLabel(a.fetchedAt)}`} amount={a.balance} />
        ))}
        {s.bills.map((b, i) => (
          <Line
            key={`${b.billId}-${i}`}
            label={b.name}
            note={
              <>
                {billNote(b)}
                <span className="block">{b.why.replace(/\d{4}-\d{2}-\d{2}/g, dayLabel)}</span>
              </>
            }
            amount={b.amount}
            minus
            action={billAction?.(b)}
          />
        ))}
        {s.bills.length === 0 && <li className="py-2.5 text-muted-foreground">No bills found {s.payday ? 'before payday' : 'in this period'}.</li>}
        {s.rules.map((r) => (
          <Line
            key={r.ruleId}
            label={r.label}
            note={r.alreadyPaid > 0 ? `Your rule · ${inr(r.alreadyPaid)} already paid` : 'Your rule'}
            amount={r.amount}
            minus
            action={ruleAction?.(r)}
          />
        ))}
      </ul>
      <div className="flex justify-between items-baseline border-t-2 border-foreground pt-3.5 text-2xl font-extrabold tracking-tight">
        <span>{s.shortBy > 0 ? 'Short by' : 'Safe to spend'}</span>
        <span className="">{inr(s.shortBy > 0 ? s.shortBy : s.safeToSpend)}</span>
      </div>
    </div>
  );
}
