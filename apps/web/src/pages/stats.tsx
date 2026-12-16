import { cn } from "cn";
import { ChartColumn, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import ActivityHeatmap from "@/features/dashboard/stats/activity-heatmap";
import CommitsCard from "@/features/dashboard/stats/commits-card";
import LanguagesCard from "@/features/dashboard/stats/languages-card";
import StreakCard from "@/features/dashboard/stats/streak-card";
import TodosCard from "@/features/dashboard/stats/todos-card";
import UnsavedWorkCard from "@/features/dashboard/stats/unsaved-work-card";
import { describeApiError } from "@/services/api/axios";
import { useGetProjects } from "@/services/projects/projects";
import { useGetStats, useRefreshStats } from "@/services/stats";
import { formatRelativeTime } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";

function StatsPage() {
  const projectsQuery = useGetProjects({ limit: 1 });
  const { data: stats, isPending, isError, error, refetch } = useGetStats();
  const refreshMutation = useRefreshStats();
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((tick) => tick + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <main className="space-y-4">
      <PageIntro
        icon={ChartColumn}
        category="Workspace"
        title="Stats"
        description="Commits, streaks, languages and unfinished work across all your projects."
      />

      {projectsQuery.data?.pagination.total !== 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-end gap-2">
            {stats && (
              <span className="text-muted-foreground text-xs">
                Updated {formatRelativeTime(stats.generatedAt)}
                {stats.skippedProjects > 0 && ` · ${pluralize(stats.skippedProjects, "project")} skipped`}
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Refresh stats"
              onClick={() =>
                refreshMutation.mutate(undefined, {
                  onError: (refreshError) => {
                    toast.add({
                      title: "Couldn't refresh stats",
                      description: describeApiError(refreshError, "Please try again."),
                      type: "error",
                    });
                  },
                })
              }
              disabled={refreshMutation.isPending || isPending}
            >
              <RefreshCw className={cn("size-4", refreshMutation.isPending && "animate-spin")} />
            </Button>
          </div>

          {isPending ? (
            <div role="status" aria-label="Loading stats" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-44 rounded-xl sm:col-span-2 lg:col-span-3" />
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-36 rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <SectionError
              error={error}
              fallback="Something went wrong while loading your stats."
              onRetry={() => refetch()}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <ActivityHeatmap days={stats.heatmap} />
              <CommitsCard commits={stats.commits} />
              <StreakCard streak={stats.streak} />
              <LanguagesCard languages={stats.languages} />
              <UnsavedWorkCard unsaved={stats.unsaved} />
              <TodosCard todos={stats.todos} />
            </div>
          )}
        </section>
      )}
    </main>
  );
}

export default StatsPage;
