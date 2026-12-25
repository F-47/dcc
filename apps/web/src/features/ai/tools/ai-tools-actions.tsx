import { BellRing, RefreshCw, Settings } from "lucide-react";
import { Link } from "react-router";
import { AI_TOOL_NAMES } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { useGetAiTools } from "@/services/ai/ai";
import { useGetAlertHooks, useInstallAlertHooks, useIsChangingAlertHooks } from "@/services/ai/ai-terminals";
import { alertSetupToast } from "./alert-setup-toast";
import UsageDaysSwitch from "./usage-days-switch";

type Props = {
  days: number;
  onDaysChange: (days: number) => void;
};

function AiToolsActions({ days, onDaysChange }: Props) {
  const toolsQuery = useGetAiTools();
  const hooksQuery = useGetAlertHooks();
  const alertsMutation = useInstallAlertHooks();
  const isChangingAlerts = useIsChangingAlertHooks();

  const missingAlerts = (toolsQuery.data ?? [])
    .filter((tool) => tool.installed)
    .map((tool) => tool.id)
    .filter((id) => hooksQuery.data?.[id].isOn === false);

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <UsageDaysSwitch days={days} onChange={onDaysChange} />
      {missingAlerts.length > 0 && (
        <Button
          variant="outline"
          size="sm"
          title={`Add the alert hook to ${missingAlerts.map((id) => AI_TOOL_NAMES[id]).join(", ")}`}
          onClick={() => alertsMutation.mutate(missingAlerts, alertSetupToast(missingAlerts))}
          disabled={isChangingAlerts}
        >
          <BellRing />
          Set up all alerts
        </Button>
      )}
      <Button variant="outline" size="sm" nativeButton={false} render={<Link to="/settings" />}>
        <Settings />
        Default AI tool
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Check for AI tools again"
        title="Check again"
        onClick={() => toolsQuery.refetch()}
        disabled={toolsQuery.isFetching}
      >
        <RefreshCw className={toolsQuery.isFetching ? "animate-spin" : undefined} />
      </Button>
    </div>
  );
}

export default AiToolsActions;
