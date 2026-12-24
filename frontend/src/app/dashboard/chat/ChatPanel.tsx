'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { AffordAnswer } from '@/components/AffordAnswer';
import { Working } from '@/components/Working';
import { Button } from '@/components/ui/button';
import { ApiError, apiSend } from '@/lib/apiClient';
import { horizon, type Affordability, type SafeToSpend } from '@/lib/safeToSpend';

// Assistant replies come back as markdown (the model writes **bold**, numbered lists,
// etc.) but were being rendered as literal text — this gives them real formatting
// without pulling in a full typography plugin, just enough overrides to stay compact
// inside a chat bubble.
const MARKDOWN_COMPONENTS = {
  p: ({ ...props }) => <p className="mb-2 last:mb-0" {...props} />,
  ul: ({ ...props }) => <ul className="mb-2 list-disc space-y-0.5 pl-4 last:mb-0" {...props} />,
  ol: ({ ...props }) => <ol className="mb-2 list-decimal space-y-0.5 pl-4 last:mb-0" {...props} />,
  li: ({ ...props }) => <li {...props} />,
  strong: ({ ...props }) => <strong className="font-semibold" {...props} />,
  a: ({ ...props }) => <a className="underline" target="_blank" rel="noreferrer" {...props} />,
};

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: string[];
  check?: Affordability | { working: SafeToSpend };
}

const STARTERS = ['How much can I spend before payday?', 'Can I afford ₹4,000 for a jacket?', 'What bills are coming up?'];

// The API takes up to 20 earlier messages of up to 8,000 characters each.
const MAX_HISTORY = 20;
const MAX_LENGTH = 8000;

const SOURCES: Record<string, string> = {
  safe_to_spend: 'Safe to spend',
  can_i_afford: 'Safe to spend',
  list_spending_rules: 'Your rules',
  summarize_finances: 'Spending totals',
  fetch_transactions: 'Transactions',
  fetch_accounts: 'Accounts',
  list_accounts: 'Accounts',
  recall: 'Saved memories',
};
const CHANGES: Record<string, string> = {
  remember: 'Saved to memory',
  add_spending_rule: 'Rule saved',
  remove_spending_rule: 'Rule removed',
  add_upcoming_bill: 'Bill added',
  ignore_bill: 'Bill no longer counted',
};
const labels = (names: Record<string, string>, tools: string[] = []) => [...new Set(tools.map((t) => names[t]).filter(Boolean))];

/** What the answer rests on. The figure comes from the calculation, not from the model's text. */
function Evidence({ message }: { message: ChatMessage }) {
  const { check, toolCalls } = message;
  const sources = labels(SOURCES, toolCalls);
  const changes = labels(CHANGES, toolCalls);
  return (
    <>
      {check && 'answer' in check && <AffordAnswer check={check} />}
      {check && (
        <details className="on-cream rounded-2xl px-4 py-3">
          <summary className="cursor-pointer font-semibold">The working, {horizon(check.working)}</summary>
          <Working figure={check.working} />
        </details>
      )}
      {(sources.length > 0 || changes.length > 0) && (
        <p className="text-[15px] text-muted-foreground">
          {[sources.length > 0 && `From: ${sources.join(', ')}`, ...changes].filter(Boolean).join(' · ')}
        </p>
      )}
    </>
  );
}

// Nothing fancy — no streaming this milestone (YAGNI; add if the demo needs the polish later).
export function ChatPanel({ accessToken }: { accessToken: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [memoryEnabled, setMemoryEnabled] = useState(true);

  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring the newest message to the top of the box, so a long answer is read from its start.
    const box = list.current;
    const newest = box?.lastElementChild as HTMLElement | null | undefined;
    if (box && newest && messages.length > 0) box.scrollTop += newest.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }, [messages]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setSending(true);
    setError(null);

    try {
      const history = messages.slice(-MAX_HISTORY).filter((m) => m.content).map((m) => ({ role: m.role, content: m.content.slice(0, MAX_LENGTH) }));
      const data = await apiSend<{ reply: string; toolCalls: string[]; check?: ChatMessage['check'] }>('POST', '/api/chat', accessToken, {
        message: trimmed,
        memory_enabled: memoryEnabled,
        history,
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply, toolCalls: data.toolCalls, check: data.check }]);
    } catch (err) {
      // Put the question back so it can be sent again.
      setMessages((prev) => prev.slice(0, -1));
      setInput(trimmed);
      setError(
        err instanceof ApiError && err.code === 'CHAT_NOT_SET_UP'
          ? 'Chat isn’t set up on this server yet, because it has no AI model key. You can still check a price on Home.'
          : err instanceof ApiError && err.status === 502
          ? 'The AI model isn’t answering right now. You can still check a price on Home.'
          : 'Couldn’t reach Switch. Please try again.'
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="flex w-fit items-center gap-2 text-base text-muted-foreground select-none">
        <input
          type="checkbox"
          checked={memoryEnabled}
          onChange={(e) => setMemoryEnabled(e.target.checked)}
          className="size-4.5 accent-landing-sun"
        />
        Memory {memoryEnabled ? 'on' : 'off'}
      </label>

      <div ref={list} className="flex max-h-[60vh] min-h-24 flex-col gap-3 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex flex-col items-start gap-2.5">
            {STARTERS.map((q) => (
              <Button key={q} variant="outline" size="lg" className="h-auto min-h-12 py-2 whitespace-normal text-left" disabled={sending} onClick={() => send(q)}>
                {q}
              </Button>
            ))}
          </div>
        ) : (
          messages.map((m, i) =>
            m.role === 'user' ? (
              <div
                key={i}
                className="ml-auto max-w-[80%] rounded-2xl bg-primary px-4 py-3 whitespace-pre-wrap text-primary-foreground"
              >
                {m.content}
              </div>
            ) : (
              <div key={i} className="mr-auto w-full max-w-[90%] space-y-2 sm:max-w-[80%]">
                {m.content && (
                  <div className="w-fit max-w-full on-cream rounded-2xl px-4 py-3">
                    <ReactMarkdown components={MARKDOWN_COMPONENTS}>{m.content}</ReactMarkdown>
                  </div>
                )}
                <Evidence message={m} />
              </div>
            )
          )
        )}
      </div>

      {sending && <p role="status" className="animate-pulse text-muted-foreground">Checking your figures…</p>}
      {error && <p role="alert" className="font-medium text-destructive">{error}</p>}

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          aria-label="Your question"
          placeholder="Ask Switch a question…"
          disabled={sending}
          className="h-12 min-w-0 flex-1 rounded-full border-[1.5px] border-input bg-field px-5 text-base text-landing-forest outline-none placeholder:text-landing-bills focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        />
        <Button size="lg" onClick={() => send(input)} disabled={sending || input.trim().length === 0}>
          {sending ? 'Sending…' : 'Send'}
        </Button>
      </div>
    </div>
  );
}
