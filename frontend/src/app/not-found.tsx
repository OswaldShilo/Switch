import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-[38px] leading-tight font-extrabold tracking-[-0.04em]">There’s no page here</h1>
      <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Go to Home</Link>
    </main>
  );
}
