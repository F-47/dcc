import { Server } from "lucide-react";
import PageIntro from "@/components/page-intro";
import DevServersPanel from "@/features/dev-servers/dev-servers-panel";
import StartDevServerDialog from "@/features/dev-servers/start-dev-server-dialog";
import { useGetDevServers } from "@/services/dev-servers/dev-servers";

function DevServersPage() {
  const serversQuery = useGetDevServers();

  return (
    <main className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Server}
          category="Development"
          title="Dev Servers"
          description="Manage development servers running across your projects."
        />
        <StartDevServerDialog />
      </div>

      <DevServersPanel
        query={serversQuery}
        showProject
        emptyDescription="No servers are running yet. Start one for any of your projects."
      />
    </main>
  );
}

export default DevServersPage;
