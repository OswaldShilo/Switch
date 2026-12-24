import { describe, expect, it } from 'vitest';
import { canAfford, safeToSpend, type MoneyTransaction, type SafeToSpendInput } from '../../backend/core/src/safeToSpend/index.js';

const accounts = [{ id: 'a', balance: 31200, fetchedAt: '2026-12-10' }];
const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const every = (day: string, amount: number, narration: string, direction: 'credit' | 'debit' = 'debit', upTo = '2026-12-09'): MoneyTransaction[] =>
  months.map((m) => ({ accountId: 'a', date: `${m}-${day}`, amount, direction, narration })).filter((t) => t.date <= upTo);
const salary = every('01', 50000, 'NEFT CR-ACME WIDGETS', 'credit');
const emi = every('15', 4500, 'ACH D- BAJAJ FINANCE LTD-10293847');
const input = (more: Partial<SafeToSpendInput> = {}): SafeToSpendInput => ({ asOf: '2026-12-10', accounts, transactions: [...salary, ...emi], ...more });

describe('safeToSpend', () => {
  it('takes bills due before payday and protected money off the balance, line by line', () => {
    const r = safeToSpend(input({ rules: [{ id: 'k', kind: 'keep', label: 'Cushion', amount: 3000 }] }));
    expect(r.payday).toBe('2027-01-01');
    expect(r.bills).toMatchObject([{ dueDate: '2026-12-15', amount: 4500, kind: 'loan', estimated: false }]);
    expect(r.available).toBe(31200 - 4500 - 3000);
    expect(r.balance - r.bills.reduce((s, b) => s + b.amount, 0) - r.rules.reduce((s, x) => s + x.amount, 0)).toBe(r.available);
  });

  it('does not count a bill that has already been paid', () => {
    const paid = every('08', 649, 'ME DC SI 4160XXXXXX1234 NETFLIX');
    expect(safeToSpend(input({ transactions: [...salary, ...paid] })).bills).toEqual([]);
  });

  it('still counts a bill that is a few days late, and says so', () => {
    const late = every('06', 12000, 'UPI-RAMESH K-rameshk@ybl-RENT', 'debit', '2026-11-30');
    const r = safeToSpend(input({ transactions: [...salary, ...late] }));
    expect(r.bills).toMatchObject([{ amount: 12000, overdue: true, dueDate: '2026-12-10' }]);
    expect(r.cautions).toContain('BILL_OVERDUE');
  });

  it('stops expecting a subscription that was cancelled', () => {
    const gym = every('12', 1499, 'VSI/CULTFIT/', 'debit', '2026-09-30');
    expect(safeToSpend(input({ transactions: [...salary, ...gym] })).bills).toEqual([]);
  });

  it('holds money sent home once, whether it is still to go or already sent', () => {
    const home = every('20', 10000, 'IMPS/ZUBEDA BEGUM/SBIN');
    const rule = { id: 'h', kind: 'set_aside' as const, label: 'Send home', amount: 10000, match: 'zubeda' };
    const before = safeToSpend(input({ transactions: [...salary, ...home], rules: [rule] }));
    expect(before.bills).toEqual([]);
    expect(before.available).toBe(21200);
    const sent = { accountId: 'a', date: '2026-12-05', amount: 10000, direction: 'debit' as const, narration: 'IMPS/ZUBEDA BEGUM/SBIN' };
    const after = safeToSpend(input({ transactions: [...salary, ...home, sent], rules: [rule] }));
    expect(after.available).toBe(31200);
    expect(after.rules[0]).toMatchObject({ amount: 0, alreadyPaid: 10000 });
  });

  it('does not treat a move between own accounts as spending or income', () => {
    const out = every('20', 9000, 'NEFT DR-SELF ACCOUNT');
    const back = out.map((t) => ({ ...t, accountId: 'b', direction: 'credit' as const }));
    const r = safeToSpend(input({ accounts: [...accounts, { id: 'b', balance: 100, fetchedAt: '2026-12-10' }], transactions: [...salary, ...out, ...back] }));
    expect(r.bills).toEqual([]);
    expect(r.balance).toBe(31300);
  });

  it('lets the person remove a wrong bill and add a missing one', () => {
    const id = safeToSpend(input()).bills[0].billId;
    const r = safeToSpend(input({ ignoredBills: [id], addedBills: [{ id: 'c1', name: 'Card bill', amount: 7500, dueDate: '2026-12-18' }] }));
    expect(r.bills.map((b) => b.name)).toEqual(['Card bill']);
    expect(r.available).toBe(23700);
  });

  it('follows the rent to a new landlord after one payment', () => {
    const old = every('05', 18000, 'UPI-SHOBHA NAIR-shobhan@ybl-RENT', 'debit', '2026-10-31');
    const paid = (date: string, narration: string, amount = 18000) => ({ accountId: 'a', date, amount, direction: 'debit' as const, narration });
    const asOf = { asOf: '2026-12-02', transactions: [...salary, ...old, paid('2026-11-06', 'NEFT DR-VIVEK MENON')] };
    const r = safeToSpend(input(asOf));
    expect(r.bills).toMatchObject([{ amount: 18000, dueDate: '2026-12-05', confidence: 'low', overdue: false }]);
    expect(r.bills[0].name).toContain('Vivek');
    expect(r.bills[0].why).toContain('replaced Shobha');
    // A different amount to someone new is just a payment, unless both are labelled rent.
    expect(safeToSpend(input({ ...asOf, transactions: [...salary, ...old, paid('2026-11-06', 'NEFT DR-VIVEK MENON', 14000)] })).bills).toEqual([]);
    expect(safeToSpend(input({ ...asOf, transactions: [...salary, ...old, paid('2026-11-06', 'UPI-VIVEK MENON-RENT', 20000)] })).bills).toMatchObject([{ amount: 20000 }]);
  });

  it('does not think a cancelled subscription moved to a friend', () => {
    const gym = every('12', 1499, 'VSI/CULTFIT/', 'debit', '2026-10-31');
    const friend = { accountId: 'a', date: '2026-11-13', amount: 1499, direction: 'debit' as const, narration: 'UPI-NIKHIL BOSE-CRICKET' };
    expect(safeToSpend(input({ transactions: [...salary, ...gym, friend] })).bills).toEqual([]);
  });

  describe('a card paid in several goes', () => {
    const card = [
      ['07-03', 4100], ['07-19', 3900], ['08-09', 2500], ['08-14', 5200], ['08-27', 1300], ['09-06', 6000], ['09-21', 4400],
      ['10-02', 2200], ['10-13', 3100], ['10-29', 1700], ['11-08', 5600], ['11-16', 2900], ['11-22', 1200], ['12-04', 3300],
    ].map(([d, amount]) => ({ accountId: 'a', date: `2026-${d}`, amount: Number(amount), direction: 'debit' as const, narration: 'UPI-CRED CLUB-cred.club' }));
    const cardInput = (more: Partial<SafeToSpendInput> = {}) => input({ transactions: [...salary, ...card], ...more });

    it('holds the most still paid from here to payday', () => {
      // The same 22 days in earlier months came to 3900, 6500, 6600, 4800 and 4100.
      expect(safeToSpend(cardInput()).bills).toMatchObject([{ name: 'Cred Club', kind: 'card', amount: 6600, estimated: true }]);
    });

    it('uses the real amount once entered, less what is paid after that', () => {
      const [{ billId }] = safeToSpend(cardInput()).bills;
      const addedBills = [{ id: 'c1', name: 'Card', amount: 7000, dueDate: '2026-12-20', replaces: billId, enteredOn: '2026-12-10' }];
      expect(safeToSpend(cardInput({ addedBills })).bills).toMatchObject([{ billId: 'added-c1', amount: 7000, estimated: false }]);
      const paid = { accountId: 'a', date: '2026-12-11', amount: 3000, direction: 'debit' as const, narration: 'UPI-CRED CLUB-cred.club' };
      const later = safeToSpend(cardInput({ asOf: '2026-12-12', transactions: [...salary, ...card, paid], addedBills }));
      expect(later.bills).toMatchObject([{ billId: 'added-c1', amount: 4000 }]);
    });

    it('is not confused by a metro card', () => {
      const metro = card.map((t) => ({ ...t, amount: 200, narration: 'UPI-METRO CARD-TOPUP' }));
      expect(safeToSpend(input({ transactions: [...salary, ...metro] })).bills.filter((b) => b.kind === 'card' && b.estimated)).toEqual([]);
    });
  });

  describe('asking for a card bill', () => {
    const cardOn = (day: string, amounts: number[], narration = 'IB BILLPAY DR-HDFC CREDIT CARD-918273') =>
      months.slice(5 - amounts.length, 5).map((m, i) => ({ accountId: 'a', date: `${m}-${day}`, amount: amounts[i], direction: 'debit' as const, narration }));
    const swings = cardOn('20', [9000, 14000, 6000, 11000, 8000]);
    const on = (asOf: string, more: Partial<SafeToSpendInput> = {}) => safeToSpend(input({ asOf, transactions: [...salary, ...swings], ...more }));

    it('holds the most it has come to lately and asks', () => {
      const r = on('2026-12-10');
      expect(r.bills).toMatchObject([{ amount: 14000, estimated: true }]);
      expect(r.cardsToCheck).toMatchObject([{ name: 'Credit card', guess: 14000, low: 6000, dueDate: '2026-12-20' }]);
    });

    it('waits until the bill can be out, and leaves a steady card alone', () => {
      const late = cardOn('28', [9000, 14000, 6000, 11000, 8000]);
      expect(on('2026-12-03', { transactions: [...salary, ...late] })).toMatchObject({ bills: [{ amount: 14000 }], cardsToCheck: [] });
      expect(on('2026-12-10', { transactions: [...salary, ...late] }).cardsToCheck).toHaveLength(1);
      expect(on('2026-12-10', { transactions: [...salary, ...cardOn('20', [5000, 5200, 5100, 5300, 5250])] }).cardsToCheck).toEqual([]);
    });

    it('expects and asks about a card paid only once so far', () => {
      const r = on('2026-12-10', { transactions: [...salary, ...cardOn('20', [7000])] });
      expect(r.bills).toMatchObject([{ amount: 7000, confidence: 'low' }]);
      expect(r.cardsToCheck).toMatchObject([{ guess: 7000 }]);
    });

    it('does not mix it up with a metro card', () => {
      const metro = Array.from({ length: 20 }, (_, i) => ({ accountId: 'a', date: `2026-${months[Math.floor(i / 4)].slice(5)}-${10 + (i % 4) * 4 + (i % 3)}`, amount: 100 + i * 7, direction: 'debit' as const, narration: 'UPI-DELHI METRO CARD-TOPUP' }));
      expect(on('2026-12-10', { transactions: [...salary, ...swings, ...metro] }).cardsToCheck).toMatchObject([{ guess: 14000, dueDate: '2026-12-20' }]);
    });

    it('takes "nothing to pay" until payday, then expects the card again', () => {
      const [{ billId }] = on('2026-12-10').cardsToCheck;
      const addedBills = [{ id: 'n', name: 'Card', amount: 0, dueDate: '2027-01-01', replaces: billId, enteredOn: '2026-12-10' }];
      expect(on('2026-12-15', { addedBills })).toMatchObject({ bills: [], cardsToCheck: [] });
      const paid = [...salary, { ...salary[0], date: '2027-01-01' }, ...swings, { ...swings[0], date: '2026-12-20' }];
      expect(on('2027-01-02', { transactions: paid, addedBills }).cardsToCheck).toHaveLength(1);
    });

    it('keeps the bill after the one that was answered', () => {
      // No salary, so the figure looks 30 days ahead and can hold two bills.
      const [{ billId }] = on('2026-12-19', { transactions: swings }).cardsToCheck;
      const addedBills = [{ id: 'c', name: 'Card', amount: 5000, dueDate: '2026-12-22', replaces: billId, enteredOn: '2026-12-19' }];
      expect(on('2026-12-22', { transactions: swings, addedBills }).bills.map((b) => [b.dueDate, b.amount])).toEqual([['2026-12-22', 5000], ['2027-01-20', 14000]]);
    });

    it('says when a no rests on the guess', () => {
      const r = on('2026-12-10');
      expect(canAfford(r.available + 7000, r)).toMatchObject({ answer: 'no', dependsOnCard: true });
      expect(canAfford(r.available + 9000, r)).toMatchObject({ answer: 'no', dependsOnCard: false });
      expect(canAfford(1000, r).dependsOnCard).toBe(false);
    });
  });

  it('waits past the usual day when salary moves around, and says so', () => {
    const pay = ['07-02', '08-08', '09-03', '10-09', '11-04'].map((d) => ({ accountId: 'a', date: `2026-${d}`, amount: 30000, direction: 'credit' as const, narration: 'NEFT CR-SUNRISE TEXTILES' }));
    const r = safeToSpend(input({ asOf: '2026-12-06', transactions: pay }));
    expect(r.cautions).toContain('PAYDAY_VARIES');
    expect(r.cautions).not.toContain('PAYDAY_LATE');
    expect(r.until > r.asOf).toBe(true);
  });

  it('says when it cannot tell the payday, and when the balance is old', () => {
    const r = safeToSpend(input({ transactions: emi, accounts: [{ ...accounts[0], fetchedAt: '2026-12-05' }] }));
    expect(r.payday).toBeNull();
    expect(r.cautions).toEqual(expect.arrayContaining(['PAYDAY_UNKNOWN', 'BALANCE_OLD']));
  });

  it('shows nothing to spend, and how short, when bills outrun the balance', () => {
    const r = safeToSpend(input({ accounts: [{ ...accounts[0], balance: 4000 }] }));
    expect(r).toMatchObject({ available: -500, safeToSpend: 0, shortBy: 500 });
  });
});

describe('canAfford', () => {
  const r = safeToSpend(input());
  it('says yes, tight or no', () => {
    expect(canAfford(4000, r)).toMatchObject({ answer: 'yes', leftAfter: 22700 });
    expect(canAfford(20000, { ...r, usualSpending: 9000 })).toMatchObject({ answer: 'tight', leftAfter: 6700 });
    expect(canAfford(30000, r)).toMatchObject({ answer: 'no', leftAfter: 0, shortBy: 3300 });
  });
});
