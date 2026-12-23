import type { BillKind, MockCase, TruthBill } from './mock/types.js';

/** What any version of the product has to hand over to be scored. */
export interface Answer {
  payday: string | null;
  bills: { name: string; dueDate: string; amount: number }[];
  safeToSpend: number;
  canAfford?: (price: number) => boolean;
}
export type Version = (c: MockCase) => Answer;

/** A figure within this many rupees of the truth counts as right. */
export const CLOSE = 500;

const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 3);
const sameName = (a: string, b: string) => words(a).some((x) => words(b).some((y) => x.startsWith(y) || y.startsWith(x)));

/** Pairs each real bill with at most one reported bill: near the right day, and the same payee or amount. */
export function matchBills(due: TruthBill[], found: Answer['bills']) {
  const left = [...found];
  // A card cleared in several goes is one bill: what counts is spotting it and its total.
  const truth: TruthBill[] = [];
  for (const b of due) {
    const same = b.kind === 'card' ? truth.find((t) => t.kind === 'card' && t.name === b.name) : undefined;
    if (same) same.amount += b.amount;
    else truth.push({ ...b });
  }
  const pairs: { bill: TruthBill; found: Answer['bills'][number] | null }[] = [];
  for (const bill of truth) {
    const options = left
      .filter((f) => days(f.dueDate, bill.dueDate) <= 7)
      .map((f) => ({ f, off: Math.abs(f.amount - bill.amount) / bill.amount, named: sameName(f.name, bill.name) }))
      .filter((o) => o.named || o.off <= 0.1)
      .sort((a, b) => a.off - b.off);
    const best = options[0]?.f ?? null;
    if (best) left.splice(left.indexOf(best), 1);
    pairs.push({ bill, found: best });
  }
  return { pairs, extra: left };
}

export interface CaseScore {
  id: string;
  error: number;
  verdict: 'right' | 'too high' | 'too low';
  missed: TruthBill[];
  extra: Answer['bills'];
  paydayOk: boolean;
  wrongYes: number;
  wrongNo: number;
  asked: { yes: number; no: number };
  byKind: Partial<Record<BillKind, { due: number; found: number }>>;
}

export function scoreCase(c: MockCase, a: Answer): CaseScore {
  const { pairs, extra } = matchBills(c.truth.bills, a.bills);
  const error = a.safeToSpend - c.truth.safeToSpend;
  const byKind: CaseScore['byKind'] = {};
  for (const { bill, found } of pairs) {
    const k = (byKind[bill.kind] ??= { due: 0, found: 0 });
    k.due++;
    if (found) k.found++;
  }
  // "Can I afford this?" at a price a fifth below and a quarter above the true figure.
  const can = a.canAfford ?? ((price: number) => price <= a.safeToSpend);
  const real = c.truth.safeToSpend;
  const shouldBeYes = real > 0 ? [real * 0.8] : [];
  const shouldBeNo = [real > 0 ? real * 1.25 : 500];
  return {
    id: c.id,
    error,
    verdict: error > CLOSE ? 'too high' : error < -CLOSE ? 'too low' : 'right',
    missed: pairs.filter((p) => !p.found).map((p) => p.bill),
    extra,
    paydayOk: c.truth.payday === null || a.payday === null ? c.truth.payday === a.payday : days(c.truth.payday, a.payday) <= 2,
    wrongYes: shouldBeNo.filter(can).length,
    wrongNo: shouldBeYes.filter((p) => !can(p)).length,
    asked: { yes: shouldBeYes.length, no: shouldBeNo.length },
    byKind,
  };
}

export function summarize(scores: CaseScore[]) {
  const n = scores.length;
  const total = (f: (s: CaseScore) => number) => scores.reduce((t, s) => t + f(s), 0);
  const errs = scores.map((s) => Math.abs(s.error)).sort((a, b) => a - b);
  const byKind: Record<string, { due: number; found: number }> = {};
  for (const s of scores) for (const [k, v] of Object.entries(s.byKind)) {
    const t = (byKind[k] ??= { due: 0, found: 0 });
    t.due += v.due;
    t.found += v.found;
  }
  const due = Object.values(byKind).reduce((t, k) => t + k.due, 0);
  const found = Object.values(byKind).reduce((t, k) => t + k.found, 0);
  const extra = total((s) => s.extra.length);
  return {
    cases: n,
    right: scores.filter((s) => s.verdict === 'right').length,
    tooHigh: scores.filter((s) => s.verdict === 'too high').length,
    tooLow: scores.filter((s) => s.verdict === 'too low').length,
    medianError: errs[Math.floor(n / 2)] ?? 0,
    worstTooHigh: Math.max(0, ...scores.map((s) => s.error)),
    billsDue: due,
    billsFound: found,
    falseBills: extra,
    paydayOk: scores.filter((s) => s.paydayOk).length,
    wrongYes: total((s) => s.wrongYes),
    askedNo: total((s) => s.asked.no),
    wrongNo: total((s) => s.wrongNo),
    askedYes: total((s) => s.asked.yes),
    byKind,
  };
}
export type Summary = ReturnType<typeof summarize>;
