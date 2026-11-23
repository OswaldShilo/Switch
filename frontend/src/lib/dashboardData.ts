import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { AccountDto } from '@switch/shared';
import { apiGet } from './apiClient';
import { getSupabaseServerClient } from './supabaseServer';

// Every /dashboard/* navigation was independently re-authenticating twice:
// dashboard/layout.tsx called supabase.auth.getUser() for the header email,
// then the page's own getAccessToken() called supabase.auth.getSession() for
// the API token — two separate Supabase network round-trips per request, on
// top of the backend/core calls each page makes, which is exactly what made
// tab switches feel slow. React's cache() memoizes this per-request (not
// across requests/users — scoped to a single render pass), so the layout and
// the page now share one Supabase call instead of each paying for their own.
const getSession = cache(async () => {
  const supabase = await getSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session;
});

// Shared by every /dashboard/* server component: resolve the signed-in user's
// access token, then their first (only, for this demo) account. Re-fetching
// /api/accounts per page is simpler than threading a React context through
// the layout, and cheap enough at this scale (spec's own M3 plan calls this
// out as "simplicity over cleverness at this scale").
export async function getAccessToken(): Promise<string> {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }
  return session.access_token;
}

// Used by dashboard/layout.tsx for the header email — shares the same cached
// session lookup as getAccessToken() above instead of calling Supabase again.
export async function getSessionEmail(): Promise<string | undefined> {
  const session = await getSession();
  return session?.user?.email;
}

export async function getFirstAccount(accessToken: string): Promise<AccountDto | null> {
  const accounts = await apiGet<AccountDto[]>('/api/accounts', accessToken);
  return accounts[0] ?? null;
}
