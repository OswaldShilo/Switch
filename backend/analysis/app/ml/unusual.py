"""Finds payments worth a second look, and says why in plain words.

Five separate checks, each asking a question a person would ask. Every one compares a payment with
what came before it, so a spike can't raise its own bar, and one big purchase isn't reported twice.
"""
import re
from datetime import timedelta
from typing import Any, Dict, List

import pandas as pd

from app.ml.text import payee_key, payee_name

RECENT_DAYS = 90
# Large and rare by nature, so a first payment or a jump isn't a surprise.
EXPECTED_LARGE = {"Rent", "Loans", "Card Bills", "Insurance", "Education", "Investments", "Income"}
# Categories where a dearer month means habits changed. Travel is left out: one trip does it.
HABITS = {"Food Delivery", "Eating Out", "Groceries", "Transport", "Shopping", "Entertainment", "Health", "Utilities"}


def inr(amount: float) -> str:
    """12,34,567 the Indian way."""
    digits = str(int(round(amount)))
    head, tail = digits[:-3], digits[-3:]
    return "₹" + (re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head) + "," + tail if head else tail)


def day(ts: pd.Timestamp) -> str:
    return f"{ts.day} {ts.strftime('%b')}"


def find_unusual(df: pd.DataFrame) -> List[Dict[str, Any]]:
    """`df` is one person's payments: id, date, amount, direction, narration, merchant, category."""
    paid = df[df["direction"] == "debit"].copy()
    if paid.empty:
        return []
    paid["date"] = pd.to_datetime(paid["date"])
    paid["key"] = [payee_key(n, m) for n, m in zip(paid["narration"], paid["merchant"])]
    paid = paid.sort_values("date", kind="stable")
    # A new account has nothing to compare with yet.
    as_of, start = pd.to_datetime(df["date"]).max(), pd.to_datetime(df["date"]).min()
    if (as_of - start).days < 60:
        return []
    since = as_of - timedelta(days=RECENT_DAYS)
    month_spend = paid["amount"].sum() / max(1.0, (as_of - start).days / 30.4)

    found: List[Dict[str, Any]] = []

    def flag(kind: str, row: Any, extra: float, times: float, reason: str) -> None:
        share = extra / month_spend if month_spend else 0
        found.append(
            {
                "kind": kind,
                "transaction_id": row["id"],
                "category": row["category"],
                "month": row["date"].strftime("%Y-%m"),
                "severity": "high" if share >= 0.2 else "medium" if share >= 0.05 else "low",
                "score": round(min(float(times), 999.0), 2),
                "reason": reason,
                "date": row["date"],
            }
        )

    named = paid[(paid["key"] != "") & (paid["category"] != "Cash Withdrawal")]
    typical_large = named["amount"].quantile(0.95)
    for _, group in named.groupby("key", sort=False):
        rows = group.to_dict("records")
        for i, row in enumerate(rows):
            before = rows[:i]
            if row["date"] < since:
                continue
            amount, name = row["amount"], payee_name(row["narration"], row["merchant"])
            earlier = [r["amount"] for r in before]

            # Charged twice?
            twin = next((r for r in before if r["amount"] == amount and (row["date"] - r["date"]).days <= 1), None)
            if twin and amount >= 300:
                pairs = sum(a["amount"] == b["amount"] and (b["date"] - a["date"]).days <= 1 for a, b in zip(before, before[1:]))
                if pairs <= 1:
                    # Say it once: the first of the pair may already be there as a large payment.
                    found[:] = [f for f in found if f["transaction_id"] != twin["id"]]
                    when = f"both on {day(row['date'])}" if twin["date"] == row["date"] else f"on {day(twin['date'])} and {day(row['date'])}"
                    flag("double", row, amount, 2, f"{name} took {inr(amount)} twice, {when}. Check that it isn’t a mistake.")
                    continue

            # Did a fixed bill go up?
            last = before[-4:]
            gaps = [(b["date"] - a["date"]).days for a, b in zip(last, last[1:] + [row])]
            if len(last) >= 3 and max(r["amount"] for r in last) <= min(r["amount"] for r in last) * 1.02 and all(20 <= g <= 40 for g in gaps):
                usual = last[-1]["amount"]
                if amount >= usual * 1.1 and amount - usual >= 20:
                    flag("price", row, amount - usual, amount / usual, f"{name} went up from {inr(usual)} to {inr(amount)}.")
                    continue

            if len(earlier) >= 5:
                # Far more than ever paid there?
                most = max(earlier)
                if amount >= most * 1.8 and amount - most >= 500:
                    flag("big", row, amount - most, amount / most, f"{inr(amount)} at {name} on {day(row['date'])}. The most before that was {inr(most)}.")
            elif not earlier and row["category"] not in EXPECTED_LARGE and amount >= typical_large * 2 and amount >= month_spend * 0.15:
                flag("new", row, amount, amount / typical_large, f"{inr(amount)} to {name} on {day(row['date'])}, who hadn’t been paid before.")

    # Has a habit got dearer? Leave out payments already flagged, so they aren't reported again.
    told = {f["transaction_id"] for f in found}
    habits = paid[paid["category"].isin(HABITS) & ~paid["id"].isin(told)]
    first_full = (start + pd.offsets.MonthBegin(0)).normalize()
    months = pd.period_range(first_full, as_of, freq="M") if first_full <= as_of else []
    for category, group in habits.groupby("category"):
        by_month = group.groupby(group["date"].dt.to_period("M"))["amount"].sum().reindex(months, fill_value=0.0)
        for i, (month, total) in enumerate(by_month.items()):
            past = by_month.iloc[max(0, i - 8) : i]
            if month.end_time < since or len(past) < 3:
                continue
            usual = float(past.median())
            spread = float((past - usual).abs().median()) * 1.4826
            if usual > 0 and total - usual >= max(3.5 * spread, 1.2 * usual, 1500):
                so_far = " so far" if month == as_of.to_period("M") else ""
                last = group[group["date"].dt.to_period("M") == month].iloc[-1]
                flag("surge", last, total - usual, total / usual, f"{inr(total)} on {category} in {month.strftime('%B')}{so_far}. A usual month is about {inr(usual)}.")
                found[-1]["transaction_id"] = None

    return sorted(found, key=lambda f: f["date"], reverse=True)
