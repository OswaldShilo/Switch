'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Chai, ShopQr } from '@/components/stickers';
import type { Affordability, SafeToSpend } from '@/lib/safeToSpend';
import { answerText } from './AffordAnswer';
import { AffordCheck } from './AffordCheck';
import { BalanceChart } from './BalanceChart';
import { PANEL } from './Section';

/** The chart and "Can I afford this?" together, so a price that's checked shows up in the chart. */
export function HomeOverview({ figure, accessToken }: { figure: SafeToSpend; accessToken: string }) {
  // `against` is the page's figure when the question was asked. Once a changed bill or rule moves
  // it, the answer is out of date and is hidden.
  const [asked, setAsked] = useState<{ answer: Affordability; against: number } | null>(null);
  const check = asked?.against === figure.available ? asked.answer : null;
  const text = check && answerText(check);

  return (
    <>
      <BalanceChart figure={figure} price={check?.price} />
      <div className={`${PANEL} mt-10 flex flex-col gap-x-16 gap-y-7 lg:flex-row lg:items-center`}>
        <div className="min-w-0 lg:flex-1">
          <h2 className="mb-4 text-[26px] font-bold tracking-tight">Can I afford this?</h2>
          <AffordCheck accessToken={accessToken} onAnswer={(answer) => setAsked(answer && { answer, against: figure.available })} />
          <p className="mt-3 text-[15px] text-muted-foreground">
            Want to talk it through? <Link href="/dashboard/chat" className="underline underline-offset-4 hover:text-foreground">Ask in chat</Link>
          </p>
        </div>
        <div role="status" className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-4 lg:min-h-36 lg:flex-[1.5] lg:flex-nowrap">
          {text ? (
            <>
              <strong className="text-6xl leading-none font-extrabold tracking-[-0.04em] lg:text-[80px]">{text[0]}.</strong>
              <p className="w-full max-w-md text-lg sm:w-auto sm:flex-1">{text[1]}</p>
            </>
          ) : (
            <>
              <div className="flex shrink-0 items-end">
                <ShopQr className="w-24 -rotate-5" />
                <Chai className="-ml-1 w-15 rotate-4" />
              </div>
              <p className="min-w-0 flex-1 basis-40 max-w-sm text-lg text-muted-foreground">Enter a price to see what it would leave you with {figure.payday ? 'before payday' : 'for this period'}.</p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
