import type { TGitAccount } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useRemoveGitAccount } from "@/services/git/git-accounts";

type Props = {
  account: TGitAccount;
  isOpen: boolean;
  onClose: () => void;
};

function RemoveAccountDialog({ account: { host, username }, isOpen, onClose }: Props) {
  const { mutate, isPending } = useRemoveGitAccount();

  const handleConfirm = () => {
    mutate(
      { host, username },
      {
        onSuccess: () => {
          toast.add({
            title: "Account removed",
            description: `${username} on ${host} was removed from DevEye.`,
            type: "success",
          });

          onClose();
        },
        onError: (error) => {
          toast.add({
            title: "Error removing account",
            description: describeApiError(error, "Couldn't remove the account"),
            type: "error",
          });
        },
      },
    );
  };

  return (
    <ConfirmRemoveDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
      title="Remove this account from DevEye?"
      body={
        <>
          <strong>{username}</strong> on {host} will be removed from DevEye. Its login on this device isn't changed.
        </>
      }
      confirmLabel="Remove account"
      pending={isPending}
      onConfirm={handleConfirm}
    />
  );
}

export default RemoveAccountDialog;
