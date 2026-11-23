// Sits next to dashboard/layout.tsx, so Next.js wraps that layout's {children}
// slot in a Suspense boundary using this as the fallback — it covers every
// nested route under /dashboard/* (spending, subscriptions, etc.), not just
// the exact /dashboard segment. Without this file, tab switches showed a
// blank, unresponsive screen for however long that page's server-side fetches
// took (auth lookup + backend/core calls + the Python analysis service calls
// some pages also make) — this gives instant feedback instead.
function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />;
}

export default function DashboardLoading() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-7 w-40" />
        <SkeletonBlock className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
      </div>
      <SkeletonBlock className="h-64" />
    </div>
  );
}
