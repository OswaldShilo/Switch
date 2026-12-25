import type Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { ZodError } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { db } from '../db/client.js';
import { chatMessages } from '../db/schema.js';
import { OPENROUTER_MODELS, withFallbacks } from '../llm/models.js';
import { CHAT_TOOLS } from './toolRegistry.js';
import { nextCheck, SAFE_TO_SPEND_PROMPT, SAFE_TO_SPEND_TOOLS, type ChatCheck } from './safeToSpendTools.js';
import { buildSystemPrompt } from './systemPrompt.js';

const MEMORY_TOOL_NAMES = new Set(['remember', 'recall']);

export type AskClaudeFn = (params: {
  system: string;
  messages: Anthropic.MessageParam[];
  tools: Anthropic.Tool[];
}) => Promise<Anthropic.Message>;

// No Anthropic API key available for this deployment, so the model is called
// through OpenRouter's OpenAI-compatible chat completions API instead. The
// rest of sendChatMessage's loop still speaks in Anthropic's Message/tool_use
// shapes (that's the AskClaudeFn boundary tests already inject a stub through),
// so this function's only job is translating in and back out.
export const askClaudeWithOpenRouter: AskClaudeFn = async ({ system, messages, tools }) => {
  const client = new OpenAI({
    apiKey: process.env.OPEN_ROUTER_API_KEY,
    baseURL: process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
  });

  const openAiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [{ role: 'system', content: system }];
  for (const m of messages) {
    if (typeof m.content === 'string') {
      openAiMessages.push({ role: m.role, content: m.content });
      continue;
    }
    if (m.role === 'assistant') {
      const text = m.content
        .filter((b): b is Anthropic.TextBlockParam => b.type === 'text')
        .map((b) => b.text)
        .join('');
      const toolUses = m.content.filter((b): b is Anthropic.ToolUseBlockParam => b.type === 'tool_use');
      openAiMessages.push({
        role: 'assistant',
        content: text || null,
        // OpenAI/OpenRouter rejects an empty tool_calls array, so only include
        // the field at all when there's at least one tool_use block to report.
        ...(toolUses.length > 0
          ? {
              tool_calls: toolUses.map((t) => ({
                id: t.id,
                type: 'function' as const,
                function: { name: t.name, arguments: JSON.stringify(t.input) },
              })),
            }
          : {}),
      });
      continue;
    }
    for (const block of m.content as Anthropic.ToolResultBlockParam[]) {
      openAiMessages.push({
        role: 'tool',
        tool_call_id: block.tool_use_id,
        content: typeof block.content === 'string' ? block.content : JSON.stringify(block.content ?? ''),
      });
    }
  }

  const openAiTools: OpenAI.Chat.ChatCompletionTool[] = tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema as Record<string, unknown>,
    },
  }));

  // Evaluation runs set LLM_STRICT_MODEL=1 so that only OPENROUTER_MODELS[0] may answer
  // (no silent fallback to another model mid-run) and LLM_TEMPERATURE=0. The served model
  // id is returned on every call either way, so a run can verify what actually answered.
  const strict = process.env.LLM_STRICT_MODEL === '1';
  const temperature = process.env.LLM_TEMPERATURE !== undefined ? Number(process.env.LLM_TEMPERATURE) : undefined;
  const completion = await client.chat.completions.create({
    ...(strict ? { model: process.env.CHAT_MODEL ?? OPENROUTER_MODELS[0] } : withFallbacks(process.env.CHAT_MODEL)),
    // Room for a long list of bills, and for models that think first. Evaluation runs keep the limit they were published with.
    max_tokens: strict ? 1024 : 4096,
    messages: openAiMessages,
    tools: openAiTools,
    ...(temperature !== undefined ? { temperature } : {}),
  });

  // OpenRouter can report a provider's failure in the body of a 200 response.
  const choice = completion.choices?.[0]?.message;
  if (!choice) {
    const { error } = completion as unknown as { error?: { message?: string } };
    throw new Error(`OpenRouter returned no answer: ${error?.message ?? 'no reason given'}`);
  }
  const content: Anthropic.ContentBlock[] = [];
  if (choice.content) {
    content.push({ type: 'text', text: choice.content });
  }
  for (const call of choice.tool_calls ?? []) {
    if (call.type !== 'function') continue;
    content.push({
      type: 'tool_use',
      id: call.id,
      name: call.function.name,
      input: parseToolArguments(call.function.arguments),
    });
  }

  return {
    id: completion.id,
    type: 'message',
    role: 'assistant',
    model: completion.model,
    content,
    stop_reason: choice.tool_calls?.length ? 'tool_use' : 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: completion.usage?.prompt_tokens ?? 0,
      output_tokens: completion.usage?.completion_tokens ?? 0,
    },
  } as Anthropic.Message;
};

const MAX_ROUNDS = 5;

// Malformed JSON from the model must not crash the turn: it is passed on as a marker the
// tool loop turns into an INVALID_ARGUMENTS tool error the model can correct.
const INVALID_JSON = '__invalid_json__';
function parseToolArguments(raw: string | undefined): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : { [INVALID_JSON]: raw };
  } catch {
    return { [INVALID_JSON]: raw };
  }
}

// node-postgres puts the SQLSTATE on the error; drizzle may wrap it in `cause`.
function pgErrorCode(err: unknown): string | undefined {
  const e = err as { code?: unknown; cause?: { code?: unknown } } | null;
  const code = e?.code ?? e?.cause?.code;
  return typeof code === 'string' ? code : undefined;
}
function pgErrorMessage(err: unknown): string {
  const e = err as { message?: string; cause?: { message?: string } } | null;
  return (e?.cause?.message ?? e?.message ?? 'invalid value').slice(0, 160);
}

// Runs a tool and turns argument problems into an ordinary tool error. The tool boundary
// stays strict (nothing is coerced or guessed); the model just gets a readable error back
// and can retry within the round limit, as it would on any other failed tool call.
async function runTool(
  tool: (typeof CHAT_TOOLS)[number] | undefined,
  name: string,
  userId: string,
  input: unknown
): Promise<{ ok: true; data: unknown } | { ok: false; error: { code: string; message: string } }> {
  if (!tool) return { ok: false, error: { code: 'UNKNOWN_TOOL', message: name } };
  if (input && typeof input === 'object' && INVALID_JSON in input) {
    return { ok: false, error: { code: 'INVALID_ARGUMENTS', message: 'Tool arguments were not valid JSON.' } };
  }
  try {
    return (await tool.handler(userId, input)) as { ok: true; data: unknown } | { ok: false; error: { code: string; message: string } };
  } catch (err) {
    if (err instanceof ZodError) {
      const message = err.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
      return { ok: false, error: { code: 'INVALID_ARGUMENTS', message } };
    }
    // A well-typed string can still be an impossible value: "None" as an account id, "July
    // 2026" as a date. Postgres rejects those with a class-22 "data exception" (22P02 invalid
    // text representation, 22007 invalid datetime format, ...). Treat them like schema errors.
    const code = pgErrorCode(err);
    if (code && code.startsWith('22')) {
      return {
        ok: false,
        error: { code: 'INVALID_ARGUMENTS', message: `An argument has an invalid value (${pgErrorMessage(err)}). Use ids returned by earlier tool calls and dates as YYYY-MM-DD.` },
      };
    }
    throw err;
  }
}

export interface ChatTurnResult {
  reply: string;
  toolCalls: string[];
  // Model id reported by the provider for every model call made during this turn.
  servedModels: string[];
  // Tool calls rejected because their arguments failed schema validation (returned to the
  // model as INVALID_ARGUMENTS errors, not executed).
  invalidToolCalls: number;
  // This turn as plain text, ready to append to `history` for the next turn of the same
  // session (tool calls/results are not carried over, only what the user saw).
  turn: Anthropic.MessageParam[];
  // The safe-to-spend figure behind this answer, straight from the calculation. Only set when
  // the turn worked one out, so the page can show it whatever the model wrote.
  check?: ChatCheck;
}

export async function sendChatMessage(
  userId: string,
  message: string,
  // history: earlier turns of the CURRENT session (user/assistant text). Omit it for a
  // stateless turn — that is the "no history" arm of the evaluation.
  // safeToSpend: adds the "can I afford this?" tools and their prompt. Off by default so the
  // paper's evaluation, which calls this function directly, is unchanged; the app turns it on.
  opts: { askClaude?: AskClaudeFn; memoryEnabled?: boolean; history?: Anthropic.MessageParam[]; safeToSpend?: boolean } = {}
): Promise<ChatTurnResult> {
  const askClaude = opts.askClaude ?? askClaudeWithOpenRouter;
  const memoryEnabled = opts.memoryEnabled ?? true;
  // The app dates everything by India's calendar, which is a day ahead of UTC from 00:00 to 05:30 IST.
  const now = opts.safeToSpend ? new Date(Date.now() + 5.5 * 3_600_000) : new Date();
  const systemPrompt = buildSystemPrompt(now, memoryEnabled) + (opts.safeToSpend ? SAFE_TO_SPEND_PROMPT : '');
  const baseTools = memoryEnabled ? CHAT_TOOLS : CHAT_TOOLS.filter((t) => !MEMORY_TOOL_NAMES.has(t.name));
  const chatTools = opts.safeToSpend ? [...baseTools, ...SAFE_TO_SPEND_TOOLS] : baseTools;
  const tools: Anthropic.Tool[] = chatTools.map((t) => ({
    name: t.name,
    description: t.description,
    // zod-to-json-schema's output is a plain JSON Schema object; Anthropic's Tool.InputSchema
    // is a structurally compatible (looser) shape, so this cast is safe.
    input_schema: zodToJsonSchema(t.inputSchema) as unknown as Anthropic.Tool.InputSchema,
  }));

  await db.insert(chatMessages).values({ userId, role: 'user', content: message });

  const history: Anthropic.MessageParam[] = [...(opts.history ?? []), { role: 'user', content: message }];
  const toolCalls: string[] = [];
  const servedModels: string[] = [];
  let invalidToolCalls = 0;
  let check: ChatCheck | undefined;
  const done = (reply: string): ChatTurnResult => ({
    reply,
    toolCalls,
    servedModels,
    invalidToolCalls,
    ...(check ? { check } : {}),
    turn: [
      { role: 'user', content: message },
      { role: 'assistant', content: reply || '(no reply)' },
    ],
  });

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await askClaude({ system: systemPrompt, messages: history, tools });
    servedModels.push(response.model);
    const textParts = response.content.filter((b): b is Anthropic.TextBlock => b.type === 'text');
    const toolUses = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');

    if (toolUses.length === 0) {
      const reply = textParts.map((b) => b.text).join('');
      await db.insert(chatMessages).values({
        userId,
        role: 'assistant',
        content: reply,
        toolCallsJson: toolCalls,
      });
      return done(reply);
    }

    history.push({ role: 'assistant', content: response.content });
    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const use of toolUses) {
      const tool = chatTools.find((t) => t.name === use.name);
      const result = await runTool(tool, use.name, userId, use.input);
      if (!result.ok && result.error.code === 'INVALID_ARGUMENTS') invalidToolCalls++;
      if (result.ok) check = nextCheck(check, use.name, result.data);
      toolCalls.push(use.name);
      toolResults.push({
        type: 'tool_result',
        tool_use_id: use.id,
        content: JSON.stringify(result.ok ? result.data : result.error),
        is_error: !result.ok,
      });
    }
    history.push({ role: 'user', content: toolResults });
  }

  const reply = "I wasn't able to finish that within the allotted tool-call budget — try rephrasing.";
  await db.insert(chatMessages).values({ userId, role: 'assistant', content: reply, toolCallsJson: toolCalls });
  return done(reply);
}
