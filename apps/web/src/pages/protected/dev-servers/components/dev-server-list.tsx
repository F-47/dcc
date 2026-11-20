import { AlertCircle, ExternalLink, Loader2, Play, RotateCw, Square, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TDevServer } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TDevServerAction } from "@/services/dev-servers";
import { formatDateTime } from "@/utils/date";

const STATUS_STYLES: Record<TDevServer["status"], string> = {
  RUNNING: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600",
  STARTING: "border-amber-500/20 bg-amber-500/10 text-amber-600",
  STOPPING: "border-amber-500/20 bg-amber-500/10 text-amber-600",
  CRASHED: "border-destructive/20 bg-destructive/10 text-destructive",
  STOPPED: "border-border bg-muted text-muted-foreground",
};

const COLUMNS = "md:grid md:grid-cols-[96px_minmax(0,1fr)_140px_72px_150px_240px] md:items-center md:gap-4";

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
        <Badge variant="outline" className={STATUS_STYLES[server.status]}>
          {server.status.toLowerCase()}
        </Badge>
      </div>

      <div className="min-w-0">
        <p className="truncate text-sm font-medium">
          {showProject && <span className="text-muted-foreground">{server.projectName} / </span>}
          {server.script}
        </p>
        <p className="text-muted-foreground truncate font-mono text-xs">
          {server.packageManager} run {server.script}
          {server.workspacePath !== "." && ` · ${server.workspacePath}`}
        </p>
        {server.error && (
          <p className="text-destructive mt-1 flex items-center gap-1 truncate text-xs" title={server.error}>
            <AlertCircle className="size-3 shrink-0" />
            {server.error}
          </p>
        )}
        {server.status === "CRASHED" && server.output.length > 0 && (
          <details className="mt-1 text-xs">
            <summary className="text-muted-foreground hover:text-foreground cursor-pointer">Show output</summary>
            <pre className="bg-muted/50 mt-2 max-h-60 overflow-auto rounded-md border p-2 font-mono whitespace-pre-wrap">
              {server.output.join("\n")}
            </pre>
          </details>
        )}
      </div>

      <Address server={server} />

      <p className="text-sm tabular-nums">
        <span className="text-muted-foreground text-xs md:hidden">PID </span>
        {server.pid ?? <span className="text-muted-foreground">—</span>}
      </p>

      <p className="text-muted-foreground text-xs">
        <span className="md:hidden">Started </span>
        {formatDateTime(server.startedAt)}
      </p>

      <div className="flex justify-start gap-2 md:justify-end">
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
        body={`"${server.script}" is still running. Deleting it will stop the process and remove it from the list.`}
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
