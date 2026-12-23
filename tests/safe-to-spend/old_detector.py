"""Runs the shipped detect_subscriptions() over mock cases, with a stand-in for the database.

stdin:  [{"id": str, "txns": [{"date", "amount", "direction", "merchant", "category"}]}]
stdout: {id: [{"merchant", "typical_amount", "cadence_days", "next_expected"}]}
"""
import json
import sys
import uuid
from datetime import date
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend" / "analysis"))
from app.pipelines.subscriptions import detect_subscriptions  # noqa: E402


class Query:
    def __init__(self, rows):
        self.rows = rows

    def filter(self, *_):
        return self

    def all(self):
        return self.rows

    def delete(self, **_):
        return 0


class Session:
    """detect_subscriptions filters to named debits in SQL, so that filter is repeated here."""

    def __init__(self, txns):
        self.rows = [
            SimpleNamespace(id=uuid.uuid4(), account_id="a", txn_date=date.fromisoformat(t["date"]),
                            amount=t["amount"], direction="debit", merchant=t["merchant"], category=t["category"])
            for t in txns if t["direction"] == "debit" and t["merchant"]
        ]

    def query(self, *_):
        return Query(self.rows)

    def execute(self, *_):
        pass

    def commit(self):
        pass


out = {}
for case in json.load(sys.stdin):
    out[case["id"]] = [
        {"merchant": d["merchant"], "typical_amount": d["typical_amount"], "cadence_days": d["cadence_days"],
         "next_expected": d["next_expected"].isoformat()}
        for d in detect_subscriptions(Session(case["txns"]))
    ]
json.dump(out, sys.stdout)
