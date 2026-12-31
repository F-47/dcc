import { LayoutDashboard } from "lucide-react";
import PageIntro from "@/components/page-intro";
import RecentBookmarksSection from "@/features/bookmarks/recent-bookmarks-section";
import RecentProjectsSection from "@/features/dashboard/recent-projects-section";
import WorkspaceSummary from "@/features/dashboard/workspace-summary";
import ModPanel from "@/features/mods/mod-panel";
import { useUiConfig } from "@/hooks/use-ui-config";

function DashboardPage() {
  const { mods } = useUiConfig();

  return (
    <div className="space-y-4 [&>section~section]:pt-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={LayoutDashboard}
          category="Workspace"
          title="Dashboard"
          description="Pick up your recent projects where you left off."
        />
        <WorkspaceSummary />
      </div>
      <RecentProjectsSection />
      <RecentBookmarksSection />
      {mods
        .filter(({ place }) => place === "dashboard")
        .map((mod) => (
          <ModPanel key={mod.id} mod={mod} />
        ))}
    </div>
  );
}

export default DashboardPage;
