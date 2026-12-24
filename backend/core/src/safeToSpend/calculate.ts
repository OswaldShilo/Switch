import { median, toDay, toIso } from './dates.js';
import { dueDates, findBills, findPayday, periodDays, removeOwnTransfers, stillToCome } from './recurring.js';
import { isCredit, sameBill } from './payee.js';
import type { AddedBill, BillLine, CardQuestion, Caution, RecurringBill, SafeToSpend, SafeToSpendInput } from './types.js';

/** How far ahead to look when there is no payday to aim for: 30 days, counting today. */
const NO_PAYDAY_DAYS = 29;
/** How long to assume a late salary will still take. */
const LATE_PAYDAY_DAYS = 7;
/** Card bills come out about this long before they are due. Asking sooner, nobody could answer. */
const CARD_BILL_OUT_DAYS = 20;
/** A card whose bills all sit this close together (₹) isn't worth a question. */
const CARD_STEADY = 500;

const rupees = (n: number) => Math.round(n * 100) / 100;
const mentions = (text: string, match?: string | null) => !!match && text.toUpperCase().includes(match.toUpperCase());

function why(b: RecurringBill): string {
  if (b.tookOverFrom) return `Looks like it replaced ${b.tookOverFrom}, which stopped: a similar amount, around the same day. Last paid on ${b.lastPaid}.`;
  if (b.kind === 'card' && b.confidence === 'low') return `Only paid ${b.timesPaid === 1 ? 'once' : `${b.timesPaid} times`} so far, last on ${b.lastPaid}, so this expects another a month later.`;
  if (b.timesPaid === 1) return `Paid once, about a year ago, on ${b.lastPaid}. It may be yearly.`;
  const rhythm = b.every.unit === 'days' ? `every ${b.every.count} days` : b.every.count === 1 ? `monthly, around day ${b.dayOfMonth}` : `every ${b.every.count} months`;
  const amount = !b.estimated ? '' : isCredit(b.payeeText) ? ' The amount changes, so this is the most it has come to lately.' : ' The amount changes, so this is a careful estimate.';
  return `Paid ${b.timesPaid} times, ${rhythm}, last on ${b.lastPaid}.${amount}`;
}

export function safeToSpend(input: SafeToSpendInput): SafeToSpend {
  const { asOf, accounts, rules = [], ignoredBills = [], addedBills = [] } = input;
  const transactions = input.transactions.filter((t) => t.date <= asOf);
  const today = toDay(asOf);

  const payday = findPayday(transactions, asOf);
  const until = !payday ? toIso(today + NO_PAYDAY_DAYS) : payday.late ? toIso(today + LATE_PAYDAY_DAYS) : payday.latest;
  const first = transactions.reduce((min, t) => (t.date < min ? t.date : min), asOf);
  const cycleStart = payday?.last ?? `${asOf.slice(0, 7)}-01`;

  const { bills: regular, irregular } = findBills(transactions, asOf);
  const found = [...regular, ...irregular];
  const earmarks = rules.filter((r) => r.kind === 'set_aside' && r.match);
  const counts = (b: RecurringBill) =>
    !ignoredBills.some((id) => sameBill(id, b.id)) &&
    // A payment covered by a rule is held once, by the rule.
    !earmarks.some((r) => mentions(b.payeeText, r.match));
  // The person has told us the real amount. "Nothing to pay" lasts up to its day, not through it:
  // that day is payday, when the next stretch starts.
  const answer = (b: RecurringBill): AddedBill | undefined =>
    addedBills.find((a) => a.replaces && sameBill(a.replaces, b.id) && (a.dueDate > asOf || (a.dueDate === asOf && (a.amount > 0 || a.enteredOn === asOf))));
  // An answer covers one bill, not the one due a month later.
  const answered = (b: RecurringBill, due: string) => {
    const a = answer(b);
    return !!a && toDay(due) - toDay(a.dueDate) <= periodDays(b.every) / 2;
  };
  const cardsToCheck: CardQuestion[] = [];
  const ask = (line: BillLine | undefined, low: number) => {
    if (line) cardsToCheck.push({ billId: line.billId, name: line.name, guess: line.amount, low, dueDate: line.dueDate });
  };
  const bills: BillLine[] = regular.filter(counts)
    .flatMap((b) => dueDates(b, asOf, until).filter((d) => !answered(b, d.date)).map((d) => ({
      billId: b.id, name: b.name, kind: b.kind, dueDate: d.date, amount: b.amount,
      estimated: b.estimated, overdue: d.overdue, confidence: b.confidence, why: why(b),
    })));
  for (const b of regular.filter((r) => r.estimated && isCredit(r.payeeText))) {
    const low = Math.min(...b.payments.slice(-6).map((t) => t.amount));
    if (b.confidence !== 'low' && b.amount - low <= CARD_STEADY) continue;
    ask(bills.find((l) => l.billId === b.id && toDay(l.dueDate) - today <= CARD_BILL_OUT_DAYS), low);
  }
  for (const b of irregular.filter((c) => counts(c) && !answer(c))) {
    const rest = stillToCome(b, asOf, until, first);
    if (!rest) continue;
    bills.push({
      billId: b.id, name: b.name, kind: b.kind, dueDate: rest.date, amount: rest.amount, estimated: true, overdue: false, confidence: b.confidence,
      why: `Paid in several goes, on no fixed day, last on ${b.lastPaid}. This is the most you’ve still paid between this point and payday in recent months.`,
    });
    // Whatever is owed on a card can be looked up any day, so there is no need to wait.
    ask(bills[bills.length - 1], rest.low);
  }
  for (const added of addedBills) {
    if (added.dueDate < asOf || added.dueDate > until) continue;
    const real = found.find((b) => added.replaces && sameBill(b.id, added.replaces));
    const paid = real?.payments.filter((t) => t.date >= (added.enteredOn ?? asOf)).reduce((s, t) => s + t.amount, 0) ?? 0;
    const a = { ...added, amount: rupees(added.amount - paid) };
    if (a.amount <= 0) continue;
    bills.push({ billId: `added-${a.id}`, name: a.name, kind: real?.kind ?? 'other', dueDate: a.dueDate, amount: a.amount, estimated: false, overdue: false, confidence: 'high', why: a.replaces ? (paid ? `You entered this amount. ₹${paid} has been paid since.` : 'You entered this amount.') : 'You added this bill.' });
  }
  cardsToCheck.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  bills.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || b.amount - a.amount);

  const ruleLines = rules.map((r) => {
    const alreadyPaid = r.kind === 'set_aside' && r.match
      ? transactions.filter((t) => t.direction === 'debit' && t.date >= cycleStart && mentions(`${t.merchant ?? ''} ${t.narration}`, r.match)).reduce((s, t) => s + t.amount, 0)
      : 0;
    return { ruleId: r.id, label: r.label, amount: rupees(Math.max(0, r.amount - alreadyPaid)), alreadyPaid: rupees(alreadyPaid) };
  });

  const balance = rupees(accounts.reduce((s, a) => s + a.balance, 0));
  const billsTotal = rupees(bills.reduce((s, b) => s + b.amount, 0));
  const rulesTotal = rupees(ruleLines.reduce((s, r) => s + r.amount, 0));
  const available = rupees(balance - billsTotal - rulesTotal);
  const balanceAsOf = accounts.map((a) => a.fetchedAt).sort()[0] ?? asOf;

  const cautions: Caution[] = [];
  if (!payday) cautions.push('PAYDAY_UNKNOWN');
  if (payday?.late) cautions.push('PAYDAY_LATE');
  if (payday && !payday.late && payday.varies) cautions.push('PAYDAY_VARIES');
  if (today - toDay(first) < 100) cautions.push('SHORT_HISTORY');
  if (today - toDay(balanceAsOf) > 1) cautions.push('BALANCE_OLD');
  if (bills.some((b) => b.overdue)) cautions.push('BILL_OVERDUE');

  return {
    asOf, balanceAsOf, payday: payday?.next ?? null, until,
    balance, bills, billsTotal, cardsToCheck, rules: ruleLines, rulesTotal,
    available, safeToSpend: Math.max(0, available), shortBy: Math.max(0, rupees(-available)),
    usualSpending: usualSpending(input, found, today, toDay(until)),
    cautions,
  };
}

/** Day-to-day spending until payday, from the middle one of the last three 30-day stretches. */
function usualSpending(input: SafeToSpendInput, bills: RecurringBill[], today: number, until: number): number {
  const rules = input.rules ?? [];
  const billPayments = new Set(bills.flatMap((b) => b.payments));
  const everyday = removeOwnTransfers(input.transactions).filter((t) =>
    t.direction === 'debit' && !billPayments.has(t) && !rules.some((r) => mentions(t.narration, r.match)));
  const stretch = (n: number) => everyday
    .filter((t) => { const ago = today - toDay(t.date); return ago > n * 30 && ago <= (n + 1) * 30; })
    .reduce((s, t) => s + t.amount, 0);
  return Math.round((median([0, 1, 2].map(stretch)) / 30) * (until - today));
}

export interface Affordability {
  price: number;
  /** yes: fits. tight: fits, but not with the usual day-to-day spending as well. no: uses protected money. */
  answer: 'yes' | 'tight' | 'no';
  leftAfter: number;
  shortBy: number;
  /** the answer is no only because of a guess at a card bill, so the real bill could change it */
  dependsOnCard: boolean;
  working: SafeToSpend;
}

export function canAfford(price: number, working: SafeToSpend): Affordability {
  const left = rupees(working.available - price);
  const answer = left < 0 ? 'no' : left < working.usualSpending ? 'tight' : 'yes';
  const overheld = working.cardsToCheck.reduce((s, c) => s + c.guess - c.low, 0);
  return { price, answer, leftAfter: Math.max(0, left), shortBy: Math.max(0, rupees(-left)), dependsOnCard: answer === 'no' && left + overheld >= 0, working };
}
