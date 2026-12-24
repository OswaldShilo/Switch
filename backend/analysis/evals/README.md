# Analysis evals

Mock people whose right answers are known: what each payment was, what was odd, and what the next
three months really cost. No database, network or real data is used.

```bash
python -m evals.run                          # 5 people the pipeline was tuned on
python -m evals.run --held-back              # 6 people it was not tuned on
python -m evals.run --held-back --baselines  # also the old methods and other models
python -m evals.run --misses                 # what went wrong, tuning people only
```

`people.py` scripts each person's salary, bills and habits, then plants oddities next to look-alikes
that are normal (two small fares in a day, a dearer festival month, a yearly premium). The held-back
people shop at local shops the tuning people never use, and half of them are at banks whose
statements the tuning people don't have.

## Results on the held-back people, 24 December 2026

| Job | Before | What runs now | Also tried |
| --- | --- | --- | --- |
| Categories: spending filed correctly | 12% | **90%** (rules alone: 68%) | |
| Shops the rules don't know, always guessing | | **82%** logistic regression | naive Bayes 76%, nearest neighbours 67% |
| Unusual spending: planted oddities found | 12% | **98%** | isolation forest 28% |
| Unusual spending: flags that were right | 7% | **76%** | isolation forest 17% |
| Next three months' spending, average error | 9.2% AutoETS, 19.6% Holt | **6.9%** bills + typical month | middle month 7.4%, last three months 11.2% |
| Real spending inside the likely range | | 72% (aim: 80%) | |

"Before" is what the service ran until now. It used AutoETS when the `ml` extra was installed and
Holt when it wasn't, and both read the unfinished month as a whole one.

## Why these

- **Categories: rules, then a text model.** Rules are exact for shops they know. The model reads
  pieces of words, so it copes with new shops and with names the bank cut short. It trains in about
  a second on made-up narrations. When it isn't sure (below 0.4) the payment stays in Other and the
  Spending page asks. Each answer becomes the person's own rule.
- **Unusual spending: five plain checks, not a model.** Charged twice, price went up, far more than
  usual at that shop, a large first payment, a dearer month. An isolation forest finds rare payments,
  which isn't the same as wrong ones, and it can't say why.
- **Forecast: repeating bills plus a typical month of the rest.** A year of history is too short for a
  seasonal model. This can also say how much of the figure is bills.

## What these numbers don't show

- One author wrote the people, the shop lists and the pipeline, and mock spending is steadier than real
  spending. Expect lower scores on real accounts, most of all for the forecast. Only consented real
  statements can settle by how much.
- "Rules are right every time" is partly by construction: the people shop at many of the listed shops.
- The held-back totals were seen while methods were being chosen, though their individual misses weren't
  looked at. If you tune further, write new people.
- Only the `sbi` layout follows a real sample. The others are from general knowledge.
- The LLM step (`ANALYSIS_USE_LLM`) is off by default and hasn't been scored.
