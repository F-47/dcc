import { Cable, KeyRound, Plus } from "lucide-react";
import { useState } from "react";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SshServerForm from "@/features/ssh-servers/ssh-server-form";
import { useGetSshServers } from "@/services/ssh-servers";

function SshPage() {
  const serversQuery = useGetSshServers();
  const [isAdding, setIsAdding] = useState(false);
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Cable}
          category="Workspace"
          title="SSH servers"
          description="Keep the details of your servers in one place."
        />
        <Button onClick={() => setIsAdding(true)}>
          <Plus className="size-4" />
          Add server
        </Button>
      </div>

      {servers.length === 0 ? (
        <EmptyState icon={Cable} title="No servers yet" description="Add the servers you use." />
      ) : (
        <ul className="border-border divide-border divide-y rounded-xl border">
          {servers.map((server) => (
            <li key={server.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0 space-y-1">
                <p className="truncate font-medium">{server.name}</p>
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
            </li>
          ))}
        </ul>
      )}

      <Dialog open={isAdding} onOpenChange={setIsAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add server</DialogTitle>
            <DialogDescription>The details you would give the ssh command.</DialogDescription>
          </DialogHeader>
          <SshServerForm onClose={() => setIsAdding(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SshPage;
