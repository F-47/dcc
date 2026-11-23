import type { UseQueryResult } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, Server } from "lucide-react";
import type { ReactNode } from "react";
import type { TDevServer } from "@dcc/shared";
import EmptyState from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError } from "@/services/axios";
import { countDevServers, useDevServerAction } from "@/services/dev-servers";
import DevServerList from "./dev-server-list";

type Props = {
  query: UseQueryResult<TDevServer[]>;
  showProject?: boolean;
  emptyDescription: string;
  emptyAction?: ReactNode;
};

function DevServersPanel({ query, showProject, emptyDescription, emptyAction }: Props) {
  const actionMutation = useDevServerAction();

  const servers = query.data ?? [];
  const counts = countDevServers(servers);

  return (
    <div className="space-y-4">
      <div className="border-border bg-card flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border p-4">
        <Stat label="Total servers" value={counts.total} icon={<Server className="text-muted-foreground size-4" />} />
        <Stat label="Running" value={counts.running} icon={<span className="size-2 rounded-full bg-emerald-500" />} />
        <Stat
          label="Stopped"
          value={counts.stopped}
          icon={<span className="bg-muted-foreground size-2 rounded-full" />}
        />

        <Button
          variant="ghost"
          size="sm"
          className="ml-auto"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
        >
          <RefreshCw className={`size-4 ${query.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {query.isPending ? (
        <div className="border-border space-y-px overflow-hidden rounded-xl border">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-16 rounded-none" />
          ))}
        </div>
      ) : query.isError ? (
        <div className="border-destructive/20 bg-destructive/5 flex flex-col items-center rounded-xl border px-6 py-12 text-center">
          <AlertCircle className="text-destructive size-8" />
          <h2 className="mt-4 text-lg font-semibold">Couldn't load development servers</h2>
          <p className="text-muted-foreground mt-2 max-w-md text-sm">
            {describeApiError(query.error, "Something went wrong while loading your development servers.")}
          </p>
          <Button variant="outline" className="mt-5" onClick={() => query.refetch()}>
            <RefreshCw className="size-4" />
            Try again
          </Button>
        </div>
      ) : servers.length === 0 ? (
        <EmptyState icon={Server} title="No development servers" description={emptyDescription} action={emptyAction} />
      ) : (
        <DevServerList
          servers={servers}
          showProject={showProject}
          onAction={(server, action) =>
            actionMutation.mutate({ projectId: String(server.projectId), serverId: server.id, action })
          }
          pendingAction={actionMutation.isPending ? actionMutation.variables : undefined}
        />
      )}

      {actionMutation.isError && (
        <p className="text-destructive text-sm">
          {describeApiError(actionMutation.error, "Couldn't perform the server action.")}
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className="text-muted-foreground text-sm">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}

export default DevServersPanel;
