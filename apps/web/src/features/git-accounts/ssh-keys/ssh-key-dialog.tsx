import type { TGitAccount } from "@deveye/shared";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError } from "@/services/api/axios";
import { useGetSshKey, useGetSshKeyFiles, useGetSshKeyUsage } from "@/services/git/git-ssh-keys";
import SshKeyChoice from "./ssh-key-choice";
import SshKeySetup from "./ssh-key-setup";

type Props = {
  account: TGitAccount;
  isOpen: boolean;
  onClose: () => void;
  onConnected?: () => void;
};

function SshKeyDialog({ account, isOpen, onClose, onConnected }: Props) {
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

        {isOpen && <SshKeyContent account={account} onConnected={onConnected} />}
      </DialogContent>
    </Dialog>
  );
}

function SshKeyContent({ account, onConnected }: Pick<Props, "account" | "onConnected">) {
  const { data: sshKey, isPending, error } = useGetSshKey(account);
  const { data: usage, isPending: isUsagePending } = useGetSshKeyUsage(account);
  const { data: files = [], isPending: areFilesPending } = useGetSshKeyFiles();

  if (isPending || isUsagePending || areFilesPending) return <SshKeySkeleton hasKey={account.hasSshKey} />;
  if (error) return <p className="text-destructive text-sm">{describeApiError(error, "Couldn't read the SSH key")}</p>;

  return sshKey ? (
    <SshKeySetup
      account={account}
      sshKey={sshKey}
      usage={usage}
      usedBy={files.find(({ path }) => path === sshKey.path)?.usedBy ?? [account]}
      onConnected={onConnected}
    />
  ) : (
    <SshKeyChoice account={account} files={files} />
  );
}

function SshKeySkeleton({ hasKey }: { hasKey: boolean }) {
  return (
    <div className="grid gap-5" role="status" aria-label="Loading the SSH key">
      {hasKey ? (
        <>
          <Skeleton className="h-15 w-full" />
          <Skeleton className="h-29 w-full" />
          <Skeleton className="h-15 w-40" />
          <Skeleton className="h-12 w-full" />
        </>
      ) : (
        <Skeleton className="h-8 w-full" />
      )}
    </div>
  );
}

export default SshKeyDialog;
