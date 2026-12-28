import { cn } from "cn";
import WithTooltip from "@/components/with-tooltip";
import { useGetHealth } from "@/services/health";
import { Button } from "../ui/button";

function AgentStatus() {
  const { data, isPending, isError, refetch } = useGetHealth();

  const isConnected = !isError && data?.status === "ok";
  const label = isPending ? "Checking agent..." : isConnected ? "Agent connected" : "Agent disconnected";

  return (
    <WithTooltip label={`${label}. Click to check again.`}>
      <Button variant="ghost" size="xs" onClick={() => refetch()}>
        <span
          className={cn(
            "size-2 rounded-full",
            isPending ? "bg-warning animate-pulse" : isConnected ? "bg-success" : "bg-destructive",
          )}
        />
        <span className={cn(isConnected && "sr-only")}>{label}</span>
      </Button>
    </WithTooltip>
  );
}

export default AgentStatus;
