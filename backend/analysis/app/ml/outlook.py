"""What the next months are likely to look like: bills that repeat, plus a typical month of the rest.

With a year or less of history there is too little for a seasonal model to learn from, and on the
mock people this did better than Holt, AutoETS and plain averages (see evals/README.md). It also
says where its number comes from, which those can't.
"""
from typing import Any, Dict, List, Tuple

import pandas as pd

from app.ml.text import payee_key

MODEL_NAME = "BillsPlusTypicalMonth"
MIN_FULL_MONTHS = 3


def _repeating(group: pd.DataFrame, as_of: pd.Timestamp) -> Tuple[int, float]:
    """Months between payments and the next amount, or (0, 0) for a payee without a steady rhythm."""
    # A bill charged twice by mistake shouldn't hide its rhythm.
    dates = group["date"].drop_duplicates()
    gaps = dates.diff().dt.days.dropna()
    gaps = gaps[gaps > 3]
    if len(gaps) < 2:
        return 0, 0.0
    usual = float(gaps.median())
    every = round(usual / 30.4)
    if every < 1 or every > 6 or ((gaps - usual).abs() > 8).any():
        return 0, 0.0
    if (as_of - dates.iloc[-1]).days > usual * 1.5:
        return every, 0.0  # it has stopped
    amounts = group["amount"]
    steady = amounts.iloc[-1] if len(amounts) > 2 and amounts.iloc[-3:-1].std() < 1 else amounts.tail(6).median()
    return every, float(steady)


def _next(df: pd.DataFrame, as_of: pd.Timestamp, start: pd.Timestamp, horizon: int) -> Tuple[List[float], List[float], float]:
    """Repeating amounts per coming month, the rest per month, and how far a month usually strays."""
    now = as_of.to_period("M")
    targets = [now + i for i in range(1, horizon + 1)]
    repeating, rest = [0.0] * horizon, []
    for _, group in df.groupby("key", sort=False):
        every, amount = _repeating(group, as_of)
        if every == 0:
            rest.append(group)
            continue
        last = group["date"].iloc[-1].to_period("M")
        for i, target in enumerate(targets):
            if (target - last).n % every == 0:
                repeating[i] += amount
    # This month isn't over, and the first may have started part-way, so neither is a full month.
    first_full = start if start.day == 1 else start + pd.offsets.MonthBegin(1)
    full = pd.period_range(first_full, now - 1, freq="M")
    others = pd.concat(rest) if rest else df.iloc[0:0]
    totals = others.groupby(others["date"].dt.to_period("M"))["amount"].sum().reindex(full, fill_value=0.0).tail(12)
    typical = float(totals.median())
    # About four months in five fall within 1.28 standard deviations. Few months make a poor guess
    # at the spread, so widen it a little.
    spread = 1.28 * max(1.4826 * float((totals - typical).abs().median()), 0.6 * float(totals.std(ddof=1))) * (1 + 2 / len(totals))
    return repeating, [typical] * horizon, spread


def outlook(df: pd.DataFrame, horizon: int = 3) -> List[Dict[str, Any]]:
    """`df` is one person's payments: date, amount, direction, narration, merchant. Empty if there's too little to go on."""
    if df.empty:
        return []
    df = df.assign(date=pd.to_datetime(df["date"])).sort_values("date", kind="stable")
    df["key"] = [payee_key(n, m) for n, m in zip(df["narration"], df["merchant"])]
    start, as_of = df["date"].iloc[0], df["date"].iloc[-1]
    first_full = start.to_period("M") if start.day == 1 else start.to_period("M") + 1
    if (as_of.to_period("M") - first_full).n < MIN_FULL_MONTHS:
        return []

    bills, rest, spread = _next(df[df["direction"] == "debit"], as_of, start, horizon)
    salary, other_in, _ = _next(df[df["direction"] == "credit"], as_of, start, horizon)
    out = []
    for i in range(horizon):
        spend, income = bills[i] + rest[i], salary[i] + other_in[i]
        out.append(
            {
                "target_month": str(as_of.to_period("M") + i + 1),
                "predicted_spend": round(spend, 2),
                "spend_low": round(max(bills[i], spend - spread), 2),
                "spend_high": round(spend + spread, 2),
                "predicted_bills": round(bills[i], 2),
                "predicted_income": round(income, 2),
                "predicted_savings_rate": round((income - spend) / income, 4) if income > 0 else None,
                "model_name": MODEL_NAME,
            }
        )
    return out
