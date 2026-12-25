import uuid
from datetime import date

import pytest
from sqlalchemy.orm import Session

from app.ml.model import category_model, features
from app.ml.rules import CATEGORIES, Rules, load_shops
from app.models.outputs import CategoryPrediction
from app.models.source import CategoryRule, Transaction
from app.pipelines import categorize
from app.pipelines.categorize import categorize_transactions


def add(db: Session, account_id, narration, direction="debit", merchant=None, **extra):
    txn = Transaction(id=uuid.uuid4(), account_id=account_id, txn_date=date(2026, 1, 10), amount=450, direction=direction, narration=narration, merchant=merchant, **extra)
    db.add(txn)
    db.commit()
    return txn.id


def result(db: Session, txn_id):
    db.expire_all()
    p = db.query(CategoryPrediction).filter(CategoryPrediction.transaction_id == txn_id).first()
    return (p.category, p.predicted_by) if p else None


@pytest.mark.parametrize(
    "narration, category",
    [
        ("UPI/DR/400000000001/Swiggy/YESB/swiggy/", "Food Delivery"),
        ("AMAZON PRIME MEMBERSHIP", "Subscriptions"),
        ("UPI/OLA CAB", "Transport"),
        ("ACH D- HDFC CREDILA EDUCATION LOAN", "Loans"),
        ("BBPS/CREDIT CARD BILL", "Card Bills"),
        ("NEFT RENT PAYMENT SUNIL KUMAR", "Rent"),
        ("ATM WDL ATM CASH 12345 MG ROAD", "Cash Withdrawal"),
        # "ola" and "atm" used to match inside other words.
        ("NACH_CHOLAMANDALAM_FIN_12345678", "Loans"),
        ("UPI/GRANOLA HOUSE", None),
        ("UPI/TREATMENT WORLD", None),
        # Everyday words that are also brands.
        ("UPI/ONE MORE THING", None),
    ],
)
def test_rules(narration, category):
    assert Rules().match(narration) == category


def test_rules_on_money_coming_in():
    assert Rules().match("SALARY CREDIT FEB 2026", None, "credit") == "Income"
    # A refund isn't spending at the shop.
    assert Rules().match("UPI/CR/400000000001/AMAZON/", None, "credit") is None


def test_every_shop_has_a_real_category():
    assert {s.category for s in load_shops()} <= set(CATEGORIES)


def test_model_places_shops_it_has_never_seen_and_doubts_nonsense():
    (clinic, sure), (_, unsure) = category_model().predict([features("UPI/P2M/400000000001/JAYANAGAR SKIN CLINIC/Payment/YESB"), features("UPI/QZX WVJ")])
    assert clinic == "Health" and sure > 0.5
    assert unsure < 0.4


def test_pipeline_uses_rules_then_model_then_other(db: Session, test_account):
    acc = test_account.id
    rule = add(db, acc, "UPI/DR/400000000001/Swiggy/YESB/swiggy/")
    model = add(db, acc, "UPI/P2M/400000000001/JAYANAGAR DOSA CORNER/Payment/YESB")
    other = add(db, acc, "UPI/QZX WVJ")
    summary = categorize_transactions(db, account_id=acc)
    assert (summary["total"], summary["rule_matched"], summary["model_matched"], summary["default_other"]) == (3, 1, 1, 1)
    assert result(db, rule) == ("Food Delivery", "rule")
    assert result(db, model) == ("Eating Out", "model")
    assert result(db, other) == ("Other", "default")
    assert db.get(Transaction, model).category == "Eating Out"


def test_what_the_person_said_wins(db: Session, test_account):
    acc = test_account.id
    said = add(db, acc, "UPI/SWIGGY/FOOD", category="Entertainment", categorized_by="user")
    later = add(db, acc, "NACH_VRN_TRADERS_12345678")
    mine = CategoryRule(id=uuid.uuid4(), user_id=test_account.user_id, pattern=r"(?=.*(?<![A-Z])TRADERS(?![A-Z]))(?=.*(?<![A-Z])VRN(?![A-Z]))", category="Health", priority=100)
    db.add(mine)
    db.commit()
    try:
        categorize_transactions(db, account_id=acc)
        assert db.get(Transaction, said).category == "Entertainment"
        assert result(db, later) == ("Health", "rule")
    finally:
        db.delete(mine)
        db.commit()


def test_narrations_stay_here_unless_the_llm_is_switched_on(db: Session, test_account, monkeypatch):
    txn = add(db, test_account.id, "UPI/QZX WVJ")
    asked = []

    def fake(unmatched, key):
        asked.append(unmatched)
        return [{"transaction_id": txn, "category": "Travel", "confidence": 0.9}, {"transaction_id": uuid.uuid4(), "category": "Travel", "confidence": 0.9}]

    monkeypatch.setattr(categorize, "_classify_with_llm", fake)
    monkeypatch.setattr(categorize.settings, "OPENROUTER_API_KEY", "key")
    categorize_transactions(db, account_id=test_account.id)
    assert asked == []
    monkeypatch.setattr(categorize.settings, "ANALYSIS_USE_LLM", True)
    categorize_transactions(db, account_id=test_account.id)
    # The second row was made up by the model and is ignored.
    assert result(db, txn) == ("Travel", "llm")
