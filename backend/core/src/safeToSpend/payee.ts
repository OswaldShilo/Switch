import type { BillKind, MoneyTransaction } from './types.js';

// Bank imports arrive with no merchant name, only narration text such as
// "WDL TFR   UPI/DR/400000000001/Bharti A/YESB/AIRTELPRED/". These helpers pull out the
// words that identify the payee and group payments to the same one.

const NOISE = new Set(
  ('UPI DR CR WDL DEP TFR NEFT IMPS RTGS MMT INB BIL ONL ACH ACHDR ACHD NACH ECS DEBIT CREDIT POS PURCH PURCHASE OTHPG ' +
    'ATM CASH NWD NFS BBPS BILLPAY BILLDESK FUNDS TRANSFER NETBANK NETBANKING MUM VSI VIN THE FOR FROM AND ' +
    'PAY PAYMENT PAID BILL ORDER LTD PVT LIMITED PRIVATE INDIA ONLINE AUTOPAY MANDATE ' +
    'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC JANUARY FEBRUARY MARCH APRIL JUNE JULY AUGUST SEPTEMBER OCTOBER ' +
    'NOVEMBER DECEMBER YESB SBIN HDFC ICIC ICICI UTIB AXIS KKBK BARB PUNB CNRB UBIN IDFB INDB FDRL IDIB BKID ' +
    'YBL IBL AXL OKSBI OKHDFC OKHDFCBANK OKICICI OKAXIS PAYTM').split(' ')
);

export function payeeWords(t: Pick<MoneyTransaction, 'narration' | 'merchant'>): string[] {
  const words = `${t.merchant ?? ''} ${t.narration}`
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    // A handle like "maheshk62" keeps its letters; a reference like "YESBN20145" is dropped.
    .map((w) => (/\d{4,}/.test(w) ? '' : w.replace(/\d+/g, '')))
    .filter((w) => w.length >= 3 && !NOISE.has(w) && !/^X+$/.test(w));
  return [...new Set(words)];
}

/**
 * Groups payments by payee. A word seen beside many different words is statement boilerplate
 * (every bank has its own), so it counts for little, and no list of banks has to be complete.
 */
export function groupByPayee<T extends MoneyTransaction>(txns: T[]): { words: string[]; txns: T[] }[] {
  const wordsOf = txns.map(payeeWords);
  const beside = new Map<string, Set<string>>();
  for (const ws of wordsOf) for (const w of ws) {
    const set = beside.get(w) ?? new Set<string>();
    for (const o of ws) if (o !== w) set.add(o);
    beside.set(w, set);
  }
  const weight = (w: string) => 1 / (1 + (beside.get(w)?.size ?? 0));
  const total = (ws: string[]) => ws.reduce((s, w) => s + weight(w), 0);

  const groups = new Map<string, { words: string[]; txns: T[] }>();
  txns.forEach((t, i) => {
    const words = [...wordsOf[i]].sort();
    const key = words.join(' ');
    const existing = groups.get(key);
    if (existing) existing.txns.push(t);
    else groups.set(key, { words, txns: [t] });
  });

  // Join groups that share most of their identifying words ("ZUBEDA BEGUM" / "ZUBEDA BEGUM GIFT").
  const merged: { words: string[]; txns: T[] }[] = [];
  for (const g of [...groups.values()].sort((a, b) => b.txns.length - a.txns.length)) {
    const home = merged.find((m) => {
      // "CREDIT CARD" comes down to the word CARD, which a metro card shares.
      if (isCredit(m.txns[0].narration) !== isCredit(g.txns[0].narration)) return false;
      const shared = total(g.words.filter((w) => m.words.includes(w)));
      const smaller = Math.min(total(g.words), total(m.words));
      return smaller > 0 && shared / smaller >= 0.6;
    });
    if (home) home.txns.push(...g.txns);
    else merged.push({ words: g.words, txns: [...g.txns] });
  }
  return merged;
}

const KINDS: [BillKind, RegExp][] = [
  ['insurance', /INSURANCE|\bLIC OF|\bLIC\b(?! HOUS)|PREMIUM|\bPOLICY/],
  ['card', /CREDIT ?CARD|\bCRED\b|LAZYPAY|PAY ?LATER|\bSIMPL\b|ONECARD|\bCARDS?\b|\bCC ?(BILL|PAY)/],
  ['loan', /\bEMI\b|LOAN|FINANCE|FINSERV|HOUSING FIN|CREDILA|HOME CREDIT|TATA CAPITAL|LENDING/],
  ['investment', /\bSIP\b|MUTUAL|CLEARING CORP|\bCHITS?\b|\bPPF\b|\bNPS\b/],
  ['internet', /FIBER|FIBRE|BROADBAND|HATHWAY|XSTREAM|\bWIFI\b/],
  ['utilities', /ELECTRIC|BESCOM|BSES|TANGEDCO|TNEB|KSEB|MSEDCL|MAHADISCOM|UPPCL|TORRENT POWER|TATA POWER|\bGAS\b|WATER BOARD|JAL BOARD|BBPS/],
  ['phone', /AIRTEL|\bJIO\b|VODAFONE|VIINAPP|\bVI\b|BSNL|RECHARGE|PREPAID|POSTPAID/],
  ['fees', /SCHOOL|COLLEGE|UNIVERSITY|TUITION|\bFEES?\b/],
  ['maintenance', /SOCIETY|MAINTENANCE|MYGATE|ADDA\b/],
  ['rent', /\bRENT\b|\bPG\b|LANDLORD|\bHSG\b/],
  ['subscription', /NETFLIX|SPOTIFY|HOTSTAR|PRIME|YOUTUBE|ICLOUD|\bAPPLE\b|ADOBE|CULTFIT|\bGYM\b|SUBSCRIPTION|MEMBERSHIP/],
];

export function billKind(text: string): BillKind {
  const t = text.toUpperCase().replace(/[^A-Z0-9]+/g, ' ');
  return KINDS.find(([, re]) => re.test(t))?.[0] ?? 'other';
}

/** Money owed for earlier spending. Narrower than the 'card' kind, which a metro card would match. */
export const isCredit = (text: string): boolean =>
  /CREDIT ?CARD|\bCRED\b|LAZYPAY|PAY ?LATER|\bSIMPL\b|ONECARD|SBI ?CARD|\bCC ?(BILL|PAY)/.test(text.toUpperCase().replace(/[^A-Z0-9]+/g, ' '));

/**
 * Whether two bill ids mean the same bill. A card's id ends in the rhythm it is paid in, and that
 * can change as payments come in. What the person said about the card still holds.
 */
export function sameBill(a: string, b: string): boolean {
  const card = (id: string) => id.replace(/-(1m|card)(?=-\d+$|$)/, '');
  return a === b || (isCredit(a) && card(a) === card(b));
}

/** Collected by a standing instruction, so it will be taken whether or not anyone remembers. */
export const isMandate = (narration: string): boolean => /(^|[^A-Z])(ACH ?-?D?R?|NACH|ECS|E?MANDATE|SI|VSI|AUTOPAY)([^A-Z]|$)/i.test(narration);
export const isBillPay = (narration: string): boolean => /BBPS|BILL ?PAY|BILLDESK|(^|[^A-Z])BIL[^A-Z]/i.test(narration);
export const isCash = (narration: string): boolean => /(^|[^A-Z])(ATM|NWD|CASH)([^A-Z]|$)/i.test(narration);

export function displayName(words: string[], narration: string): string {
  // Keep the order the bank printed them in.
  const upper = narration.toUpperCase();
  const name = [...words]
    .sort((a, b) => upper.indexOf(a) - upper.indexOf(b))
    // The UPI handle usually repeats the name: "CRED CLUB credclub", "MAHESH maheshk".
    .filter((w, i, all) => !all.slice(0, i).some((v) => v.length >= 4 && w.startsWith(v)))
    .slice(0, 3);
  if (name.join() === 'CARD') return 'Credit card';
  // Short words without a vowel are initials (LIC aside), so they stay in capitals.
  return name.map((w) => (w.length <= 3 && !/[AEOU]/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(' ') || 'Unnamed payment';
}
