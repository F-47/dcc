import { Trash2 } from "lucide-react";
import { useState } from "react";
import type { TUiMod } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { COMMAND_ICONS } from "@/features/customize/command-icons";
import { useUiConfig } from "@/hooks/use-ui-config";
import { describeApiError } from "@/services/api/axios";
import { useRemoveMod } from "@/services/ui-config";
import { forgetModValue } from "./mod-data";
import { MOD_PLACE_LABELS } from "./mod-places";

function ModList() {
  const { mods } = useUiConfig();
  const removeMutation = useRemoveMod();
  const [removing, setRemoving] = useState<TUiMod | null>(null);

  const remove = ({ id, title }: TUiMod) =>
    removeMutation.mutate(id, {
      onSuccess: () => forgetModValue(id),
      onSettled: () => setRemoving(null),
      onError: (error) =>
        toast.add({
          title: `Couldn't delete ${title}`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <section className="bg-card space-y-3 rounded-xl border p-5">
      <div className="space-y-1">
        <h3 className="font-semibold">Mods</h3>
        <p className="text-muted-foreground text-sm">
          {mods.length > 0
            ? "Pages, panels and widgets your AI tool made. They can't use the internet or change your projects. Delete one that replaces a page to get DevEye's own back."
            : "Your AI tool can add its own pages and panels. Ask for one above, like “a panel with my unpushed work”."}
        </p>
      </div>

      {mods.length > 0 && (
        <ul className="divide-y">
          {mods.map((mod) => {
            const Icon = COMMAND_ICONS[mod.icon];

            return (
              <li key={mod.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate font-medium">{mod.title}</span>
                  <span className="text-muted-foreground shrink-0">
                    {mod.replaces ? "Replaces a DevEye page" : MOD_PLACE_LABELS[mod.place]}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={`Delete ${mod.title}`}
                  onClick={() => setRemoving(mod)}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmRemoveDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete ${removing?.title}?`}
        body="Its files and everything it saved are deleted. You can't undo this."
        confirmLabel="Delete"
        pending={removeMutation.isPending}
        onConfirm={() => removing && remove(removing)}
      />
    </section>
  );
}

export default ModList;
