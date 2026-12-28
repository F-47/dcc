import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import WithTooltip from "@/components/with-tooltip";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";

function WaitingTerminals() {
  const { alerts, show } = useTerminalDrawer();
  const waiting = [...alerts].filter(([, kind]) => kind === "waiting").map(([sessionId]) => sessionId);

  return (
    <div role="status">
      {waiting.length > 0 && (
        <WithTooltip label="Open the terminal that is waiting for you">
          <Button size="xs" onClick={() => show(waiting[0])}>
            <BellRing className="size-3.5" />
            {waiting.length} {waiting.length === 1 ? "needs" : "need"} you
          </Button>
        </WithTooltip>
      )}
    </div>
  );
}

export default WaitingTerminals;
