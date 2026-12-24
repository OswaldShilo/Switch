'use client';

import { Button } from '@/components/ui/button';
import { getSupabaseBrowserClient } from '@/lib/supabaseClient';

export function SignOutButton() {
  async function signOut() {
    await getSupabaseBrowserClient().auth.signOut();
    // A full load, so nothing from this account stays in the page cache.
    window.location.assign('/');
  }
  return <Button variant="outline" size="lg" onClick={signOut}>Sign out</Button>;
}
