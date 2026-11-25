import { useState } from "react";
import type { TGitAccount, TRepositoryAccount } from "@dcc/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useSelectRepositoryAccount } from "@/services/git";

export type TGitAccountSelection = ReturnType<typeof useGitAccountSelection>;

// Selecting may first need a commit email, or a confirmation to replace the project's own settings.
export function useGitAccountSelection(
  projectId: string,
  repository: TRepositoryAccount | null | undefined,
  onSelected?: () => void,
) {
  const [accountToComplete, setAccountToComplete] = useState<TGitAccount | null>(null);
  const [accountToConfirm, setAccountToConfirm] = useState<TGitAccount | null>(null);

  const { mutate, isPending } = useSelectRepositoryAccount(projectId);

  const apply = ({ host, username }: TGitAccount, replaceExisting: boolean) => {
    mutate(
      { host, username, replaceExisting },
      {
        onSuccess: () => {
          setAccountToConfirm(null);
          toast.add({
            title: "Git account selected",
            description: `This project now uses ${username} on ${host}.`,
            type: "success",
          });
          onSelected?.();
        },
        onError: (error) => {
          toast.add({
            title: "Error changing Git account",
            description: describeApiError(error, "Couldn't change the Git account"),
            type: "error",
          });
        },
      },
    );
  };

  const select = (account: TGitAccount) => {
    if (!account.name || !account.email) setAccountToComplete(account);
    else if (repository?.hasCustomConfig) setAccountToConfirm(account);
    else apply(account, false);
  };

  return {
    accountToComplete,
    accountToConfirm,
    isPending,
    select,
    confirm: () => accountToConfirm && apply(accountToConfirm, true),
    cancelComplete: () => setAccountToComplete(null),
    cancelConfirm: () => setAccountToConfirm(null),
  };
}
