import { BellOff, BellRing } from "lucide-react";
import { AI_TOOL_NAMES, type TAiToolId } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  useGetAlertHooks,
  useInstallAlertHooks,
  useIsChangingAlertHooks,
  useRemoveAlertHooks,
} from "@/services/ai-terminals";
import { describeApiError } from "@/services/axios";
import { alertSetupToast } from "./alert-setup-toast";

type Props = {
  tool: TAiToolId;
};

function AiToolAlerts({ tool }: Props) {
  const hooksQuery = useGetAlertHooks();
  const installMutation = useInstallAlertHooks();
  const removeMutation = useRemoveAlertHooks();
  const isBusy = useIsChangingAlertHooks();

  if (!hooksQuery.isSuccess) return null;

  const { isOn, limitation } = hooksQuery.data[tool];

  const install = () => installMutation.mutate([tool], alertSetupToast([tool]));

  const remove = () =>
    removeMutation.mutate(tool, {
      onSuccess: () =>
        toast.add({
          title: `Alerts turned off for ${AI_TOOL_NAMES[tool]}`,
          description: "Terminals already open keep alerting until you restart them.",
          type: "success",
        }),
      onError: (error) =>
        toast.add({
          title: "Couldn't turn off the alerts",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <div
      className="flex items-center justify-between gap-2 text-sm"
      title={limitation ?? undefined}
    >
      <span className="text-muted-foreground flex items-center gap-1.5">
        {isOn ? <BellRing className="size-4" /> : <BellOff className="size-4" />}
        {isOn ? "Alerts on" : "Alerts off"}
      </span>
      <Button size="sm" variant={isOn ? "ghost" : "outline"} disabled={isBusy} onClick={isOn ? remove : install}>
        {isOn ? "Turn off" : "Set up"}
      </Button>
    </div>
  );
}

export default AiToolAlerts;
