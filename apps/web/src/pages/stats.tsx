import { ChartColumn } from "lucide-react";
import PageIntro from "@/components/page-intro";
import StatsSection from "@/features/dashboard/stats/stats-section";

function StatsPage() {
  return (
    <main className="space-y-4">
      <PageIntro
        icon={ChartColumn}
        category="Workspace"
        title="Stats"
        description="Commits, streaks, languages and unfinished work across all your projects."
      />
      <StatsSection />
    </main>
  );
}

export default StatsPage;
