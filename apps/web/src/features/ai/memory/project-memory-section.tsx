import { FolderOpen, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { MEMORY_INDEX_MAX_BYTES, MEMORY_INDEX_MAX_LINES, type TMemoryEntry, type TProjectMemory } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import SectionError from "@/components/states/section-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useGetProjectMemory, useOpenMemoryFolder, useRemoveMemory } from "@/services/ai/ai-memory";
import { describeApiError } from "@/services/api/axios";
import MemoryEditDialog from "./memory-edit-dialog";

type Props = {
  projectId: string;
};

function ProjectMemorySection({ projectId }: Props) {
  const memoryQuery = useGetProjectMemory(projectId);
  const openFolderMutation = useOpenMemoryFolder(projectId);

  const openFolder = () =>
    openFolderMutation.mutate(undefined, {
      onError: (error) =>
        toast.add({
          title: "Couldn't open the folder",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <section className="space-y-4">
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold">Memory</h2>
        <p className="text-muted-foreground text-sm">
          What Claude Code has remembered about this project. Its index is loaded into every session here, so remove
          facts that are no longer true.
        </p>
        {memoryQuery.data && (
          <button
            type="button"
            onClick={openFolder}
            title="Open in your file manager"
            className="hover:text-primary text-muted-foreground inline-flex items-start gap-1.5 text-left font-mono text-xs break-all hover:underline"
          >
            <FolderOpen className="mt-px size-3.5 shrink-0" />
            {memoryQuery.data.folder}
          </button>
        )}
      </div>

      {memoryQuery.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : memoryQuery.isError ? (
        <SectionError
          error={memoryQuery.error}
          fallback="Couldn't read this project's memory"
          onRetry={() => memoryQuery.refetch()}
        />
      ) : (
        <MemoryList memory={memoryQuery.data} projectId={projectId} />
      )}
    </section>
  );
}

function indexWarnings(memory: TProjectMemory): string[] {
  const { index } = memory;
  if (!index) return [];

  return [
    index.lines > MEMORY_INDEX_MAX_LINES || index.bytes > MEMORY_INDEX_MAX_BYTES
      ? `MEMORY.md has ${index.lines} lines (${Math.round(index.bytes / 1024)} KB). Claude Code only loads the first ${MEMORY_INDEX_MAX_LINES} lines or ${MEMORY_INDEX_MAX_BYTES / 1024} KB.`
      : null,
    index.missingFiles.length > 0
      ? `MEMORY.md points to files that don't exist: ${index.missingFiles.join(", ")}.`
      : null,
  ].filter((warning) => warning !== null);
}

function MemoryList({ memory, projectId }: { memory: TProjectMemory; projectId: string }) {
  const [editing, setEditing] = useState<TMemoryEntry | null>(null);
  const [removing, setRemoving] = useState<TMemoryEntry | null>(null);
  const removeMutation = useRemoveMemory(projectId);

  if (memory.entries.length === 0) {
    return <p className="text-muted-foreground text-sm">Claude Code hasn't saved anything about this project yet.</p>;
  }

  const remove = (entry: TMemoryEntry) =>
    removeMutation.mutate(entry.fileName, {
      onSuccess: () => {
        setRemoving(null);
        toast.add({
          title: `Removed ${entry.name}`,
          description: "Moved to .deveye-trash next to the memory folder.",
          type: "success",
        });
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't remove this memory",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <div className="space-y-3">
      {indexWarnings(memory).map((warning) => (
        <p key={warning} className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
          {warning}
        </p>
      ))}

      <ul className="divide-y rounded-xl border">
        {memory.entries.map((entry) => (
          <li key={entry.fileName} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{entry.name}</p>
                  {entry.type && <Badge variant="secondary">{entry.type}</Badge>}
                  {!entry.inIndex && <Badge variant="outline">Not in MEMORY.md</Badge>}
                </div>
                {entry.description && <p className="text-muted-foreground text-sm">{entry.description}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${entry.name}`}
                  onClick={() => setEditing(entry)}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${entry.name}`}
                  onClick={() => setRemoving(entry)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
            <details>
              <summary className="text-muted-foreground cursor-pointer text-sm">Show what it says</summary>
              <p className="mt-2 text-sm whitespace-pre-wrap">{entry.body}</p>
            </details>
          </li>
        ))}
      </ul>

      {editing && <MemoryEditDialog entry={editing} projectId={projectId} onClose={() => setEditing(null)} />}

      <ConfirmRemoveDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={`Remove ${removing?.name ?? "this memory"}?`}
        body="Claude Code forgets it in this project. The file moves to .deveye-trash and its line leaves MEMORY.md."
        pending={removeMutation.isPending}
        onConfirm={() => removing && remove(removing)}
      />
    </div>
  );
}

export default ProjectMemorySection;
