import { dayInMonth, lastWorkingDay, median, monthIndex, toDay, toIso } from './dates.js';
import { billKind, displayName, groupByPayee, isBillPay, isCash, isCredit, isMandate } from './payee.js';
import type { MoneyTransaction, RecurringBill } from './types.js';

export type Every = RecurringBill['every'];
interface Fit { every: Every; dom: number | null; typicalOff: number; worstOff: number }

const MONTH_STEPS = [1, 2, 3, 6, 12];
/** Prepaid phone plans run in 28-day blocks, which drift through the calendar. */
const DAY_STEPS = [28, 56, 84];

/** The month a payment belongs to: one due on the 1st but paid on the 30th counts for next month. */
function belongsTo(day: number, dom: number): { month: number; off: number } {
  const m = monthIndex(day);
  return [m - 1, m, m + 1]
    .map((month) => ({ month, off: day - dayInMonth(month, dom) }))
    .sort((a, b) => Math.abs(a.off) - Math.abs(b.off))[0];
}

/** Finds the regular schedule behind a list of payment days, if there is one. */
export function fitSchedule(days: number[]): Fit | null {
  if (days.length < 2) return null;
  const gaps = days.slice(1).map((d, i) => d - days[i]);

  let best: Fit | null = null;
  let bestSum = Infinity;
  for (let dom = 1; dom <= 31; dom++) {
    const at = days.map((d) => belongsTo(d, dom));
    const steps = at.slice(1).map((a, i) => a.month - at[i].month);
    if (steps.some((s) => s === 0)) continue;
    const count = MONTH_STEPS.find((k) => k === median(steps));
    if (!count) continue;
    // One skipped payment is fine, an unpredictable pattern isn't.
    if (steps.some((s) => s % count !== 0 || s > count * 2)) continue;
    if (steps.filter((s) => s !== count).length > Math.max(0, Math.floor(steps.length / 5))) continue;
    if (gaps.some((g) => g < count * 15)) continue; // a week apart isn't monthly
    const offs = at.map((a) => Math.abs(a.off));
    const fit: Fit = { every: { unit: 'months', count }, dom, typicalOff: median(offs), worstOff: Math.max(...offs) };
    const sum = offs.reduce((a, b) => a + b, 0);
    if (sum < bestSum) { best = fit; bestSum = sum; }
  }
  // Exact 28-day steps beat a calendar month that only roughly fits.
  for (const n of DAY_STEPS) {
    const offs = gaps.map((g) => Math.abs(g - Math.max(1, Math.round(g / n)) * n));
    if (gaps.every((g) => g <= n * 2 + 1) && Math.max(...offs) <= 1 && gaps.filter((g) => Math.abs(g - n) <= 1).length >= gaps.length * 0.7) {
      if (days.length >= 3 && (!best || best.worstOff > 0)) return { every: { unit: 'days', count: n }, dom: null, typicalOff: 0, worstOff: Math.max(...offs) };
    }
  }
  return best;
}

/** The scheduled day `steps` periods after the last payment. */
export function occurrenceAfter(last: number, every: Every, dom: number | null, steps: number): number {
  if (every.unit === 'days' || dom === null) return last + every.count * steps;
  return dayInMonth(belongsTo(last, dom).month + every.count * steps, dom);
}

export const periodDays = (e: Every): number => (e.unit === 'days' ? e.count : e.count * 30.4);

const steady = (amounts: number[]): boolean => {
  // A rent rise is one change in a row of equal payments, so compare neighbours, not the average.
  const same = amounts.slice(1).filter((a, i) => Math.abs(a - amounts[i]) <= amounts[i] * 0.02).length;
  return amounts.length >= 2 && same >= (amounts.length - 1) * 0.7;
};

/**
 * For bills that vary: high enough to be right about three times out of four. Power and gas
 * follow the seasons, so for those last year's bill for the same time of year is the better guide.
 */
function carefulAmount(amounts: number[], days: number[], nextDue: number, seasonal: boolean): number {
  if (seasonal) {
    const lastYear = days.findIndex((d) => Math.abs(nextDue - 365 - d) <= 20);
    if (lastYear >= 0) return Math.round(amounts[lastYear] * 1.1);
  }
  return careful(amounts.slice(-6));
}

/** Card bills swing too much to predict, and a guess that is too low lets the bill money be spent. */
const cardGuess = (recent: number[]): number => Math.max(...recent);

function careful(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.ceil(0.75 * (s.length - 1))];
}

export function removeOwnTransfers(txns: MoneyTransaction[]): MoneyTransaction[] {
  const gone = new Set<MoneyTransaction>();
  const credits = txns.filter((t) => t.direction === 'credit');
  for (const d of txns) {
    if (d.direction !== 'debit') continue;
    const pair = credits.find((c) => !gone.has(c) && c.accountId !== d.accountId && c.amount === d.amount && Math.abs(toDay(c.date) - toDay(d.date)) <= 1);
    if (pair) { gone.add(d); gone.add(pair); }
  }
  return txns.filter((t) => !gone.has(t));
}

export interface Found {
  bills: RecurringBill[];
  /** cards and pay-later apps paid off in several goes, with no fixed day */
  irregular: RecurringBill[];
}

export function findBills(transactions: MoneyTransaction[], asOf: string): Found {
  const debits = removeOwnTransfers(transactions).filter((t) => t.direction === 'debit' && !isCash(t.narration));
  let bills: RecurringBill[] = [];
  const leftovers: Group[] = [];
  for (const group of groupByPayee(debits)) {
    const txns = [...group.txns].sort((a, b) => a.date.localeCompare(b.date));
    const whole = asBill(txns, group.words, asOf, false);
    if (whole) { bills.push(whole); continue; }

    // Two bills can hide behind one name (PhonePe pays everything). Lift out the fixed-price
    // ones first, then see whether what is left is regular too.
    const byAmount = new Map<number, MoneyTransaction[]>();
    for (const t of txns) byAmount.set(t.amount, [...(byAmount.get(t.amount) ?? []), t]);
    let rest = txns;
    for (const same of byAmount.values()) {
      const bill = asBill(same, group.words, asOf, true);
      if (!bill) continue;
      bills.push(bill);
      rest = rest.filter((t) => !same.includes(t));
    }
    if (rest.length < txns.length) {
      const other = asBill(rest, group.words, asOf, false);
      if (other) { bills.push(other); continue; }
    }
    if (rest.length) leftovers.push({ words: group.words, txns: rest });
  }

  bills = bills.map((b) => newPayee(b, [...leftovers, ...bills.map((o) => ({ words: [], txns: o.payments, bill: o }))], asOf) ?? b);
  // A bill that moved to a payee already found in its own right is that same bill.
  bills = bills.filter((b, i) => !bills.some((o, j) => j !== i && o.payments.length > b.payments.length && o.payments.includes(b.payments[b.payments.length - 1])));

  const irregular: RecurringBill[] = [];
  for (const g of leftovers) {
    const often = irregularCard(g, asOf);
    const recent = often ? null : newCard(g, asOf);
    if (often) irregular.push(often);
    else if (recent) bills.push(recent);
  }
  const seen = new Map<string, number>();
  return {
    bills: bills.map((b) => {
      const n = (seen.get(b.id) ?? 0) + 1;
      seen.set(b.id, n);
      return n === 1 ? b : { ...b, id: `${b.id}-${n}` };
    }),
    irregular,
  };
}

interface Group { words: string[]; txns: MoneyTransaction[]; bill?: RecurringBill }

/** Bills owed to a person or small firm, who can change. A Netflix payment can't move to someone else. */
const CAN_CHANGE_HANDS = new Set(['rent', 'maintenance', 'fees', 'other']);

/**
 * A landlord changes UPI accounts, or the person moves flat: one payee stops, and another is paid
 * about the same amount around the day the old one was due. One such payment is enough to expect
 * the next, because leaving out the rent is the costliest mistake this figure can make.
 */
function newPayee(old: RecurringBill, others: Group[], asOf: string): RecurringBill | null {
  if (!CAN_CHANGE_HANDS.has(old.kind) || old.estimated || old.timesPaid < 3 || old.amount < 1000) return null;
  if (old.every.unit !== 'months' || old.every.count !== 1) return null;
  const last = toDay(old.lastPaid);
  const due = occurrenceAfter(last, old.every, old.dayOfMonth, 1);
  if (due - 8 > toDay(asOf)) return null;
  for (const g of others) {
    if (g.bill === old || g.txns.length > 2) continue;
    const first = g.txns[0];
    if (toDay(first.date) <= last || Math.abs(toDay(first.date) - due) > 8) continue;
    const text = g.txns[g.txns.length - 1].narration;
    const bothRent = old.kind === 'rent' && billKind(text) === 'rent';
    if (Math.abs(first.amount - old.amount) > old.amount * (bothRent ? 0.4 : 0.02)) continue;
    const latest = g.txns[g.txns.length - 1];
    const words = g.bill ? g.bill.payeeText.split(' ') : g.words;
    return {
      ...old,
      id: g.bill?.id ?? [...g.words.slice(0, 3), '1m'].join('-').toLowerCase(),
      name: g.bill?.name ?? displayName(g.words, text),
      amount: latest.amount,
      lastPaid: latest.date,
      timesPaid: g.txns.length,
      tookOverFrom: old.name,
      confidence: g.txns.length > 1 ? 'medium' : 'low',
      payeeText: `${words.join(' ')} ${text}`,
      payments: [...old.payments, ...g.txns],
    };
  }
  return null;
}

function irregularCard(g: Group, asOf: string): RecurringBill | null {
  const text = g.txns[g.txns.length - 1].narration;
  const months = new Set(g.txns.map((t) => t.date.slice(0, 7))).size;
  if (!isCredit(`${g.words.join(' ')} ${text}`) || g.txns.length < 4 || months < 3) return null;
  const lastPaid = g.txns[g.txns.length - 1].date;
  if (toDay(asOf) - toDay(lastPaid) > 60) return null;
  return {
    id: [...g.words.slice(0, 3), 'card'].join('-').toLowerCase(),
    name: displayName(g.words, text),
    kind: 'card',
    amount: 0,
    estimated: true,
    every: { unit: 'months', count: 1 },
    lastPaid,
    timesPaid: g.txns.length,
    confidence: 'medium',
    dayOfMonth: null,
    payeeText: `${g.words.join(' ')} ${text}`,
    payments: g.txns,
  };
}

/**
 * A card with too few payments to show a rhythm. Leaving it out would call the whole bill spendable,
 * so expect another like the biggest so far, a month after the last one, and let the person correct it.
 */
function newCard(g: Group, asOf: string): RecurringBill | null {
  const last = g.txns[g.txns.length - 1];
  const payeeText = `${g.words.join(' ')} ${last.narration}`;
  if (!isCredit(payeeText) || toDay(asOf) - toDay(last.date) > 45) return null;
  // Payments within four weeks of each other went towards the same bill.
  const totals = g.txns.map((t) => g.txns
    .filter((o) => o.date <= t.date && toDay(t.date) - toDay(o.date) < 28)
    .reduce((s, o) => s + o.amount, 0));
  return {
    id: [...g.words.slice(0, 3), 'card'].join('-').toLowerCase(),
    name: displayName(g.words, last.narration),
    kind: 'card',
    amount: Math.max(...totals),
    estimated: true,
    every: { unit: 'months', count: 1 },
    lastPaid: last.date,
    timesPaid: g.txns.length,
    confidence: 'low',
    dayOfMonth: Number(last.date.slice(8)),
    payeeText,
    payments: g.txns,
  };
}

/** The most still paid between this point and payday, going by the same stretch of earlier months. */
export function stillToCome(bill: RecurringBill, asOf: string, until: string, historyStart: string): { amount: number; date: string; low: number } | null {
  const now = toDay(asOf);
  const end = toDay(until);
  const back = (day: number, k: number) => dayInMonth(monthIndex(day) - k, new Date(day * 86_400_000).getUTCDate());
  const totals: number[] = [];
  const firsts: number[] = [];
  for (let k = 1; k <= 6; k++) {
    const from = back(now, k);
    if (from < toDay(historyStart)) break;
    const paid = bill.payments.filter((t) => toDay(t.date) >= from && toDay(t.date) <= from + (end - now));
    totals.push(paid.reduce((s, t) => s + t.amount, 0));
    if (paid.length) firsts.push(toDay(paid[0].date) - from);
  }
  if (totals.length < 2) return null;
  const amount = cardGuess(totals);
  return amount > 0 ? { amount, low: Math.min(...totals), date: toIso(Math.min(end, now + Math.round(median(firsts)))) } : null;
}

function asBill(txns: MoneyTransaction[], words: string[], asOf: string, partOfGroup: boolean): RecurringBill | null {
  if (txns.length === 0) return null;
  const days = txns.map((t) => toDay(t.date));
  const amounts = txns.map((t) => t.amount);
  const text = txns[txns.length - 1].narration;
  const kind = billKind(`${words.join(' ')} ${text}`);
  const looksLikeBill = kind !== 'other' || txns.some((t) => isMandate(t.narration) || isBillPay(t.narration));
  const isSteady = steady(amounts);
  const n = txns.length;
  const lastDay = days[n - 1];

  let fit = fitSchedule(days);
  let confidence: RecurringBill['confidence'] | null = null;
  if (fit) {
    if (partOfGroup) {
      if (n >= 4 && fit.worstOff <= 3) confidence = 'medium';
    } else if (n >= 3 && isSteady && fit.worstOff <= 8) confidence = n >= 4 ? 'high' : 'medium';
    else if (n >= 3 && looksLikeBill && fit.typicalOff <= 4) confidence = n >= 4 ? 'high' : 'medium';
    else if (n >= 4 && fit.typicalOff <= 2 && fit.worstOff <= 4) confidence = 'medium';
    // Two equal payments a month apart: enough for a known biller, or for anything rent-sized.
    else if (n === 2 && isSteady && (looksLikeBill || (fit.every.count === 1 && amounts[1] >= 3000))) confidence = 'low';
  } else if (n === 1 && (kind === 'insurance' || kind === 'fees') && toDay(asOf) - lastDay >= 300) {
    // A yearly premium has only been seen once in a year of statements.
    fit = { every: { unit: 'months', count: 12 }, dom: Number(txns[0].date.slice(8)), typicalOff: 0, worstOff: 0 };
    confidence = 'low';
  }
  if (!fit || !confidence) return null;

  const id = [...words.slice(0, 3), `${fit.every.count}${fit.every.unit[0]}`].join('-').toLowerCase();
  const guess = () => isCredit(`${words.join(' ')} ${text}`)
    ? cardGuess(amounts.slice(-6))
    : carefulAmount(amounts, days, occurrenceAfter(lastDay, fit.every, fit.dom, 1), kind === 'utilities');
  return {
    id,
    name: displayName(words, text),
    kind,
    amount: isSteady || n === 1 ? amounts[n - 1] : guess(),
    estimated: !isSteady && n > 1,
    every: fit.every,
    lastPaid: txns[n - 1].date,
    timesPaid: n,
    confidence,
    dayOfMonth: fit.dom,
    payeeText: `${words.join(' ')} ${text}`,
    payments: txns,
  };
}

/** Days a bill can be late before Switch stops expecting it. */
const grace = (every: Every): number => Math.min(10, periodDays(every) * 0.35);

/** Every time this bill falls due from asOf up to (and including) `until`. */
export function dueDates(bill: RecurringBill, asOf: string, until: string): { date: string; overdue: boolean }[] {
  const now = toDay(asOf);
  const last = toDay(bill.lastPaid);
  const out: { date: string; overdue: boolean }[] = [];
  for (let step = 1; step <= 40; step++) {
    const due = occurrenceAfter(last, bill.every, bill.dayOfMonth, step);
    if (due > toDay(until)) break;
    if (due >= now) out.push({ date: toIso(due), overdue: false });
    else if (now - due <= grace(bill.every)) out.push({ date: toIso(now), overdue: true });
    else return []; // missed long enough ago that it has probably been cancelled
  }
  return out;
}

export interface Payday {
  next: string;
  last: string;
  late: boolean;
  /** the date moves around by several days from month to month */
  varies: boolean;
  /** the last day it would normally arrive, once the usual day has passed */
  latest: string;
}

/** Regular income big enough to be a salary, and when it should land next. */
export function findPayday(transactions: MoneyTransaction[], asOf: string): Payday | null {
  const credits = removeOwnTransfers(transactions).filter((t) => t.direction === 'credit');
  const now = toDay(asOf);
  let best: { total: number; payday: Payday } | null = null;
  for (const g of groupByPayee(credits)) {
    const txns = [...g.txns].sort((a, b) => a.date.localeCompare(b.date));
    const days = txns.map((t) => toDay(t.date));
    const amounts = txns.map((t) => t.amount);
    const fit = fitSchedule(days);
    if (txns.length < 2 || !fit || fit.every.unit !== 'months' || fit.every.count !== 1 || fit.worstOff > 9) continue;
    if (median(amounts) < 5000 || amounts.some((a) => a < median(amounts) * 0.5)) continue;
    const last = days[days.length - 1];
    if (now - last > 45) continue;

    // Many employers pay on the last working day, which isn't a fixed date.
    const lastWorking = days.every((d) => d === lastWorkingDay(monthIndex(d)));
    let next = lastWorking ? lastWorkingDay(monthIndex(last) + 1) : occurrenceAfter(last, fit.every, fit.dom, 1);
    const dom = fit.dom!;
    const lateness = lastWorking ? 0 : Math.max(0, ...days.slice(-6).map((d) => belongsTo(d, dom).off));
    const spread = lateness >= 3 ? lateness : 0;
    const latest = next + spread;
    const late = latest < now;
    // Bills just after the usual day only count once that day has gone by without a salary:
    // counting them all month would hold back next month's rent for everyone paid early.
    const waiting = next < now;
    if (waiting) next = now;
    const total = median(amounts);
    if (!best || total > best.total) best = { total, payday: { next: toIso(next), last: toIso(last), late, varies: spread > 0, latest: toIso(waiting ? latest : next) } };
  }
  return best?.payday ?? null;
}
