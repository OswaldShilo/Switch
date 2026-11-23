'use client';

// Sits next to dashboard/layout.tsx, so Next.js wraps that layout's {children} slot in an
// error boundary using this as the fallback — covers every nested route under /dashboard/*.
// Without this file, any thrown error in a server page (an apiGet() non-2xx, a failed
// analysis-service call, etc.) showed Next's raw crash overlay instead of something a user
// could recover from.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <p className="text-sm font-medium text-foreground">Something went wrong loading this page.</p>
      <p className="max-w-sm text-xs text-muted-foreground">
        {error.message || 'An unexpected error occurred.'}
      </p>
      <button
        onClick={reset}
        className="inline-flex items-center px-4 py-2 text-xs font-semibold text-city-dark bg-brand hover:bg-brand-light active:translate-y-0.5 rounded-xl shadow-pixel-sm border border-city-dark transition-all"
      >
        Try again
      </button>
    </div>
  );
}
