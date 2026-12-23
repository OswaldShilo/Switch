import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SampleButton } from './SampleButton';

export function Welcome({ accessToken }: { accessToken: string }) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Step 1 of 2</p>
        <h1 className="text-2xl font-semibold">See what’s safe to spend until payday</h1>
        <p className="text-sm text-muted-foreground">
          Switch takes your balance, subtracts the bills due before payday and the money you never want to touch, and shows you the sum.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Try it with sample data</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">A made-up account with a salary, rent and a few bills. Nothing to connect.</p>
            <SampleButton accessToken={accessToken} label="Use sample data" goTo="/dashboard/ready" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Connect a bank</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">You approve what’s shared and can stop it at any time. Switch can’t move your money.</p>
            <Link href="/dashboard/connect" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Connect a bank</Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
