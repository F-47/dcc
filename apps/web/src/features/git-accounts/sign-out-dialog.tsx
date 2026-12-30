import type { TGitAccount, TGitLoginSource } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useRemoveGitLogin } from "@/services/git/git-accounts";

type Props = {
  account: TGitAccount;
  source: TGitLoginSource | null;
  onClose: () => void;
};

function SignOutDialog({ account: { host, username }, source, onClose }: Props) {
  const { mutate, isPending } = useRemoveGitLogin();

  const handleConfirm = () => {
    if (!source) return;

    mutate(
      { host, username, source },
      {
        onSuccess: () => {
          toast.add({
            title: "Login removed",
            description: `${username} was signed out of ${source}.`,
            type: "success",
          });

          onClose();
        },
        onError: (error) => {
          toast.add({
            title: "Error removing login",
            description: describeApiError(error, "Couldn't remove the login"),
            type: "error",
          });
        },
      },
    );
  };

  return (
    <ConfirmRemoveDialog
      open={source !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
      title="Sign out on this device?"
      body={
        <>
          <strong>{username}</strong> will be signed out of {source} on this device. Projects that use it can't push or
          pull until you sign in again. Your account on {host} isn't deleted.
        </>
      }
      confirmLabel="Sign out"
      keepLabel="Stay signed in"
      pending={isPending}
      onConfirm={handleConfirm}
    />
  );
}

export default SignOutDialog;
