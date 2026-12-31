import type { TGitGlobalIdentity } from "@deveye/shared";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { describeApiError } from "@/services/api/axios";
import { useGetSshKeyFiles } from "@/services/git/git-ssh-keys";
import SshKeyRow from "./ssh-key-row";

type Props = {
  // Most people commit as one person, so the global identity is a good start for a found account.
  identity: TGitGlobalIdentity | undefined;
  isOpen: boolean;
  onClose: () => void;
};

function ConnectSshKeyDialog({ identity, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Connect an SSH key</DialogTitle>
          <DialogDescription>
            Choose the site a key belongs to. DevEye signs in there once to see which account it is. Your private keys
            stay on this computer.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <KeyList identity={identity} />}
      </DialogContent>
    </Dialog>
  );
}

function KeyList({ identity }: Pick<Props, "identity">) {
  const { data: files, error } = useGetSshKeyFiles();

  if (!files) {
    return (
      <p className="text-muted-foreground text-sm">
        {error ? describeApiError(error, "Couldn't read your SSH keys") : "Looking for your SSH keys..."}
      </p>
    );
  }

  if (files.length === 0) {
    return (
      <p className="text-sm">
        No SSH keys found in your .ssh folder or SSH config. A key needs its .pub file next to it.
      </p>
    );
  }

  return (
    <ul className="grid max-h-96 min-w-0 gap-2 overflow-y-auto">
      {files.map((file) => (
        <SshKeyRow key={file.path} file={file} identity={identity} />
      ))}
    </ul>
  );
}

export default ConnectSshKeyDialog;
