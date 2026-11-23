# PRD: `backend/analysis` — Python Analysis Service

**Owner:** [friend]
**Branch:** separate branch off `main`, merges back once the four pipelines + output tables are stable
**Stack:** 100% Python — FastAPI, SQLAlchemy, pandas, pydantic. No TypeScript/Node work needed on this branch.

## 1. Why this exists

`backend/core` (Node/TypeScript) owns ingestion, consent, chat, and the MCP tool surface. It should *not* also own ML/analytics logic — that belongs in an isolated Python service so it can use pandas/LangGraph/statsforecast without dragging those dependencies into the Node app, and so its output can be reviewed before it ever reaches an LLM or the dashboard.

This service reads transactions that are already sitting in Postgres (seeded or real, via the existing Node ingestion path) and writes derived insights back to new tables. It does not talk to Finvu/AA APIs, does not parse ReBIT XML, and does not seed data — all of that stays on the Node side.

## 2. Scope: what you're building

Four independent pipelines, each reading from `transactions`/`accounts` and writing to its own output table. Build them in this order — each is a complete, mergeable vertical slice on its own:

1. **Subscription detection** (pandas only, no ML)
   - Group transactions by `(account_id, merchant)`, look for recurring debits: similar amount (cluster/tolerance-based) at a roughly regular interval (~monthly).
   - Output: is this merchant a subscription, its typical amount, cadence, last-seen date.
2. **Categorization** (regex port + LLM fallback)
   - Port the existing TS rule engine to Python first — see `backend/core/src/categorize/rules.ts` (matches `category_rules` table: ordered-by-priority regex over `merchant + narration`) and the taxonomy in `backend/core/src/categorize/taxonomy.ts` (12 fixed categories — reuse this exact list, don't invent new ones).
   - Only transactions the regex pass can't confidently classify go through an LLM fallback. This is the one pipeline where LangGraph earns its keep: a simple graph with a conditional edge — regex node first, LLM node only on the "no match" branch.
3. **Anomaly detection**
   - Start with z-score/IQR on a user's monthly spend per category. Only reach for `PyOD` if simple statistical thresholds prove insufficient — don't start there.
4. **Forecasting**
   - `statsforecast` for next-month spend/income projections. We now seed 12 months of data specifically so this has enough history to be meaningful — don't build against less.

## 3. What already exists (read-only, do not modify)

Postgres schema (`backend/core/src/db/schema.ts`), the columns you care about:

- `accounts`: `id`, `user_id`, `bank`, `type`, `balance`, `currency`
- `transactions`: `id`, `account_id`, `txn_date`, `amount`, `direction` (`credit`/`debit`), `narration`, `merchant`, `category`, `confidence`, `categorized_by` (`rule`/`llm`/`user`)

Seed data: 12 months, 772 transactions, one seasonal spend spike injected in month index 9 (for anomaly-detection testing) — see `backend/core/src/db/seed/mockData.ts` if you want to see exactly what shapes of data to expect (salary credits, rent, 6 recurring subscriptions, everyday spend across 12 merchant categories).

Connect read-only (or a scoped DB role) via SQLAlchemy — same Postgres instance, connection string via env var, no XML/API involved.

## 4. What you own: output tables

Propose exact column names as you build, but the shape should be roughly:

- `subscription_detections` — `account_id`, `merchant`, `amount`, `cadence`, `confidence`, `last_seen`
- `category_predictions` — only needed if you want to store LLM-fallback results separately from the existing `transactions.category`/`categorized_by` columns (open question, see §6)
- `anomaly_flags` — `account_id`, `txn_id` or `(category, month)`, `severity`, `reason`
- `forecasts` — `account_id`, `month`, `predicted_income`, `predicted_spend`

Write a SQLAlchemy model + Alembic (or raw SQL) migration for each as you build it. Keep migrations in `backend/analysis/migrations/` — don't touch the Node/Drizzle migration path.

## 5. Non-goals (explicitly out of scope for this branch)

- No Finvu/AA API calls, no XML parsing, no consent handling — that's `backend/core`'s job.
- No mock data generation — seed via the existing `pnpm db:seed` in `backend/core`.
- No dashboard/frontend work.
- No changes to `backend/core` or the `transactions`/`accounts`/`consents` schema.
- No memory on/off evaluation harness (separate, unrelated effort).

## 6. Open question to resolve before/at merge time (not blocking start)

Does `backend/core` (Node) read your output tables directly from Postgres, or does `backend/analysis` expose its own read API that Node calls? Recommendation: direct table reads — simpler, no new service-to-service auth surface, and Node already has a Postgres connection. Flag if you have a strong reason to prefer an API instead.

## 7. Definition of done (per pipeline)

- Runs against the live seeded Postgres data end-to-end (read transactions → compute → write output table).
- Has tests (pytest) covering at least the "obvious case" (e.g., a known recurring Netflix charge gets flagged as a subscription) and one edge case (e.g., irregular one-off large purchase is *not* flagged).
- No dependency on anything outside `backend/analysis/` (own `pyproject.toml`/`requirements.txt`, own virtualenv).
