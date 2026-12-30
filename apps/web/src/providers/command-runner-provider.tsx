import { useState, type ReactNode } from "react";
import { useMatch } from "react-router";
import type { TUiCommand } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import ApproveCommandDialog from "@/features/customize/approve-command-dialog";
import { CommandRunnerContext } from "@/hooks/use-command-runner";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { describeApiError } from "@/services/api/axios";
import { useRunUiCommand } from "@/services/ui-commands";

export function CommandRunnerProvider({ children }: { children: ReactNode }) {
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const drawer = useTerminalDrawer();
  const runMutation = useRunUiCommand(projectId);
  const [asked, setAsked] = useState<{ command: TUiCommand; unapproved: TUiCommand[] } | null>(null);
  const [isAsking, setIsAsking] = useState(false);

  const run = (command: TUiCommand, approve: TUiCommand[] = []) =>
    runMutation.mutate(
      { command, approve },
      {
        onSuccess: (reply) => {
          if (reply.status === "needs-approval") {
            setAsked({ command, unapproved: reply.commands });
            setIsAsking(true);
            return;
          }
          setIsAsking(false);
          drawer.show(reply.session.id);
        },
        onError: (error) => {
          setIsAsking(false);
          toast.add({
            title: `Couldn't run ${command.label}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          });
        },
      },
    );

  return (
    <CommandRunnerContext.Provider
      value={{
        runningId: runMutation.isPending ? runMutation.variables.command.id : null,
        run: (command) => {
          if (!runMutation.isPending) run(command);
        },
      }}
    >
      {children}
      {asked && (
        <ApproveCommandDialog
          command={asked.command}
          unapproved={asked.unapproved}
          isOpen={isAsking}
          isStarting={runMutation.isPending}
          onOpenChange={setIsAsking}
          onApprove={(approved) => run(asked.command, approved)}
        />
      )}
    </CommandRunnerContext.Provider>
  );
}
