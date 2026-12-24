import uuid
from typing import Any, Dict, List, Optional

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.ml.unusual import find_unusual
from app.models.outputs import AnomalyFlag
from app.pipelines.common import account_ids, load_payments, lock_account


def detect_anomalies(db: Session, account_id: Optional[uuid.UUID] = None) -> List[Dict[str, Any]]:
    """Payments worth a second look, replacing what the last run found. See app/ml/unusual.py."""
    results = []
    for acc_id in account_ids(db, account_id):
        lock_account(db, acc_id)
        found = find_unusual(load_payments(db, acc_id))
        db.execute(delete(AnomalyFlag).where(AnomalyFlag.account_id == acc_id))
        for f in found:
            row = {k: v for k, v in f.items() if k != "date"}
            db.add(AnomalyFlag(account_id=acc_id, **row))
            results.append({"account_id": acc_id, **row})
        db.commit()
    return results
