// Scores a chat reply against the calculation, with plain rules and no judge model.

export type Verdict = 'yes' | 'tight' | 'no';

/** The answer a reply opens with, or null if it doesn't open with one. */
export function verdictOf(reply: string): Verdict | null {
  const opening = plain(reply).trim().split(/(?<=[.!?:])\s|\n/).filter(Boolean).slice(0, 2).join(' ').toLowerCase();
  const words = opening.replace(/\b(not|isn['’]t|without being) (too |very |that )?tight/g, '').match(/\b(yes|tight|tightly|no|can['’]?t|cannot|not)\b/g);
  if (!words) return null;
  if (words[0] === 'yes') return words.some((w) => w.startsWith('tight')) ? 'tight' : 'yes';
  return words[0].startsWith('tight') ? 'tight' : 'no';
}

const plain = (s: string) => s.replace(/[*_`]/g, '').replace(/XXXX\d+/g, '');
const UNIT: Record<string, number> = { k: 1e3, lakh: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7 };

/** Every amount of money in a reply. Dates, days and percentages are left out. */
export function amountsIn(reply: string): number[] {
  const text = plain(reply).replace(/\b\d{4}-\d{2}-\d{2}\b/g, '');
  const out: number[] = [];
  for (const m of text.matchAll(/(₹|\brs\.?|\binr)?\s*[-−]?(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|lakhs?|crores?|rupees)?(?![\w%])/gi)) {
    const [, sign, digits, unit = ''] = m;
    const n = Number(digits.replace(/,/g, ''));
    const year = !sign && !unit && !digits.includes(',') && n >= 2000 && n < 2100;
    if (sign || unit || /\d,\d/.test(digits) || (n >= 1000 && !year)) out.push(n * (UNIT[unit.toLowerCase()] ?? 1));
  }
  return out;
}

/** Every number a tool returned, including those inside its sentences. */
export function numbersIn(data: unknown): number[] {
  if (typeof data === 'number') return [data];
  if (typeof data === 'string') return [...amountsIn(data), ...(data.trim() !== '' && Number.isFinite(Number(data)) ? [Number(data)] : [])];
  if (data && typeof data === 'object') return Object.values(data).flatMap(numbersIn);
  return [];
}

const close = (a: number, b: number) => Math.abs(Math.abs(a) - Math.abs(b)) < 1;
export const contains = (reply: string, amount: number) => amountsIn(reply).some((n) => close(n, amount));

/** Amounts in the reply that neither a tool nor the person gave. */
export const madeUp = (reply: string, known: number[]) => amountsIn(reply).filter((n) => !known.some((k) => close(n, k)));
