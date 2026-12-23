import { narrate } from './narration.js';
import { toStatementXml, type StatementRow } from './statement.js';
import type { Amount, BillKind, MockCase, MockPerson, Schedule, TruthBill } from './types.js';

const DAY = 86_400_000;
const toDay = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;
const toIso = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const monthOf = (iso: string) => iso.slice(0, 7);
const END = '2027-03-31';

function rng(seedText: string): () => number {
  let a = 2166136261;
  for (const c of seedText) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function months(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number);
  while (`${y}-${String(m).padStart(2, '0')}` <= monthOf(to)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
const lastDay = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();

function datesFor(s: Schedule, from: string, late: Record<string, number> | undefined, rand: () => number): string[] {
  if (s.type === 'days') {
    const out: string[] = [];
    for (let d = toDay(s.anchor); d <= toDay(END); d += s.every) if (d >= toDay(from)) out.push(toIso(d));
    return out;
  }
  return months(from, END).flatMap((month, i) => {
    let day: number;
    if (s.type === 'lastWorkingDay') {
      day = toDay(`${month}-${lastDay(month)}`);
      while ([0, 6].includes(new Date(day * DAY).getUTCDay())) day--;
    } else {
      const every = s.everyMonths ?? 1;
      const first = months(s.firstMonth ?? from, END);
      const at = first.indexOf(month);
      if (at < 0 || at % every !== 0) return [];
      const dom = Math.min(s.day, lastDay(month));
      day = toDay(`${month}-${String(dom).padStart(2, '0')}`) + Math.floor(rand() * ((s.jitter ?? 0) + 1));
    }
    return [toIso(day + (late?.[month] ?? 0))];
  }).filter((d) => d >= from);
}

function amountOn(a: Amount, date: string, rand: () => number): number {
  switch (a.type) {
    case 'fixed': return a.value;
    case 'step': return date >= a.on ? a.to : a.from;
    case 'between': return Math.round(a.min + rand() * (a.max - a.min));
    case 'summer': {
      const heat = (1 + Math.cos(((+date.slice(5, 7) - 5) / 12) * 2 * Math.PI)) / 2;
      return Math.round((a.low + heat * (a.high - a.low)) * (0.92 + rand() * 0.16));
    }
  }
}

interface Event extends StatementRow { account: number; bill?: { id: string; kind: BillKind; name: string; rule?: string }; salary?: true; matchText?: string }

function play(p: MockPerson, seed: number): Event[] {
  const events: Event[] = [];
  const add = (e: Omit<Event, 'narration'> & { party: Parameters<typeof narrate>[1] }, rand: () => number) => {
    const { party, ...rest } = e;
    events.push({ ...rest, narration: narrate(p.style, party, e.direction, rand), matchText: party.name.toLowerCase() });
  };

  const sr = rng(`${p.id}/${seed}/salary`);
  if (p.salary.regular) {
    const s = p.salary;
    for (const date of datesFor(s.schedule, p.historyStart, s.late, sr)) {
      add({ date, amount: amountOn(s.amount, date, sr), direction: 'credit', account: s.account ?? 0, salary: true, party: { name: s.from, channel: 'transfer' } }, sr);
    }
  } else {
    for (const month of months(p.historyStart, END)) {
      for (let i = 0; i < p.salary.perMonth; i++) {
        if (sr() < 0.25) continue;
        const date = `${month}-${String(1 + Math.floor(sr() * lastDay(month))).padStart(2, '0')}`;
        add({ date, amount: amountOn(p.salary.amount, date, sr), direction: 'credit', account: 0, party: { name: p.salary.from[Math.floor(sr() * p.salary.from.length)], channel: 'transfer' } }, sr);
      }
    }
  }

  for (const b of p.bills) {
    const r = rng(`${p.id}/${seed}/${b.id}`);
    for (const date of datesFor(b.schedule, p.historyStart, b.late, r)) {
      const amount = amountOn(b.amount, date, r);
      if ((b.start && date < b.start) || (b.end && date > b.end)) continue;
      add({ date, amount, direction: 'debit', account: b.account ?? 0, bill: { id: b.id, kind: b.kind, name: b.party.name, rule: b.coveredByRule }, party: b.party }, r);
    }
  }

  p.habits.forEach((h, n) => {
    const r = rng(`${p.id}/${seed}/habit${n}`);
    for (const month of months(p.historyStart, END)) {
      const count = Math.floor(h.perMonth) + (r() < h.perMonth % 1 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const date = `${month}-${String(1 + Math.floor(r() * lastDay(month))).padStart(2, '0')}`;
        let amount = amountOn(h.amount, date, r);
        if (h.roundTo) amount = Math.max(h.roundTo, Math.round(amount / h.roundTo) * h.roundTo);
        add({ date, amount, direction: 'debit', account: h.account ?? 0, party: h.party }, r);
      }
    }
  });

  if (p.selfTransfer) {
    const r = rng(`${p.id}/${seed}/self`);
    for (const date of datesFor({ type: 'monthly', day: p.selfTransfer.day }, p.historyStart, undefined, r)) {
      const party = { name: 'Self Account', channel: 'transfer' as const };
      add({ date, amount: p.selfTransfer.amount, direction: 'debit', account: 0, party }, r);
      add({ date, amount: p.selfTransfer.amount, direction: 'credit', account: 1, party }, r);
    }
  }
  const or = rng(`${p.id}/${seed}/one`);
  for (const o of p.oneOffs ?? []) add({ date: o.date, amount: o.amount, direction: o.direction ?? 'debit', account: 0, party: o.party }, or);

  return events
    .filter((e) => e.date >= p.historyStart)
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i)
    .map(({ e }) => e);
}

/** Days the horizon runs when there is no regular payday to aim for. */
export const NO_PAYDAY_DAYS = 30;

export function buildCase(p: MockPerson, seed: number, asOf: string): MockCase {
  const events = play(p, seed);
  // The figure is worked out at 7 AM, before anything dated today has gone through.
  const seen = events.filter((e) => e.date < asOf);
  const future = events.filter((e) => e.date >= asOf);

  const payday = p.salary.regular ? future.find((e) => e.salary)!.date : null;
  const until = payday ?? toIso(toDay(asOf) + NO_PAYDAY_DAYS);
  const cycleStart = p.salary.regular ? [...seen].reverse().find((e) => e.salary)!.date : `${monthOf(asOf)}-01`;

  const bills: TruthBill[] = future
    .filter((e) => e.bill && !e.bill.rule && e.date < until)
    .map((e) => ({ id: e.bill!.id, kind: e.bill!.kind, name: e.bill!.name, dueDate: e.date, amount: e.amount }));

  const held = p.rules.map((r) => {
    const paid = r.kind === 'set_aside' && r.match
      ? seen.filter((e) => e.direction === 'debit' && e.date >= cycleStart && e.matchText!.includes(r.match!.toLowerCase())).reduce((s, e) => s + e.amount, 0)
      : 0;
    return { ruleId: r.id, amount: Math.max(0, r.amount - paid) };
  });

  // Balances sit close to what the person needs until payday, from slightly short to a modest
  // surplus. A comfortable balance would make every wrong answer look harmless.
  const needed = future.filter((e) => e.direction === 'debit' && e.date < until).reduce((s, e) => s + e.amount, 0);
  const r = rng(`${p.id}/${seed}/${asOf}/balance`);
  const balance = Math.max(0, Math.round(needed + p.cushion * (r() * 3 - 0.5)));
  const first = p.accounts === 1 ? balance : Math.round(balance * (0.3 + r() * 0.5));
  const balances = p.accounts === 1 ? [balance] : [first, balance - first];

  const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0);
  return {
    id: `${p.id}/s${seed}/${asOf}`,
    personId: p.id,
    asOf,
    statements: balances.map((b, i) => toStatementXml({ masked: `XXXXXXXX${1000 + i * 111}`, balance: b, asOf, rows: seen.filter((e) => e.account === i) })),
    rules: p.rules,
    truth: { payday, bills, protected: held, balance, safeToSpend: balance - sum(bills) - sum(held) },
  };
}

export const AS_OF_DATES = ['2026-11-27', '2026-12-02', '2026-12-08', '2026-12-14', '2026-12-23'];

export function buildCases(people: MockPerson[], seeds: number[]): MockCase[] {
  return people.flatMap((p) => seeds.flatMap((s) => AS_OF_DATES.map((d) => buildCase(p, s, d))));
}
