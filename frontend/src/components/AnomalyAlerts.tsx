import type { AnomalyItem } from '@/lib/analysisClient';
import { monthLabel } from '@/lib/format';
import { H2, PANEL } from './Section';

const WHAT: Record<NonNullable<AnomalyItem['kind']>, string> = { double: 'Charged twice?', price: 'Price went up', big: 'Bigger than usual', new: 'First payment', surge: 'More than usual' };
const SHOWN = 5;

export function AnomalyAlerts({ anomalies }: { anomalies: AnomalyItem[] }) {
  if (anomalies.length === 0) return null;
  return (
    <div>
      <h2 className={H2}>Worth a second look</h2>
      <ul className={`${PANEL} mt-6 divide-y divide-border sm:py-4`}>
        {anomalies.slice(0, SHOWN).map((a) => (
          <li key={a.id} className="py-4">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-lg font-bold">{a.category || 'General'}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold text-landing-forest ${a.severity === 'high' ? 'bg-landing-coral' : a.severity === 'medium' ? 'bg-landing-sun' : 'bg-landing-soft'}`}>
                {a.kind ? WHAT[a.kind] : 'Unusual'}
              </span>
              {a.month && <span className="text-[15px] text-muted-foreground">{/^\d{4}-\d{2}/.test(a.month) ? monthLabel(a.month, true) : a.month}</span>}
            </p>
            <p className="mt-1">{a.reason}</p>
          </li>
        ))}
      </ul>
      {anomalies.length > SHOWN && <p className="mt-3 text-[15px] text-muted-foreground">And {anomalies.length - SHOWN} more.</p>}
    </div>
  );
}
