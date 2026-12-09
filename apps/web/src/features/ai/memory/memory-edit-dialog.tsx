import { useState } from "react";
import type { TMemoryEntry } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useUpdateMemory } from "@/services/ai-memory";
import { describeApiError } from "@/services/axios";

type Props = {
  entry: TMemoryEntry;
  projectId: string;
  onClose: () => void;
};

function MemoryEditDialog({ entry, projectId, onClose }: Props) {
  const [content, setContent] = useState(entry.content);
  const updateMutation = useUpdateMemory(projectId);

  const save = () =>
    updateMutation.mutate(
      { fileName: entry.fileName, content },
      {
        onSuccess: () => {
          toast.add({ title: `Saved ${entry.name}`, type: "success" });
          onClose();
        },
        onError: (error) =>
          toast.add({
            title: "Couldn't save this memory",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit {entry.name}</DialogTitle>
          <DialogDescription>
            The whole file, front matter included. Claude Code reads it when the fact is relevant.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label={`Contents of ${entry.fileName}`}
          className="min-h-72 font-mono text-xs"
          value={content}
          onChange={(event) => setContent(event.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={updateMutation.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={updateMutation.isPending || content === entry.content} onClick={save}>
            {updateMutation.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default MemoryEditDialog;
