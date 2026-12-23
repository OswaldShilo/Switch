import Link from 'next/link';
import { Schibsted_Grotesk } from 'next/font/google';
import { PaydayChart } from '@/components/PaydayChart';
import { inr } from '@/lib/format';
import { BILLS_TOTAL, SAFE } from '@/lib/landingExample';

const grotesk = Schibsted_Grotesk({ subsets: ['latin', 'latin-ext'] });

const CONTROLS = [
  { title: 'Fix what’s wrong', text: 'Every bill shows why it’s there. Leave one out, or swap an estimate for the real amount.' },
  { title: 'Set your own rules', text: 'Say “always keep ₹10,000” once. Switch leaves that money out every time.' },
  {
    title: 'Read-only',
    text: 'Switch can’t move money and never asks for your net-banking password. It’s built for India’s RBI-regulated Account Aggregator network.',
  },
];

const INNER = 'mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-12';
const BIG = 'text-[42px] leading-[1.04] font-extrabold tracking-[-0.04em] text-balance sm:text-6xl';
const FOCUS = 'outline-offset-3 focus-visible:outline-3';

function TryIt() {
  return (
    <Link
      href="/login"
      className={`inline-flex min-h-13 items-center rounded-full bg-landing-sun px-6 font-bold text-landing-forest transition-colors hover:bg-landing-cream focus-visible:outline-landing-cream ${FOCUS}`}
    >
      Try it with sample data
    </Link>
  );
}

export default function LandingPage() {
  return (
    <div className={`${grotesk.className} bg-landing-forest text-[17px] leading-normal text-landing-cream`}>
      <header className={`${INNER} flex items-center justify-between pt-6`}>
        <span className="text-2xl font-extrabold tracking-tight">Switch</span>
        <Link href="/login" className={`py-2.5 font-medium underline underline-offset-4 hover:text-landing-sun focus-visible:outline-landing-sun ${FOCUS}`}>
          Sign in
        </Link>
      </header>

      <main>
        <section className={`${INNER} pt-9 pb-16 lg:pt-12 lg:pb-24`}>
          <div className="mb-10 flex flex-col gap-x-16 gap-y-6 lg:mb-0 lg:flex-row lg:items-end">
            <h1 className={`${BIG} min-w-0 lg:flex-[1.7] lg:text-[76px]`}>Nine days to payday. {inr(SAFE)} is yours to spend.</h1>
            <div className="min-w-0 space-y-5 lg:flex-1">
              <p className="text-[19px] text-landing-soft">Switch finds the bills due before your next salary, so you know what’s really free today.</p>
              <TryIt />
            </div>
          </div>
          <PaydayChart />
        </section>

        <section className="bg-landing-sun text-landing-forest">
          <div className={`${INNER} flex flex-col gap-x-20 gap-y-7 py-16 lg:flex-row lg:items-end lg:py-24`}>
            <h2 className={`${BIG} min-w-0 lg:flex-[1.5] lg:text-[68px]`}>Your balance will drop by {inr(BILLS_TOTAL)}. This number already knows.</h2>
            <p className="min-w-0 text-[19px] lg:flex-1">
              Rent, a loan, electricity, Netflix and a phone recharge all land before payday. Switch spots them from past payments and
              takes them off on day one, so paying them doesn’t change what’s safe to spend.
            </p>
          </div>
        </section>

        <section className="bg-landing-cream text-landing-forest">
          <div className={`${INNER} py-16 lg:py-24`}>
            <h2 className="text-[34px] leading-tight font-extrabold tracking-[-0.035em] text-balance lg:text-[54px]">You stay in charge of it.</h2>
            <div className="mt-9 grid gap-x-14 gap-y-8 md:grid-cols-3">
              {CONTROLS.map((c) => (
                <div key={c.title}>
                  <h3 className="text-[22px] font-bold tracking-tight">{c.title}</h3>
                  <p className="mt-2 text-lg">{c.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={`${INNER} flex flex-col gap-x-16 gap-y-7 py-16 lg:flex-row lg:items-end lg:py-24`}>
          <h2 className={`${BIG} min-w-0 lg:flex-[1.7] lg:text-[76px]`}>How many days until yours?</h2>
          <div className="min-w-0 space-y-5 lg:flex-1">
            <p className="text-landing-soft">Real bank connections aren’t live yet. Sign in with your email and start with a sample account.</p>
            <TryIt />
          </div>
        </section>
      </main>

      <footer className={`${INNER} flex flex-wrap justify-between gap-x-6 gap-y-2 pb-8 text-[15px] text-landing-soft`}>
        <strong>Switch</strong>
        <span>Example figures throughout</span>
      </footer>
    </div>
  );
}
