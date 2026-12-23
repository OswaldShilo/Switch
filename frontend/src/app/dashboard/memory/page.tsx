import { redirect } from 'next/navigation';

// Now part of Your data. Kept so old links still work.
export default function MovedPage() {
  redirect('/dashboard/data');
}
