import { Copy, ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TGitAccount, TGitAccountKey, TGitSshKey, TSshKeyUsage } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useForgetSshKey } from "@/services/git/git-ssh-keys";
import DeleteSshKeyDialog from "./delete-ssh-key-dialog";
import { findSshSettingsUrl, KEY_STATES } from "./ssh-key";
import SshKeyCheck from "./ssh-key-check";

type Props = {
  account: TGitAccount;
  sshKey: TGitSshKey;
  usage: TSshKeyUsage | undefined;
  usedBy: TGitAccountKey[];
  onConnected?: () => void;
};

function SshKeySetup({ account, sshKey: { path, state, publicKey, isGenerated }, usage, usedBy, onConnected }: Props) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const forgetMutation = useForgetSshKey();
  const isUsable = state === "ready" || state === "passphrase";

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.add({ title: "Public key copied", type: "success" });
    } catch {
      toast.add({ title: "Couldn't copy", description: "Select the key and copy it yourself.", type: "error" });
    }
  };

  const handleForget = () => {
    forgetMutation.mutate(account, {
      onError: (error) => {
        toast.add({
          title: "Error changing the SSH key",
          description: describeApiError(error, "Couldn't change the SSH key"),
          type: "error",
        });
      },
    });
  };

  return (
    <div className="grid min-w-0 gap-5">
      <div className="min-w-0 space-y-1">
        <p className={isUsable ? "text-sm" : "text-destructive text-sm"}>{KEY_STATES[state]}</p>
        <p className="text-muted-foreground truncate font-mono text-xs" title={path}>
          {path}
        </p>
        {usage && (
          <p className="text-muted-foreground text-xs">
            {usage.projects.length > 0
              ? `Used by ${usage.projects.join(", ")}.`
              : `No project uses this key yet. To use it, select ${account.username} in a project and choose "Use SSH key" in its account menu.`}
          </p>
        )}
      </div>

      {publicKey && (
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium">1. Add the public key to {account.host}</p>
          <p className="bg-muted/50 rounded-md border p-2 font-mono text-xs break-all">{publicKey}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => handleCopy(publicKey)}>
              <Copy />
              Copy public key
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<a href={findSshSettingsUrl(account)} target="_blank" rel="noreferrer" />}
            >
              <ExternalLink />
              Open {account.host}
            </Button>
          </div>
        </div>
      )}

      {isUsable && (
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium">2. Test it</p>
          <SshKeyCheck account={account} onConnected={onConnected} />
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t pt-4">
        {isGenerated && state !== "missing" ? (
          <Button variant="ghost" className="text-destructive" onClick={() => setIsDeleteOpen(true)}>
            <Trash2 />
            Delete key
          </Button>
        ) : (
          <p className="text-muted-foreground text-xs">DCC keeps the files of this key.</p>
        )}
        <Button variant="ghost" disabled={forgetMutation.isPending} onClick={handleForget}>
          {forgetMutation.isPending ? "Changing..." : "Use another key"}
        </Button>
      </div>

      <DeleteSshKeyDialog path={isDeleteOpen ? path : null} usedBy={usedBy} onClose={() => setIsDeleteOpen(false)} />
    </div>
  );
}

export default SshKeySetup;
