import type { TGitAccount } from "@dcc/shared";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useGetSshKey } from "@/services/git-ssh-keys";
import SshKeyChoice from "./ssh-key-choice";
import SshKeySetup from "./ssh-key-setup";

type Props = {
  account: TGitAccount;
  isOpen: boolean;
  onClose: () => void;
};

function SshKeyDialog({ account, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>SSH key of {account.username}</DialogTitle>
          <DialogDescription>
            Lets projects with an SSH remote sign in to {account.host} as this account. The private key stays on this
            computer.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <SshKeyContent account={account} />}
      </DialogContent>
    </Dialog>
  );
}

function SshKeyContent({ account }: Pick<Props, "account">) {
  const { data: sshKey, isPending, isError } = useGetSshKey(account);

  if (isPending) return <p className="text-muted-foreground text-sm">Looking for the key...</p>;
  if (isError) return <p className="text-destructive text-sm">Couldn't read the SSH key. Is OpenSSH installed?</p>;

  return sshKey ? <SshKeySetup account={account} sshKey={sshKey} /> : <SshKeyChoice account={account} />;
}

export default SshKeyDialog;
