import { KeyRound, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TGitAccount, TSshKeyFile } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useChooseSshKey, useGenerateSshKey } from "@/services/git/git-ssh-keys";
import DeleteSshKeyDialog from "./delete-ssh-key-dialog";
import ShareSshKeyDialog from "./share-ssh-key-dialog";
import { describeUsers, fileNameOf } from "./ssh-key";

type Props = {
  account: TGitAccount;
  files: TSshKeyFile[];
};

function SshKeyChoice({ account, files }: Props) {
  const { host, username } = account;

  const generateMutation = useGenerateSshKey();
  const chooseMutation = useChooseSshKey();
  // A site accepts a key for one account only.
  const availableFiles = files.filter(({ usedBy }) => usedBy.every((account) => account.host !== host));
  const [fileToDelete, setFileToDelete] = useState<TSshKeyFile | null>(null);
  const [fileToShare, setFileToShare] = useState<TSshKeyFile | null>(null);
  const isPending = generateMutation.isPending || chooseMutation.isPending;

  const handleError = (error: Error) => {
    toast.add({
      title: "Error setting up the SSH key",
      description: describeApiError(error, "Couldn't set up the SSH key"),
      type: "error",
    });
  };

  const handleChoose = ({ path }: TSshKeyFile) => {
    chooseMutation.mutate({ host, username, path }, { onError: handleError });
  };

  return (
    <div className="grid gap-4">
      <Button
        disabled={isPending}
        onClick={() => generateMutation.mutate({ host, username }, { onError: handleError })}
      >
        <Plus />
        {generateMutation.isPending ? "Generating..." : "Generate a new key"}
      </Button>

      {availableFiles.length > 0 && (
        <div className="min-w-0 space-y-2">
          <p className="text-muted-foreground text-xs">Or use a key you already have</p>

          <ul className="grid max-h-52 gap-2 overflow-y-auto">
            {availableFiles.map((file) => (
              <li key={file.path} className="flex min-w-0 items-center gap-2">
                <Button
                  variant="outline"
                  className="h-auto min-w-0 flex-1 justify-start gap-3 py-2"
                  disabled={isPending}
                  onClick={() => (file.usedBy.length > 0 ? setFileToShare(file) : handleChoose(file))}
                >
                  <KeyRound />
                  <span className="min-w-0 text-left">
                    <span className="block truncate" title={file.path}>
                      {fileNameOf(file.path)}
                    </span>
                    <span className="text-muted-foreground block truncate font-mono text-xs font-normal">
                      {file.fingerprint}
                    </span>
                    {file.usedBy.length > 0 && (
                      <span className="text-muted-foreground block truncate text-xs font-normal">
                        Used by {describeUsers(file.usedBy)}
                      </span>
                    )}
                  </span>
                </Button>

                {file.isGenerated && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive shrink-0"
                    disabled={isPending}
                    aria-label={`Delete ${fileNameOf(file.path)}`}
                    onClick={() => setFileToDelete(file)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ShareSshKeyDialog
        account={account}
        file={fileToShare}
        onConfirm={handleChoose}
        onClose={() => setFileToShare(null)}
      />
      <DeleteSshKeyDialog
        path={fileToDelete?.path ?? null}
        usedBy={fileToDelete?.usedBy ?? []}
        onClose={() => setFileToDelete(null)}
      />
    </div>
  );
}

export default SshKeyChoice;
