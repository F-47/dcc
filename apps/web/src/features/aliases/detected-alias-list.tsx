import { Plus } from "lucide-react";
import type { TAlias, TFoundAlias } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useAddAliases } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";
import AliasSummary from "./alias-summary";

type Props = {
  detected: TFoundAlias[];
};

function DetectedAliasList({ detected }: Props) {
  const addMutation = useAddAliases();
  const addable = detected.flatMap(({ name, command, isScript }) => (command ? [{ name, command, isScript }] : []));

  const add = (aliases: TAlias[]) =>
    addMutation.mutate(aliases, {
      onSuccess: () =>
        toast.add({
          title: aliases.length === 1 ? `${aliases[0].name} added` : `${aliases.length} commands added`,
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
            Detected commands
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
        {detected.map(({ source, ...alias }) => {
          const { name, command, isScript } = alias;
          return (
            <li key={name} className="flex items-center justify-between gap-4 px-5 py-3">
              <AliasSummary alias={alias}>{!isScript && source}</AliasSummary>
              {command && (
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  aria-label={`Add ${name}`}
                  disabled={addMutation.isPending}
                  onClick={() => add([{ name, command, isScript }])}
                >
                  Add
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default DetectedAliasList;
