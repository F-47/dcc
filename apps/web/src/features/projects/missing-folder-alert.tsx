import { FolderSearch, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { TGetProject } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useDeleteProject } from "@/services/projects/projects";
import { useProjectRelocation } from "./use-project-relocation";

type Props = {
  project: TGetProject;
};

function MissingFolderAlert({ project }: Props) {
  const navigate = useNavigate();
  const { relocate, isRelocating } = useProjectRelocation(project);
  const deleteProjectMutation = useDeleteProject();
  const [isRemoveOpen, setIsRemoveOpen] = useState(false);

  const handleRemove = () =>
    deleteProjectMutation.mutate(String(project.id), {
      onSuccess: () => {
        toast.add({ title: "Project removed", description: `"${project.name}" was removed.`, type: "success" });
        navigate("/projects");
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't remove the project",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-500" />
        <div className="space-y-1">
          <p className="text-sm font-medium">This project's folder is missing</p>
          <p className="text-muted-foreground text-sm break-all">
            Nothing was found at {project.path}. It may have been moved, renamed or deleted.
          </p>
        </div>
      </div>

      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" onClick={relocate} disabled={isRelocating}>
          <FolderSearch className="size-4" />
          {isRelocating ? "Moving..." : "Choose new location"}
        </Button>
        <Button variant="destructive" size="sm" onClick={() => setIsRemoveOpen(true)}>
          <Trash2 className="size-4" />
          Remove project
        </Button>
      </div>

      <ConfirmRemoveDialog
        open={isRemoveOpen}
        onOpenChange={(open) => {
          if (!open && !deleteProjectMutation.isPending) setIsRemoveOpen(false);
        }}
        title="Remove project?"
        body={
          <>
            <strong>{project.name}</strong> is removed from DevEye with its todos and bookmarks. No files are deleted.
          </>
        }
        confirmLabel="Remove project"
        keepLabel="Keep project"
        pending={deleteProjectMutation.isPending}
        onConfirm={handleRemove}
      />
    </div>
  );
}

export default MissingFolderAlert;
