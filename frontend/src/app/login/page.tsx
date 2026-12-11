'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Session } from '@supabase/supabase-js';
import { Button } from '@/components/ui/button';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';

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
        router.replace('/dashboard/connect');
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
      <div className="flex min-h-screen items-center justify-center bg-city-canvas bg-pixel-grid">
        <p className="text-sm text-muted-foreground">Checking session…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-8 bg-city-canvas bg-pixel-grid">
      <div className="w-full max-w-sm space-y-5 bg-card border border-city-border shadow-pixel-sm rounded-2xl p-6">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-city-dark rounded flex items-center justify-center shadow-pixel-sm">
            <span className="text-brand text-xs font-bold">S</span>
          </div>
          <span className="font-bold tracking-tight text-lg text-foreground">Switch</span>
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold text-foreground">Sign in to Switch</h1>
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a magic link to sign in.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <Button type="submit" className="w-full" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Send magic link'}
          </Button>
        </form>
        {status === 'sent' && (
          <p className="text-sm text-brand-dark">
            Check your email for a sign-in link.
          </p>
        )}
        {status === 'error' && error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
