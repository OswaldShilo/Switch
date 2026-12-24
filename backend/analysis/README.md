# `backend/analysis` — Python Financial Analysis Service

Standalone Python ML and analytics service for Switch. Reads transaction history from PostgreSQL and computes financial insights stored in 4 dedicated insight tables.

---

## 1. Architecture

This service runs independently from `backend/core` (Node/TypeScript).
- **Postgres Database**: Shared database (`switch_dev`), reads existing `accounts`, `transactions`, `category_rules`, and writes each payment's category back to `transactions`.
- **Insight Output Tables**: Managed via Alembic migrations:
  1. `subscription_detections` — Recurring charges (Netflix, Spotify, gym, etc.)
  2. `category_predictions` — A category for every payment: the person's own answers, then known shops, then a small text model
  3. `anomaly_flags` — Double charges, price rises, unusually large payments and dearer months, each with a reason
  4. `forecasts` — The next 3 months: repeating bills plus a typical month of the rest, with a likely range

---

## 2. Quickstart

### Setup Virtual Environment
```bash
cd backend/analysis
python -m venv .venv
.venv\Scripts\activate       # Windows
# source .venv/bin/activate  # Linux/macOS

pip install -e ".[dev]"
```

Set the same `INTERNAL_SERVICE_KEY` (any long random text) in `backend/analysis/.env` and
`backend/core/.env`. The app then runs the analysis by itself whenever an account is connected.

`ANALYSIS_USE_LLM=true` with an OpenRouter key also asks a language model about payments nothing
else could place. It is off by default because it sends bank narrations to OpenRouter.

### Apply Migrations
Create the 4 output insight tables in the database:
```bash
alembic upgrade head
```

### Run All Pipeline Tests
The tests need at least one account in the database (`pnpm db:seed`).
```bash
pytest -v
```

### Score the methods
See [`evals/README.md`](evals/README.md) for the scores, and why these methods were picked.
```bash
python -m evals.run
```

---

## 3. Running Pipelines

### Via CLI
Run all pipelines:
```bash
python -m app.cli all
```

Or run individual pipelines:
```bash
python -m app.cli subscriptions
python -m app.cli categorize
python -m app.cli anomalies
python -m app.cli forecast
```

Filter by specific account:
```bash
python -m app.cli all --account-id <ACCOUNT_UUID>
```

### Via REST API (FastAPI)
Start the FastAPI server:
```bash
uvicorn app.main:app --port 8000 --reload
```

Endpoints:
- `GET /health` — Service health check
- `POST /run/all` — Run all 4 pipelines sequentially
- `POST /run/{pipeline}` — Run a specific pipeline (`subscriptions`, `categorize`, `anomalies`, `forecast`)
- `GET /results/subscriptions/{account_id}` — Fetch detected subscriptions
- `GET /results/categorize/{account_id}` — Fetch categorized transactions
- `GET /results/anomalies/{account_id}` — Fetch detected anomalies
- `GET /results/forecast/{account_id}` — Fetch monthly forecasts
