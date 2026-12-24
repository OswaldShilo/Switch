import { mkdirSync, writeFileSync } from 'node:fs';
import { payeeWords } from '../../backend/core/src/safeToSpend/payee.js';
import { CARD_CHECK_PEOPLE } from './mock/cardCheck.js';
import { buildCases } from './mock/generate.js';
import { HARD_PEOPLE } from './mock/hard.js';
import { HELD_BACK_PEOPLE } from './mock/heldBack.js';
import { MESSY_CHECK_PEOPLE } from './mock/messyCheck.js';
import { PEOPLE } from './mock/people.js';
import { scoreCase, summarize, type CaseScore, type Summary } from './score.js';
import { bankBalance, cardAnswered, current, oldDetector } from './versions.js';

// Scores safe-to-spend on mock people. No database, network or model needed.
//
//   pnpm --filter @switch/tests eval:safe-to-spend              # tuning people
//   pnpm --filter @switch/tests eval:safe-to-spend --held-back  # people it was not tuned on
//   pnpm --filter @switch/tests eval:safe-to-spend --hard       # known-awkward people
//   pnpm --filter @switch/tests eval:safe-to-spend --messy-check # awkward people it was not tuned on
//   pnpm --filter @switch/tests eval:safe-to-spend --card-check  # people with credit cards it was not tuned on
//   ... --baseline   also score the bank balance alone and the detector on main (needs Python)
//   ... --misses     list every wrong figure and the bills behind it
//   ... --json FILE  write the numbers to a file

const has = (flag: string) => process.argv.includes(`--${flag}`);
const set = has('card-check') ? 'card-check' : has('messy-check') ? 'messy-check' : has('hard') ? 'hard' : has('held-back') ? 'held-back' : 'tuning';
const cases = {
  tuning: () => buildCases(PEOPLE, [1, 2, 3]),
  'held-back': () => buildCases(HELD_BACK_PEOPLE, [11, 12, 13]),
  'messy-check': () => buildCases(MESSY_CHECK_PEOPLE, [31, 32, 33]),
  'card-check': () => buildCases(CARD_CHECK_PEOPLE, [41, 42, 43]),
  hard: () => buildCases(HARD_PEOPLE, [21, 22, 23]),
}[set]();

const results: [string, CaseScore[]][] = [];
if (has('baseline')) {
  results.push(['Bank balance alone', cases.map((c) => scoreCase(c, bankBalance(c)))]);
  const nameOf = (narration: string) => payeeWords({ narration, merchant: null }).slice(0, 2).join(' ').toLowerCase();
  const blank = oldDetector(cases, false, nameOf);
  results.push(['Main, as imported', cases.map((c) => scoreCase(c, blank.get(c.id)!))]);
  const named = oldDetector(cases, true, nameOf);
  results.push(['Main, given names', cases.map((c) => scoreCase(c, named.get(c.id)!))]);
}
const now = cases.map((c) => scoreCase(c, current(c)));
results.push(['Safe to spend', now]);
results.push(['Card question answered', cases.map((c) => scoreCase(c, cardAnswered(c)))]);

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '-');
const rows: [string, (s: Summary) => string][] = [
  ['Figure right (within ₹500)', (s) => pct(s.right, s.cases)],
  ['Too high, the risky way', (s) => pct(s.tooHigh, s.cases)],
  ['Too low, the cautious way', (s) => pct(s.tooLow, s.cases)],
  ['Typical error', (s) => `₹${Math.round(s.medianError)}`],
  ['Worst overstatement', (s) => `₹${Math.round(s.worstTooHigh)}`],
  ['Bills found', (s) => `${s.billsFound}/${s.billsDue}`],
  ['False bills', (s) => String(s.falseBills)],
  ['Payday right (within 2 days)', (s) => pct(s.paydayOk, s.cases)],
  ['Said yes when it should be no', (s) => `${s.wrongYes}/${s.askedNo}`],
  ['Said no when it should be yes', (s) => `${s.wrongNo}/${s.askedYes}`],
];
const summaries = results.map(([name, scores]) => [name, summarize(scores)] as const);
console.log(`People: ${set}, ${cases.length} cases\n`);
console.log(''.padEnd(32) + summaries.map(([n]) => n.padStart(24)).join(''));
for (const [label, f] of rows) console.log(label.padEnd(32) + summaries.map(([, s]) => f(s).padStart(24)).join(''));
console.log('\nBills found, by kind');
const kinds = Object.keys(summaries[0][1].byKind).sort();
for (const k of kinds) console.log(`  ${k}`.padEnd(32) + summaries.map(([, s]) => `${s.byKind[k].found}/${s.byKind[k].due}`.padStart(24)).join(''));

if (has('misses')) {
  console.log('\nWrong figures, or wrong bills');
  for (const s of now) {
    if (s.verdict === 'right' && !s.missed.length && !s.extra.length && s.paydayOk) continue;
    console.log(`  ${s.id.padEnd(28)} ${s.verdict.padEnd(9)} ${String(Math.round(s.error)).padStart(7)}` +
      (s.paydayOk ? '' : '  payday wrong') +
      (s.missed.length ? `  missed ${s.missed.map((b) => `${b.name} ${b.dueDate.slice(5)} ₹${b.amount}`).join(', ')}` : '') +
      (s.extra.length ? `  false ${s.extra.map((b) => `${b.name} ${b.dueDate.slice(5)} ₹${b.amount}`).join(', ')}` : ''));
  }
}
const at = process.argv.indexOf('--json');
if (at >= 0) {
  const file = process.argv[at + 1];
  mkdirSync(new URL('.', `file://${process.cwd()}/${file}`), { recursive: true });
  writeFileSync(file, JSON.stringify({ set, summaries: Object.fromEntries(summaries) }, null, 2) + '\n');
}
