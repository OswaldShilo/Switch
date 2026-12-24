# Switch

An MCP server *and* a complete app that plugs India's RBI-regulated Account Aggregator network into any LLM. Connect your bank via consent-based AA, and Switch handles the rest — fetching, categorizing, and remembering your finances so any LLM (Claude, ChatGPT, or your own dashboard) can answer real questions grounded in your real data.

**Pitch deck:** https://canva.link/1q11nd84a5168j8
**Code:** https://github.com/OswaldShilo/switch

## Setup

```bash
pnpm install
cp .env.example backend/core/.env   # works as it is; the optional keys are explained inside
pnpm db:up
pnpm db:generate && pnpm db:migrate
pnpm --filter @switch/server dev    # http://localhost:3001
pnpm --filter @switch/web dev       # http://localhost:3000
```

Open http://localhost:3000, choose **Get started**, then **Use sample data**. Without Supabase keys,
everyone is signed in as one demo user. Chat needs `OPEN_ROUTER_API_KEY`; the rest works without it.
Run `db:generate` and `db:migrate` again after pulling changes to the database.

`pnpm db:seed` loads the dataset behind the paper's evaluation into the demo user, replacing what is
there. Its bills all fall early in the month, so use the sample data to try the app.

For the Python analysis service, migrations, and the full test commands, see `backend/analysis/` and `tests/eval/RUNBOOK.md`.

## Reproducing the paper

The paper evaluates a 2x2 design (in-session history x persistent memory, arms S0-S3) across
34 items, using a served chat model and a separate judge model. Measured results, raw episode
data, and the human-agreement sample are published as a dataset on Mendeley Data:

**Dataset DOI:** https://doi.org/10.17632/ggjntd2cp2.1

To reproduce the run yourself:

```bash
# 1. Build the served/judge models in Ollama
ollama pull qwen2.5:7b
ollama create switch-assistant -f Modelfile-assistant   # num_ctx 16384
ollama pull llama3.1:8b                                 # judged as switch-judge, num_ctx 8192

# 2. Run the 2x2 harness (4 arms x 34 items x 1 repeat = 136 episodes)
DOTENV_CONFIG_PATH=backend/core/.env OLLAMA_MAX_LOADED_MODELS=1 \
  pnpm --filter @switch/tests eval -- --repeats 1

# 3. Derive the paper's tables (Wilson 95% CIs, exact McNemar, memory-behaviour rates)
python3 tests/eval/analyze.py tests/eval/results/<your-run>.jsonl
```

Optional — human-agreement (Cohen's kappa) check against the LLM judge:

```bash
python3 tests/eval/analyze.py tests/eval/results/<your-run>.jsonl --kappa-sample 40
# have two independent raters fill in author1_pass/author2_pass, then:
python3 tests/eval/analyze.py <labelled-sample>.csv --kappa
```

See [`tests/eval/RUNBOOK.md`](tests/eval/RUNBOOK.md) for the arm design and item categories in full.

## Citation

Hemadharsana S, Nivetha M, Oswald Shilo A, Karthick Raja K, Sanjit P. *Switch FI*. Saveetha Engineering College.

Dataset: https://doi.org/10.17632/ggjntd2cp2.1

## License

MIT — see [`LICENSE`](LICENSE).

Team Switch.
