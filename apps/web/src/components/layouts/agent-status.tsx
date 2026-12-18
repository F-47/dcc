import { cn } from "cn";
import { RefreshCcw } from "lucide-react";
import { useGetHealth } from "@/services/health";
import { Button } from "../ui/button";

function AgentStatus() {
  const {
    data: agentStatus,
    isPending: isCheckingAgent,
    isError: isAgentDisconnected,
    refetch: refetchHealth,
    isFetching: isRefreshingHealth,
  } = useGetHealth();

  const agentConnected = !isCheckingAgent && !isAgentDisconnected && agentStatus?.status === "ok";
  const agentLabel = isCheckingAgent ? "Checking..." : agentConnected ? "Connected" : "Disconnected";

  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto gap-2 px-3 py-1.5"
      onClick={() => refetchHealth()}
      disabled={isRefreshingHealth}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          isCheckingAgent && "bg-warning animate-pulse",
          agentConnected && "bg-success",
          !isCheckingAgent && !agentConnected && "bg-muted-foreground",
        )}
      />
      <span className="sr-only @4xl:not-sr-only">Agent {agentLabel}</span>
      <RefreshCcw className={cn("size-4", isRefreshingHealth && "animate-spin")} />
    </Button>
  );
}

export default AgentStatus;
