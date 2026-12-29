import type { TFoundAlias } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useSaveAlias } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";

type Props = {
  found: TFoundAlias[];
};

function FoundAliasList({ found }: Props) {
  const saveMutation = useSaveAlias();

  return (
    <section aria-labelledby="found-aliases" className="space-y-2">
      <div>
        <h2 id="found-aliases" className="text-sm font-medium">
          Found on this computer
        </h2>
        <p className="text-muted-foreground text-xs">Importing copies the command. Your own files stay as they are.</p>
      </div>
      <ul className="border-border divide-border divide-y rounded-xl border">
        {found.map(({ name, command, source }) => (
          <li key={name} className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="min-w-0 space-y-1">
              <div className="text-sm sm:flex sm:gap-4">
                <p className="shrink-0 font-mono font-medium sm:w-32 sm:truncate" title={name}>
                  {name}
                </p>
                {command ? (
                  <p className="text-muted-foreground font-mono break-all">{command}</p>
                ) : (
                  <p className="text-muted-foreground">A script that can't be a one-line alias</p>
                )}
              </div>
              <p className="text-muted-foreground text-xs break-all">{source}</p>
            </div>
            {command && (
              <Button
                variant="outline"
                size="sm"
                className="shrink-0"
                aria-label={`Import ${name}`}
                disabled={saveMutation.isPending}
                onClick={() =>
                  saveMutation.mutate(
                    { currentName: null, alias: { name, command } },
                    {
                      onSuccess: () => toast.add({ title: `${name} imported`, type: "success" }),
                      onError: (error) =>
                        toast.add({
                          title: `Couldn't import ${name}`,
                          description: describeApiError(error, "Something went wrong"),
                          type: "error",
                        }),
                    },
                  )
                }
              >
                Import
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default FoundAliasList;
