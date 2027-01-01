import { FolderPlus, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { selectProjectFolder, useAddProjectApp } from "@/services/projects/projects";

type Props = {
  projectId: string;
};

function AddAppButton({ projectId }: Props) {
  const addMutation = useAddProjectApp(projectId);
  const [isPicking, setIsPicking] = useState(false);
  const pickController = useRef<AbortController | null>(null);

  useEffect(() => () => pickController.current?.abort(), []);

  const pickAndAdd = async () => {
    const controller = new AbortController();
    pickController.current = controller;
    setIsPicking(true);

    try {
      const folder = await selectProjectFolder(controller.signal, projectId);
      if (folder) await addMutation.mutateAsync({ folder });
    } catch (error) {
      if (controller.signal.aborted) return;

      toast.add({
        title: "Couldn't add the folder",
        description: describeApiError(error, "Something went wrong"),
        type: "error",
      });
    } finally {
      setIsPicking(false);
    }
  };

  return (
    <Button type="button" variant="outline" disabled={isPicking} onClick={pickAndAdd}>
      {isPicking ? <Loader2 className="animate-spin" /> : <FolderPlus />}
      Add app folder
    </Button>
  );
}

export default AddAppButton;
