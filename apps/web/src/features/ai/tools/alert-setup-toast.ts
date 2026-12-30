import { AI_TOOL_NAMES, type TAiToolId, type TAlertHooks } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";

export function alertSetupToast(tools: TAiToolId[]) {
  return {
    onSuccess: (hooks: TAlertHooks) =>
      toast.add({
        title: `Alerts set up for ${tools.map((tool) => AI_TOOL_NAMES[tool]).join(", ")}`,
        description: tools.flatMap((tool) => hooks[tool].setupNote ?? []).join(" ") || undefined,
        type: "success",
      }),
    onError: (error: unknown) =>
      toast.add({
        title: "Couldn't set up alerts",
        description: describeApiError(error, "Something went wrong"),
        type: "error",
      }),
  };
}
