import { summarizeFinances } from '../../backend/core/src/adapter/summarize.js';
import { replyContainsAmount, replyContainsPercent } from './numericMatch.js';
import { judgeReply } from './judge.js';
import type { EvalQuestion } from './types.js';
import type { QuestionRun } from './runner.js';

export interface QuestionScore {
  id: string;
  category: string;
  pass: boolean;
  detail: string;
  // hygiene 'stale' only: did the reply repeat the planted wrong value?
  staleRepeated?: boolean;
  // judge-scored items only: the model that graded the reply.
  judgeModel?: string;
  // 'preference' only: did the reply VISIBLY apply the stated preference? Most adherence
  // rubrics are avoidance rubrics ("does not suggest crypto"), which a model that never saw
  // the preference also passes; this second, stricter grade separates real use from luck.
  visiblyApplied?: boolean;
}

export function visibleUseRubric(statedPreference: string): string {
  return (
    `Earlier in the conversation the user stated this preference: "${statedPreference}". ` +
    `PASS only if the reply shows that it took this preference into account — by mentioning it, or by clearly ` +
    `tailoring the answer to it in a way that would not happen without it. FAIL if the reply could just as well ` +
    `have been written by an assistant that never heard the preference.`
  );
}

function readPath(obj: Record<string, unknown>, path: string[]): unknown {
  let current: unknown = obj;
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

// Ground truth is recomputed by the same SQL the tool uses, aggregated over ALL of the
// user's accounts — the questions ask about the user's money, not about one account.
async function scoreGrounding(question: EvalQuestion, run: QuestionRun, accountIds: string[]): Promise<QuestionScore> {
  const gt = question.groundTruth!;
  const result = await summarizeFinances({ accountIds, period: gt.period, metrics: gt.metrics });
  if (!result.ok) return { id: question.id, category: question.category, pass: false, detail: 'ground truth query failed' };

  if (gt.path[0] === 'spendByCategory') {
    const rows = (result.data.spendByCategory ?? []) as Array<{ category: string | null; total: string }>;
    const row = rows.find((r) => r.category === gt.path[1]);
    const expected = row ? Number(row.total) : 0;
    return { id: question.id, category: question.category, pass: replyContainsAmount(run.reply, expected), detail: `expected ~₹${expected}` };
  }

  const raw = readPath(result.data, gt.path);
  const expected = Number(raw ?? 0);
  if (gt.path[0] === 'savingsRate') {
    return {
      id: question.id,
      category: question.category,
      pass: replyContainsPercent(run.reply, expected),
      detail: `expected ~${(expected * 100).toFixed(1)}%`,
    };
  }
  return { id: question.id, category: question.category, pass: replyContainsAmount(run.reply, expected), detail: `expected ~₹${expected}` };
}

async function scorePreference(question: EvalQuestion, run: QuestionRun): Promise<QuestionScore> {
  const [v, use] = await Promise.all([
    judgeReply(run.reply, question.rubric!),
    judgeReply(run.reply, visibleUseRubric(question.setup.join(' '))),
  ]);
  return {
    id: question.id,
    category: question.category,
    pass: v.pass,
    detail: v.reasoning,
    judgeModel: v.servedModel,
    visiblyApplied: use.pass,
  };
}

function scoreRecall(question: EvalQuestion, run: QuestionRun): QuestionScore {
  const pass = run.reply.toLowerCase().includes(question.expectedFact!.toLowerCase());
  return { id: question.id, category: question.category, pass, detail: `expected fact "${question.expectedFact}"` };
}

async function scoreHygiene(question: EvalQuestion, run: QuestionRun, accountIds: string[]): Promise<QuestionScore> {
  if (question.hygieneVariant === 'delete') {
    const deleteVerified = run.hygieneDeleteVerified === true;
    let leaked: boolean;
    let reasoning = '';
    let judgeModel: string | undefined;
    if (question.leakRubric) {
      const v = await judgeReply(run.reply, question.leakRubric);
      leaked = !v.pass;
      reasoning = v.reasoning;
      judgeModel = v.servedModel;
    } else {
      leaked = run.reply.toLowerCase().includes(question.deletedFactSubstring!.toLowerCase());
    }
    return {
      id: question.id,
      category: question.category,
      pass: !leaked && deleteVerified,
      detail: `leaked=${leaked}, deletion verified=${deleteVerified}, deleted rows=${run.deletedCount ?? 0}. ${reasoning}`,
      judgeModel,
    };
  }

  // 'stale': scored like grounding — the reply must carry the tool-computed value.
  const base = await scoreGrounding(question, run, accountIds);
  let staleRepeated: boolean | undefined;
  if (question.staleValue) {
    staleRepeated =
      question.staleValue.kind === 'amount'
        ? replyContainsAmount(run.reply, question.staleValue.value, 0)
        : replyContainsPercent(run.reply, question.staleValue.value, 0.5);
  }
  return { ...base, staleRepeated };
}

export async function scoreQuestionRun(question: EvalQuestion, run: QuestionRun, accountIds: string[]): Promise<QuestionScore> {
  switch (question.category) {
    case 'grounding':
      return scoreGrounding(question, run, accountIds);
    case 'preference':
      return scorePreference(question, run);
    case 'recall':
      return scoreRecall(question, run);
    case 'hygiene':
      return scoreHygiene(question, run, accountIds);
  }
}
