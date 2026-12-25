import { FolderKanban, Server } from "lucide-react";
import { Link } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { countDevServers, useGetDevServers } from "@/services/dev-servers/dev-servers";
import { useGetProjects } from "@/services/projects/projects";
import { pluralize } from "@/utils/pluralize";

function WorkspaceSummary() {
  const projectsQuery = useGetProjects({ limit: 1 });
  const serversQuery = useGetDevServers();

  const totalProjects = projectsQuery.data?.pagination.total;
  const runningServers = serversQuery.data ? countDevServers(serversQuery.data).running : undefined;

  if (projectsQuery.isPending || serversQuery.isPending) {
    return (
      <div role="status" aria-label="Loading your workspace" className="flex flex-wrap gap-2">
        <Skeleton className="h-7.5 w-28 rounded-full" />
        <Skeleton className="h-7.5 w-48 rounded-full" />
      </div>
    );
  }

  if (totalProjects === undefined && runningServers === undefined) return null;

  return (
    <ul className="flex flex-wrap items-center gap-2 text-sm">
      {totalProjects !== undefined && (
        <li>
          <Link
            to="/projects"
            className="bg-primary/10 text-foreground hover:bg-primary/15 border-primary/20 inline-flex items-center gap-2 rounded-full border px-3 py-1 transition-colors"
          >
            <FolderKanban className="text-primary size-3.5" />
            {pluralize(totalProjects, "project")}
          </Link>
        </li>
      )}

      {runningServers !== undefined && (
        <li>
          <Link
            to="/dev-servers"
            className="bg-card hover:bg-accent/50 inline-flex items-center gap-2 rounded-full border px-3 py-1 transition-colors"
          >
            {runningServers > 0 ? (
              <span className="bg-success size-2 rounded-full" aria-hidden />
            ) : (
              <Server className="text-muted-foreground size-3.5" />
            )}
            {runningServers > 0 ? `${pluralize(runningServers, "dev server")} running` : "No dev servers running"}
          </Link>
        </li>
      )}
    </ul>
  );
}

export default WorkspaceSummary;
