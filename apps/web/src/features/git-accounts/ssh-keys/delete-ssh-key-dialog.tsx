import type { TGitAccountKey } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useDeleteSshKey } from "@/services/git/git-ssh-keys";
import { describeUsers, fileNameOf } from "./ssh-key";

type Props = {
  path: string | null;
  usedBy: TGitAccountKey[];
  onClose: () => void;
};

function DeleteSshKeyDialog({ path, usedBy, onClose }: Props) {
  const { mutate, isPending } = useDeleteSshKey();

  const handleConfirm = () => {
    if (!path) return;

    mutate(path, {
      onSuccess: () => {
        toast.add({
          title: "SSH key deleted",
          description: "Remove its public key from the site too, if you added it there.",
          type: "success",
        });

        onClose();
      },
      onError: (error) => {
        toast.add({
          title: "Error deleting SSH key",
          description: describeApiError(error, "Couldn't delete the SSH key"),
          type: "error",
        });
      },
    });
  };

  return (
    <ConfirmRemoveDialog
      open={path !== null}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
      title="Delete this SSH key?"
      body={
        <>
          <strong>{path && fileNameOf(path)}</strong> and its public key will be permanently deleted from this computer.
          This can't be undone, and servers or programs that sign in with this key lose access.
          {usedBy.length > 0 && (
            <>
              {" "}
              It is used by {describeUsers(usedBy)}. Projects that push with it over SSH stop until you set up another
              key.
            </>
          )}
        </>
      }
      confirmLabel="Delete key"
      keepLabel="Keep key"
      pending={isPending}
      onConfirm={handleConfirm}
    />
  );
}

export default DeleteSshKeyDialog;
