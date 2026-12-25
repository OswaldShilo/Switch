"""Scores the analysis on mock people whose right answers are known. No database or network needed.

    python -m evals.run               the people the pipeline was tuned on
    python -m evals.run --held-back   people it was not tuned on
    add --baselines to score the older methods and other models too (forecasts want the `ml` extra)
    add --misses to list what went wrong; leave it off with --held-back, or they stop being held back
"""
import argparse
import warnings
from collections import Counter
from datetime import date, timedelta
from typing import Callable, Dict, List

import numpy as np
import pandas as pd

from app.ml.model import SURE_ENOUGH, category_model, features, training_examples
from app.ml.outlook import outlook
from app.ml.rules import Rules
from app.ml.unusual import RECENT_DAYS, find_unusual
from evals import baselines
from evals.people import HELD_BACK, TUNING, Person, Statement, play, statements


def percent(x: float) -> str:
    return f"{x:.0%}"


def as_the_service_sees(df: pd.DataFrame) -> pd.DataFrame:
    """The statement with the categories the pipeline would give it, right or wrong."""
    rules = Rules()
    given = [rules.match(n, None, d) for n, d in zip(df["narration"], df["direction"])]
    guess = category_model().predict([features(n) for n in df["narration"]])
    return df.assign(merchant=None, category=[g or (c if sure >= SURE_ENOUGH else "Other") for g, (c, sure) in zip(given, guess)])


def score_categories(people: List[Person], with_baselines: bool, misses: bool) -> None:
    df = pd.concat([play(p, seed, date(2026, 12, 24), ()).seen for p in people for seed in range(3)])
    df = df[df["direction"] == "debit"].reset_index(drop=True)
    truth, amount = df["category"], df["amount"]
    rules = Rules()
    by_rule = pd.Series([rules.match(n) for n in df["narration"]], dtype=object)
    unknown = by_rule.isna()
    text = [features(n) for n in df["narration"]]
    guess = category_model().predict([t for t, u in zip(text, unknown) if u])

    def report(name: str, picked: pd.Series) -> None:
        filed = picked.notna()
        right = picked == truth
        print(f"  {name:<34} filed {percent(filed.mean()):>4}   of those right {percent(right[filed].mean()):>4}   money filed right {percent(amount[right].sum() / amount.sum()):>4}")

    print(f"\nCategories: {len(df)} payments")
    if with_baselines:
        report("before: ten word rules", pd.Series([baselines.old_category(n) for n in df["narration"]], dtype=object))
    report("rules", by_rule)
    both = by_rule.copy()
    both[unknown] = [c if sure >= SURE_ENOUGH else None for c, sure in guess]
    report("rules, then model (what runs)", both)
    if with_baselines:
        print("  On payees the rules don't know, if made to guess every time:")
        examples = training_examples()
        x, y = [features(e.narration) for e in examples], [e.category for e in examples]
        asked, answers = [t for t, u in zip(text, unknown) if u], truth[unknown].to_numpy()
        print(f"    {'logistic regression (what runs)':<32} {percent(np.mean([c == a for (c, _), a in zip(guess, answers)]))}")
        for name, model in baselines.other_models().items():
            print(f"    {name:<32} {percent((model.fit(x, y).predict(asked) == answers).mean())}")
    if misses:
        wrong = df[both.notna() & (both != truth)].assign(said=both)
        print(wrong.groupby(["payee", "category", "said"]).size().sort_values(ascending=False).head(20).to_string())


def score_unusual(cases: List[Statement], with_baselines: bool, misses: bool) -> None:
    methods: Dict[str, Callable] = {"five checks (what runs)": lambda s: find_unusual(as_the_service_sees(s.seen))}
    if with_baselines:
        methods = {"before: z-scores": lambda s: baselines.z_scores(s.seen), "isolation forest": lambda s: baselines.isolation_forest(s.seen), **methods}
    print(f"\nUnusual spending: {len(cases)} statements, {sum(len(s.odd) for s in cases)} planted oddities")
    for name, method in methods.items():
        hit, total, flags, wrong = Counter(), Counter(), 0, 0
        for s in cases:
            since = (s.as_of - timedelta(days=RECENT_DAYS)).strftime("%Y-%m")
            got = [g for g in method(s) if g["month"] >= since]
            matched = set()
            for o in s.odd:
                total[o.kind] += 1
                same = [
                    i for i, g in enumerate(got)
                    if (g["transaction_id"] == o.txn_id if o.txn_id is not None else g["transaction_id"] is None and (g["category"], g["month"]) == (o.category, o.month))
                ]
                hit[o.kind] += bool(same)
                matched.update(same)
            flags += len(got)
            wrong += len(got) - len(matched)
            if misses and name.startswith("five"):
                for i, g in enumerate(got):
                    if i not in matched:
                        print(f"    false alarm, {s.person.id}: {g['reason']}")
        kinds = ", ".join(f"{k} {hit[k]}/{total[k]}" for k in sorted(total))
        print(f"  {name:<26} found {percent(sum(hit.values()) / sum(total.values())):>4}   flags that were right {percent(1 - wrong / max(1, flags)):>4}   false alarms per statement {wrong / len(cases):.1f}   ({kinds})")


def score_forecast(cases: List[Statement], with_baselines: bool) -> None:
    methods: Dict[str, Callable] = {"bills + typical month (what runs)": lambda s: [m["predicted_spend"] for m in outlook(s.seen.assign(merchant=None))]}
    if with_baselines:
        methods = {**baselines.forecasts(), **methods}

    def actual(s: Statement) -> np.ndarray:
        now = pd.Period(s.as_of, "M")
        return baselines.monthly(s.after, now + 1, now + 3)

    print(f"\nSpending in the next three months: {len(cases)} statements")
    for name, method in methods.items():
        off = [np.abs(np.asarray(method(s)) - actual(s)).sum() / actual(s).sum() for s in cases]
        print(f"  {name:<34} off by {np.mean(off):.1%} on average")
    inside = [m["spend_low"] <= a <= m["spend_high"] for s in cases for m, a in zip(outlook(s.seen.assign(merchant=None)), actual(s))]
    print(f"  The likely range held the real figure {percent(np.mean(inside))} of the time (aim: 80%)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for flag in ("--held-back", "--baselines", "--misses"):
        parser.add_argument(flag, action="store_true")
    args = parser.parse_args()
    warnings.filterwarnings("ignore")
    people = HELD_BACK if args.held_back else TUNING
    print(f"{'Held-back' if args.held_back else 'Tuning'} people: {', '.join(p.id for p in people)}")
    cases = statements(people, quick=True)
    score_categories(people, args.baselines, args.misses)
    score_unusual(cases, args.baselines, args.misses)
    score_forecast(cases[::2], args.baselines)


if __name__ == "__main__":
    main()
