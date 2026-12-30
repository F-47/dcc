import type { TGitAccount, TGitGlobalIdentity } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useSetGlobalGitAccount } from "@/services/git/git-accounts";

type Props = {
  account: TGitAccount;
  current?: TGitGlobalIdentity;
  isOpen: boolean;
  onClose: () => void;
};

function GitGlobalDialog({ account, current, isOpen, onClose }: Props) {
  const { mutate, isPending } = useSetGlobalGitAccount();

  const { host, username, name, email, sources } = account;

  const handleConfirm = () => {
    mutate(
      { host, username },
      {
        onSuccess: () => {
          toast.add({
            title: "Global default changed",
            description: `Your computer now commits as ${name} (${email}) by default.`,
            type: "success",
          });

          onClose();
        },
        onError: (error) => {
          toast.add({
            title: "Error changing global default",
            description: describeApiError(error, "Couldn't change the global default"),
            type: "error",
          });
        },
      },
    );
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set {username} as global default?</DialogTitle>
          <DialogDescription>
            This changes your global Git config. Every project on this computer without its own account will commit as{" "}
            {name} ({email}) instead of {current?.name ?? "no name"} ({current?.email ?? "no email"}).
          </DialogDescription>
          {sources.includes("GitHub CLI") && (
            <DialogDescription>
              {username} also becomes the active GitHub CLI account, so those projects push to {host} as {username}.
            </DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" disabled={isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={isPending} onClick={handleConfirm}>
            {isPending ? "Changing..." : "Set as global default"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default GitGlobalDialog;
