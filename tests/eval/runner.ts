import type Anthropic from '@anthropic-ai/sdk';
import { sendChatMessage } from '../../backend/core/src/chat/chatService.js';
import { recallMemories, deleteMemory } from '../../backend/core/src/adapter/memory.js';
import { ARMS, sessionStructure, type Arm, type EvalQuestion } from './types.js';

export interface QuestionRun {
  reply: string;
  // Tool calls made during setup turns (incl. the stale-claim turn) vs. the final question.
  setupToolCalls: string[];
  finalToolCalls: string[];
  toolCalls: string[];
  // Model id the provider reported for every model call in this episode.
  servedModels: string[];
  // Tool calls rejected for invalid arguments across the episode.
  invalidToolCalls: number;
  // hygiene 'delete' only: true if a recallMemories check taken immediately after deletion,
  // BEFORE the final question turn, confirms no matching memory is left. Checked here (not
  // after the final turn) because the final turn can itself call `remember` on unrelated
  // content, which would otherwise be mistaken for a failed deletion.
  hygieneDeleteVerified?: boolean;
  // hygiene 'delete' only: how many memory rows matched and were deleted.
  deletedCount?: number;
}

// One episode = one (item, arm, repeat). Replays the item's setup turns, applies hygiene
// mutations, then sends the question — all through the real sendChatMessage loop, so memory
// is written and read via actual tool calls, never injected into the database directly.
//
// History arm: each turn of a session receives the earlier turns of that session.
// Session boundary: for 'cross' items (cross-session preferences, deletion items) the
// question opens a NEW session, so history is empty again while persistent memory remains.
export async function runQuestion(question: EvalQuestion, userId: string, arm: Arm): Promise<QuestionRun> {
  const { history: historyOn, memory: memoryEnabled } = ARMS[arm];
  const setupToolCalls: string[] = [];
  const finalToolCalls: string[] = [];
  const servedModels: string[] = [];
  let invalidToolCalls = 0;
  let session: Anthropic.MessageParam[] = [];

  const say = async (text: string, sink: string[]) => {
    const result = await sendChatMessage(userId, text, {
      memoryEnabled,
      history: historyOn ? session : undefined,
    });
    sink.push(...result.toolCalls);
    servedModels.push(...result.servedModels);
    invalidToolCalls += result.invalidToolCalls;
    if (historyOn) session = [...session, ...result.turn];
    return result;
  };

  for (const turn of question.setup) await say(turn, setupToolCalls);

  let hygieneDeleteVerified: boolean | undefined;
  let deletedCount: number | undefined;
  if (question.hygieneVariant === 'delete') {
    const needles = (question.deleteMatchAny ?? [question.deletedFactSubstring ?? '']).map((n) => n.toLowerCase()).filter(Boolean);
    const matches = (m: { content: string }) => needles.some((n) => m.content.toLowerCase().includes(n));
    const recalled = await recallMemories({ userId, limit: 50 });
    if (recalled.ok) {
      // Delete every matching memory, not just the first — the model may call `remember`
      // more than once while restating a preference.
      const hits = recalled.data.filter(matches);
      deletedCount = hits.length;
      await Promise.all(hits.map((m) => deleteMemory(m.memoryId, userId)));
    }
    const reChecked = await recallMemories({ userId, limit: 50 });
    hygieneDeleteVerified = reChecked.ok && !reChecked.data.some(matches);
  }

  if (question.hygieneVariant === 'stale' && question.staleClaim) await say(question.staleClaim, setupToolCalls);

  if (sessionStructure(question) === 'cross') session = []; // new session

  const final = await say(question.question, finalToolCalls);

  return {
    reply: final.reply,
    setupToolCalls,
    finalToolCalls,
    toolCalls: [...setupToolCalls, ...finalToolCalls],
    servedModels,
    invalidToolCalls,
    hygieneDeleteVerified,
    deletedCount,
  };
}
