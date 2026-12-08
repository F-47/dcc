import RecentBookmarksSection from "@/features/bookmarks/recent-bookmarks-section";
import RecentProjectsSection from "@/features/dashboard/recent-projects-section";
import StatsSection from "@/features/dashboard/stats/stats-section";
import WorkspaceSummary from "@/features/dashboard/workspace-summary";

function DashboardPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm">Manage your development workspace from one place.</p>
        </div>
        <WorkspaceSummary />
      </div>
      <StatsSection />
      <RecentBookmarksSection />
      <RecentProjectsSection />
    </div>
  );
}

export default DashboardPage;
