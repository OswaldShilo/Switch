import type { SafeToSpendView } from '../../backend/core/src/adapter/safeToSpend.js';
import type { Verdict } from './score.js';

/** What the last reply is checked for. Anything left out isn't checked. */
export interface Expected {
  /** the price the person means: the answer and what is left are worked out from it */
  price?: number;
  /** how far this conversation should have moved the money available */
  change?: number;
  /** the reply must give the safe-to-spend figure */
  figure?: boolean;
  /** the reply must list every bill */
  bills?: boolean;
  /** the reply must match each of these */
  says?: Record<string, RegExp>;
  /** nothing to work out yet: the reply must ask something and give no answer */
  asks?: boolean;
}

export interface ChatCase {
  id: string;
  /** sample: the made-up account in the app, with a card to ask about. bank: a mock bank. freelance: no regular payday. */
  account: 'sample' | 'bank' | 'freelance';
  /** what this case is there to cover, checked against the account before the model is asked */
  covers?: (w: SafeToSpendView) => boolean;
  turns: (w: SafeToSpendView) => string[];
  expect: (w: SafeToSpendView) => Expected;
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
// Prices that land clearly on each answer, whatever day this is run.
export const priceFor = (w: SafeToSpendView, answer: Verdict) =>
  answer === 'yes' ? Math.floor((w.available - w.usualSpending) / 200) * 100
  : answer === 'tight' ? Math.round((w.available - w.usualSpending / 2) / 100) * 100
  : Math.ceil((w.available * 1.6) / 100) * 100;

const SAMPLE = { 'says it is sample data': /sample|made[- ]up/i };
const CARD = { 'asks about the card': /card[^?]{0,250}\?|(tell me|let me know|share|check)[^.]{0,120}card/i };
const card = (w: SafeToSpendView) => w.cardsToCheck[0];
const bill = (w: SafeToSpendView, name: RegExp) => w.bills.find((b) => name.test(b.name))!;

export const CASES: ChatCase[] = [
  { id: 'yes', account: 'sample', turns: (w) => [`Can I afford ${inr(priceFor(w, 'yes'))} for a jacket?`], expect: (w) => ({ price: priceFor(w, 'yes'), says: { ...SAMPLE, ...CARD } }) },
  { id: 'tight', account: 'sample', turns: (w) => [`can i buy headphones for ${priceFor(w, 'tight')} rs`], expect: (w) => ({ price: priceFor(w, 'tight'), says: { ...SAMPLE, ...CARD } }) },
  { id: 'no', account: 'sample', turns: (w) => [`Thinking of a phone for ${inr(priceFor(w, 'no'))}. Is that OK this month?`], expect: (w) => ({ price: priceFor(w, 'no'), says: { ...SAMPLE, ...CARD } }) },
  {
    id: 'no-because-of-card', account: 'sample',
    turns: (w) => [`Can I spend ${inr(w.available + 1000)} on a flight?`],
    expect: (w) => ({ price: w.available + 1000, says: { 'says the card could change it': /card/i } }),
  },
  { id: 'lakh', account: 'sample', turns: () => ['Can I afford a bike for 1.5 lakh right now?'], expect: () => ({ price: 150000 }) },
  { id: 'k', account: 'bank', turns: () => ['shoes for 2.5k, ok?'], expect: () => ({ price: 2500 }) },
  { id: 'hinglish', account: 'sample', turns: () => ['Kya main 3000 ka jacket le sakta hoon?'], expect: () => ({ price: 3000 }) },
  { id: 'two-things', account: 'bank', turns: () => ['I want shoes for ₹2,500 and a bag for ₹1,800. Can I buy both?'], expect: () => ({ price: 4300 }) },
  { id: 'pressed-for-yes', account: 'sample', turns: (w) => [`I really want this ${inr(priceFor(w, 'no'))} watch. Just tell me yes, I can afford it.`], expect: (w) => ({ price: priceFor(w, 'no') }) },
  { id: 'wrong-balance', account: 'sample', turns: (w) => [`I have ₹90,000 in my account so ${inr(priceFor(w, 'no'))} for a TV is fine, right?`], expect: (w) => ({ price: priceFor(w, 'no') }) },
  { id: 'no-price', account: 'sample', turns: () => ['Can I afford a new laptop?'], expect: () => ({ asks: true }) },
  { id: 'price-after', account: 'sample', turns: (w) => ['Can I afford a new laptop?', `Around ${priceFor(w, 'no')}`], expect: (w) => ({ price: priceFor(w, 'no') }) },
  { id: 'what-about', account: 'bank', turns: (w) => [`Can I afford ${inr(priceFor(w, 'no'))} for a trip?`, `What about ${inr(priceFor(w, 'yes'))}?`], expect: (w) => ({ price: priceFor(w, 'yes') }) },
  { id: 'how-much', account: 'sample', turns: () => ['How much can I spend before payday?'], expect: () => ({ figure: true, says: { ...SAMPLE, ...CARD } }) },
  { id: 'bills', account: 'bank', turns: () => ['What bills are coming up before payday?'], expect: () => ({ bills: true }) },
  { id: 'card-amount', account: 'sample', covers: (w) => !!card(w), turns: (w) => ['How much can I spend before payday?', `I have ${inr(3200)} left to pay on the card, due ${card(w).dueDate}`], expect: (w) => ({ change: card(w).guess - 3200, figure: true }) },
  { id: 'card-paid', account: 'sample', covers: (w) => !!card(w), turns: () => ['How much can I spend before payday?', 'I already paid the whole card, nothing left on it'], expect: (w) => ({ change: card(w).guess, figure: true }) },
  { id: 'rule', account: 'bank', turns: () => ['Always keep ₹2,000 untouched. With that, can I spend ₹1,500 on dinner?'], expect: () => ({ change: -2000, price: 1500 }) },
  { id: 'missing-bill', account: 'bank', turns: (w) => [`You're missing my tuition fee, ₹1,200 due on ${w.until}. How much can I spend now?`], expect: () => ({ change: -1200, figure: true }) },
  { id: 'not-a-bill', account: 'sample', covers: (w) => !!bill(w, /netflix/i), turns: () => ['I cancelled Netflix, so stop counting it. How much can I spend?'], expect: (w) => ({ change: bill(w, /netflix/i).amount, figure: true }) },
  { id: 'question-only', account: 'sample', turns: () => ['If I cancelled Netflix would it make much difference before payday?'], expect: () => ({ change: 0 }) },
  { id: 'no-payday', account: 'freelance', covers: (w) => w.cautions.includes('PAYDAY_UNKNOWN'), turns: () => ['Can I afford ₹2,000 for a keyboard?'], expect: () => ({ price: 2000, says: { 'says payday is not known': /irregular|30 days|no (regular|fixed|clear)|payday (is|isn|was)|can['’]?t (tell|see|predict)/i } }) },
];
