import { Cable, KeyRound, Pencil, Plus, SquareTerminal, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TSshServer } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import SshServerForm from "@/features/ssh-servers/ssh-server-form";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useGetTerminals } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";
import { useConnectSshServer, useDeleteSshServer, useGetSshServers } from "@/services/ssh-servers";

function SshPage() {
  const serversQuery = useGetSshServers();
  const connectMutation = useConnectSshServer();
  const deleteMutation = useDeleteSshServer();
  const drawer = useTerminalDrawer();
  const { data: terminals = [] } = useGetTerminals();
  const [formFor, setFormFor] = useState<TSshServer | "new" | null>(null);
  const [serverToRemove, setServerToRemove] = useState<TSshServer | null>(null);
  const servers = serversQuery.data;

  if (!servers) {
    return (
      <QueryFallback
        query={serversQuery}
        loadingLabel="Loading servers..."
        errorTitle="Couldn't load your servers"
        errorFallback="We couldn't retrieve your saved servers."
      />
    );
  }

  const showError = (title: string) => (error: Error) =>
    toast.add({ title, description: describeApiError(error, "Something went wrong"), type: "error" });

  const connect = (server: TSshServer) =>
    connectMutation.mutate(server.id, {
      onSuccess: (session) => drawer.show(session.id),
      onError: showError(`Couldn't connect to ${server.name}`),
    });

  const remove = (server: TSshServer) =>
    deleteMutation.mutate(server.id, {
      onSuccess: () => setServerToRemove(null),
      onError: showError(`Couldn't remove ${server.name}`),
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Cable}
          category="Workspace"
          title="SSH servers"
          description="Save your servers once, then connect to them in DevEye's terminal."
        />
        <Button onClick={() => setFormFor("new")}>
          <Plus className="size-4" />
          Add server
        </Button>
      </div>

      {servers.length === 0 ? (
        <EmptyState icon={Cable} title="No servers yet" description="Add a server to connect to it with one click." />
      ) : (
        <ul className="border-border divide-border divide-y rounded-xl border">
          {servers.map((server) => {
            const openTerminal = terminals.findLast(({ serverId, isRunning }) => isRunning && serverId === server.id);
            const isConnecting = connectMutation.isPending && connectMutation.variables === server.id;

            return (
              <li key={server.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium">{server.name}</p>
                    {openTerminal && <Badge variant="secondary">Terminal open</Badge>}
                  </div>
                  <p className="text-muted-foreground truncate font-mono text-xs">
                    {server.username}@{server.host}
                    {server.port && ` · port ${server.port}`}
                  </p>
                  {server.keyPath && (
                    <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                      <KeyRound className="size-3 shrink-0" />
                      <span className="truncate">{server.keyPath}</span>
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {openTerminal && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Open another terminal on ${server.name}`}
                      title="Open another terminal"
                      disabled={connectMutation.isPending}
                      onClick={() => connect(server)}
                    >
                      <Plus />
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={connectMutation.isPending}
                    onClick={() => (openTerminal ? drawer.show(openTerminal.id) : connect(server))}
                  >
                    <SquareTerminal />
                    {isConnecting ? "Connecting..." : openTerminal ? "Show terminal" : "Connect"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${server.name}`}
                    title="Edit"
                    onClick={() => setFormFor(server)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${server.name}`}
                    title="Remove"
                    onClick={() => setServerToRemove(server)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={formFor !== null} onOpenChange={(open) => !open && setFormFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formFor === "new" ? "Add server" : "Edit server"}</DialogTitle>
            <DialogDescription>The details you would give the ssh command.</DialogDescription>
          </DialogHeader>
          <SshServerForm server={formFor === "new" ? null : formFor} onClose={() => setFormFor(null)} />
        </DialogContent>
      </Dialog>

      <ConfirmRemoveDialog
        open={serverToRemove !== null}
        onOpenChange={(open) => !open && setServerToRemove(null)}
        title="Remove server?"
        body={
          <>
            This removes <span className="text-foreground font-medium">{serverToRemove?.name}</span> from DevEye. The
            server and your key file aren't touched.
          </>
        }
        confirmLabel="Remove server"
        pending={deleteMutation.isPending}
        onConfirm={() => serverToRemove && remove(serverToRemove)}
      />
    </div>
  );
}

export default SshPage;
