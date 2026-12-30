import { useState } from "react";
import type { TGetProject } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { selectProjectFolder, useUpdateProject } from "@/services/projects/projects";

export function useProjectRelocation(project: TGetProject) {
  const updateProjectMutation = useUpdateProject(String(project.id));
  const [isPicking, setIsPicking] = useState(false);

  const relocate = async () => {
    setIsPicking(true);
    try {
      const path = await selectProjectFolder();
      if (!path) return;

      await updateProjectMutation.mutateAsync({ path });
      toast.add({ title: "Project moved", description: `"${project.name}" now points to ${path}.`, type: "success" });
    } catch (error) {
      toast.add({
        title: "Couldn't move the project",
        description: describeApiError(error, "Something went wrong"),
        type: "error",
      });
    } finally {
      setIsPicking(false);
    }
  };

  return { relocate, isRelocating: isPicking || updateProjectMutation.isPending };
}
