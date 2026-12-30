import { Pencil, Plus, Terminal, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TAlias } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import AliasForm from "@/features/aliases/alias-form";
import AliasShellList from "@/features/aliases/alias-shell-list";
import DetectedAliasList from "@/features/aliases/detected-alias-list";
import { useDeleteAlias, useGetAliases, useGetExistingAliases } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";

function AliasesPage() {
  const aliasesQuery = useGetAliases();
  const { data: existing = [] } = useGetExistingAliases();
  const deleteMutation = useDeleteAlias();
  const [formFor, setFormFor] = useState<TAlias | "new" | null>(null);
  const [aliasToRemove, setAliasToRemove] = useState<TAlias | null>(null);

  if (!aliasesQuery.data) {
    return (
      <QueryFallback
        query={aliasesQuery}
        loadingLabel="Loading aliases..."
        errorTitle="Couldn't load your aliases"
        errorFallback="We couldn't read your aliases."
      />
    );
  }

  const { aliases, shells } = aliasesQuery.data;
  const isSameName = (a: { name: string }, b: { name: string }) => a.name.toLowerCase() === b.name.toLowerCase();
  const detected = existing.filter((one) => !aliases.some((alias) => isSameName(alias, one)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Terminal}
          category="Workspace"
          title="Aliases"
          description="Short names for long commands. Add one here and it works in every shell you turn on."
        />
        <Button onClick={() => setFormFor("new")}>
          <Plus className="size-4" />
          Add alias
        </Button>
      </div>

      {aliases.length === 0 && detected.length === 0 && (
        <EmptyState icon={Terminal} title="No aliases yet" description="Try gs for git status -sb." />
      )}

      {aliases.length > 0 && (
        <section aria-labelledby="your-aliases" className="space-y-2">
          <h2 id="your-aliases" className="text-sm font-medium">
            Your aliases
          </h2>
          <ul className="border-border divide-border divide-y rounded-xl border">
            {aliases.map((alias) => {
              const own = existing.find((one) => isSameName(alias, one) && one.command !== alias.command);

              return (
                <li key={alias.name} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-mono text-sm sm:flex sm:gap-4">
                      <p className="shrink-0 font-medium sm:w-32 sm:truncate" title={alias.name}>
                        {alias.name}
                      </p>
                      <p className="text-muted-foreground break-all">{alias.command}</p>
                    </div>
                    {own && (
                      <p className="text-muted-foreground text-xs break-all">
                        Your own {own.name} in {own.source} may run instead. Remove that one to always get DCC's.
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${alias.name}`}
                      title="Edit"
                      onClick={() => setFormFor(alias)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${alias.name}`}
                      title="Remove"
                      onClick={() => setAliasToRemove(alias)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {detected.length > 0 && <DetectedAliasList detected={detected} />}

      <AliasShellList shells={shells} />

      <Dialog open={formFor !== null} onOpenChange={(open) => !open && setFormFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{formFor === "new" ? "Add alias" : "Edit alias"}</DialogTitle>
            <DialogDescription>It works in every shell you turned on.</DialogDescription>
          </DialogHeader>
          <AliasForm alias={formFor === "new" ? null : formFor} onClose={() => setFormFor(null)} />
        </DialogContent>
      </Dialog>

      <ConfirmRemoveDialog
        open={aliasToRemove !== null}
        onOpenChange={(open) => !open && setAliasToRemove(null)}
        title="Remove alias?"
        body={
          <>
            New terminals won't have <span className="text-foreground font-medium">{aliasToRemove?.name}</span> anymore.
          </>
        }
        confirmLabel="Remove alias"
        pending={deleteMutation.isPending}
        onConfirm={() =>
          aliasToRemove &&
          deleteMutation.mutate(aliasToRemove.name, {
            onSuccess: () => setAliasToRemove(null),
            onError: (error) =>
              toast.add({
                title: `Couldn't remove ${aliasToRemove.name}`,
                description: describeApiError(error, "Something went wrong"),
                type: "error",
              }),
          })
        }
      />
    </div>
  );
}

export default AliasesPage;
