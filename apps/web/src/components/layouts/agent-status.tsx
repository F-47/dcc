import WithTooltip from "@/components/with-tooltip";
import { useGetHealth } from "@/services/health";
import { Button } from "../ui/button";

function AgentStatus() {
  const { data, isPending, isError, refetch } = useGetHealth();

  if (isPending || (!isError && data.status === "ok")) return null;

  return (
    <WithTooltip label="Click to check again.">
      <Button variant="ghost" size="xs" onClick={() => refetch()}>
        <span className="bg-destructive size-2 rounded-full" />
        Agent disconnected
      </Button>
    </WithTooltip>
  );
}

export default AgentStatus;
