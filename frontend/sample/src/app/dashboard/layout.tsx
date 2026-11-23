import { DashboardHeader } from '@/components/DashboardHeader';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-city-canvas bg-pixel-grid">
      <DashboardHeader />
      <main className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-8">{children}</main>
    </div>
  );
}
