import { cn } from "cn";
import { FolderGit2, FolderOpen, FolderSearch, MoreHorizontal, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { TGetProject } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import ProjectGitAccountLabel from "@/components/project-git-account-label";
import StackBadges from "@/components/stack-badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useDeleteProject, useOpenProjectFolder } from "@/services/projects/projects";
import { formatRelativeTime } from "@/utils/date";
import { getProjectTone } from "@/utils/tone";
import ProjectForm from "./project-form";
import { useProjectRelocation } from "./use-project-relocation";

type Props = {
  project: TGetProject;
};

function ProjectCard({ project }: Props) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const deleteProjectMutation = useDeleteProject();
  const { relocate, isRelocating } = useProjectRelocation(project);
  const openFolderMutation = useOpenProjectFolder();

  const handleOpenFolder = () =>
    openFolderMutation.mutate(project.id, {
      onError: (error) =>
        toast.add({
          title: "Couldn't open the folder",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  const handleDeleteProject = () => {
    deleteProjectMutation.mutate(String(project.id), {
      onSuccess: () => {
        toast.add({
          title: "Project deleted",
          description: `Project "${project.name}" has been deleted successfully.`,
          type: "success",
        });

        setIsDeleteOpen(false);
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
      <Card className="group hover:border-primary/40 hover:shadow-primary/5 relative isolate h-full overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 -translate-x-full bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,0.04)_45%,rgba(255,255,255,0.12)_50%,rgba(255,255,255,0.04)_55%,transparent_75%)] transition-transform duration-700 ease-in-out group-hover:translate-x-full"
        />

        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className={cn("rounded-lg border p-2.5", getProjectTone(project.id))}>
              <FolderGit2 className="size-5" />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:bg-primary/10 hover:text-primary relative z-20 size-7"
                    aria-label={`Actions for ${project.name}`}
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                }
              />

              <DropdownMenuContent align="end" className="w-48">
                {project.folderMissing ? (
                  <DropdownMenuItem onClick={relocate} disabled={isRelocating}>
                    <FolderSearch className="size-4" />
                    Choose new location
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={handleOpenFolder}>
                    <FolderOpen className="size-4" />
                    Go to folder
                  </DropdownMenuItem>
                )}

                <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
                  <Pencil className="size-4" />
                  Edit project
                </DropdownMenuItem>

                <DropdownMenuItem variant="destructive" onClick={() => setIsDeleteOpen(true)}>
                  <Trash2 className="size-4" />
                  Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-5 space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="min-w-0 truncate font-semibold">{project.name}</h3>
              {project.group && (
                <Badge variant="outline" className="max-w-32 shrink-0 truncate">
                  {project.group}
                </Badge>
              )}
            </div>

            <p className="text-muted-foreground truncate text-xs" title={project.path}>
              {project.path}
            </p>

            {project.folderMissing && (
              <Badge
                variant="outline"
                className="border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
              >
                <TriangleAlert className="size-3" />
                Folder missing
              </Badge>
            )}

            <StackBadges stack={project.metadata} maxItems={3} />
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t pt-4">
            <ProjectGitAccountLabel project={project} />

            <span className="text-muted-foreground shrink-0 text-xs">
              {project.lastOpenedAt ? `Opened ${formatRelativeTime(project.lastOpenedAt)}` : "Not opened yet"}
            </span>
          </div>

          <Link
            to={`/projects/${project.id}`}
            className="absolute inset-0 z-10 rounded-[inherit]"
            aria-label={`Open ${project.name}`}
          />
        </CardContent>
      </Card>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit project</DialogTitle>
            <DialogDescription>Update your project details and configuration.</DialogDescription>
          </DialogHeader>

          <ProjectForm project={project} setIsOpen={setIsEditOpen} />
        </DialogContent>
      </Dialog>

      <ConfirmRemoveDialog
        open={isDeleteOpen}
        onOpenChange={(open) => {
          if (!open && !deleteProjectMutation.isPending) {
            setIsDeleteOpen(false);
          }
        }}
        title="Delete project?"
        body={
          <>
            Are you sure you want to delete <strong>{project.name}</strong>? This action cannot be undone.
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

export default ProjectCard;
