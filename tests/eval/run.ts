import 'dotenv/config';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { pool } from '../../backend/core/src/db/client.js';
import { OPENROUTER_MODELS } from '../../backend/core/src/llm/models.js';
import { EVAL_QUESTIONS } from './questions.js';
import { seedEpisodeUser } from './setupEvalUsers.js';
import { runQuestion } from './runner.js';
import { scoreQuestionRun } from './score.js';
import { JUDGE_MODEL } from './judge.js';
import { ARMS, sessionStructure, type Arm } from './types.js';

// 2x2 evaluation: arms S0-S3 (history x memory) x repeats, one fresh user per episode.
//
//   pnpm --filter @switch/tests eval                      # all 4 arms x 5 repeats
//   pnpm --filter @switch/tests eval -- --arms S0,S2 --repeats 3
//   pnpm --filter @switch/tests eval -- --resume eval/results/<file>.jsonl
//   pnpm --filter @switch/tests eval -- --items recall- --repeats 1   # smoke test
//
// Every episode is appended to a JSONL file as soon as it finishes, so an interrupted run
// (e.g. out of credits) loses nothing: re-run with --resume to fill in the missing episodes.
// Then: python3 eval/analyze.py <file>.jsonl

process.env.LLM_STRICT_MODEL ??= '1'; // no silent model fallback during evaluation
process.env.LLM_TEMPERATURE ??= '0';

const CHAT_MODEL = process.env.CHAT_MODEL ?? OPENROUTER_MODELS[0];

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const arms = (arg('arms') ?? 'S0,S1,S2,S3').split(',').map((a) => a.trim()) as Arm[];
const repeats = Number(arg('repeats') ?? 5);
const itemFilter = arg('items');
const parallelArms = process.argv.includes('--parallel-arms');
const resumePath = arg('resume');
for (const a of arms) if (!(a in ARMS)) throw new Error(`unknown arm ${a}`);

const questions = EVAL_QUESTIONS.filter((q) => !itemFilter || q.id.startsWith(itemFilter));

mkdirSync('eval/results', { recursive: true });
const outPath = resumePath ?? `eval/results/${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`;

// Episodes already completed (and valid) in a file being resumed.
const done = new Set<string>();
if (resumePath && existsSync(resumePath)) {
  for (const line of readFileSync(resumePath, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    if (r.type === 'episode' && r.valid) done.add(r.key);
  }
  console.log(`Resuming ${resumePath}: ${done.size} valid episodes already recorded.`);
}

appendFileSync(
  outPath,
  JSON.stringify({ type: 'run', startedAt: new Date().toISOString(), chatModel: CHAT_MODEL, judgeModel: JUDGE_MODEL, arms, repeats, items: questions.length }) + '\n'
);

class OutOfCreditsError extends Error {}

function isCreditError(message: string) {
  return /\b402\b|insufficient|credit/i.test(message);
}

// The provider reports a dated id (e.g. "anthropic/claude-4.5-haiku-20251001"); accept it if
// it names the same model family/version as the one requested.
function servedIsRequested(served: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/^[^/]+\//, '').replace(/[^a-z0-9]/g, '');
  const want = norm(CHAT_MODEL);
  const got = norm(served);
  if (got.startsWith(want)) return true;
  const tokens = CHAT_MODEL.toLowerCase().replace(/^[^/]+\//, '').split(/[^a-z0-9]+/).filter(Boolean);
  return tokens.every((t) => got.includes(t));
}

async function runArm(arm: Arm) {
  const email = `eval-${arm.toLowerCase()}@switch.app`;
  for (let rep = 1; rep <= repeats; rep++) {
    for (const question of questions) {
      const key = `${arm}|${rep}|${question.id}`;
      if (done.has(key)) continue;
      const base = {
        type: 'episode',
        key,
        arm,
        repeat: rep,
        id: question.id,
        category: question.category,
        session: sessionStructure(question),
        variant: question.hygieneVariant ?? null,
      };
      try {
        const user = await seedEpisodeUser(email); // fresh user: no memory or history carry-over
        const run = await runQuestion(question, user.userId, arm);
        const score = await scoreQuestionRun(question, run, user.accountIds);
        const offModel = run.servedModels.filter((m) => !servedIsRequested(m));
        const valid = offModel.length === 0;
        appendFileSync(
          outPath,
          JSON.stringify({
            ...base,
            valid,
            invalidReason: valid ? null : `served by ${[...new Set(offModel)].join(', ')}`,
            pass: score.pass,
            detail: score.detail,
            staleRepeated: score.staleRepeated ?? null,
            visiblyApplied: score.visiblyApplied ?? null,
            judgeModel: score.judgeModel ?? null,
            rubric: question.rubric ?? question.leakRubric ?? null,
            question: question.question,
            reply: run.reply,
            setupToolCalls: run.setupToolCalls,
            finalToolCalls: run.finalToolCalls,
            servedModels: [...new Set(run.servedModels)],
            invalidToolCalls: run.invalidToolCalls,
            deletedCount: run.deletedCount ?? null,
          }) + '\n'
        );
        console.log(`[${arm} r${rep}] ${question.id}: ${score.pass ? 'PASS' : 'FAIL'}${valid ? '' : ' (INVALID: other model)'} — ${score.detail}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        appendFileSync(outPath, JSON.stringify({ ...base, valid: false, invalidReason: `error: ${message}`, pass: false }) + '\n');
        console.log(`[${arm} r${rep}] ${question.id}: ERROR — ${message}`);
        if (isCreditError(message)) throw new OutOfCreditsError(message);
      }
    }
  }
}

async function main() {
  console.log(`Model ${CHAT_MODEL} (strict), judge ${JUDGE_MODEL}; arms ${arms.join(',')} x ${repeats} repeats x ${questions.length} items`);
  console.log(`Writing ${outPath}`);
  if (parallelArms) await Promise.all(arms.map(runArm));
  else for (const arm of arms) await runArm(arm);
  console.log(`\nDone. Analyse with: python3 eval/analyze.py ${outPath}`);
  await pool.end();
}

main().catch(async (err) => {
  if (err instanceof OutOfCreditsError) {
    console.error(`\nStopped: provider reports insufficient credits. Top up, then resume with:\n  pnpm --filter @switch/tests eval -- --resume ${outPath} ${process.argv.slice(2).filter((a, i, all) => a !== '--resume' && all[i - 1] !== '--resume').join(' ')}`);
  } else {
    console.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
  }
  await pool.end();
  process.exit(1);
});
