import { Plus } from "lucide-react";
import type { TAlias, TFoundAlias } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useAddAliases } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";

type Props = {
  detected: TFoundAlias[];
};

function DetectedAliasList({ detected }: Props) {
  const addMutation = useAddAliases();
  const addable = detected.flatMap(({ name, command }) => (command ? [{ name, command }] : []));

  const add = (aliases: TAlias[]) =>
    addMutation.mutate(aliases, {
      onSuccess: () =>
        toast.add({
          title: aliases.length === 1 ? `${aliases[0].name} added` : `${aliases.length} aliases added`,
          type: "success",
        }),
      onError: (error) =>
        toast.add({
          title: "Couldn't add everything",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <section aria-labelledby="detected-aliases" className="space-y-2">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="detected-aliases" className="text-sm font-medium">
            Detected on this computer
          </h2>
          <p className="text-muted-foreground text-xs">
            Add them to use them in every shell you turn on. Your own files stay as they are.
          </p>
        </div>
        {addable.length > 1 && (
          <Button size="sm" className="shrink-0" disabled={addMutation.isPending} onClick={() => add(addable)}>
            <Plus />
            Add all
          </Button>
        )}
      </div>
      <ul className="border-border divide-border divide-y rounded-xl border">
        {detected.map(({ name, command, source }) => (
          <li key={name} className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="min-w-0 space-y-1">
              <div className="text-sm sm:flex sm:gap-4">
                <p className="shrink-0 font-mono font-medium sm:w-32 sm:truncate" title={name}>
                  {name}
                </p>
                {command ? (
                  <p className="text-muted-foreground font-mono break-all">{command}</p>
                ) : (
                  <p className="text-muted-foreground">
                    DCC can't turn this one into an alias. It keeps working as it does now.
                  </p>
                )}
              </div>
              <p className="text-muted-foreground text-xs break-all">{source}</p>
            </div>
            {command && (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0"
                aria-label={`Add ${name}`}
                disabled={addMutation.isPending}
                onClick={() => add([{ name, command }])}
              >
                Add
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default DetectedAliasList;
