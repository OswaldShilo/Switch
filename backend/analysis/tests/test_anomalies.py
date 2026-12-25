import uuid
from datetime import date, timedelta

import pandas as pd
from sqlalchemy.orm import Session

from app.ml.unusual import find_unusual, inr
from app.models.outputs import AnomalyFlag
from app.models.source import Transaction
from app.pipelines.anomalies import detect_anomalies

START = date(2026, 1, 1)


def payments(*extra, days=240):
    """Tea every third day and a fixed phone bill, then whatever the test adds as (day, amount, payee, category)."""
    rows = [(d, 40 + (d * 7) % 30, "UPI/CHAI POINT", "Eating Out") for d in range(0, days, 3)]
    rows += [(d, 349, "UPI/AIRTEL PREPAID", "Utilities") for d in range(5, days, 30)]
    rows += [(d, 400 + (d * 13) % 300, "UPI/BLINKIT", "Groceries") for d in range(1, days, 7)]
    rows = sorted([*rows, *extra], key=lambda r: r[0])
    return pd.DataFrame(
        [{"id": i, "date": pd.Timestamp(START + timedelta(days=d)), "amount": float(a), "direction": "debit", "narration": n, "merchant": None, "category": c} for i, (d, a, n, c) in enumerate(rows)]
    )


def found(*extra):
    return [(f["kind"], f["reason"]) for f in find_unusual(payments(*extra))]


def test_ordinary_months_raise_nothing():
    assert found() == []


def test_charged_twice():
    [(kind, reason)] = found((200, 1499, "UPI/CULTFIT", "Subscriptions"), (201, 1499, "UPI/CULTFIT", "Subscriptions"))
    assert kind == "double"
    assert reason == "Cultfit took ₹1,499 twice, on 20 Jul and 21 Jul. Check that it isn’t a mistake."


def test_two_small_fares_on_one_day_are_normal():
    assert found((200, 60, "UPI/UBER", "Transport"), (200, 60, "UPI/UBER", "Transport")) == []


def test_price_rise_is_reported_once():
    df = payments()
    bill = df["narration"].str.contains("AIRTEL") & (df["date"] >= pd.Timestamp("2026-07-01"))
    assert bill.sum() == 2
    df.loc[bill, "amount"] = 449.0
    assert [f["reason"] for f in find_unusual(df)] == ["Airtel Prepaid went up from ₹349 to ₹449."]


def test_much_more_than_ever_paid_there():
    [(kind, reason)] = found((230, 5200, "UPI/BLINKIT", "Groceries"))
    assert kind == "big"
    assert reason.startswith("₹5,200 at Blinkit on 19 Aug. The most before that was ₹")


def test_first_large_payment_but_not_for_insurance():
    assert [k for k, _ in found((230, 30000, "UPI/ORBIT INTERIORS", "Shopping"))] == ["new"]
    assert found((230, 30000, "BIL/STAR HEALTH", "Insurance")) == []


def test_a_dearer_month_of_ordinary_payments():
    extra = [(181 + i, 420 + i * 9, "UPI/BLINKIT", "Groceries") for i in range(0, 28, 2)]
    kinds = found(*extra)
    assert [k for k, _ in kinds] == ["surge"]
    assert "on Groceries in July. A usual month is about" in kinds[0][1]


def test_too_new_to_judge():
    assert find_unusual(payments((40, 50000, "UPI/ORBIT INTERIORS", "Shopping"), days=45)) == []


def test_indian_commas():
    assert [inr(n) for n in (999, 1200, 123456, 12345678)] == ["₹999", "₹1,200", "₹1,23,456", "₹1,23,45,678"]


def test_running_twice_replaces_the_results(db: Session, test_account):
    for row in payments((230, 5200, "UPI/BLINKIT", "Groceries")).itertuples():
        db.add(Transaction(id=uuid.uuid4(), account_id=test_account.id, txn_date=row.date.date(), amount=row.amount, direction="debit", narration=row.narration, category=row.category))
    db.commit()
    detect_anomalies(db, account_id=test_account.id)
    detect_anomalies(db, account_id=test_account.id)
    [flag] = db.query(AnomalyFlag).filter(AnomalyFlag.account_id == test_account.id).all()
    assert flag.kind == "big" and flag.transaction_id is not None
