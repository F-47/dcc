import { cn } from "cn";
import { ChartColumn, FolderPlus, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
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
  const hasNoProjects = projectsQuery.data?.pagination.total === 0;
  // The agent caches stats, so loading them now would show zeros after the first project is added.
  const {
    data: stats,
    isPending,
    isError,
    error,
    refetch,
  } = useGetStats({ enabled: !projectsQuery.isPending && !hasNoProjects });
  const refreshMutation = useRefreshStats();
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((tick) => tick + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <main className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={ChartColumn}
          category="Workspace"
          title="Stats"
          description="Commits, streaks, languages and unfinished work across all your projects."
        />
        {!hasNoProjects && (
          <div className="flex shrink-0 items-center gap-2">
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
        )}
      </div>

      {hasNoProjects ? (
        <EmptyState
          icon={ChartColumn}
          title="No stats yet"
          description="Add a project to see your commits, streaks, languages and unfinished work here."
          action={
            <Button nativeButton={false} render={<Link to="/projects" />}>
              <FolderPlus className="size-4" />
              Add a project
            </Button>
          }
        />
      ) : (
        <section>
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
