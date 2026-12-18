import { Server } from "lucide-react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import DevServersPanel from "@/features/dev-servers/dev-servers-panel";
import StartDevServerDialog from "@/features/dev-servers/start-dev-server-dialog";
import { useGetProjectDevServers } from "@/services/dev-servers/dev-servers";

function ProjectDevServersPage() {
  const { projectId = "" } = useParams<{ projectId: string }>();
  const serversQuery = useGetProjectDevServers(projectId);

  return (
    <main className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Server}
          category="Development"
          title="Dev Servers"
          description="Start, stop, and monitor development servers for this project."
        />
        <StartDevServerDialog projectId={projectId} />
      </div>

      <DevServersPanel
        query={serversQuery}
        emptyDescription="This project doesn't have any managed development servers yet. Start one to monitor it here."
      />
    </main>
  );
}

export default ProjectDevServersPage;
