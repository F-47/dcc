import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { memoryUpdateSchema, type TMemoryEntry, type TMemoryUpdate } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useUpdateMemory } from "@/services/ai/ai-memory";
import { describeApiError } from "@/services/api/axios";

type Props = {
  entry: TMemoryEntry;
  projectId: string;
  onClose: () => void;
};

function MemoryEditDialog({ entry, projectId, onClose }: Props) {
  const updateMutation = useUpdateMemory(projectId);
  const form = useForm<TMemoryUpdate>({
    resolver: zodResolver(memoryUpdateSchema),
    defaultValues: { content: entry.content },
  });

  const onSubmit = ({ content }: TMemoryUpdate) =>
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
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
          <Controller
            name="content"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <Textarea
                  {...field}
                  aria-label={`Contents of ${entry.fileName}`}
                  className="min-h-72 font-mono text-xs"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={updateMutation.isPending} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              disabledReason={!form.formState.isDirty && "You haven't changed anything yet"}
            >
              {updateMutation.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default MemoryEditDialog;
