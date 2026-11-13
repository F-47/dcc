import { useState } from "react";
import { PlugZap, X } from "lucide-react";
import { useGetHealth } from "@/services/health";
import { Button } from "@/components/ui/button";

function AgentOfflineBanner() {
  const [isDismissed, setIsDismissed] = useState(false);
  const { isError, isPending, refetch, isFetching } = useGetHealth();

  if (!isError || isPending || isDismissed) return null;

  return (
    <div
      role="status"
      className="border-border bg-warning/10 flex items-center justify-between gap-3 border-b px-4 py-2.5 sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <PlugZap className="text-warning shrink-0 size-4" aria-hidden />
        <p className="text-foreground truncate text-sm">
          <span className="font-medium">Agent is offline.</span>{" "}
          <span className="text-muted-foreground">Project data can't be reached until it's back.</span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => refetch()} disabled={isFetching}>
          Retry
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground size-7"
          aria-label="Dismiss offline notice"
          onClick={() => setIsDismissed(true)}
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export default AgentOfflineBanner;
