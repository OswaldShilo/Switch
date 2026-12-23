# Safe-to-spend evals

Safe to spend = balance − bills due before payday − what the person's rules protect.
These evals score that figure on made-up people whose correct answer is known.

```bash
pnpm --filter @switch/tests eval:safe-to-spend               # 10 people used while tuning
pnpm --filter @switch/tests eval:safe-to-spend --held-back   # 6 people it was not tuned on
pnpm --filter @switch/tests eval:safe-to-spend --hard        # 4 deliberately awkward people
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

| | Bank balance | Main, given names | Safe to spend |
| --- | --- | --- | --- |
| Tuning: figure within ₹500 | 22% | 64% | 90% |
| Tuning: too high | 78% | 28% | 3% |
| Held-back: figure within ₹500 | 10% | 63% | 84% |
| Held-back: too high | 90% | 33% | 0% |
| Hard: figure within ₹500 | 58% | 57% | 75% |
| Hard: too high | 42% | 40% | 23% |

"Main, given names" is main's subscription detector, handed the correct payday, the rules and the
payee names. With names blank, as a real import leaves them, it finds no bills.

## What these numbers don't show

- The same author wrote the people and the pipeline, and mock people are tidier than real ones.
  Real accounts will score lower. Only consented real statements can settle by how much.
- The `sbi` layout follows the sample in `tests/adapter/fixtures`. The other bank layouts are from
  general knowledge and haven't been checked against real statements.
- Chat is tested with a scripted model. How a real model words its answer hasn't been scored.

## Known misses

- A landlord who changed UPI accounts under two months ago (one payment isn't a pattern yet).
- A card paid off in several irregular goes: missed completely.
- Card bills in general are estimates from past payments, usually on the high side.
- A salary that will be late can't be foreseen; once it is late, `PAYDAY_LATE` is returned.

Don't tune against the held-back people. If a change is made because of one of them, write new ones.
