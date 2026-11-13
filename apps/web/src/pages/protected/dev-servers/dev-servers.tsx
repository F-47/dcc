import PageIntro from "@/components/page-intro";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/axios";
import { restartDevServer, stopDevServer, useGetDevServers } from "@/services/dev-servers";
import { formatDateTime } from "@/utils/date";
import type { TDevServer } from "@dcc/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Clock3, Play, RefreshCw, RotateCw, Server, Square, Terminal } from "lucide-react";

function DevServers() {
  const queryClient = useQueryClient();
  const serversQuery = useGetDevServers();

  const servers = serversQuery.data?.data ?? [];

  const actionMutation = useMutation({
    mutationFn: async ({
      projectId,
      serverId,
      action,
    }: {
      projectId: number;
      serverId: string;
      action: "stop" | "restart";
    }) => {
      if (action === "stop") {
        return stopDevServer(String(projectId), serverId);
      }

      return restartDevServer(String(projectId), serverId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dev-servers"] });
    },
  });

  const handleAction = (server: TDevServer, action: "stop" | "restart") => {
    actionMutation.mutate({
      projectId: server.projectId,
      serverId: server.id,
      action,
    });
  };

  const getStatusStyles = (status: TDevServer["status"]) => {
    switch (status) {
      case "RUNNING":
        return "border-emerald-500/20 bg-emerald-500/10 text-emerald-600";
      case "STARTING":
      case "STOPPING":
        return "border-amber-500/20 bg-amber-500/10 text-amber-600";
      case "CRASHED":
        return "border-destructive/20 bg-destructive/10 text-destructive";
      default:
        return "border-border bg-muted text-muted-foreground";
    }
  };

  return (
    <main className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Server}
          category="Development"
          title="Dev Servers"
          description="Manage development servers running across your projects."
        />

        <Button variant="outline" onClick={() => serversQuery.refetch()} disabled={serversQuery.isFetching}>
          <RefreshCw className={`size-4 ${serversQuery.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="border-border bg-card flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border p-4">
        <div className="flex items-center gap-2">
          <Server className="text-muted-foreground size-4" />
          <span className="text-muted-foreground text-sm">Total servers</span>
          <span className="text-sm font-semibold tabular-nums">{servers.length}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span className="text-muted-foreground text-sm">Running</span>
          <span className="text-sm font-semibold tabular-nums">
            {servers.filter((server) => server.status === "RUNNING").length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-muted-foreground size-2 rounded-full" />
          <span className="text-muted-foreground text-sm">Stopped</span>
          <span className="text-sm font-semibold tabular-nums">
            {servers.filter((server) => server.status === "STOPPED").length}
          </span>
        </div>
      </div>

      {serversQuery.isError && (
        <div className="border-destructive/20 bg-destructive/5 flex flex-col items-center rounded-xl border px-6 py-12 text-center">
          <div className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-xl">
            <AlertCircle className="size-6" />
          </div>

          <h2 className="mt-4 text-lg font-semibold">Couldn't load development servers</h2>

          <p className="text-muted-foreground mt-2 max-w-md text-sm">
            {describeApiError(serversQuery.error, "Something went wrong while loading your development servers.")}
          </p>

          <Button variant="outline" className="mt-5" onClick={() => serversQuery.refetch()}>
            <RefreshCw className="size-4" />
            Try again
          </Button>
        </div>
      )}

      {serversQuery.isPending && !serversQuery.isError && (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="border-border space-y-4 rounded-xl border p-5">
              <div className="flex items-center justify-between">
                <div className="bg-muted size-10 animate-pulse rounded-lg" />
                <div className="bg-muted h-5 w-20 animate-pulse rounded-full" />
              </div>
              <div className="space-y-2">
                <div className="bg-muted h-4 w-1/2 animate-pulse rounded" />
                <div className="bg-muted h-3 w-1/3 animate-pulse rounded" />
              </div>
              <div className="bg-muted h-16 animate-pulse rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {!serversQuery.isPending && !serversQuery.isError && servers.length === 0 && (
        <div className="border-border flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center">
          <div className="bg-muted flex size-14 items-center justify-center rounded-2xl">
            <Server className="text-muted-foreground size-7" />
          </div>

          <h2 className="mt-5 text-lg font-semibold">No development servers</h2>

          <p className="text-muted-foreground mt-2 max-w-sm text-sm leading-6">
            Start a development server from one of your projects to see it here.
          </p>
        </div>
      )}

      {!serversQuery.isPending && !serversQuery.isError && servers.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-medium">Managed servers</h2>
              <p className="text-muted-foreground mt-1 text-xs">Servers across all your projects</p>
            </div>

            <span className="text-muted-foreground text-xs">
              {servers.length} {servers.length === 1 ? "server" : "servers"}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {servers.map((server) => {
              const isProcessing = actionMutation.isPending && actionMutation.variables?.serverId === server.id;

              return (
                <article key={server.id} className="border-border bg-card rounded-xl border p-5 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
                        <Terminal className="text-muted-foreground size-5" />
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{server.projectName}</h3>
                        <p className="text-muted-foreground mt-1 text-xs">
                          {server.packageManager} run {server.script}
                        </p>
                      </div>
                    </div>

                    <Badge variant="outline" className={getStatusStyles(server.status)}>
                      {server.status.toLowerCase()}
                    </Badge>
                  </div>

                  <div className="bg-muted/30 mt-5 grid grid-cols-2 gap-3 rounded-lg border p-3">
                    <div>
                      <p className="text-muted-foreground text-xs">Port</p>
                      <p className="mt-1 text-sm font-medium tabular-nums">{server.port ?? "—"}</p>
                    </div>

                    <div>
                      <p className="text-muted-foreground text-xs">PID</p>
                      <p className="mt-1 text-sm font-medium tabular-nums">{server.pid ?? "—"}</p>
                    </div>
                  </div>

                  <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-2 text-xs">
                    <Clock3 className="size-3.5" />
                    <span>Started {formatDateTime(server.startedAt)}</span>
                  </div>

                  {server.error && <p className="text-destructive mt-3 text-xs leading-5">{server.error}</p>}

                  <div className="border-border mt-5 flex items-center justify-end gap-2 border-t pt-4">
                    {server.status === "RUNNING" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isProcessing}
                          onClick={() => handleAction(server, "restart")}
                        >
                          <RotateCw
                            className={`size-4 ${isProcessing && actionMutation.variables?.action === "restart" ? "animate-spin" : ""}`}
                          />
                          Restart
                        </Button>

                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={isProcessing}
                          onClick={() => handleAction(server, "stop")}
                        >
                          <Square className="size-3.5" />
                          Stop
                        </Button>
                      </>
                    )}

                    {server.status === "STOPPED" && (
                      <Button size="sm" variant="outline" disabled>
                        <Play className="size-4" />
                        Start
                      </Button>
                    )}

                    {(server.status === "CRASHED" || server.status === "STARTING" || server.status === "STOPPING") && (
                      <Button size="sm" variant="outline" disabled>
                        <RefreshCw className="size-4" />
                        {server.status === "CRASHED" ? "Crashed" : server.status.toLowerCase()}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {actionMutation.isError && (
        <p className="text-destructive text-sm">
          {describeApiError(actionMutation.error, "Couldn't perform the server action.")}
        </p>
      )}
    </main>
  );
}

export default DevServers;
