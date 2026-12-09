import { cn } from "cn";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { TStats } from "@dcc/shared";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useGetProjects } from "@/services/projects";
import { useGetStats, useRefreshStats } from "@/services/stats";
import { formatRelativeTime } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";
import ActivityHeatmap from "./activity-heatmap";
import CommitsCard from "./commits-card";
import LanguagesCard from "./languages-card";
import StreakCard from "./streak-card";
import TodosCard from "./todos-card";
import UnsavedWorkCard from "./unsaved-work-card";

const GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
const LABEL_TICK_MS = 30_000;

function useTick(intervalMs: number) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((tick) => tick + 1), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
}

function UpdatedLabel({ stats }: { stats: TStats }) {
  useTick(LABEL_TICK_MS);

  const skipped = stats.skippedProjects > 0 ? ` · ${pluralize(stats.skippedProjects, "project")} skipped` : "";

  return (
    <span className="text-muted-foreground text-xs">
      Updated {formatRelativeTime(stats.generatedAt)}
      {skipped}
    </span>
  );
}

function StatsGrid({ stats }: { stats: TStats }) {
  return (
    <div className={GRID}>
      <ActivityHeatmap days={stats.heatmap} />
      <CommitsCard commits={stats.commits} />
      <StreakCard streak={stats.streak} />
      <LanguagesCard languages={stats.languages} />
      <UnsavedWorkCard unsaved={stats.unsaved} />
      <TodosCard todos={stats.todos} />
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div role="status" aria-label="Loading stats" className={GRID}>
      <Skeleton className="h-44 rounded-xl sm:col-span-2 lg:col-span-3" />
      {Array.from({ length: 5 }).map((_, index) => (
        <Skeleton key={index} className="h-36 rounded-xl" />
      ))}
    </div>
  );
}

function StatsSection() {
  const projectsQuery = useGetProjects({ limit: 1 });
  const { data: stats, isPending, isError, error, refetch } = useGetStats();
  const refreshMutation = useRefreshStats();

  if (projectsQuery.data?.pagination.total === 0) return null;

  const refresh = () =>
    refreshMutation.mutate(undefined, {
      onError: (refreshError) => {
        toast.add({
          title: "Couldn't refresh stats",
          description: describeApiError(refreshError, "Please try again."),
          type: "error",
        });
      },
    });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Stats</h2>
          <p className="text-muted-foreground text-sm">Across all your projects.</p>
        </div>

        <div className="flex items-center gap-2">
          {stats && <UpdatedLabel stats={stats} />}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Refresh stats"
            onClick={refresh}
            disabled={refreshMutation.isPending || isPending}
          >
            <RefreshCw className={cn("size-4", refreshMutation.isPending && "animate-spin")} />
          </Button>
        </div>
      </div>

      {isPending ? (
        <StatsSkeleton />
      ) : isError ? (
        <SectionError
          error={error}
          fallback="Something went wrong while loading your stats."
          onRetry={() => refetch()}
        />
      ) : (
        <StatsGrid stats={stats} />
      )}
    </section>
  );
}

export default StatsSection;
