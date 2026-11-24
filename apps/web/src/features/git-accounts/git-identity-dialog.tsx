import type { TGitAccount } from "@dcc/shared";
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
          <DialogTitle>Commit details for {account?.username}</DialogTitle>
          <DialogDescription>
            The name and email on commits made with this account. Use an email that belongs to it on {account?.host}.
          </DialogDescription>
        </DialogHeader>

        {account && <GitIdentityForm account={account} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

export default GitIdentityDialog;
