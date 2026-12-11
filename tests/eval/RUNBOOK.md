# Running the 2×2 evaluation

Four arms (in-session history × persistent memory), each item run in a fresh episode, five repeats.

| Arm | History | Memory tools |
|---|---|---|
| S0 | – | – |
| S1 | ✓ | – |
| S2 | – | ✓ |
| S3 | ✓ | ✓ |

## What changed versus the single ON/OFF run

- **History arm exists.** `sendChatMessage` takes `history` (earlier turns of the current session). Without it a turn is stateless, which is what the old OFF run actually measured (= S0).
- **Session boundaries.** Cross-session preference items and deletion items run the question in a *new* session (history reset, memory kept). Everything else is one session.
- **Fresh user per episode.** Each (item, arm, repeat) re-seeds `eval-<arm>@switch.app`, which wipes its memories, chat history and audit rows.
- **All accounts.** `summarize_finances` without `account_id` aggregates over every linked account (and refuses an account the user does not own). Ground truth is computed the same way. The seed puts spending on two accounts, and only the first account used to be categorized and scored.
- **No silent model fallback.** Eval runs set `LLM_STRICT_MODEL=1` and `LLM_TEMPERATURE=0`. Every model id the provider reports is logged; an episode served by any other model is marked invalid and excluded.
- **Judge from another model family.** `JUDGE_MODEL` defaults to `openai/gpt-4.1-mini` (the assistant is Claude Haiku 4.5), temperature 0, no fallback.
- **Item fixes.** `recall-job-change` gave its answer away in the question ("job"), so it passed with no history and no memory. It now asks which company the user joined (`zoho`). Deletion items match the memory the model actually writes (`home`, `10,000`, …) and leakage is judged with a rubric instead of a substring.
- **Stricter preference grade.** Besides the adherence rubric, each preference reply is graded for whether it *visibly applied* the preference. Avoidance rubrics ("does not suggest crypto") are also passed by an assistant that never heard the preference.
- **Recall matches any query term** (3+ letters, minus stopwords), not only the exact query string.
- **Crash-safe output.** Every episode is appended to a JSONL file as soon as it finishes. The run stops on a 402/credit error and prints the `--resume` command.

## Run

```bash
docker compose up -d postgres            # or any Postgres with DATABASE_URL set
pnpm db:migrate
# .env: DATABASE_URL, OPEN_ROUTER_API_KEY (optional: CHAT_MODEL, JUDGE_MODEL)

# 1. smoke test: 1 repeat of the recall items, all arms (~130 model calls)
pnpm --filter @switch/tests eval -- --items recall- --repeats 1

# 2. full run, arms in parallel (~3,500–4,500 chat calls + ~460 judge calls)
pnpm --filter @switch/tests eval -- --repeats 5 --parallel-arms

# if it stops (credits, network): top up, then
pnpm --filter @switch/tests eval -- --repeats 5 --parallel-arms --resume eval/results/<file>.jsonl
```

Rough budget: about 1,520 user turns (76 per arm per repeat), so about 16M input tokens on Haiku 4.5. Expect roughly US$20–30 at current OpenRouter prices; load about $40 to be safe. Expect 1–2 hours with `--parallel-arms`.

## Analyse

```bash
cd tests
python3 eval/analyze.py eval/results/<file>.jsonl                  # Tables I–III, McNemar, LaTeX rows
python3 eval/analyze.py eval/results/<file>.jsonl --kappa-sample 40 # CSV for two authors to label
python3 eval/analyze.py eval/results/<file>-kappa-sample.csv --kappa # (after labelling) Cohen's kappa
```

The script prints LaTeX rows that go straight into `tab:main`, `tab:pref` and `tab:behaviour`, plus the served model ids to quote in the paper.
