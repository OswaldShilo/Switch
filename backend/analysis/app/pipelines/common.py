import uuid
from typing import List, Optional

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.source import Account, Transaction

COLUMNS = ["id", "date", "amount", "direction", "narration", "merchant", "category"]


def account_ids(db: Session, account_id: Optional[uuid.UUID]) -> List[uuid.UUID]:
    if account_id is not None:
        return [account_id]
    return list(db.scalars(select(Account.id)))


def lock_account(db: Session, account_id: uuid.UUID) -> None:
    """Connecting a bank and pressing "Update insights" can both start a run. This makes the second
    wait until the first commits, so results are replaced and never doubled."""
    db.execute(select(func.pg_advisory_xact_lock(func.hashtext(str(account_id)))))


def load_payments(db: Session, account_id: uuid.UUID) -> pd.DataFrame:
    rows = db.execute(
        select(
            Transaction.id,
            Transaction.txn_date,
            Transaction.amount,
            Transaction.direction,
            Transaction.narration,
            Transaction.merchant,
            Transaction.category,
        )
        .where(Transaction.account_id == account_id)
        .order_by(Transaction.txn_date, Transaction.id)
    ).all()
    df = pd.DataFrame(rows, columns=COLUMNS)
    df["amount"] = df["amount"].astype(float)
    df["category"] = df["category"].fillna("Other")
    df["date"] = pd.to_datetime(df["date"])
    return df
