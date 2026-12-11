import 'dotenv/config';
import OpenAI from 'openai';

// The judge must come from a different model family than the assistant (the assistant is
// Claude via OpenRouter), to limit self-preference bias. Override with JUDGE_MODEL.
// No fallback list: if this model is unavailable the call fails and the episode is retried
// or marked invalid, rather than being graded silently by a different model.
export const JUDGE_MODEL = process.env.JUDGE_MODEL ?? 'openai/gpt-4.1-mini';

export interface JudgeVerdict {
  pass: boolean;
  reasoning: string;
  servedModel: string;
}

export async function judgeReply(reply: string, rubric: string): Promise<JudgeVerdict> {
  const client = new OpenAI({
    apiKey: process.env.OPEN_ROUTER_API_KEY,
    baseURL: process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
  });

  const completion = await client.chat.completions.create({
    model: JUDGE_MODEL,
    max_tokens: 256,
    temperature: 0,
    messages: [
      {
        role: 'user',
        content:
          `You are grading a single AI assistant reply against a pass/fail rubric.\n\n` +
          `Rubric: ${rubric}\n\n` +
          `Reply to grade:\n"""${reply}"""\n\n` +
          `Return only a JSON object: {"pass": true|false, "reasoning": "<one sentence>"}.`,
      },
    ],
  });

  let text = completion.choices[0].message.content ?? '{}';
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) text = fenced[1].trim();
  const brace = text.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(brace ? brace[0] : text) as { pass: boolean; reasoning: string };
  return { pass: Boolean(parsed.pass), reasoning: parsed.reasoning ?? '', servedModel: completion.model };
}

// Backwards-compatible name used by older callers/tests.
export async function judgePreference(reply: string, rubric: string): Promise<{ pass: boolean; reasoning: string }> {
  const v = await judgeReply(reply, rubric);
  return { pass: v.pass, reasoning: v.reasoning };
}
