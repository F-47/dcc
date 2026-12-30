import type { TGitAccount, TSshKeyFile } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { describeUsers } from "./ssh-key";

type Props = {
  account: TGitAccount;
  file: TSshKeyFile | null;
  onConfirm: (file: TSshKeyFile) => void;
  onClose: () => void;
};

function ShareSshKeyDialog({ account: { host, username }, file, onConfirm, onClose }: Props) {
  return (
    <Dialog
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Use the same key for two accounts?</DialogTitle>
          <DialogDescription>
            {file && describeUsers(file.usedBy)} already uses this key. With {username} on {host} using it too, the
            sites can tell that both belong to you, and deleting it affects both. A key of its own is usually better.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (file) onConfirm(file);
              onClose();
            }}
          >
            Use the same key
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ShareSshKeyDialog;
