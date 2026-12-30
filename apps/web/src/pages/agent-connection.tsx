import { Unplug } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  onRetry: () => void;
  isRetrying: boolean;
};

function AgentConnection({ onRetry, isRetrying }: Props) {
  return (
    <main data-tauri-drag-region className="bg-background flex min-h-screen items-center justify-center px-4">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-8 text-center">
        <div className="bg-warning/10 mx-auto mb-6 flex size-14 items-center justify-center rounded-xl">
          <Unplug className="text-warning size-7" aria-hidden />
        </div>

        <h1 className="text-foreground text-xl font-semibold">Can't reach your DevEye Agent</h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          Make sure the agent is running on your computer, then try again.
        </p>

        <Button size="lg" className="mt-6 w-full" onClick={onRetry} disabled={isRetrying}>
          {isRetrying ? "Trying again..." : "Retry connection"}
        </Button>
      </div>
    </main>
  );
}

export default AgentConnection;
