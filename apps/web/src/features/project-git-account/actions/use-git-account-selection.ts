import { useRef, useState } from "react";
import type { TGitAccount, TRepositoryAccount } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useSelectRepositoryAccount } from "@/services/git/git";

export type TGitAccountSelection = ReturnType<typeof useGitAccountSelection>;

// Selecting may first need a commit identity, or a confirmation to replace the project's own settings.
export function useGitAccountSelection(projectId: string, repository: TRepositoryAccount | null | undefined) {
  const [accountToComplete, setAccountToComplete] = useState<TGitAccount | null>(null);
  const [accountToConfirm, setAccountToConfirm] = useState<TGitAccount | null>(null);
  const afterSelect = useRef<(() => void) | null>(null);

  const { mutate, isPending } = useSelectRepositoryAccount(projectId);

  const apply = ({ host, username }: TGitAccount, replaceExisting: boolean) => {
    mutate(
      { host, username, replaceExisting },
      {
        onSuccess: () => {
          const next = afterSelect.current;

          afterSelect.current = null;
          setAccountToConfirm(null);
          next?.();
          toast.add({
            title: "Git account selected",
            description: `This project now uses ${username} on ${host}.`,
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
      },
    );
  };

  const proceed = (account: TGitAccount) => {
    if (!account.name || !account.email) setAccountToComplete(account);
    else if (repository?.hasCustomConfig) setAccountToConfirm(account);
    else apply(account, false);
  };

  const select = (account: TGitAccount, onSelected?: () => void) => {
    afterSelect.current = onSelected ?? null;
    proceed(account);
  };

  const cancelConfirm = () => {
    afterSelect.current = null;
    setAccountToConfirm(null);
  };

  return {
    accountToComplete,
    accountToConfirm,
    isPending,
    select,
    completeIdentity: proceed,
    confirm: () => accountToConfirm && apply(accountToConfirm, true),
    // The identity form closes before it reports the save, so closing must keep the waiting step.
    cancelComplete: () => setAccountToComplete(null),
    cancelConfirm,
  };
}
