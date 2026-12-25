import json
import logging
import re
import uuid
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import settings
from app.ml.model import SURE_ENOUGH, category_model, features
from app.ml.rules import CATEGORIES, Rules
from app.models.outputs import CategoryPrediction
from app.models.source import Account, CategoryRule, Transaction
from app.pipelines.common import account_ids, lock_account

logger = logging.getLogger(__name__)


def categorize_transactions(db: Session, account_id: Optional[uuid.UUID] = None) -> Dict[str, Any]:
    """
    Gives every payment a category. The first of these to have an answer wins:
    1. What the person said this payment was. Never overwritten.
    2. The person's own rules, made when they corrected an earlier payment to the same payee.
    3. Known shops and telling words (app/ml/rules.py).
    4. The text model, when it is sure enough (app/ml/model.py).
    5. A language model, only if ANALYSIS_USE_LLM is on. That sends narrations to OpenRouter.
    Anything left is Other, and the Spending page asks the person about the largest of those.
    """
    totals = {"total": 0, "corrected": 0, "rule_matched": 0, "model_matched": 0, "llm_matched": 0, "default_other": 0}
    for acc_id in account_ids(db, account_id):
        lock_account(db, acc_id)
        for key, n in _categorize_account(db, acc_id).items():
            totals[key] += n
        db.commit()
    return totals


def _own_rules(db: Session, account_id: uuid.UUID) -> List[Any]:
    # The rows without a user are backend/core's short default list, which app/ml/rules.py replaces.
    rows = db.scalars(
        select(CategoryRule)
        .join(Account, Account.user_id == CategoryRule.user_id)
        .where(Account.id == account_id)
        .order_by(CategoryRule.priority.desc())
    )
    compiled = []
    for r in rows:
        try:
            compiled.append((re.compile(r.pattern, re.IGNORECASE), r.category))
        except re.error as e:
            logger.warning("Invalid regex pattern '%s': %s", r.pattern, e)
    return compiled


def _categorize_account(db: Session, account_id: uuid.UUID) -> Dict[str, int]:
    txns = db.execute(
        select(Transaction.id, Transaction.narration, Transaction.merchant, Transaction.direction, Transaction.categorized_by).where(
            Transaction.account_id == account_id
        )
    ).all()
    own, rules = _own_rules(db, account_id), Rules()
    predictions: Dict[uuid.UUID, Dict[str, Any]] = {}
    corrected, unknown = 0, []

    def predict(txn_id: uuid.UUID, category: str, confidence: float, by: str) -> None:
        predictions[txn_id] = {"transaction_id": txn_id, "category": category, "confidence": round(confidence, 2), "predicted_by": by}

    for t in txns:
        if t.categorized_by == "user":
            corrected += 1
            continue
        haystack = f"{t.merchant or ''} {t.narration}"
        category = next((c for pattern, c in own if pattern.search(haystack)), None) or rules.match(t.narration, t.merchant, t.direction)
        if category:
            predict(t.id, category, 1.0, "rule")
        else:
            unknown.append(t)

    # The model has only learned what people spend on, so it isn't asked about money coming in.
    debits = [t for t in unknown if t.direction == "debit"]
    texts = {t.id: features(t.narration, t.merchant) for t in debits}
    distinct = sorted({x for x in texts.values() if x})
    guesses = dict(zip(distinct, category_model().predict(distinct))) if distinct else {}
    for t in debits:
        category, sure = guesses.get(texts[t.id], ("Other", 0.0))
        if sure >= SURE_ENOUGH:
            predict(t.id, category, sure, "model")

    left = [t for t in debits if t.id not in predictions]
    if left and settings.ANALYSIS_USE_LLM and settings.OPENROUTER_API_KEY:
        try:
            asked = [{"txnId": str(t.id), "narration": t.narration, "merchant": t.merchant} for t in left]
            ids = {t.id for t in left}
            for p in _classify_with_llm(asked, settings.OPENROUTER_API_KEY):
                if p["transaction_id"] not in ids:
                    continue
                predict(p["transaction_id"], p["category"], p["confidence"], "llm")
        except Exception as e:
            logger.error("LLM fallback failed: %s", e)

    for t in unknown:
        if t.id not in predictions:
            predict(t.id, "Other", 0.0, "default")

    _save(db, account_id, list(predictions.values()))
    by = [p["predicted_by"] for p in predictions.values()]
    return {
        "total": len(txns),
        "corrected": corrected,
        "rule_matched": by.count("rule"),
        "model_matched": by.count("model"),
        "llm_matched": by.count("llm"),
        "default_other": by.count("default"),
    }


def _save(db: Session, account_id: uuid.UUID, rows: List[Dict[str, Any]]) -> None:
    for i in range(0, len(rows), 1000):
        stmt = insert(CategoryPrediction).values(rows[i : i + 1000])
        db.execute(
            stmt.on_conflict_do_update(
                index_elements=["transaction_id"],
                set_={
                    "category": stmt.excluded.category,
                    "confidence": stmt.excluded.confidence,
                    "predicted_by": stmt.excluded.predicted_by,
                    "predicted_at": text("now()"),
                },
            )
        )
    # categorized_by has no value for the text model, so its rows leave it empty; the detail is in
    # category_predictions. Checked again here in case the person made a correction meanwhile.
    db.execute(
        text(
            """
            UPDATE transactions t
            SET category = p.category,
                confidence = p.confidence,
                categorized_by = CASE WHEN p.predicted_by IN ('rule', 'llm') THEN p.predicted_by::categorized_by END
            FROM category_predictions p
            WHERE p.transaction_id = t.id
              AND t.account_id = :account_id
              AND t.categorized_by IS DISTINCT FROM 'user'
            """
        ),
        {"account_id": account_id},
    )


def _classify_with_llm(unmatched_txns: List[Dict[str, Any]], api_key: str) -> List[Dict[str, Any]]:
    """Batch classify unmatched transactions using OpenRouter."""
    results = []
    batch_size = 50
    client = httpx.Client(timeout=30.0)

    for i in range(0, len(unmatched_txns), batch_size):
        batch = unmatched_txns[i:i + batch_size]
        prompt = (
            f"Categorize each transaction into exactly one of: {', '.join(CATEGORIES)}. "
            "Return only a JSON array of {\"txn_id\",\"category\",\"confidence\"} (confidence 0-1), one per input.\n"
            f"Transactions: {json.dumps(batch)}"
        )

        response = client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json"
            },
            json={
                "model": "anthropic/claude-haiku-4.5",
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
            }
        )
        response.raise_for_status()
        data = response.json()
        raw_text = data["choices"][0]["message"]["content"].strip()

        # Parse JSON from response
        # In case response wrapped in markdown code fence
        if raw_text.startswith("```"):
            raw_text = re.sub(r"^```(?:json)?\n?", "", raw_text)
            raw_text = re.sub(r"\n?```$", "", raw_text)

        parsed = json.loads(raw_text)
        for item in parsed:
            cat = item.get("category", "Other")
            if cat not in CATEGORIES:
                cat = "Other"
            results.append({
                "transaction_id": uuid.UUID(item["txn_id"]),
                "category": cat,
                "confidence": float(item.get("confidence", 0.8)),
                "predicted_by": "llm"
            })

    return results
