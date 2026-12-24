'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { landingFont } from '@/lib/landingFont';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';

const PAGE = `${landingFont.className} flex min-h-screen flex-col bg-landing-forest text-[17px] leading-normal text-landing-cream`;

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'checking' | 'idle' | 'sending' | 'sent' | 'error'>('checking');
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    // detectSessionInUrl (default true, unset in getSupabaseBrowserClient) already
    // exchanges ?code=... for a session during client construction above; awaiting
    // getSession() here just waits for that in-flight exchange to finish.
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      const { session } = data;
      if (session) {
        if (window.location.search) {
          window.history.replaceState(null, '', window.location.pathname);
        }
        router.replace('/dashboard');
        return;
      }
      setStatus('idle');
    });
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    const supabase = getSupabaseBrowserClient();
    // Without this, Supabase falls back to its dashboard-configured Site URL for the
    // post-verify redirect (often just "/"), which middleware.ts then intercepts server-side
    // (no session cookie yet), redirecting to /login via `new URL('/login', request.url)` —
    // that constructor drops the original ?code=... query string, so the PKCE code never
    // reaches client JS to be exchanged. Sending users straight to /login (a public path)
    // means middleware never touches the redirect and the code survives.
    const { error: authError } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    if (authError) {
      setStatus('error');
      setError(authError.message);
      return;
    }
    setStatus('sent');
  }

  if (status === 'checking') {
    return (
      <main className={`${PAGE} items-center justify-center`}>
        <p className="text-landing-soft">Checking if you’re signed in…</p>
      </main>
    );
  }

  return (
    <div className={PAGE}>
      <header className="mx-auto w-full max-w-[1240px] px-5 pt-6 sm:px-8 lg:px-12">
        <Link
          href="/"
          className="inline-block py-1 text-2xl font-extrabold tracking-tight outline-offset-3 hover:text-landing-sun focus-visible:outline-3 focus-visible:outline-landing-sun"
        >
          Switch
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col justify-center gap-x-16 gap-y-8 px-5 py-12 sm:px-8 lg:flex-row lg:items-center lg:px-12">
        <div className="min-w-0 lg:flex-[1.3]">
          <h1 className="text-[42px] leading-[1.04] font-extrabold tracking-[-0.04em] text-balance sm:text-6xl lg:text-[76px]">Sign in to Switch</h1>
          <p className="mt-5 max-w-md text-[19px] text-landing-soft">
            Enter your email and we’ll send you a sign-in link. There’s no password, and no bank needed to look around.
          </p>
        </div>

        <div className="min-w-0 rounded-3xl bg-landing-cream p-6 text-landing-forest sm:p-8 lg:flex-1">
          <form onSubmit={handleSubmit}>
            <label htmlFor="email" className="font-bold">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-2 block min-h-13 w-full rounded-xl border-[1.5px] border-landing-bills bg-white px-4 outline-offset-2 placeholder:text-landing-bills focus-visible:outline-3 focus-visible:outline-landing-forest"
            />
            <button
              type="submit"
              disabled={status === 'sending'}
              className="mt-4 min-h-13 w-full cursor-pointer rounded-full bg-landing-sun px-6 font-bold outline-offset-3 transition-colors hover:bg-landing-coral focus-visible:outline-3 focus-visible:outline-landing-forest disabled:cursor-default disabled:opacity-70"
            >
              {status === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
            </button>
          </form>
          <div role="status">
            {status === 'sent' && <p className="mt-4 font-medium">Check your email for a sign-in link.</p>}
            {status === 'error' && error && <p className="mt-4 font-medium text-red-700">{error}</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
