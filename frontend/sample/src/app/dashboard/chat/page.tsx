// UI-only — the demo question from the PRD's demo script, answered the way
// sendChatMessage's system prompt requires: numbers come from summarize_finances,
// never computed in prose. Static mock, not wired to the real chat API.
import { PixelDot } from '@/components/PixelDot';

export default function ChatPage() {
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-950">Chat</h1>
        <p className="text-sm text-gray-500 mt-1">Grounded, memory-aware — every figure below comes from a deterministic tool call, not the model.</p>
      </div>

      <div className="bg-white border border-city-border rounded-2xl p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-city-border text-xs">
          <div className="flex items-center gap-2">
            <PixelDot className="bg-brand" />
            <span className="font-semibold text-gray-800">Switch Chat</span>
          </div>
          <span className="font-mono text-gray-400">memory: on</span>
        </div>

        <div className="flex justify-end">
          <div className="bg-city-dark text-white text-sm p-3 rounded-2xl rounded-tr-sm max-w-lg leading-relaxed">
            Can I afford a ₹40,000 Goa trip with friends in December without touching savings?
          </div>
        </div>

        <div className="flex gap-2.5 items-start">
          <div className="w-6 h-6 rounded bg-brand/20 text-brand-dark flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5 border border-brand/30">
            S
          </div>
          <div className="bg-gray-50 border border-city-border text-gray-800 text-sm p-3.5 rounded-2xl rounded-tl-sm flex-1 space-y-2.5 leading-relaxed">
            <p>
              Based on your income and recurring spend, <strong className="text-gray-950 font-semibold">yes — comfortably.</strong> I also
              remembered you&apos;re prioritizing a house down payment, so here&apos;s how the trip fits against that.
            </p>
            <div className="p-2.5 bg-white rounded-xl border border-city-border font-mono text-[11px] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">Monthly income:</span>
                <span className="font-semibold text-gray-900">₹70,000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Monthly spend:</span>
                <span className="font-semibold text-gray-900">₹47,502</span>
              </div>
              <div className="flex justify-between text-brand-dark font-bold pt-1.5 border-t border-city-border">
                <span>Surplus available:</span>
                <span>₹22,498</span>
              </div>
            </div>
            <p className="text-xs text-gray-600">
              The trip fits within this month&apos;s surplus with ₹2,498 to spare — your house-down-payment savings stay untouched.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-city-border flex items-center justify-between text-[11px] text-gray-400">
          <span className="font-mono">summarize_finances · fetch_transactions · recall</span>
          <span className="text-brand-dark font-medium">as of data synced 12m ago</span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <input
            disabled
            placeholder="Ask about your spending, savings, or a preference to remember…"
            className="flex-1 text-sm border border-city-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-gray-400"
          />
          <button
            disabled
            className="px-4 py-2.5 text-sm font-semibold rounded-xl text-gray-950 bg-brand border border-city-dark opacity-60"
          >
            Send
          </button>
        </div>
      </div>
    </>
  );
}
