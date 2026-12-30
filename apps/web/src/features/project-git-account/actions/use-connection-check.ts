import { useState } from "react";
import type { TRepositoryAccount } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useCheckRepositoryAccount } from "@/services/git/git";

export function useConnectionCheck(projectId: string) {
  const checkMutation = useCheckRepositoryAccount(projectId);
  const [verifiedKey, setVerifiedKey] = useState<string | null>(null);

  const check = ({ remotes }: TRepositoryAccount, selectedKey: string | null) => {
    checkMutation.mutate(undefined, {
      onSuccess: ({ isConnected, remote, message }) => {
        // An SSH key or a login in the URL can connect too, which says nothing about this account.
        const usesAccount = remotes.filter(({ name }) => name === remote).every(({ auth }) => auth === "account");

        setVerifiedKey(isConnected && usesAccount ? selectedKey : null);
        toast.add({
          title: isConnected ? "Connection works" : "Connection failed",
          description: isConnected ? `Git can push to ${remote}.` : (message ?? `Git couldn't push to ${remote}.`),
          type: isConnected ? "success" : "error",
        });
      },
      onError: (error) => {
        toast.add({
          title: "Couldn't check the connection",
          description: describeApiError(error, "Couldn't check the connection"),
          type: "error",
        });
      },
    });
  };

  return { check, verifiedKey, isPending: checkMutation.isPending };
}
