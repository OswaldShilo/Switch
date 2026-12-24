import { asyncRouter } from './asyncRouter.js';
import { z } from 'zod';
import { sendChatMessage } from '../chat/chatService.js';
import { requireUser } from '../auth/requireUser.js';

// DI-via-factory-function: tests inject a stub `sendMessage` here instead of mocking the
// `chatService` module, since the default `sendChatMessage` would otherwise reach for the
// real Anthropic API. Production code (router.ts) uses the default export, `chatRouter`.
// The route only needs reply + toolCalls, so injected test doubles need not build the
// eval-only fields (servedModels, turn) of ChatTurnResult.
// Earlier turns of this conversation, kept by the page. Without them, "what about 6,000?" means nothing.
const historySchema = z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(8000) })).max(20);

type SendMessageFn = (
  userId: string,
  message: string,
  opts?: Parameters<typeof sendChatMessage>[2]
) => Promise<{ reply: string; toolCalls: string[] }>;

export function createChatRouter(sendMessage: SendMessageFn = sendChatMessage) {
  const router = asyncRouter();

  router.post('/chat', requireUser, async (req, res) => {
    const { message, memory_enabled, history } = req.body as { message?: unknown; memory_enabled?: unknown; history?: unknown };
    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    if (memory_enabled !== undefined && typeof memory_enabled !== 'boolean') {
      res.status(400).json({ error: 'memory_enabled must be a boolean' });
      return;
    }
    const earlier = historySchema.safeParse(history ?? []);
    if (!earlier.success) {
      res.status(400).json({ error: 'history must be up to 20 earlier messages' });
      return;
    }
    if (sendMessage === sendChatMessage && !process.env.OPEN_ROUTER_API_KEY) {
      res.status(503).json({ error: 'Chat has no AI model key yet', code: 'CHAT_NOT_SET_UP' });
      return;
    }
    try {
      const result = await sendMessage(req.userId!, message, { memoryEnabled: memory_enabled ?? true, safeToSpend: true, history: earlier.data });
      res.json(result);
    } catch (err) {
      // Without this, an error anywhere in the LLM call or tool-handler chain
      // becomes an unhandled promise rejection, which crashes the whole
      // process (Node's default since v15) instead of just failing this request.
      console.error('POST /api/chat failed:', err);
      res.status(502).json({ error: 'Failed to reach the chat model' });
    }
  });

  return router;
}

export const chatRouter = createChatRouter();
