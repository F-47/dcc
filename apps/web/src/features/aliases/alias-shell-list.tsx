import type { TAliasShell } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useSetAliasShells } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";
import { groupShells, type TShellGroup } from "./shell-groups";

type Props = {
  shells: TAliasShell[];
};

function AliasShellList({ shells }: Props) {
  const setShellsMutation = useSetAliasShells();

  const setGroup = ({ name, shells }: TShellGroup, isOn: boolean) =>
    setShellsMutation.mutate(
      { ids: shells.map(({ id }) => id), isOn },
      {
        onSuccess: () =>
          toast.add({
            title: isOn ? `${name} now has your commands` : `${name} no longer has your commands`,
            description: shells.some(({ id }) => id === "cmd")
              ? "Open a new terminal window. Apps that are already open, like VS Code and DevEye, need a restart first."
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
      <div>
        <h2 id="alias-shells" className="text-sm font-medium">
          Shell integration
        </h2>
        <p className="text-muted-foreground text-xs">
          Choose where your DevEye commands work. Commands you set up outside DevEye keep working either way.
        </p>
      </div>
      <ul className="border-border divide-border divide-y rounded-xl border">
        {groupShells(shells).map((group) => {
          const { name, isOn, isCurrent } = group;
          const isChanging =
            setShellsMutation.isPending && setShellsMutation.variables.ids.includes(group.shells[0].id);

          return (
            <li key={name} className="flex items-center justify-between gap-4 px-5 py-3">
              <div className="min-w-0 space-y-1">
                <p className="font-medium">{name}</p>
                {group.shells.map(({ id, name: shellName, profile, script, isBlocked }) => (
                  <div key={id} className="text-muted-foreground text-xs">
                    <p className="wrap-anywhere">
                      {group.shells.length > 1 && <span className="text-foreground">{shellName}: </span>}
                      {profile ? "one line in" : id === "cmd" ? "on your PATH," : "the file"} {profile ?? script}
                    </p>
                    {isBlocked && (
                      <p className="text-destructive">
                        {shellName} blocks profile scripts, so it can't load your commands yet. Run this in it first:{" "}
                        <code>Set-ExecutionPolicy RemoteSigned -Scope CurrentUser</code>
                      </p>
                    )}
                  </div>
                ))}
                {isOn && !isCurrent && (
                  <p className="text-warning text-xs">
                    Your commands aren't fully set up here.{" "}
                    <Button
                      variant="link"
                      size="xs"
                      className="h-auto p-0"
                      disabled={setShellsMutation.isPending}
                      onClick={() => setGroup(group, true)}
                    >
                      Finish setup
                    </Button>
                  </p>
                )}
              </div>
              <Switch
                aria-label={`DevEye commands in ${name}`}
                checked={isChanging ? setShellsMutation.variables.isOn : isOn}
                disabled={setShellsMutation.isPending}
                onCheckedChange={(checked) => setGroup(group, checked)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default AliasShellList;
