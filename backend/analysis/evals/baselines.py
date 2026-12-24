"""What the service did before, and other models worth comparing with. Nothing in app/ uses this."""
import re
from typing import Any, Callable, Dict, List, Optional

import numpy as np
import pandas as pd

# backend/core's default rules, in its order. They match anywhere, even inside another word.
OLD_RULES = [
    ("swiggy|zomato", "Food Delivery"),
    ("bigbasket|dmart", "Groceries"),
    ("uber|ola", "Transport"),
    ("amazon|myntra", "Shopping"),
    ("netflix|spotify|hotstar|amazonprime|icloud|gym", "Subscriptions"),
    ("bses|airtel", "Utilities"),
    ("atm", "Cash Withdrawal"),
    ("upi-transfer", "Transfers"),
    ("SALARY CREDIT", "Income"),
    ("NEFT RENT PAYMENT", "Rent"),
]


def old_category(narration: str) -> Optional[str]:
    return next((c for p, c in OLD_RULES if re.search(p, narration, re.IGNORECASE)), None)


def other_models() -> Dict[str, Any]:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.naive_bayes import ComplementNB
    from sklearn.neighbors import KNeighborsClassifier
    from sklearn.pipeline import make_pipeline

    pieces = lambda: TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True, min_df=2)
    return {
        "naive Bayes": make_pipeline(pieces(), ComplementNB()),
        "nearest neighbours": make_pipeline(pieces(), KNeighborsClassifier(5, metric="cosine", weights="distance")),
    }


def z_scores(df: pd.DataFrame) -> List[Dict[str, Any]]:
    """Months two standard deviations above the category's mean. The old check on single payments
    needed a merchant name, which bank imports don't have, so it never ran on them."""
    paid = df[df["direction"] == "debit"]
    monthly_totals = paid.groupby(["category", paid["date"].dt.strftime("%Y-%m").rename("month")])["amount"].sum().reset_index()
    out = []
    for category, group in monthly_totals.groupby("category"):
        if len(group) < 3 or group["amount"].std() < 1:
            continue
        z = (group["amount"] - group["amount"].mean()) / group["amount"].std()
        out += [{"transaction_id": None, "category": category, "month": m} for m, score in zip(group["month"], z) if score >= 2]
    return out


def isolation_forest(df: pd.DataFrame, flags: int = 5) -> List[Dict[str, Any]]:
    from sklearn.ensemble import IsolationForest

    paid = df[df["direction"] == "debit"].copy()
    same_payee = paid.groupby("payee")["amount"]
    x = np.c_[
        np.log(paid["amount"]),
        np.log(paid["amount"] / same_payee.transform("median")),
        np.log(same_payee.transform("size")),
        paid["category"].astype("category").cat.codes,
    ]
    paid["score"] = IsolationForest(n_estimators=100, random_state=0).fit(x).score_samples(x)
    return [{"transaction_id": r.id, "category": r.category, "month": r.date.strftime("%Y-%m")} for r in paid.nsmallest(flags, "score").itertuples()]


def monthly(df: pd.DataFrame, first: pd.Period, last: pd.Period) -> np.ndarray:
    paid = df[df["direction"] == "debit"]
    return paid.groupby(paid["date"].dt.to_period("M"))["amount"].sum().reindex(pd.period_range(first, last, freq="M"), fill_value=0.0).to_numpy()


def _auto_ets(series: np.ndarray) -> List[float]:
    from statsforecast import StatsForecast
    from statsforecast.models import AutoETS

    df = pd.DataFrame({"unique_id": "ts", "ds": pd.date_range("2020-01-01", periods=len(series), freq="MS"), "y": series})
    predicted = StatsForecast(models=[AutoETS(season_length=12)], freq="MS").forecast(df=df, h=3)
    return predicted["AutoETS"].tolist()


def _holt(series: np.ndarray, alpha: float = 0.3, beta: float = 0.1) -> List[float]:
    level, trend = series[0], series[1] - series[0]
    for value in series[1:]:
        before = level
        level = alpha * value + (1 - alpha) * (level + trend)
        trend = beta * (level - before) + (1 - beta) * trend
    return [level + h * trend for h in (1, 2, 3)]


def forecasts() -> Dict[str, Callable]:
    """The old ones read the unfinished month as a whole one, as the service did."""

    def history(s, whole: bool) -> np.ndarray:
        now = pd.Period(s.as_of, "M")
        return monthly(s.seen, pd.Period(s.seen["date"].iloc[0], "M"), now - 1 if whole else now)

    out: Dict[str, Callable] = {"before, without the ml extra: Holt": lambda s: _holt(history(s, False))}
    try:
        import statsforecast  # noqa: F401

        out["before, with it: AutoETS"] = lambda s: _auto_ets(history(s, False))
        out["AutoETS on whole months"] = lambda s: _auto_ets(history(s, True))
    except ImportError:
        print("(statsforecast isn't installed, so AutoETS is left out)")
    out["average of the last three months"] = lambda s: [history(s, True)[-3:].mean()] * 3
    out["middle month"] = lambda s: [float(np.median(history(s, True)))] * 3
    return out
