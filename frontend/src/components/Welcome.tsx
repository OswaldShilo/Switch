import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Calendar, Coins } from '@/components/stickers';
import { SampleButton } from './SampleButton';
import { PageIntro, Section } from './Section';

export function Welcome({ accessToken }: { accessToken: string }) {
  return (
    <Section>
      <PageIntro above="Step 1 of 2" title="See what’s safe to spend until payday">
        <div className="flex items-end">
          <Calendar className="w-32 -rotate-6 lg:w-40" />
          <Coins className="-ml-3 w-32 rotate-3 lg:w-40" />
        </div>
        <p className="text-muted-foreground">
          Switch takes your balance, subtracts the bills due before payday and the money you never want to touch, and shows you the sum.
        </p>
      </PageIntro>
      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:mt-14">
        <div className="on-sun flex flex-col items-start gap-4 rounded-3xl p-6 sm:p-8">
          <h2 className="text-[26px] leading-tight font-bold tracking-tight">Try it with sample data</h2>
          <p className="flex-1">A made-up account with a salary, rent and a few bills. Nothing to connect.</p>
          <SampleButton accessToken={accessToken} label="Use sample data" goTo="/dashboard/ready" />
        </div>
        <div className="on-cream flex flex-col items-start gap-4 rounded-3xl p-6 sm:p-8">
          <h2 className="text-[26px] leading-tight font-bold tracking-tight">Connect a bank</h2>
          <p className="flex-1">You approve what’s shared and can stop it at any time. Switch can’t move your money.</p>
          <Link href="/dashboard/connect" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Connect a bank</Link>
        </div>
      </div>
    </Section>
  );
}
