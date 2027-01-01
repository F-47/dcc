import { Loader2 } from "lucide-react";
import type { TAlias, TAliasShell } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useGetAliasOriginals, useMigrateAlias } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";
import { groupShells } from "./shell-groups";

type Props = {
  alias: TAlias;
  shells: TAliasShell[];
  onClose: () => void;
};

function MigrateAliasDialog({ alias: { name, isScript }, shells, onClose }: Props) {
  const originalsQuery = useGetAliasOriginals(name);
  const migrateMutation = useMigrateAlias();
  const shellsOn = groupShells(shells)
    .filter(({ isOn }) => isOn)
    .map((group) => group.name);

  const migrate = () =>
    migrateMutation.mutate(name, {
      onSuccess: () => {
        toast.add({
          title: `DevEye now manages ${name}`,
          description: "Terminals that are already open don't change.",
          type: "success",
        });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: `Couldn't migrate ${name}`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Migrate {name} to DevEye?</DialogTitle>
          <DialogDescription>
            DevEye backs up your original, then takes it out of these places. You can restore it at any time.
          </DialogDescription>
        </DialogHeader>
        {originalsQuery.isPending && (
          <Loader2 className="text-muted-foreground size-4 animate-spin" aria-label="Loading" />
        )}
        {originalsQuery.isError && (
          <p className="text-destructive text-sm">
            {describeApiError(originalsQuery.error, "We couldn't look for your original.")}
          </p>
        )}
        <ul className="space-y-2">
          {originalsQuery.data?.map(({ path, line }) => (
            <li key={`${path}${line}`} className="bg-muted rounded-md px-3 py-2 text-xs wrap-anywhere">
              <p>{path}</p>
              {line && <code className="text-muted-foreground">{line}</code>}
            </li>
          ))}
        </ul>
        {isScript && (
          <p className="text-muted-foreground text-sm">
            DevEye keeps the script in its own folder and runs it from there. Anything that uses the old path stops
            working.
          </p>
        )}
        <p className={shellsOn.length > 0 ? "text-muted-foreground text-sm" : "text-warning text-sm"}>
          {shellsOn.length > 0
            ? `After this, ${name} only works in ${new Intl.ListFormat("en").format(shellsOn)}.`
            : `No shell is on, so ${name} won't work anywhere until you turn one on.`}
        </p>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!originalsQuery.data || migrateMutation.isPending}
            disabledReason={originalsQuery.data?.length === 0 && "DevEye couldn't find where this command is set"}
            onClick={migrate}
          >
            {migrateMutation.isPending ? "Migrating..." : "Migrate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default MigrateAliasDialog;
