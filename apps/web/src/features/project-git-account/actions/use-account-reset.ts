import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useResetRepositoryAccount } from "@/services/git/git";
import { isUsingGlobalDefault } from "../git-account";

export function useAccountReset(projectId: string) {
  const resetMutation = useResetRepositoryAccount(projectId);

  const reset = () => {
    resetMutation.mutate(undefined, {
      onSuccess: (updated) => {
        toast.add({
          title: "Git account removed from project",
          description: isUsingGlobalDefault(updated)
            ? "This project now uses the global default."
            : "This project's own Git settings were put back.",
          type: "success",
        });
      },
      onError: (error) => {
        toast.add({
          title: "Error changing Git account",
          description: describeApiError(error, "Couldn't change the Git account"),
          type: "error",
        });
      },
    });
  };

  return { reset, isPending: resetMutation.isPending };
}
