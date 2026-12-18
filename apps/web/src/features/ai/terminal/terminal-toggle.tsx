import { SquareTerminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useGetTerminals } from "@/services/ai/ai-terminals";

function TerminalToggle() {
  const drawer = useTerminalDrawer();
  const sessions = useGetTerminals().data ?? [];
  const runningCount = sessions.filter((session) => session.isRunning).length;

  if (sessions.length === 0) return null;

  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto gap-2 px-3 py-1.5"
      aria-expanded={drawer.isOpen}
      onClick={drawer.toggle}
    >
      <SquareTerminal className="size-4" />
      <span className="sr-only @4xl:not-sr-only">Terminal</span>
      {runningCount > 0 && (
        <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs tabular-nums">
          {runningCount}
        </span>
      )}
    </Button>
  );
}

export default TerminalToggle;
