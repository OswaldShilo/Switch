# Safe-to-spend evals

Safe to spend = balance − bills due before payday − what the person's rules protect.
These evals score that figure on made-up people whose correct answer is known.

```bash
pnpm --filter @switch/tests eval:safe-to-spend               # 10 people used while tuning
pnpm --filter @switch/tests eval:safe-to-spend --held-back   # 6 people it was not tuned on
pnpm --filter @switch/tests eval:safe-to-spend --hard        # 4 awkward people, used while tuning
pnpm --filter @switch/tests eval:safe-to-spend --messy-check # 6 awkward people it was not tuned on
pnpm --filter @switch/tests eval:safe-to-spend --card-check  # 7 people, 6 with cards or pay-later
```

Add `--misses` to see every wrong figure. Add `--baseline` to also score the bank balance alone
and the detector on main; that needs `backend/analysis` installed (set `PYTHON` to its
environment). No database, network or model is used.

## How it works

`mock/people.ts` scripts each person: salary, bills, habits and rules. `mock/generate.ts` plays
the script past the day being tested, so the right answer is what really happens next. Each
statement is written as bank XML and read by the app's own importer, blank merchant names
included. Three random versions of each person are asked on five dates.

## Results, 24 December 2026

Figure within ₹500 of the truth, and how often it was too high (the risky mistake). "Before" is
the version of 23 December, which guessed the card bill and left it to the person to notice.

| People | Before | Now, card question not answered | Now, answered |
| --- | --- | --- | --- |
| Tuning | 90%, 3% too high | 90%, 3% too high | 96%, 3% too high |
| Held-back | 84%, 0% too high | 84%, 0% too high | 94%, 0% too high |
| Awkward, tuned on (`--hard`) | 80%, 8% too high | 82%, 5% too high | 95%, 3% too high |
| Awkward (`--messy-check`) | 70%, 9% too high | 63%, 6% too high | 97%, 0% too high |
| Card payers (`--card-check`) | 59%, 23% too high | 55%, 4% too high | 99%, 0% too high |

"Answered" is the figure after the person answers every card question Switch asks (`cardsToCheck`)
with the real amount, or "nothing to pay". A card Switch fails to ask about stays wrong.

Until the question is answered, Switch holds the most the card has come to lately. That is wrong
more often than the old guess, but on the low side.

`--card-check` was written and committed before the card work. Its first score with the question
answered was 90%, 9% too high. That led to a fix for credit cards being mixed up with metro cards,
so its score above is no longer an untouched one. Nor is `--messy-check`, whose misses prompted
the card work.

For comparison, the detector main had before safe to spend scored 63% on the held-back people even
when handed the payday, rules and payee names.

## What these numbers don't show

- The same author wrote the people and the pipeline, and mock people are tidier than real ones.
  Real accounts will score lower. Only consented real statements can settle by how much.
- The `sbi` layout follows the sample in `tests/adapter/fixtures`. The other bank layouts are from
  general knowledge and haven't been checked against real statements.
- Chat is tested with a scripted model. How a real model words its answer hasn't been scored.

## Known misses

- Card bills can't be worked out from a bank statement, only guessed from past payments, on the
  high side. Home and setup ask for the real one once it is likely to be out, 20 days before it is due.
- Two cards the bank both calls "CREDIT CARD" are treated as one, so the question asks for the total.
- A new landlord is recognised after one payment only if the amount matches the old rent, or both
  payments are labelled rent. Until the first payment, the old rent is expected for 10 days.
- When salary moves around the calendar, rent due near payday can land on the wrong side of it.
  `PAYDAY_VARIES` is returned.
- A salary that will be late for the first time can't be foreseen.

Don't tune against the held-back, messy-check or card-check people. If a change is made because of one of them, write new ones.
