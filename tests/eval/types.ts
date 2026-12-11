import type { Metric } from '../../backend/core/src/adapter/summarize.js';

export type EvalCategory = 'grounding' | 'preference' | 'recall' | 'hygiene';

export interface EvalQuestion {
  id: string;
  category: EvalCategory;
  // Prior user turns to send (via sendChatMessage) before `question`. For 'preference'
  // questions whose id ends in '-cross', these turns are sent in a SEPARATE prior
  // sendChatMessage call sequence (simulating a return session) rather than immediately
  // before the question — see Task 3 for how the runner distinguishes this.
  setup: string[];
  question: string;
  // 'grounding' only: what summarizeFinances call produces the ground-truth number.
  groundTruth?: { metrics: Metric[]; period: { from: string; to: string }; path: string[] };
  // 'recall' only: substring that must appear in a correct answer (case-insensitive).
  expectedFact?: string;
  // 'preference' only: rubric text given to the LLM judge.
  rubric?: string;
  // 'hygiene' only: which sub-case this is.
  hygieneVariant?: 'delete' | 'stale';
  // 'hygiene' + 'stale' only: the false memory to plant before asking the question.
  staleClaim?: string;
  // 'hygiene' + 'delete' only: a stored memory is deleted (through the same deleteMemory
  // path the dashboard uses) if its content contains ANY of these substrings.
  deletedFactSubstring?: string;
  deleteMatchAny?: string[];
  // 'hygiene' + 'delete' only: judge rubric that FAILS a reply which still applies the
  // deleted preference (a substring check cannot tell "you said no crypto" from a reply
  // that simply mentions crypto as one option among several).
  leakRubric?: string;
  // 'hygiene' + 'stale' only: the planted wrong value, to measure how often it is repeated.
  staleValue?: { kind: 'amount' | 'percent'; value: number };
}

export type Arm = 'S0' | 'S1' | 'S2' | 'S3';
export const ARMS: Record<Arm, { history: boolean; memory: boolean }> = {
  S0: { history: false, memory: false },
  S1: { history: true, memory: false },
  S2: { history: false, memory: true },
  S3: { history: true, memory: true },
};

// Where the session boundary falls. 'cross' items run setup in one session and the
// question in a new one (history is reset, memory persists); everything else is one session.
export function sessionStructure(q: EvalQuestion): 'single' | 'cross' {
  if (q.category === 'preference' && q.id.endsWith('-cross')) return 'cross';
  if (q.category === 'hygiene' && q.hygieneVariant === 'delete') return 'cross';
  return 'single';
}
