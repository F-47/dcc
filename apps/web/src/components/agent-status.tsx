import { useGetHealth } from "@/services/health";
import { Button } from "./ui/button";
import { cn } from "cn";
import { RefreshCcw } from "lucide-react";

type Props = {};

function AgentStatus({}: Props) {
  const {
    data: health,
    isPending: isCheckingAgent,
    isError: isAgentDisconnected,
    refetch: refetchHealth,
    isFetching: isRefreshingHealth,
  } = useGetHealth();

  const agentStatus = health?.data;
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
          isCheckingAgent && "animate-pulse bg-yellow-500",
          agentConnected && "bg-green-500",
          !isCheckingAgent && !agentConnected && "bg-muted-foreground",
        )}
      />
      Agent {agentLabel}
      <RefreshCcw className={cn("size-4", isRefreshingHealth && "animate-spin")} />
    </Button>
  );
}

export default AgentStatus;
