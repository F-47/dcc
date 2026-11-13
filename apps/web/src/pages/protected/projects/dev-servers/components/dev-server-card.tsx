import type { TDevServer } from "@dcc/shared";
import { AlertCircle, Play, RefreshCw, Square, Terminal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/utils/date";

function getStatusVariant(status: TDevServer["status"]) {
  switch (status) {
    case "RUNNING":
      return "default";
    case "STARTING":
    case "STOPPING":
      return "secondary";
    case "CRASHED":
      return "destructive";
    default:
      return "outline";
  }
}

type Props = {
  server: TDevServer;
  onStop: (serverId: string) => void;
  onRestart: (serverId: string) => void;
  isPending: boolean;
};

function DevServerCard({ server, onStop, onRestart, isPending }: Props) {
  const isRunning = server.status === "RUNNING";
  const isTransitioning = server.status === "STARTING" || server.status === "STOPPING";
  const canStart = server.status === "STOPPED" || server.status === "CRASHED";

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
            <Terminal className="text-muted-foreground size-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <CardTitle className="truncate text-base">{server.script}</CardTitle>
            <CardDescription>
              {server.packageManager} run {server.script}
            </CardDescription>
          </div>
        </div>
        <Badge variant={getStatusVariant(server.status)}>{server.status}</Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <p className="text-muted-foreground text-xs">Port</p>
            <p className="text-sm font-medium">{server.port ?? "Not configured"}</p>
          </div>

          <div className="space-y-1">
            <p className="text-muted-foreground text-xs">PID</p>
            <p className="text-sm font-medium">{server.pid ?? "—"}</p>
          </div>

          <div className="space-y-1">
            <p className="text-muted-foreground text-xs">Started</p>
            <p className="text-sm font-medium">{formatDate(server.startedAt)}</p>
          </div>
        </div>

        {server.error && (
          <div className="border-destructive/30 bg-destructive/5 text-destructive flex gap-2 rounded-md border p-3 text-sm">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <p className="break-words">{server.error}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          {canStart && (
            <Button size="sm" onClick={() => onRestart(server.id)} disabled={isPending}>
              <Play className="mr-2 size-4" />
              Start
            </Button>
          )}

          {isRunning && (
            <>
              <Button size="sm" variant="outline" onClick={() => onRestart(server.id)} disabled={isPending}>
                <RefreshCw className="mr-2 size-4" />
                Restart
              </Button>

              <Button size="sm" variant="destructive" onClick={() => onStop(server.id)} disabled={isPending}>
                <Square className="mr-2 size-3" />
                Stop
              </Button>
            </>
          )}

          {isTransitioning && (
            <Button size="sm" variant="outline" disabled>
              <RefreshCw className="mr-2 size-4 animate-spin" />
              {server.status === "STARTING" ? "Starting..." : "Stopping..."}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default DevServerCard;
