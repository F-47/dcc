import type { TAliasShell } from "@dcc/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useSetAliasShell } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";

type Props = {
  shells: TAliasShell[];
};

function AliasShellList({ shells }: Props) {
  const setShellMutation = useSetAliasShell();

  const setShell = ({ id, name }: TAliasShell, isOn: boolean) =>
    setShellMutation.mutate(
      { id, isOn },
      {
        onSuccess: () =>
          toast.add({
            title: isOn ? `${name} now has your commands` : `${name} no longer loads your commands`,
            description:
              id === "cmd"
                ? "Open a new cmd window. Apps that are already open, like VS Code and DCC, need a restart first."
                : "Terminals that are already open don't change.",
            type: "success",
          }),
        onError: (error) =>
          toast.add({
            title: `Couldn't change ${name}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <section aria-labelledby="alias-shells" className="space-y-2">
      <h2 id="alias-shells" className="text-sm font-medium">
        Shell integration
      </h2>
      <ul className="border-border divide-border divide-y rounded-xl border">
        {shells.map((shell) => {
          const { id, name, profile, script, isOn, isCurrent, isBlocked } = shell;

          return (
            <li key={id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{name}</p>
                  {isOn && (
                    <Badge variant={isCurrent ? "secondary" : "destructive"}>{isCurrent ? "On" : "Out of date"}</Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-xs break-all">
                  {isOn
                    ? "Loaded from"
                    : profile
                      ? "Adds one line to"
                      : id === "cmd"
                        ? "Adds to your PATH"
                        : "Adds the file"}{" "}
                  {profile ?? script}
                </p>
                {isBlocked && (
                  <p className="text-destructive text-xs">
                    {name} blocks profile scripts, so it can't load your commands yet. Run this in it first:{" "}
                    <code>Set-ExecutionPolicy RemoteSigned -Scope CurrentUser</code>
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                {isOn && !isCurrent && (
                  <Button size="sm" disabled={setShellMutation.isPending} onClick={() => setShell(shell, true)}>
                    Update
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Turn ${isOn ? "off" : "on"} commands in ${name}`}
                  disabled={setShellMutation.isPending}
                  onClick={() => setShell(shell, !isOn)}
                >
                  {isOn ? "Turn off" : "Turn on"}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default AliasShellList;
