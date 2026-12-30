import type { TGitAccount } from "@deveye/shared";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import GitIdentityForm from "./git-identity-form";

type Props = {
  account: TGitAccount | null;
  onClose: () => void;
  onSaved?: (account: TGitAccount) => void;
};

function GitIdentityDialog({ account, onClose, onSaved }: Props) {
  return (
    <Dialog
      open={account !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Commit identity of {account?.username}</DialogTitle>
          <DialogDescription>
            The name and email on commits made with this account, applied when you select it for a project. Use an email
            that belongs to it on {account?.host}. Projects that already use it keep the old one until you select it
            again.
          </DialogDescription>
        </DialogHeader>

        {account && <GitIdentityForm account={account} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

export default GitIdentityDialog;
