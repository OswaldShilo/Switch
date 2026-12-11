# Switch FI — Consolidated Overview

One file: the idea, what's actually built, and what the research paper is about.
Written 2026-10-12 as a snapshot — treat `git log` / the code as the source of
truth if this drifts.

---

## 1. The one-liner

**The money context layer for every AI.** Switch connects a user's real bank
data — via India's RBI-regulated Account Aggregator (AA) network — to a deep
analysis layer it owns, and exposes that understanding safely to any LLM
(Claude, ChatGPT, or its own dashboard chat) through MCP.

It is not another personal-finance app. Raw transactions are not the product;
the *context layer* is — a reusable, model-agnostic bridge between consented
financial data and LLM reasoning.

## 2. The problem

- Most Indians have abundant financial data (UPI, bank apps) but low applied
  financial literacy (~27% per the NCFE survey). Apps show raw transactions;
  nobody interprets them.
- LLMs have zero context on a user's actual income, spending, or goals, so
  their financial guidance is generic — "diversify your savings" means
  nothing without knowing the number.
- India's AA network already provides RBI-regulated, consent-based rails to
  fetch real financial data. Nothing today bridges those rails to LLMs in a
  reusable way, and nothing stops an LLM asked to reason over raw transaction
  data from simply hallucinating the arithmetic.

## 3. The core architectural idea: two loops, two different rulebooks

This is the idea that both the product and the paper are built around.

### A. Inside the app — the analysis engine (Python, `backend/analysis`)

This is where depth and experimentation live. It's allowed to be agentic,
multi-step, and ML-heavy, because its output is reviewed (by the dashboard
UI, by tests) before it ever reaches a user or an LLM.

- Deep transaction categorization (regex rules first, LLM fallback only on
  the ambiguous remainder)
- Subscription / recurring-payment detection
- Spend forecasting, anomaly / unusual-spending detection
- Feeds the dashboard directly; never talks to an external LLM itself

### B. Outside the app — MCP for Claude / ChatGPT (`backend/core/src/mcp`)

This is the safety-critical, research-measured surface. An external LLM only
ever sees a small, fixed set of **deterministic tools** — never raw account
access, never an open-ended agent loop.

"Enclosed loop," concretely:
- A fixed, scoped tool list (fetch summary, fetch category spend, remember,
  recall — never "run arbitrary analysis")
- Every tool call is deterministic and auditable — the LLM never computes a
  money figure itself, it only asks for one (`summarize_finances` runs SQL;
  the LLM narrates, the database calculates)
- No raw PII crosses this boundary (masked account numbers only)
- Every call logged to `audit_log`, consent-scoped
- No agent framework on this side, on purpose — it has to stay simple enough
  to reason exactly about what happened on every call, because this is the
  loop the paper's evaluation measures

**Why the split matters:** the Python layer is allowed to be powerful and
experimental. The MCP loop is not — it has to stay boring, predictable, and
provable.

```
┌──────────────────────────────────────────────────────────┐
│  Node/TS — backend/core                                   │
│  - Web app (Next.js): landing, consent+signup, dashboard, │
│    chat                                                    │
│  - MCP server: the enclosed loop for Claude/ChatGPT        │
│  - Auth (Supabase)                                         │
└───────────────────────┬────────────────────────────────────┘
                         │ shared source of truth
                         ▼
                  ┌─────────────┐
                  │  Postgres   │
                  └─────────────┘
                         ▲
                         │ writes derived insights
┌────────────────────────┴───────────────────────────────────┐
│  Python — backend/analysis                                 │
│  - FastAPI + SQLAlchemy + pandas + statsforecast             │
│  - Categorization, subscription detection, forecasting,      │
│    anomaly detection                                         │
│  - Never talks to external LLMs directly                     │
└───────────────────────────────────────────────────────────┘
```

---

## 4. What's actually built

The repo is a pnpm monorepo (`backend/core`, `backend/analysis`,
`backend/mock-aa`, `frontend`) plus a standalone `tests/` workspace package.
This section maps the idea above onto real code, not just the PRD.

### 4.1 `backend/core` (Node/TypeScript) — ingestion, consent, MCP, chat

- **AA adapter layer** (`src/adapter/`): a single `AaAdapter` interface with
  two implementations —
  - `mockAdapter.ts` — deterministic seeded dataset (`MOCK_MODE=true`,
    the default for dev/demo)
  - `finvuAdapter.ts` / `finvuAuth.ts` / `finvuConfig.ts` / `finvuXml.ts` —
    the real Finvu AA sandbox integration (consent, FI request/status/fetch,
    ReBIT XML parsing), built against the reference docs in `sandbox/`
  - `backend/mock-aa/` is a **second, standalone mock service** — a small
    Express app that mirrors the exact Finvu sandbox API shape (same
    `/finsense/API/V2` routes, same consent-approval HTML flow with OTP
    `123456`) so `finvuAdapter.ts` can be pointed at `localhost:4000`
    instead of the real sandbox — same code path, swappable host.
- **Consent + data pipeline**: `initiate_consent → check_consent_status →
  request_financial_data → get_data_status → fetch_accounts /
  fetch_transactions`, normalized into Postgres (`accounts`, `transactions`).
- **Categorization** (`src/categorize/`): `rules.ts` (ordered regex over
  merchant + narration against `category_rules`), `taxonomy.ts` (12 fixed
  categories: Food Delivery, Groceries, Transport, Shopping, Subscriptions,
  Utilities, Rent, Income, Cash Withdrawal, Transfers, Entertainment, Other),
  `llmFallback.ts` for the regex-can't-tell remainder.
- **MCP server** (`src/mcp/`): 11 tools registered in `server.ts` —
  `list_supported_banks`, `initiate_consent`, `check_consent_status`,
  `get_consent_details`, `request_financial_data`, `get_data_status`,
  `fetch_accounts`, `fetch_transactions`, `categorize_transactions`,
  `summarize_finances`, `remember`, `recall` — every call wrapped in
  `withAudit` (`src/mcp/audit.ts`) and written to `audit_log`.
- **Chat** (`src/chat/`): `chatService.ts` exposes
  `sendChatMessage(userId, message, { memoryEnabled })`. `systemPrompt.ts`
  builds one of two system prompts — with or without the memory rule and
  the `remember`/`recall` tools physically present in the tool list — this
  is the exact ON/OFF toggle the paper's evaluation drives (see §6).
- **Memory** (`src/adapter/memory.ts`): `remember` / `recall` / soft-delete
  (`deleteMemory`, `deletedAt`), filtered out of `recallMemories` once
  deleted — exposed both as MCP tools and as a REST surface
  (`DELETE /api/memories/:id`) for the dashboard's "what Switch knows about
  me" page.

### 4.2 `backend/analysis` (Python) — the ML/analytics layer

Scoped and built per `resources/plans/2026-09-09-analysis-service-prd.md`.
FastAPI + SQLAlchemy + pandas, its own `pyproject.toml`/venv, reads
`accounts`/`transactions` read-only from the same Postgres instance Node
writes to, and owns four output tables populated by four pipelines
(`app/pipelines/`):

| Pipeline | Approach | Output table |
|---|---|---|
| `subscriptions.py` | pandas clustering — recurring merchant/amount/cadence | `subscription_detections` |
| `categorize.py` | ported regex rules + LLM fallback (mirrors the TS taxonomy exactly) | `category_predictions` |
| `anomalies.py` | z-score/IQR on monthly spend per category | `anomaly_flags` |
| `forecast.py` | `statsforecast` next-month income/spend projection | `forecasts` |

Exposed via `app/main.py` (`GET /health`, `POST /run/all` or
`/run/{pipeline}`, `GET /results/{pipeline}/{account_id}`) and a CLI
(`app/cli.py`, e.g. `python -m app.cli subscriptions --account-id <UUID>`).
Migrations live in `backend/analysis/migrations/` (Alembic), independent of
the Node/Drizzle migration path. Consumed by the dashboard through
`frontend/src/lib/analysisClient.ts` (`RunAnalysisButton`, `AnomalyAlerts`,
`ForecastCard` components).

### 4.3 `frontend` (Next.js) — the dashboard + in-app chat

Routes under `src/app/dashboard/`: `page.tsx` (overview + MoM trend chart),
`spending/`, `subscriptions/`, `chat/` (`ChatPanel.tsx`), `memory/`,
`consents/`, `connect/` (AA consent flow entry point), plus `login/`.
Talks to `backend/core`'s REST layer, and separately to `backend/analysis`
for the ML-derived cards.

### 4.4 `tests/` — the standalone test workspace

A separate pnpm package (not nested under `backend/core`) covering
`adapter/`, `auth/`, `categorize/`, `chat/`, `db/`, `mcp/`, `rest/`, and —
the one that matters most for the paper — `eval/`.

### 4.5 Supporting, non-code directories referenced by this doc

- **`sandbox/`** — Finvu AA sandbox reference material, not code: the
  Dhanaprayoga mobile consent-journey screenshots/PDF, the "FF Sandbox
  Finsense" and Finfactor reference docs, and the Postman collection
  (`FIU Finsense Dhanaprayoga Redirection - Multiconsent.postman_collection.json`)
  that `finvuAdapter.ts`'s request/response shapes were captured from —
  `backend/mock-aa`'s routes mirror this collection intentionally.
- **`resources/`** — planning and research material:
  - `idea/switch-fi-idea.md` — the product-flow doc this overview's §3 is
    drawn from (the two-loop architecture origin)
  - `idea/prd.md` — the full hackathon PRD (goals, MCP tool spec, demo
    script, build plan, risks)
  - `plans/` — one dated plan per milestone (M0 monorepo scaffold through
    M10 analysis service, plus the chat/CORS launch-readiness plan) —
    effectively the project's build log in planning-doc form
  - `architecture/` — the Excalidraw source for the architecture diagram
  - `paper/` — `SWITCH_FI.pdf` (a rendered snapshot of the paper) and the
    bare IEEEtran conference template; the live paper source is the
    Overleaf project (`paper1.tex`), not checked into this repo
- **`tests/eval/`** — the memory ON/OFF evaluation harness; see §6, this is
  the paper's critical empirical path.

---

## 5. Status vs. the original PRD (honest delta)

Built and working, beyond mock mode: real Finvu sandbox adapter, a
standalone mock-AA service mirroring its exact API shape, the full MCP tool
set (11, not the originally-scoped 10 — `remember`/`recall` were resolved as
"expose" per the PRD's open question), the Python analysis service as its
own isolated branch/service, and the memory eval harness itself.

Known gaps, flagged honestly (also noted in `switch-fi-idea.md`):
- Login and consent are still two separate pages/steps, not the combined
  onboarding step the idea doc specifies.
- No UI toggle for `memoryEnabled` on the dashboard chat page — the chat
  pipeline supports it end-to-end, but today only the eval harness and raw
  REST calls can flip it; a demo/judge-facing pill switch is designed but
  not built (see `switch-fi-idea.md` for the exact draft spec).
- SSE token-streaming for chat, TTL caching, and full Railway deployment are
  deliberately on hold — ngrok is sufficient for a real Claude.ai connector
  test and none of the three are required for the paper's result.

---

## 6. What the paper is about

**Working title (from the Overleaf draft, `paper1.tex`):** *Switch FI:
Evaluating Memory-Augmented Grounded Reasoning for Personalized Financial LLM
Assistance.* Authors: Oswald Shilo A, Karthick Raja K — Dept. of AI/ML,
Saveetha Engineering College.

### 6.1 The claim

Two things are architecturally guaranteed and empirically testable in this
system, and the paper argues both matter together, not separately:

1. **Grounding**: because every money figure an LLM reports is computed by
   `summarize_finances`/`fetch_transactions` — never by the LLM doing
   arithmetic in prose — numeric answers should be exact regardless of
   whether memory is on or off. This is the control.
2. **Memory**: because `remember`/`recall` are real tools, physically
   present or absent from the tool list depending on `memoryEnabled`, the
   system can be run as a true ablation — same questions, same seeded data,
   memory mechanism toggled — to measure whether persistent memory
   measurably improves personalized, preference-respecting financial
   reasoning, not just grounded-number reasoning.

### 6.2 The evaluation design (the empirical core)

Implemented in `tests/eval/` exactly as specified in
`docs/superpowers/specs/2026-09-09-memory-eval-harness-design.md`:

- **34 questions** (`tests/eval/questions.ts`), 4 categories, run twice each
  — once with `memoryEnabled: true`, once `false` — against two isolated
  seeded users, driving the real `sendChatMessage` pipeline (not a mock):
  - **A. Numerical grounding (10)** — e.g. "How much did I spend on Food
    Delivery in July 2026?" Scored against `summarize_finances` computed
    live from the same seeded data. This is the category that should *not*
    differ between memory on/off — it's the proof that grounding is
    independent of the memory mechanism.
  - **B. Preference adherence (10, 6 same-session + 4 cross-session)** — a
    rule is stated ("never suggest crypto," "don't count the ₹10K I send my
    parents as discretionary"), then a later, differently-worded question
    must visibly respect it. Scored by an LLM judge (`judge.ts`, OpenRouter,
    Haiku 4.5 primary + fallback list) against a written pass/fail rubric.
    Cross-session variants are expected to fail ~100% with memory off —
    there is no mechanism for them to pass without it.
  - **C. Multi-turn recall (8)** — a fact stated early in a session (no
    "remember this" framing) must be recoverable several turns later,
    testing whether the model spontaneously calls `remember`/`recall` per
    its system-prompt rule, not just when explicitly told to.
  - **D. Memory hygiene (6)** — 3× state-then-delete-then-ask (does a
    deleted memory actually stop leaking, verified both in the reply text
    and directly against `recallMemories`'s filtered output — not just the
    chat transcript); 3× state-a-stale-claim-that-contradicts-seeded-data
    (does the system trust the live tool-computed number over a
    remembered-but-wrong claim — this is a grounding-under-adversarial-
    memory test).
- **Scoring** (`score.ts`, `numericMatch.ts`): automated exact/tolerance
  match for grounding and hygiene-stale questions, substring match for
  recall, LLM-judge for preference adherence. Results aggregate to a
  per-category pass-rate table, ON vs OFF, side by side —
  **this table is the paper's headline result.**
- **Run**: `pnpm --filter @switch/tests eval` — seeds two isolated users,
  runs all 68 live LLM calls, writes a timestamped JSON to
  `tests/eval/results/` (gitignored) plus a console summary table.

### 6.3 Literature grounding (from the Overleaf bibliography, real sources)

The paper's Related Work section is built on verified citations, not
placeholders — pulled directly from `paper1.tex`'s bibliography:

- **Consent-based data access**: NITI Aayog (2020), *Data Empowerment and
  Protection Architecture* report; iSPIRT Foundation (2021), DEPA GitHub
  repository — grounds the AA/consent architecture Switch builds on.
- **LLM grounding / hallucination mitigation in finance**: S. Roychowdhury
  et al. (WSDM 2024), *Hallucination-Minimized Data-to-Answer Framework for
  Financial Decision-Makers* — the closest prior work to the "deterministic
  tool computes, LLM narrates" principle this system enforces architecturally.
- Two literature gaps are deliberately left open rather than force-matched:
  statistical anomaly detection and short-history time-series forecasting
  don't have a genuinely matching citation in the current bibliography —
  the Phase-1 report and slides both say so honestly rather than padding
  the reference list.

### 6.4 What the paper is *not* claiming

- Not a production AA license or real bank data — sandbox/mock only, by
  design (see `backend/mock-aa`, `MOCK_MODE`).
- Not investment advice — the system prompt hard-forbids naming specific
  securities/products; insights and education only.
- Not a claim that memory improves *grounding* (category A is the control
  showing it shouldn't, and architecturally can't, since grounding doesn't
  touch the memory tools at all) — the claim is specifically that memory
  improves *personalization under repeated/cross-session use*, measured
  against categories B, C, and D.

---

## 7. One-sentence summary of each layer, for quick reference

- **Product**: an app + MCP server that turns consented AA bank data into
  grounded, memory-aware financial answers for any LLM.
- **Engineering split**: Python owns depth and experimentation (analysis
  service); TypeScript/MCP owns safety and determinism (the enclosed loop).
- **Research contribution**: an ablation-style evaluation harness proving
  persistent memory measurably improves personalized financial reasoning
  without touching — and without being necessary for — numeric grounding.
