import type Anthropic from '@anthropic-ai/sdk';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getDemoUserId } from '../../backend/core/src/adapter/demoUser.js';
import { sendChatMessage, type AskClaudeFn } from '../../backend/core/src/chat/chatService.js';
import { buildSystemPrompt } from '../../backend/core/src/chat/systemPrompt.js';
import { db, pool } from '../../backend/core/src/db/client.js';
import { auditLog, chatMessages } from '../../backend/core/src/db/schema.js';
import { runSeed } from '../../backend/core/src/db/seed/seed.js';

function textMessage(text: string): Anthropic.Message {
  return {
    id: 'msg_test_text',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-4-5',
    content: [{ type: 'text', text }],
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  };
}

function toolUseMessage(name: string, id: string, input: unknown = {}): Anthropic.Message {
  return {
    id: 'msg_test_tool',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-4-5',
    content: [{ type: 'tool_use', id, name, input }],
    stop_reason: 'tool_use',
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  };
}

describe('sendChatMessage', () => {
  let userId: string;

  beforeAll(async () => {
    await runSeed(new Date('2026-07-20T00:00:00Z'));
    userId = await getDemoUserId();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('returns a plain text reply and persists both user and assistant chat_messages rows', async () => {
    const askClaude: AskClaudeFn = async () => textMessage('Hello, how can I help?');
    const result = await sendChatMessage(userId, 'Hi there', { askClaude });

    expect(result).toMatchObject({ reply: 'Hello, how can I help?', toolCalls: [] });
    expect(result.servedModels).toEqual(['claude-sonnet-4-5']);
    expect(result.turn).toEqual([
      { role: 'user', content: 'Hi there' },
      { role: 'assistant', content: 'Hello, how can I help?' },
    ]);

    const rows = await db.select().from(chatMessages).where(eq(chatMessages.userId, userId));
    const userRow = rows.find((r) => r.role === 'user' && r.content === 'Hi there');
    const assistantRow = rows.find((r) => r.role === 'assistant' && r.content === 'Hello, how can I help?');
    expect(userRow).toBeDefined();
    expect(assistantRow).toBeDefined();
  });

  it('runs a requested tool, reports it in toolCalls, and leaves an observable audit_log row', async () => {
    let call = 0;
    const askClaude: AskClaudeFn = async () => {
      call += 1;
      if (call === 1) return toolUseMessage('list_supported_banks', 'toolu_1', {});
      return textMessage('Here are the supported banks.');
    };

    const before = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.userId, userId), eq(auditLog.tool, 'list_supported_banks')));

    const result = await sendChatMessage(userId, 'What banks do you support?', { askClaude });

    expect(result.toolCalls).toEqual(['list_supported_banks']);
    expect(result.reply).toBe('Here are the supported banks.');

    const after = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.userId, userId), eq(auditLog.tool, 'list_supported_banks')));
    expect(after.length).toBeGreaterThan(before.length);
  });

  it('falls back to the tool-call-budget message after MAX_ROUNDS if Claude never stops requesting tools', async () => {
    let call = 0;
    const askClaude: AskClaudeFn = async () => {
      call += 1;
      return toolUseMessage('list_supported_banks', `toolu_${call}`, {});
    };

    const result = await sendChatMessage(userId, 'Keep asking forever', { askClaude });

    expect(result.reply).toBe("I wasn't able to finish that within the allotted tool-call budget — try rephrasing.");
    expect(result.toolCalls.length).toBe(5);
    expect(call).toBe(5);
  });

  it('sends SYSTEM_PROMPT (containing each of FR5\'s four rules) as the literal system param', async () => {
    let capturedSystem = '';
    const askClaude: AskClaudeFn = async (params) => {
      capturedSystem = params.system;
      return textMessage('ok');
    };

    await sendChatMessage(userId, 'test', { askClaude });

    // Exact equality against a prompt built from a separately-constructed `new Date()`
    // would be flaky (a midnight boundary between the two calls), so this checks content
    // instead: the stable rule text, and that the dynamic date line exists.
    expect(capturedSystem).toBe(buildSystemPrompt(new Date(), true));
    // The date line is dynamic (built from the real clock, not a fixed constant) —
    // without it, relative phrases like "last month" silently resolve against a guessed
    // date instead of today.
    expect(capturedSystem).toContain(`Today's date is ${new Date().toISOString().slice(0, 10)}`);
    // (a) never compute money figures in prose
    expect(capturedSystem).toContain('summarize_finances');
    expect(capturedSystem).toContain('fetch_transactions');
    // (b) always state the data period and freshness
    expect(capturedSystem).toContain('data period');
    expect(capturedSystem).toContain('freshness');
    // (c) never recommend specific securities/investment products
    expect(capturedSystem).toContain('securities');
    // (d) check recall before giving financial advice
    expect(capturedSystem).toContain('recall');
  });

  it('memoryEnabled: false sends SYSTEM_PROMPT_NO_MEMORY and strips remember/recall from the tool list', async () => {
    let capturedSystem = '';
    let capturedToolNames: string[] = [];
    const askClaude: AskClaudeFn = async (params) => {
      capturedSystem = params.system;
      capturedToolNames = params.tools.map((t) => t.name);
      return textMessage('ok');
    };

    await sendChatMessage(userId, 'test', { askClaude, memoryEnabled: false });

    expect(capturedSystem).toBe(buildSystemPrompt(new Date(), false));
    expect(capturedToolNames).not.toContain('remember');
    expect(capturedToolNames).not.toContain('recall');
  });

  it('memoryEnabled: false errors out a remember/recall tool_use instead of running it', async () => {
    let call = 0;
    const askClaude: AskClaudeFn = async () => {
      call += 1;
      if (call === 1) return toolUseMessage('recall', 'toolu_1', {});
      return textMessage('done');
    };

    const result = await sendChatMessage(userId, 'test', { askClaude, memoryEnabled: false });

    expect(result.toolCalls).toEqual(['recall']);
    expect(result.reply).toBe('done');
  });

  it('sends earlier turns of the session before the new message when history is given', async () => {
    let seen: unknown[] = [];
    const askClaude: AskClaudeFn = async ({ messages }) => {
      seen = messages;
      return textMessage('ok');
    };
    const history = [
      { role: 'user' as const, content: 'My dog is called Bruno.' },
      { role: 'assistant' as const, content: 'Noted.' },
    ];
    await sendChatMessage(userId, 'What is my dog called?', { askClaude, history });
    expect(seen).toEqual([...history, { role: 'user', content: 'What is my dog called?' }]);

    await sendChatMessage(userId, 'What is my dog called?', { askClaude });
    expect(seen).toEqual([{ role: 'user', content: 'What is my dog called?' }]);
  });

  it('returns invalid tool arguments to the model as an error instead of failing the turn', async () => {
    let call = 0;
    let toolResult = '';
    const askClaude: AskClaudeFn = async ({ messages }) => {
      call++;
      if (call === 1) {
        // metrics as a comma-joined string instead of an array: a typical small-model mistake
        return toolUseMessage('summarize_finances', 'bad1', {
          period: { from: '2026-07-01', to: '2026-07-31' },
          metrics: 'income,savings_rate',
        });
      }
      const last = messages[messages.length - 1];
      const block = (last.content as Array<{ type: string; content?: string }>)[0];
      toolResult = String(block.content);
      return textMessage('Sorry, let me answer without that.');
    };
    const result = await sendChatMessage(userId, 'What was my income in July 2026?', { askClaude });
    expect(result.reply).toBe('Sorry, let me answer without that.');
    expect(result.invalidToolCalls).toBe(1);
    expect(toolResult).toContain('INVALID_ARGUMENTS');
    expect(toolResult).toContain('metrics');
  });

  it('returns an impossible id value (e.g. "None") to the model as INVALID_ARGUMENTS', async () => {
    let call = 0;
    let toolResult = '';
    const askClaude: AskClaudeFn = async ({ messages }) => {
      call++;
      if (call === 1) {
        return toolUseMessage('fetch_transactions', 'bad2', { account_id: 'None' });
      }
      const last = messages[messages.length - 1];
      toolResult = String((last.content as Array<{ content?: string }>)[0].content);
      return textMessage('ok');
    };
    const result = await sendChatMessage(userId, 'Show my transactions', { askClaude });
    expect(result.reply).toBe('ok');
    expect(result.invalidToolCalls).toBe(1);
    expect(toolResult).toContain('INVALID_ARGUMENTS');
  });
});
