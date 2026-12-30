import type { TAiToolId } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { useInstallAiTool } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";

export function useStartToolInstall() {
  const { mutate, isPending, variables } = useInstallAiTool();

  const install = (id: TAiToolId) =>
    mutate(id, {
      onSuccess: () =>
        toast.add({
          title: "Install started in a terminal window",
          description: "When it finishes, come back here and DevEye finds it.",
          type: "success",
        }),
      onError: (error) =>
        toast.add({
          title: "Couldn't start the install",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return { install, installingId: isPending ? variables : null };
}
