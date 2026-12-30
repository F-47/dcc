import type { TEditorId } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useGetEditorSettings, useSetDefaultEditor } from "@/services/projects/editors";

const AUTOMATIC = "automatic";

type TChoice = TEditorId | typeof AUTOMATIC;

function DefaultEditorSection() {
  const { data, isPending, error, refetch } = useGetEditorSettings();
  const setMutation = useSetDefaultEditor();

  const save = (value: TChoice | null) =>
    value &&
    setMutation.mutate(
      { editor: value === AUTOMATIC ? null : value },
      {
        onError: (saveError) =>
          toast.add({
            title: "Couldn't save the default editor",
            description: describeApiError(saveError, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <section className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
      <div className="min-w-0 flex-1 basis-80 space-y-1">
        <h3 className="font-semibold">Default editor</h3>
        <p className="text-muted-foreground text-sm">Applies to every project, until you open one in another editor.</p>
      </div>

      {isPending ? (
        <Skeleton className="h-9 w-52" />
      ) : !data ? (
        <SectionError error={error} fallback="Couldn't look for editors." onRetry={() => void refetch()} />
      ) : data.editors.length === 0 ? (
        <p className="text-muted-foreground text-sm">No editor was found on this computer.</p>
      ) : (
        <Select<TChoice> value={data.default ?? AUTOMATIC} onValueChange={save} disabled={setMutation.isPending}>
          <SelectTrigger className="w-52" aria-label="Default editor">
            <SelectValue>
              {(chosen: string) => data.editors.find(({ id }) => id === chosen)?.name ?? "Automatic"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={AUTOMATIC}>Automatic</SelectItem>
            {data.editors.map(({ id, name }) => (
              <SelectItem key={id} value={id}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </section>
  );
}

export default DefaultEditorSection;
