import { SquareTerminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useGetTerminals } from "@/services/ai-terminals";

function TerminalToggle() {
  const drawer = useTerminalDrawer();
  const runningCount = useGetTerminals().data?.filter((session) => session.isRunning).length ?? 0;

  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto gap-2 px-3 py-1.5"
      aria-expanded={drawer.isOpen}
      onClick={drawer.toggle}
    >
      <SquareTerminal className="size-4" />
      Terminal
      {runningCount > 0 && (
        <span className="bg-primary text-primary-foreground rounded-full px-1.5 text-xs tabular-nums">
          {runningCount}
        </span>
      )}
    </Button>
  );
}

export default TerminalToggle;
