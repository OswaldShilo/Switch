# Safe-to-spend evals

Safe to spend = balance − bills due before payday − what the person's rules protect.
These evals score that figure on made-up people whose correct answer is known.

```bash
pnpm --filter @switch/tests eval:safe-to-spend               # 10 people used while tuning
pnpm --filter @switch/tests eval:safe-to-spend --held-back   # 6 people it was not tuned on
pnpm --filter @switch/tests eval:safe-to-spend --hard        # 4 awkward people, used while tuning
pnpm --filter @switch/tests eval:safe-to-spend --messy-check # 6 awkward people it was not tuned on
```

Add `--misses` to see every wrong figure. Add `--baseline` to also score the bank balance alone
and the detector on main; that needs `backend/analysis` installed (set `PYTHON` to its
environment). No database, network or model is used.

## How it works

`mock/people.ts` scripts each person: salary, bills, habits and rules. `mock/generate.ts` plays
the script past the day being tested, so the right answer is what really happens next. Each
statement is written as bank XML and read by the app's own importer, blank merchant names
included. Three random versions of each person are asked on five dates.

## Results, 23 December 2026

Figure within ₹500 of the truth, and how often it was too high (the risky mistake):

| People | First version | Now | Now, card bill entered |
| --- | --- | --- | --- |
| Tuning | 90%, 3% too high | 90%, 3% too high | 96%, 3% too high |
| Held-back | 84%, 0% too high | 84%, 0% too high | 94%, 0% too high |
| Awkward, tuned on (`--hard`) | 75%, 23% too high | 80%, 8% too high | 95%, 3% too high |
| Awkward, not tuned on (`--messy-check`) | 56%, 38% too high | 70%, 9% too high | 94%, 0% too high |

"Card bill entered" is the figure after the person types in the real card amount wherever Switch
shows an estimate. For comparison, the detector main had before safe to spend scored 63% on the
held-back people even when handed the payday, rules and payee names.

`--messy-check` was written and committed before the messy-account work and scored once, after the
code was final.

## What these numbers don't show

- The same author wrote the people and the pipeline, and mock people are tidier than real ones.
  Real accounts will score lower. Only consented real statements can settle by how much.
- The `sbi` layout follows the sample in `tests/adapter/fixtures`. The other bank layouts are from
  general knowledge and haven't been checked against real statements.
- Chat is tested with a scripted model. How a real model words its answer hasn't been scored.

## Known misses

- Card bills can't be worked out from a bank statement, only estimated from past payments, usually
  on the high side. Entering the real amount fixes this.
- A new landlord is recognised after one payment only if the amount matches the old rent, or both
  payments are labelled rent. Until the first payment, the old rent is expected for 10 days.
- When salary moves around the calendar, rent due near payday can land on the wrong side of it.
  `PAYDAY_VARIES` is returned.
- A salary that will be late for the first time can't be foreseen.

Don't tune against the held-back or messy-check people. If a change is made because of one of them, write new ones.
