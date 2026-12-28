import { cn } from "cn";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import WithTooltip from "@/components/with-tooltip";
import { useCommandRunner } from "@/hooks/use-command-runner";
import { useUiConfig } from "@/hooks/use-ui-config";
import { COMMAND_ICONS } from "./command-icons";
import { keysOf } from "./shortcuts";

const MAX_WITH_LABELS = 4;

type Props = {
  projectId: string | undefined;
};

function UiCommandButtons({ projectId }: Props) {
  const { config } = useUiConfig();
  const { runningId, run } = useCommandRunner();
  const commands = (config.commands ?? []).filter(({ folder }) => folder || projectId);

  return commands.map((command) => {
    const isStarting = runningId === command.id;
    const Icon = isStarting ? Loader2 : COMMAND_ICONS[command.icon ?? "play"];
    const keys = keysOf(config.shortcuts, `command:${command.id}`);

    return (
      <WithTooltip key={command.id} label={`Run ${command.label}${keys ? ` (${keys})` : ""}`}>
        <Button variant="ghost" size="xs" disabled={runningId !== null} onClick={() => run(command)}>
          <Icon className={cn("size-3.5", isStarting && "animate-spin")} />
          <span className={cn("sr-only", commands.length <= MAX_WITH_LABELS && "@4xl:not-sr-only")}>
            {command.label}
          </span>
        </Button>
      </WithTooltip>
    );
  });
}

export default UiCommandButtons;
