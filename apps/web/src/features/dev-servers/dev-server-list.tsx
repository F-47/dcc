import { AlertCircle, ExternalLink, Loader2, Play, RotateCw, ScrollText, Square, Trash2, Workflow } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { devServerCommandLine, devServerLabel, type TDevServer } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TDevServerAction } from "@/services/dev-servers/dev-servers";
import { formatDate } from "@/utils/date";
import { devServerLogsUrl } from "@/utils/dev-server-url";
import DevServerStatusBadge from "./dev-server-status-badge";

const COLUMNS = "md:grid md:grid-cols-[96px_minmax(0,1fr)_140px_64px_110px_300px] md:items-center md:gap-4";

type TAction = TDevServerAction["action"];

type Props = {
  servers: TDevServer[];
  showProject?: boolean;
  onAction: (server: TDevServer, action: TAction) => void;
  pendingAction?: Pick<TDevServerAction, "serverId" | "action">;
};

function DevServerList({ servers, showProject = false, onAction, pendingAction }: Props) {
  return (
    <div className="border-border bg-card overflow-hidden rounded-xl border">
      <div
        className={`border-border bg-muted/30 text-muted-foreground hidden border-b px-5 py-3 text-xs font-medium ${COLUMNS}`}
      >
        <span>Status</span>
        <span>Server</span>
        <span>Address</span>
        <span>PID</span>
        <span>Started</span>
        <span className="text-right">Actions</span>
      </div>

      <ul className="divide-border divide-y">
        {servers.map((server) => (
          <DevServerRow
            key={server.id}
            server={server}
            showProject={showProject}
            onAction={onAction}
            pendingAction={pendingAction?.serverId === server.id ? pendingAction.action : undefined}
          />
        ))}
      </ul>
    </div>
  );
}

type RowProps = Omit<Props, "servers" | "pendingAction"> & {
  server: TDevServer;
  pendingAction?: TAction;
};

function DevServerRow({ server, showProject, onAction, pendingAction }: RowProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const isBusy = pendingAction !== undefined;
  const isRunning = server.status === "RUNNING";
  const isFinished = server.status === "STOPPED" || server.status === "CRASHED";
  const isTransitioning = server.status === "STARTING" || server.status === "STOPPING";

  const handleDelete = () => (isFinished ? onAction(server, "delete") : setIsConfirmingDelete(true));

  return (
    <li className={`flex flex-col gap-3 px-5 py-4 ${COLUMNS}`}>
      <div>
        <DevServerStatusBadge status={server.status} />
      </div>

      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-sm font-medium">
            {showProject && server.projectName && (
              <span className="text-muted-foreground">{server.projectName} / </span>
            )}
            {devServerLabel(server)}
          </p>
          {server.workflow && (
            <Badge variant="outline" className="shrink-0" title="Started by a workflow">
              <Workflow className="size-3" />
              {server.workflow.name}
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground truncate font-mono text-xs">
          {devServerCommandLine(server)}
          {server.workspacePath !== "." && ` · ${server.workspacePath}`}
        </p>
        {server.error && (
          <p className="text-destructive mt-1 flex items-center gap-1 truncate text-xs" title={server.error}>
            <AlertCircle className="size-3 shrink-0" />
            {server.error}
          </p>
        )}
      </div>

      <Address server={server} />

      <p className="text-sm tabular-nums">
        <span className="text-muted-foreground text-xs md:hidden">PID </span>
        {server.pid ?? <span className="text-muted-foreground">—</span>}
      </p>

      <p className="text-muted-foreground text-xs">
        <span className="md:hidden">Started </span>
        {formatDate(server.startedAt)}
      </p>

      <div className="flex justify-start gap-2 md:justify-end">
        <Button size="sm" variant="outline" nativeButton={false} render={<Link to={devServerLogsUrl(server)} />}>
          <ScrollText className="size-4" />
          Logs
        </Button>

        {isRunning && (
          <>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => onAction(server, "restart")}>
              <RotateCw className={`size-4 ${pendingAction === "restart" ? "animate-spin" : ""}`} />
              Restart
            </Button>
            <Button size="sm" variant="outline" disabled={isBusy} onClick={() => onAction(server, "stop")}>
              <Square className="size-3.5" />
              Stop
            </Button>
          </>
        )}

        {isFinished && (
          <Button size="sm" variant="outline" disabled={isBusy} onClick={() => onAction(server, "restart")}>
            {pendingAction === "restart" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            Run again
          </Button>
        )}

        {isTransitioning && (
          <Button size="sm" variant="outline" disabled>
            <Loader2 className="size-4 animate-spin" />
            {server.status === "STARTING" ? "Starting..." : "Stopping..."}
          </Button>
        )}

        <Button
          size="icon-sm"
          variant="ghost"
          className="text-muted-foreground hover:text-destructive"
          aria-label="Delete server"
          title="Delete server"
          disabled={isBusy || isTransitioning}
          onClick={handleDelete}
        >
          {pendingAction === "delete" ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
        </Button>
      </div>

      <ConfirmRemoveDialog
        open={isConfirmingDelete}
        onOpenChange={setIsConfirmingDelete}
        title="Delete running server?"
        body={`"${devServerLabel(server)}" is still running. Deleting it will stop the process and remove it from the list.`}
        confirmLabel="Stop and delete"
        keepLabel="Keep it running"
        onConfirm={() => {
          setIsConfirmingDelete(false);
          onAction(server, "delete");
        }}
      />
    </li>
  );
}

function Address({ server }: { server: TDevServer }) {
  const url = server.url ?? (server.port ? `http://localhost:${server.port}` : null);
  const label = <span className="text-muted-foreground text-xs md:hidden">Address </span>;

  if (!url) {
    return (
      <p className="text-sm">
        {label}
        <span className="text-muted-foreground">—</span>
      </p>
    );
  }

  const host = new URL(url).host;

  if (server.status !== "RUNNING") {
    return (
      <p className="text-muted-foreground truncate font-mono text-xs">
        {label}
        {host}
      </p>
    );
  }

  return (
    <p className="min-w-0">
      {label}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="text-primary inline-flex max-w-full items-center gap-1 font-mono text-xs hover:underline"
      >
        <span className="truncate">{host}</span>
        <ExternalLink className="size-3 shrink-0" />
      </a>
    </p>
  );
}

export default DevServerList;
