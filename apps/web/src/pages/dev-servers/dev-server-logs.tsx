import { ArrowLeft, ScrollText } from "lucide-react";
import { Link, useParams } from "react-router";
import { devServerCommandLine, devServerLabel } from "@deveye/shared";
import PageIntro from "@/components/page-intro";
import { Button } from "@/components/ui/button";
import DevServerStatusBadge from "@/features/dev-servers/dev-server-status-badge";
import LogViewer from "@/features/dev-servers/log-viewer";
import { useDevServerLogs, type TLogConnection } from "@/services/dev-servers/dev-server-logs";
import { useGetDevServers } from "@/services/dev-servers/dev-servers";

const CONNECTION_LABELS: Record<TLogConnection, string> = {
  connecting: "Connecting...",
  live: "Live",
  reconnecting: "Reconnecting...",
  closed: "Disconnected",
};

const CONNECTION_DOTS: Record<TLogConnection, string> = {
  connecting: "bg-warning",
  live: "bg-success",
  reconnecting: "bg-warning",
  closed: "bg-muted-foreground",
};

function DevServerLogsPage() {
  const { projectId, serverId = "" } = useParams<{ projectId: string; serverId: string }>();
  const serversQuery = useGetDevServers();
  const { logs, connection, error } = useDevServerLogs(serverId);

  const server = serversQuery.data?.find((item) => item.id === serverId);

  return (
    <main className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={ScrollText}
          category="Development"
          title={server ? `${devServerLabel(server)} logs` : "Server logs"}
          description={
            server
              ? `${devServerCommandLine(server)}${server.workspacePath === "." ? "" : ` · ${server.workspacePath}`}`
              : "Live output from this development server."
          }
        />
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to={projectId ? `/projects/${projectId}/dev-servers` : "/dev-servers"} />}
        >
          <ArrowLeft className="size-4" />
          Dev servers
        </Button>
      </div>

      <div className="border-border bg-card flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border p-4">
        {server && <DevServerStatusBadge status={server.status} />}
        <div className="flex items-center gap-2" role="status">
          <span className={`size-2 rounded-full ${CONNECTION_DOTS[connection]}`} />
          <span className="text-muted-foreground text-sm">{CONNECTION_LABELS[connection]}</span>
        </div>
        <span className="text-muted-foreground ml-auto text-sm tabular-nums">{logs.length} lines</span>
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}
      {server?.error && <p className="text-destructive text-sm">{server.error}</p>}

      <LogViewer
        key={serverId}
        logs={logs}
        label="Development server output"
        emptyMessage={connection === "live" ? "No output yet." : CONNECTION_LABELS[connection]}
      />
    </main>
  );
}

export default DevServerLogsPage;
