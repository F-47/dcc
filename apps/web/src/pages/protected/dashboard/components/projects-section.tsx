import { Eye, FolderGit2, FolderPlus, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { TGetProject } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import EmptyState from "@/components/empty-state";
import QueryErrorState from "@/components/query-error-state";
import StackBadges from "@/components/stack-badges";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useDeleteProject } from "@/services/projects";

type Props = {
  projects: TGetProject[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  setIsOpen: (isOpen: boolean) => void;
  setSelectedProject: (project: TGetProject) => void;
};

function ProjectsSection({ projects, isLoading, isError, error, refetch, setIsOpen, setSelectedProject }: Props) {
  const navigate = useNavigate();
  const [projectToDelete, setProjectToDelete] = useState<TGetProject | null>(null);
  const deleteProjectMutation = useDeleteProject();

  const handleDeleteProject = () => {
    if (!projectToDelete) return;

    deleteProjectMutation.mutate(String(projectToDelete.id), {
      onSuccess: () => {
        toast.add({
          title: "Project deleted",
          description: `Project "${projectToDelete.name}" has been deleted successfully.`,
          type: "success",
        });

        setProjectToDelete(null);
      },
      onError: (error) => {
        toast.add({
          title: "Error deleting project",
          description: describeApiError(error, "Couldn't delete project"),
          type: "error",
        });
      },
    });
  };

  return (
    <>
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Recent projects</h2>
            <p className="text-muted-foreground text-sm">Pick up where you left off.</p>
          </div>
        </div>

        {isLoading ? (
          <p className="text-ink-soft py-10 text-center text-sm">Loading projects...</p>
        ) : isError ? (
          <QueryErrorState
            title="Couldn't load projects"
            error={error}
            fallback="Something went wrong while loading your projects."
            onRetry={() => refetch()}
          />
        ) : projects.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.slice(0, 6).map((project) => (
              <Card key={project.id}>
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-center justify-between">
                    <div className="bg-muted/50 rounded-lg border p-2">
                      <FolderGit2 className="size-5" />
                    </div>

                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" onClick={() => navigate(`/projects/${project.id}`)}>
                        <Eye className="size-4" />
                        <span className="sr-only">View {project.name}</span>
                      </Button>

                      <Button variant="ghost" size="icon" onClick={() => setSelectedProject(project)}>
                        <Pencil className="size-4" />
                        <span className="sr-only">Edit {project.name}</span>
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setProjectToDelete(project)}
                      >
                        <Trash2 className="size-4" />
                        <span className="sr-only">Delete {project.name}</span>
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-semibold">{project.name}</h3>
                    <p className="text-muted-foreground truncate text-xs" title={project.path}>
                      {project.path}
                    </p>
                  </div>

                  <StackBadges stack={project.metadata} />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FolderGit2}
            title="No projects yet"
            description="Add your first local project to start managing your development workflow."
            action={
              <Button onClick={() => setIsOpen(true)}>
                <FolderPlus className="mr-2 size-4" />
                Add your first project
              </Button>
            }
          />
        )}
      </section>

      <ConfirmRemoveDialog
        open={Boolean(projectToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteProjectMutation.isPending) {
            setProjectToDelete(null);
          }
        }}
        title="Delete project?"
        body={
          <>
            Are you sure you want to delete <strong>{projectToDelete?.name}</strong>? This action cannot be undone.
          </>
        }
        confirmLabel="Delete project"
        keepLabel="Keep project"
        pending={deleteProjectMutation.isPending}
        onConfirm={handleDeleteProject}
      />
    </>
  );
}

export default ProjectsSection;
