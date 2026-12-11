# Switch FI — Run Steps

## Prerequisites

- Node.js ≥ 20, pnpm 10.32.1 (`packageManager` pin in root `package.json`)
- Python ≥ 3.10
- Docker (for local Postgres)

## 1. Install Node dependencies

```bash
pnpm install
```

## 2. Environment variables

**`backend/core/.env`** (copy from `.env.example` at repo root and extend):

```
DATABASE_URL=postgresql://switch:switch_dev_password@localhost:5433/switch_dev
SUPABASE_URL=<your Supabase project URL>
SUPABASE_JWT_SECRET=<Supabase JWT secret>
SUPABASE_ANON_KEY=<Supabase anon key>
OPEN_ROUTER_API_KEY=<OpenRouter API key>   # chat + LLM categorization fallback + eval judge
WEB_ORIGIN=http://localhost:3000
```

**`frontend/.env.local`** (copy from `frontend/.env.local.example`):

```
NEXT_PUBLIC_SUPABASE_URL=<your Supabase project URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<Supabase anon key>
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
NEXT_PUBLIC_ANALYSIS_API_URL=http://127.0.0.1:8000   # only needed if the Python service runs on a non-default port
```

**`backend/analysis/.env`** (optional — defaults already match the Node side):

```
DATABASE_URL=postgresql://switch:switch_dev_password@localhost:5433/switch_dev
OPENROUTER_API_KEY=<same OpenRouter key, if using the LLM categorization fallback>
PORT=8000
```

## 3. Start Postgres

```bash
pnpm db:up      # docker compose up -d postgres (port 5433)
```

## 4. Run Node migrations + seed mock data

```bash
pnpm db:migrate    # drizzle migrations (accounts, transactions, consents, memories, etc.)
pnpm db:seed        # seeds demo@switch.app: 2 accounts, 12 months, 772 transactions
```

Re-running `db:seed` is idempotent — it wipes and re-inserts the same demo user.

## 5. Set up the Python analysis service (one-time)

```bash
cd backend/analysis
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # Linux/macOS

pip install -e ".[dev,ml]"
alembic upgrade head            # creates the 4 insight tables: subscription_detections,
                                 # category_predictions, anomaly_flags, forecasts
```

`alembic upgrade head` must run *after* `pnpm db:migrate`/`pnpm db:seed` have created the base schema and at least one account — the analysis service's own tests and pipelines read existing `accounts`/`transactions` rows.

## 6. Run the backend (MCP server + REST API)

```bash
pnpm --filter @switch/server dev    # tsx watch, http://localhost:3001
```

Exposes:
- `/mcp` — the MCP server (Streamable HTTP transport, connectable from Claude.ai/ChatGPT as a remote connector)
- `/api/*` — REST endpoints used by the web app (chat, accounts, transactions, memories, consents)

## 7. Run the Python analysis service

```bash
cd backend/analysis
.venv\Scripts\activate           # if not already active
uvicorn app.main:app --port 8000 --reload
```

Exposes (consumed by `frontend/src/lib/analysisClient.ts`):
- `GET /health`
- `POST /run/all` / `POST /run/{subscriptions|categorize|anomalies|forecast}`
- `GET /results/{subscriptions|categorize|anomalies|forecast}/{account_id}`

Or run pipelines once from the CLI instead of keeping the server up:

```bash
python -m app.cli all                          # all 4 pipelines, every account
python -m app.cli subscriptions --account-id <UUID>   # one pipeline, one account
```

## 8. Run the frontend

```bash
pnpm --filter @switch/web dev    # Next.js, http://localhost:3000
```

The dashboard's `RunAnalysisButton`/`AnomalyAlerts`/`ForecastCard` components call the Python service directly — it must be running (step 7) for those to show real data.

## 9. Run tests

**Node/TS:**
```bash
pnpm --filter @switch/server test        # full suite (backend/core's vitest.config.ts points at ../../tests)
pnpm --filter @switch/server typecheck   # tsc --noEmit
```

(Do **not** run `pnpm --filter @switch/tests exec vitest run` directly — that package has no `vitest.config.ts` of its own and its `dotenv` load resolves relative to the wrong `cwd`. Always run tests through the `@switch/server` filter.)

**Python:**
```bash
cd backend/analysis
.venv\Scripts\activate
pytest -v
```

Requires Postgres up, migrated, seeded, *and* `alembic upgrade head` run in `backend/analysis` (step 5) — the test fixtures borrow an existing seeded account/consent and expect the 4 output tables to exist.

## 10. Run the 2x2 evaluation harness (in-session history x persistent memory)

```bash
pnpm --filter @switch/tests eval -- --repeats 1
```

Drives the real chat pipeline through 34 items x 4 arms (S0-S3) x repeats and writes results to
`tests/eval/results/` (gitignored). See `tests/eval/RUNBOOK.md` for the full arm design, cost/time
budget, and `tests/eval/analyze.py` for turning the output JSONL into pass-rate tables, Wilson
CIs, and McNemar tests — see "Reproducing the paper" in `readme.md` for the exact commands used
for the published results.

## 11. Connecting the MCP connector to Claude.ai (optional, for the external-LLM demo)

1. Expose the local server publicly: `ngrok http 3001`
2. In Claude.ai → Settings → Connectors, add a remote MCP connector pointing at `<ngrok-url>/mcp`
3. Use the per-user bearer token (from the web app's connector-token page) to authenticate

## Notes

- `MOCK_MODE` swaps the Finvu AA adapter for the deterministic seeded dataset — no external sandbox dependency required for local dev/demo.
- The chat pipeline (`sendChatMessage`) accepts `memoryEnabled: boolean` — set via the REST `/api/chat` body's `memory_enabled` field.
- OpenRouter calls across the codebase (chat, categorization fallback, eval judge) use a shared fallback model list (`backend/core/src/llm/models.ts`) — primary model plus two fallbacks, in case the primary is rate-limited or down.
- `backend/analysis`'s SQLAlchemy models (`app/models/source.py`) must mirror the Node/Drizzle schema's Postgres enum types (`txn_direction`, `categorized_by`) exactly — mapping them as plain `String` causes every insert to fail with a `DatatypeMismatch` error, since Postgres won't implicitly cast varchar into a native enum.
