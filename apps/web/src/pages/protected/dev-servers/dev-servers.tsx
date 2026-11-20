import { Server } from "lucide-react";
import PageIntro from "@/components/page-intro";
import { useGetDevServers } from "@/services/dev-servers";
import DevServersPanel from "./components/dev-servers-panel";
import StartDevServerDialog from "./components/start-dev-server-dialog";

function DevServers() {
  const serversQuery = useGetDevServers();

  return (
    <main className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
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

export default DevServers;
