import { KeyRound, Plus } from "lucide-react";
import type { TGitAccount } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useChooseSshKey, useGenerateSshKey, useGetSshKeyFiles } from "@/services/git-ssh-keys";

type Props = {
  account: TGitAccount;
};

function SshKeyChoice({ account: { host, username } }: Props) {
  const { data: files = [] } = useGetSshKeyFiles();
  const generateMutation = useGenerateSshKey();
  const chooseMutation = useChooseSshKey();
  const isPending = generateMutation.isPending || chooseMutation.isPending;

  const handleError = (error: Error) => {
    toast.add({
      title: "Error setting up the SSH key",
      description: describeApiError(error, "Couldn't set up the SSH key"),
      type: "error",
    });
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

      {files.length > 0 && (
        <div className="min-w-0 space-y-2">
          <p className="text-muted-foreground text-xs">Or use a key you already have</p>

          <ul className="grid max-h-52 gap-2 overflow-y-auto">
            {files.map(({ path, fingerprint }) => (
              <li key={path} className="min-w-0">
                <Button
                  variant="outline"
                  className="h-auto w-full justify-start gap-3 py-2"
                  disabled={isPending}
                  onClick={() => chooseMutation.mutate({ host, username, path }, { onError: handleError })}
                >
                  <KeyRound />
                  <span className="min-w-0 text-left">
                    <span className="block truncate" title={path}>
                      {path.split(/[\\/]/).at(-1)}
                    </span>
                    <span className="text-muted-foreground block truncate font-mono text-xs font-normal">
                      {fingerprint}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default SshKeyChoice;
