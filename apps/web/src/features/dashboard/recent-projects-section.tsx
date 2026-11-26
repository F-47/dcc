import { AlertCircle, ArrowRight, FolderGit2, FolderPlus, RotateCcw } from "lucide-react";
import { Link } from "react-router";
import EmptyState from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError } from "@/services/axios";
import { useGetRecentProjects } from "@/services/projects";
import RecentProjectRow from "./recent-project-row";

const RECENT_LIMIT = 6;

function RecentProjectsSection() {
  const { data: projects = [], isPending, isError, error, refetch } = useGetRecentProjects();

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Recent projects</h2>
          <p className="text-muted-foreground text-sm">Pick up where you left off.</p>
        </div>

        <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/projects" />}>
          All projects
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {isPending ? (
        <div
          role="status"
          aria-label="Loading projects"
          className="divide-border space-y-px overflow-hidden rounded-xl border"
        >
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-16 rounded-none" />
          ))}
        </div>
      ) : isError ? (
        <div className="border-destructive/30 bg-destructive/5 flex items-center justify-between gap-4 rounded-xl border p-4">
          <p className="text-destructive flex items-center gap-2 text-sm">
            <AlertCircle className="size-4 shrink-0" />
            {describeApiError(error, "Something went wrong while loading your projects.")}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RotateCcw className="size-4" />
            Try again
          </Button>
        </div>
      ) : projects.length > 0 ? (
        <ul className="bg-card divide-border divide-y overflow-hidden rounded-xl border">
          {projects.slice(0, RECENT_LIMIT).map((project) => (
            <RecentProjectRow key={project.id} project={project} />
          ))}
        </ul>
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

export default RecentProjectsSection;
