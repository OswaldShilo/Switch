import uuid
from datetime import date

import pytest
from sqlalchemy.orm import Session

from app.models.outputs import Forecast
from app.models.source import Transaction
from app.pipelines.forecast import generate_forecasts


def add_months(db: Session, account_id, months, last_day=28):
    """Salary 70,000, rent 20,000, school fees every third month, and 30 days of everyday spending."""

    def add(on, amount, narration, direction="debit"):
        db.add(Transaction(id=uuid.uuid4(), account_id=account_id, txn_date=on, amount=amount, direction=direction, narration=narration))

    for i, (year, month) in enumerate(months):
        final = i == len(months) - 1
        add(date(year, month, 1), 70000, "SALARY CREDIT NEXTLEAP", "credit")
        add(date(year, month, 3), 20000, "NEFT RENT PAYMENT SUNIL")
        if i % 3 == 0:
            add(date(year, month, 5), 9000, "BIL/DAV PUBLIC SCHOOL")
        for day in range(2, 29, 2):
            if final and day > last_day:
                break
            add(date(year, month, day), 1000 + (day * 37 + month * 11) % 100, f"UPI/{('SWIGGY', 'BLINKIT', 'UBER')[day * month % 3]}")
    db.commit()


YEAR = [(2025, m) for m in range(8, 13)] + [(2026, m) for m in range(1, 8)]


def test_bills_plus_a_typical_month(db: Session, test_account):
    add_months(db, test_account.id, YEAR)
    first, second, third = generate_forecasts(db, account_id=test_account.id)
    assert [r["target_month"] for r in (first, second, third)] == ["2026-08", "2026-09", "2026-10"]
    # The fees fall due again in August only.
    assert [r["predicted_bills"] for r in (first, second, third)] == [29000, 20000, 20000]
    assert first["predicted_income"] == 70000
    assert second["predicted_spend"] == pytest.approx(34700, abs=700)
    assert second["spend_low"] <= second["predicted_spend"] <= second["spend_high"]
    assert second["predicted_savings_rate"] == pytest.approx(0.5, abs=0.02)


def test_an_unfinished_month_does_not_drag_the_forecast_down(db: Session, test_account):
    add_months(db, test_account.id, YEAR, last_day=4)
    assert generate_forecasts(db, account_id=test_account.id)[1]["predicted_spend"] == pytest.approx(34700, abs=700)


def test_running_again_replaces_the_forecast(db: Session, test_account):
    add_months(db, test_account.id, YEAR)
    generate_forecasts(db, account_id=test_account.id)
    generate_forecasts(db, account_id=test_account.id)
    assert db.query(Forecast).filter(Forecast.account_id == test_account.id).count() == 3


def test_skips_insufficient_history(db: Session, test_account):
    add_months(db, test_account.id, [(2026, 1), (2026, 2), (2026, 3)])
    assert generate_forecasts(db, account_id=test_account.id) == []
