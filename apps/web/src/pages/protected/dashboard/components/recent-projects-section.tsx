import EmptyState from "@/components/empty-state";
import QueryErrorState from "@/components/query-error-state";
import { Button } from "@/components/ui/button";
import { useGetRecentProjects } from "@/services/projects";
import { FolderGit2, FolderPlus } from "lucide-react";
import { Link } from "react-router";
import ProjectCard from "../../projects/components/project-card";

function ReecentProjectsSection() {
  const { data: response, isPending, isError, error, refetch } = useGetRecentProjects();
  const projects = response?.data ?? [];

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Recent projects</h2>
          <p className="text-muted-foreground text-sm">Pick up where you left off.</p>
        </div>
      </div>

      {isPending ? (
        <p className="text-muted-foreground py-10 text-center text-sm">Loading projects...</p>
      ) : isError ? (
        <QueryErrorState
          title="Couldn't load projects"
          error={error}
          fallback="Something went wrong while loading your projects."
          onRetry={refetch}
        />
      ) : projects.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.slice(0, 6).map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FolderGit2}
          title="No projects yet"
          description="Add your first local project to start managing your development workflow."
          action={
            <Button nativeButton={false} render={<Link to="/projects" />}>
              <FolderPlus className="size-4" />
              Get started
            </Button>
          }
        />
      )}
    </section>
  );
}

export default ReecentProjectsSection;
