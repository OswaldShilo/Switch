import uuid
from typing import Any, Dict, List, Optional

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.ml.outlook import outlook
from app.models.outputs import Forecast
from app.pipelines.common import account_ids, load_payments, lock_account


def generate_forecasts(db: Session, account_id: Optional[uuid.UUID] = None, horizon_months: int = 3) -> List[Dict[str, Any]]:
    """The next months' spending and income, replacing the last forecast. See app/ml/outlook.py."""
    results = []
    for acc_id in account_ids(db, account_id):
        lock_account(db, acc_id)
        months = outlook(load_payments(db, acc_id), horizon_months)
        db.execute(delete(Forecast).where(Forecast.account_id == acc_id))
        for month in months:
            db.add(Forecast(account_id=acc_id, **month))
            results.append({"account_id": acc_id, **month})
        db.commit()
    return results
