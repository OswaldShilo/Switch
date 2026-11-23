// UI-only landing page — structure/flow/components recreated from
// frontend/sample/sample2.html: header, hero with scenario switcher, live demo
// card, city diorama, architecture pillars, CTA, scrolling ticker. Copy has been
// rewritten into plain language — sample2's dev-facing terms (MCP payload,
// Enclave Active, Hardware Token HSM, 0% hallucination, and similar) are
// replaced with plain descriptions of what actually happens.
import Link from 'next/link';
import { PixelDot } from '@/components/PixelDot';
import { HeroDemo } from '@/components/HeroDemo';
import { CityDiorama } from '@/components/CityDiorama';
import { Ticker } from '@/components/Ticker';

const PILLARS = [
  {
    step: 'STEP 01',
    title: 'You control access',
    desc: 'Switch connects through India’s RBI-regulated Account Aggregator network. You never share your net-banking password or an OTP. Access can be turned off with one click.',
    foot: ['Security', 'Bank-grade encryption'],
  },
  {
    step: 'STEP 02',
    title: 'Numbers are calculated, not guessed',
    desc: 'Spending by category, savings rate, recurring payments — all worked out with real maths on your real transactions. The AI only explains the result; it never invents a number.',
    foot: ['Accuracy', 'Never guessed'],
  },
  {
    step: 'STEP 03',
    title: 'Works with any AI, and remembers you',
    desc: 'The same calculated numbers are available inside Switch, Claude, or ChatGPT. Preferences you state once — like a savings goal — are remembered next time you ask.',
    foot: ['Works with', 'Claude, ChatGPT, and more'],
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-city-canvas bg-pixel-grid">
      <header className="w-full pt-5 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between px-5 py-2.5 rounded-2xl bg-white/85 backdrop-blur-md border border-city-border shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-city-dark rounded flex items-center justify-center shadow-pixel-sm">
              <span className="text-brand text-xs font-bold">S</span>
            </div>
            <span className="font-bold tracking-tight text-lg">Switch</span>
          </div>
          <nav className="hidden md:flex items-center gap-7 text-sm text-gray-600 font-medium">
            <a href="#how-it-works" className="hover:text-city-dark transition-colors">How it works</a>
            <a href="#city" className="hover:text-city-dark transition-colors">How the pieces connect</a>
            <a href="#architecture" className="hover:text-city-dark transition-colors">Why it&apos;s safe</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-sm text-gray-600 hover:text-city-dark transition-colors hidden sm:inline">
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center px-4 py-2 text-xs font-semibold text-gray-950 bg-brand hover:bg-brand-light active:translate-y-0.5 rounded-xl shadow-pixel-sm border border-city-dark transition-all"
            >
              Connect your bank
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-16">
        {/* Hero */}
        <section className="relative pt-4">
          <div className="absolute -top-2 right-2 hidden md:flex flex-col items-center gap-1 animate-bob">
            <div className="w-6 h-6 bg-brand border-2 border-city-dark rounded-sm flex items-center justify-center text-[10px] font-bold text-gray-950 shadow-pixel-sm">
              ₹
            </div>
          </div>

          <div className="max-w-2xl mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white border border-city-border shadow-pixel-sm mb-3">
              <PixelDot className="bg-brand animate-pulse" />
              <span className="text-[10px] font-mono text-gray-800 tracking-wider">YOUR MONEY, EXPLAINED CLEARLY</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-950 leading-[1.08]">
              Give AI the context behind your money.
            </h1>
            <p className="text-base text-gray-600 mt-3 leading-relaxed">
              Switch connects to your bank with your permission, works out what your spending actually looks like, and
              shares those same real numbers with Switch&apos;s own chat, Claude, or ChatGPT — so any answer you get is
              based on your real numbers, not a guess.
            </p>
            <div className="flex items-center gap-4 mt-5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-gray-950 bg-brand hover:bg-brand-light active:translate-y-0.5 rounded-xl shadow-pixel-sm border border-city-dark transition-all"
              >
                Connect your bank
                <span aria-hidden>→</span>
              </Link>
              <span className="text-xs text-gray-400">You control access · Nothing is guessed · Private · Works with any AI</span>
            </div>
          </div>

          <HeroDemo />
        </section>

        {/* How it works */}
        <section id="how-it-works" className="space-y-6">
          <div className="border-b border-city-border pb-3">
            <span className="text-[10px] font-mono text-brand-dark bg-brand-mint px-2 py-0.5 rounded border border-brand/30">HOW IT WORKS</span>
            <h2 className="text-2xl font-bold tracking-tight text-gray-950 mt-2">From your bank to any AI.</h2>
            <p className="text-sm text-gray-600 mt-1">Connect once. Get answers based on real numbers. Use the same answers anywhere.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {['Connect your bank', 'Switch works out the numbers', 'Ask any AI'].map((label, i) => (
              <div key={label} className="flex items-center gap-3 bg-white border border-city-border rounded-xl p-4">
                <span className="w-7 h-7 rounded-lg bg-brand-subtle border border-brand/30 flex items-center justify-center text-xs font-bold text-brand-dark shrink-0">
                  {i + 1}
                </span>
                <span className="text-sm font-semibold text-gray-900">{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* City diorama — how the pieces connect */}
        <section id="city" className="space-y-6">
          <div className="border-b border-city-border pb-3">
            <span className="text-[10px] font-mono text-brand-dark bg-brand-mint px-2 py-0.5 rounded border border-brand/30">HOW THE PIECES CONNECT</span>
            <h2 className="text-2xl font-bold tracking-tight text-gray-950 mt-2">Three parts, one flow.</h2>
            <p className="text-sm text-gray-600 mt-1">Your bank, Switch, and whichever AI you&apos;re talking to — each does one job.</p>
          </div>
          <CityDiorama />
        </section>

        {/* Architecture pillars */}
        <section id="architecture" className="space-y-6">
          <div className="border-b border-city-border pb-3">
            <span className="text-[10px] font-mono text-brand-dark bg-brand-mint px-2 py-0.5 rounded border border-brand/30">WHY IT&apos;S SAFE</span>
            <h2 className="text-2xl font-bold tracking-tight text-gray-950 mt-2">Built to be trusted with your money.</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PILLARS.map((p) => (
              <div key={p.title} className="bg-white border border-city-border hover:border-city-dark rounded-2xl p-5 transition-colors">
                <span className="text-[11px] font-mono text-brand-dark font-semibold block mb-1">{p.step}</span>
                <h3 className="text-base font-bold text-gray-950 mb-2">{p.title}</h3>
                <p className="text-xs text-gray-600 leading-relaxed">{p.desc}</p>
                <div className="mt-4 pt-3 border-t border-city-border flex items-center justify-between text-[11px] font-mono text-gray-400">
                  <span>{p.foot[0]}</span>
                  <span className="text-gray-900 font-medium">{p.foot[1]}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="relative bg-city-dark text-white rounded-3xl p-8 sm:p-10 overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-pixel-checker pointer-events-none" />
          <div className="relative z-10">
            <span className="text-[10px] font-mono text-brand bg-brand/20 px-2 py-0.5 rounded border border-brand/40">GET STARTED</span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-3 max-w-xl">
              Connect your bank, ask real questions, get answers based on real numbers.
            </h2>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 mt-5 px-5 py-2.5 text-sm font-semibold rounded-xl text-gray-950 bg-brand hover:bg-brand-light border border-city-dark shadow-pixel-sm transition-all active:translate-y-0.5"
            >
              Connect your bank
              <span aria-hidden>→</span>
            </Link>
          </div>
        </section>
      </main>

      <Ticker />
    </div>
  );
}
