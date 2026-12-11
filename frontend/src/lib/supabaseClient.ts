import { createBrowserClient } from '@supabase/ssr';

export function getSupabaseBrowserClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    // Cast through the real client's return type (not a bare `as any`) so this branch
    // doesn't collapse the function's whole inferred return type to `any` — that was
    // silently erasing type-checking on every `getSupabaseBrowserClient().auth.*` call
    // site (e.g. src/app/login/page.tsx's `getSession().then(({ data: { session } })`),
    // which only surfaces as a build failure once something actually runs `next build`.
    return {
      auth: {
        getSession: async () => ({
          data: {
            session: {
              access_token: 'demo-token',
              token_type: 'bearer',
              expires_in: 3600,
              user: { id: 'demo-user-id', email: 'demo@switch.app' },
            },
          },
          error: null,
        }),
        getUser: async () => ({
          data: { user: { id: 'demo-user-id', email: 'demo@switch.app' } },
          error: null,
        }),
        signInWithOtp: async () => ({
          data: null,
          error: null,
        }),
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe: () => {} } },
        }),
        signOut: async () => ({ error: null }),
      },
    } as unknown as ReturnType<typeof createBrowserClient>;
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
