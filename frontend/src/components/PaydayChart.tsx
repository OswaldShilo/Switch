'use client';

import { useState } from 'react';
import { DebitCard, Notes, PURCHASE_STICKERS } from '@/components/stickers';
import { inr } from '@/lib/format';
import { BALANCE, BILLS, BUYS, DAYS_TO_PAYDAY, KEEP, SAFE, USUAL } from '@/lib/landingExample';

const days = Array.from({ length: DAYS_TO_PAYDAY + 1 }, (_, day) => ({
  day,
  bill: BILLS.find((b) => b.inDays === day),
  owed: BILLS.filter((b) => b.inDays > day).reduce((sum, b) => sum + b.amount, 0),
}));

const KEY = [
  { swatch: 'bg-landing-bills', label: 'Bills still to come' },
  { swatch: 'bg-landing-sun', label: 'Safe to spend' },
  { swatch: 'bg-landing-coral', label: 'What you’re thinking of buying' },
  { swatch: 'bg-landing-keep', label: `${inr(KEEP)} you always keep` },
];

const height = (amount: number) => ({ height: `${(amount / BALANCE) * 100}%` });

function answer(price: number) {
  const left = SAFE - price;
  if (left < 0) return { word: 'No.', text: `It’s ${inr(-left)} more than you have to spend before payday.` };
  if (left < USUAL) return { word: 'Tight.', text: `You’d have ${inr(left)} left, but you usually spend about ${inr(USUAL)} by payday.` };
  return { word: 'Yes.', text: `You’d have ${inr(left)} left, and your usual ${inr(USUAL)} of spending still fits.` };
}

export function PaydayChart() {
  const [picked, setPicked] = useState(0);
  const { name, price } = BUYS[picked];
  const Purchase = PURCHASE_STICKERS[name];
  const { word, text } = answer(price);

  return (
    <div>
      {/* The list below says the same thing in words, so screen readers skip the drawing. */}
      <div className="relative">
        {/* These sit in the empty space the falling balance leaves behind. */}
        <DebitCard className="absolute -top-3 right-0 w-[30%] rotate-8 sm:w-40 lg:top-6 lg:right-[1%] lg:w-52" />
        <Notes className="absolute -top-4 right-[27%] w-[40%] -rotate-3 sm:right-[24%] sm:w-52 lg:top-7 lg:right-[18%] lg:w-[270px]" />
      </div>
      <div aria-hidden className="grid grid-cols-10 gap-x-[3px] lg:gap-x-2">
        {days.map(({ day, bill, owed }) => (
          <div key={day} className="min-w-0">
            <div className="flex h-[305px] flex-col justify-end lg:mt-24 lg:h-[380px]">
              <div className="hidden pb-2.5 pl-0.5 text-[15px] leading-tight font-medium lg:block">
                {day === 0 && <>Today<br /><span className="text-landing-soft">{inr(BALANCE)}</span></>}
                {bill && <>{bill.name}<br /><span className="text-landing-soft">− {inr(bill.amount)}</span></>}
                {day === DAYS_TO_PAYDAY && 'Payday'}
              </div>
              <div className="shrink-0 rounded-t-md bg-landing-bills" style={height(owed)} />
              <div className="shrink-0 bg-landing-coral transition-[height] motion-reduce:transition-none" style={height(Math.min(price, SAFE))} />
              <div className="shrink-0 bg-landing-sun transition-[height] motion-reduce:transition-none" style={height(Math.max(SAFE - price, 0))} />
              <div className="shrink-0 bg-landing-keep" style={height(KEEP)} />
            </div>
            <p className="pt-2 pl-0.5 text-[15px] font-bold">{day === 0 ? <><span className="lg:hidden">0</span><span className="hidden lg:inline">Today</span></> : day}</p>
          </div>
        ))}
      </div>
      <p aria-hidden className="pl-0.5 text-[15px] text-landing-soft">Days from today. Payday is day {DAYS_TO_PAYDAY}.</p>

      <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
        {KEY.map((k) => (
          <li key={k.label} className="flex items-center gap-2">
            <span className={`size-3.5 shrink-0 ${k.swatch}`} />
            {k.label}
          </li>
        ))}
        <li className="text-landing-soft">Example figures</li>
      </ul>

      <ul aria-label="Bills due before payday" className="mt-5 lg:sr-only">
        {BILLS.map((b) => (
          <li key={b.name} className="flex justify-between border-t border-landing-keep py-2.5">
            <span>{b.name}, in {b.inDays} days</span>
            <span>− {inr(b.amount)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-12 flex flex-col gap-x-16 gap-y-7 lg:flex-row">
        <div className="min-w-0 lg:flex-1">
          <h2 className="text-[26px] font-bold tracking-tight">Can I afford this?</h2>
          <div className="mt-4 flex flex-wrap gap-2.5" role="group" aria-label="Example purchases">
            {BUYS.map((b, i) => (
              <button
                key={b.name}
                type="button"
                aria-pressed={i === picked}
                onClick={() => setPicked(i)}
                className={`min-h-12 cursor-pointer rounded-full border-[1.5px] border-landing-coral px-5 font-semibold outline-offset-3 transition-colors focus-visible:outline-3 focus-visible:outline-landing-sun ${i === picked ? 'bg-landing-coral text-landing-forest' : 'hover:bg-landing-keep'}`}
              >
                {b.name}, {inr(b.price)}
              </button>
            ))}
          </div>
        </div>
        <div role="status" className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-4 lg:flex-[1.5] lg:flex-nowrap">
          <Purchase className="h-32 shrink-0 -rotate-6 lg:h-36" />
          <strong className="text-6xl leading-none font-extrabold tracking-[-0.04em] lg:text-[80px]">{word}</strong>
          <p className="w-full max-w-sm text-xl sm:w-auto sm:flex-1">{text}</p>
        </div>
      </div>
    </div>
  );
}
