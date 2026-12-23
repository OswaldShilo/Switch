import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { AccountDto } from '@switch/shared';
import { ApiError, apiGet } from './apiClient';
import type { SafeToSpend } from './safeToSpend';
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

// Shared by every /dashboard/* server component.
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

/** The figure, or null when no savings or current account is connected. */
export async function getSafeToSpend(accessToken: string): Promise<SafeToSpend | null> {
  try {
    return await apiGet<SafeToSpend>('/api/safe-to-spend', accessToken);
  } catch (err) {
    if (err instanceof ApiError && err.code === 'NO_ACCOUNTS') return null;
    throw err;
  }
}

export const getAccounts = (accessToken: string) => apiGet<AccountDto[]>('/api/accounts', accessToken);
